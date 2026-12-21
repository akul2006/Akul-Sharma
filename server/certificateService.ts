import dns from 'dns/promises';
import fs from 'fs';
import http from 'http';
import https from 'https';
import net from 'net';
import path from 'path';
import type { CertificatePreviewStatus, CertificationItem } from '../src/types/portfolio.ts';
import { UPLOADS_DIR } from './store.ts';
import { extractPortfolioAssetPath, type StorageService } from './storageService.ts';

const FETCH_TIMEOUT_MS = 8000;
const PDF_RENDER_TIMEOUT_MS = 12_000;
const MAX_HTML_BYTES = 512 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_PDF_PAGES = 25;
const MAX_RENDER_DIMENSION = 2400;
const MIN_CERTIFICATE_IMAGE_BYTES = 4096;
const MAX_REDIRECTS = 3;
const LINK_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const USABLE_LINK_SUCCESS_TTL_MS = 15 * 60 * 1000; // 15 minutes
const USABLE_LINK_FAILURE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface LinkCheckCacheEntry {
  resolvedImageUrl: string;
  ok: boolean;
  checkedAt: number;
}

interface UsableLinkCacheEntry {
  usable: boolean;
  finalUrl: string;
  checkedAt: number;
}

const linkCheckCache = new Map<string, LinkCheckCacheEntry>();
const usableLinkCache = new Map<string, UsableLinkCacheEntry>();

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return 0;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inCidr4(ipInt: number, base: string, maskBits: number): boolean {
  const baseInt = ipv4ToInt(base);
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPublicIpAddress(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  const version = net.isIP(ip);
  if (version === 4) {
    const n = ipv4ToInt(ip);
    const blockedCidrs: Array<[string, number]> = [
      ['0.0.0.0', 8],
      ['10.0.0.0', 8],
      ['100.64.0.0', 10],
      ['127.0.0.0', 8],
      ['169.254.0.0', 16],
      ['172.16.0.0', 12],
      ['192.0.0.0', 24],
      ['192.0.2.0', 24],
      ['192.168.0.0', 16],
      ['198.18.0.0', 15],
      ['198.51.100.0', 24],
      ['203.0.113.0', 24],
      ['224.0.0.0', 4],
      ['240.0.0.0', 4],
    ];
    return !blockedCidrs.some(([base, bits]) => inCidr4(n, base, bits));
  }

  if (version === 6) {
    if (ip === '::' || ip === '::1') return false;
    if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('ff')) {
      return false;
    }
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice('::ffff:'.length);
      if (net.isIP(mapped) === 4) {
        return isPublicIpAddress(mapped);
      }
      const hexParts = mapped.split(':');
      if (hexParts.length === 2) {
        const hi = Number.parseInt(hexParts[0], 16);
        const lo = Number.parseInt(hexParts[1], 16);
        if (Number.isFinite(hi) && Number.isFinite(lo)) {
          const v4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
          return isPublicIpAddress(v4);
        }
      }
      return false;
    }
    return true;
  }

  return false;
}

export async function assertSafePublicUrl(
  rawUrl: string
): Promise<{ url: URL; pinnedAddress: string; pinnedFamily: 4 | 6 }> {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.includes('\\')) {
    throw new Error('Invalid URL format.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing credentials are not permitted.');
  }
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    throw new Error('Non-standard ports are not permitted.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Internal or local hostnames are blocked.');
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 4 || ipVersion === 6) {
    if (!isPublicIpAddress(host)) {
      throw new Error('Private or non-routable IP addresses are blocked.');
    }
    return { url: parsed, pinnedAddress: host, pinnedFamily: ipVersion };
  }

  const resolved = await dns.lookup(host, { all: true });
  if (!resolved || resolved.length === 0) {
    throw new Error('Unable to resolve hostname.');
  }
  for (const entry of resolved) {
    if (!isPublicIpAddress(entry.address)) {
      throw new Error('Resolved destination IP is private or non-routable.');
    }
  }
  const first = resolved[0];
  return {
    url: parsed,
    pinnedAddress: first.address,
    pinnedFamily: first.family === 6 ? 6 : 4,
  };
}

function requestWithPinnedDns(
  target: URL,
  pinnedAddress: string,
  pinnedFamily: 4 | 6,
  maxBytes: number,
  acceptHeader: string
): Promise<{ statusCode: number; headers: http.IncomingHttpHeaders; buffer: Buffer }> {
  return new Promise((resolve, reject) => {
    const client = target.protocol === 'https:' ? https : http;
    let settled = false;

    const finishError = (err: Error) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    const req = client.request(
      target,
      {
        method: 'GET',
        timeout: FETCH_TIMEOUT_MS,
        headers: {
          Accept: acceptHeader,
          'User-Agent': 'PortfolioCertificatePreviewBot/1.0 (+https://akul-sharma.vercel.app)',
        },
        lookup: (_hostname, options, callback) => {
          if (typeof options === 'object' && options && 'all' in options && options.all) {
            callback(null, [{ address: pinnedAddress, family: pinnedFamily }]);
            return;
          }
          callback(null, pinnedAddress, pinnedFamily);
        },
      },
      (res) => {
        const statusCode = res.statusCode ?? 0;
        const contentLengthHeader = res.headers['content-length'];
        if (typeof contentLengthHeader === 'string') {
          const declared = Number.parseInt(contentLengthHeader, 10);
          if (Number.isFinite(declared) && declared > maxBytes) {
            res.destroy();
            finishError(new Error('Remote response exceeds maximum allowed size.'));
            return;
          }
        }

        // For 3xx redirects, we do not need the body
        if (statusCode >= 300 && statusCode < 400) {
          res.resume();
          if (!settled) {
            settled = true;
            resolve({ statusCode, headers: res.headers, buffer: Buffer.alloc(0) });
          }
          return;
        }

        const chunks: Buffer[] = [];
        let total = 0;

        res.on('data', (chunk: Buffer) => {
          total += chunk.byteLength;
          if (total > maxBytes) {
            res.destroy();
            finishError(new Error('Remote response exceeded maximum allowed size.'));
            return;
          }
          chunks.push(chunk);
        });

        res.on('end', () => {
          if (!settled) {
            settled = true;
            resolve({ statusCode, headers: res.headers, buffer: Buffer.concat(chunks) });
          }
        });

        res.on('error', (err) => finishError(err));
      }
    );

    req.on('timeout', () => {
      req.destroy();
      finishError(new Error('Remote request timed out.'));
    });

    req.on('error', (err) => finishError(err));
    req.end();
  });
}

async function safeFetchWithRedirects(
  rawUrl: string,
  maxBytes: number,
  acceptHeader: string
): Promise<{ finalUrl: string; contentType: string; buffer: Buffer }> {
  let validated = await assertSafePublicUrl(rawUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const res = await requestWithPinnedDns(
      validated.url,
      validated.pinnedAddress,
      validated.pinnedFamily,
      maxBytes,
      acceptHeader
    );

    if (res.statusCode >= 300 && res.statusCode < 400) {
      const location = res.headers.location;
      const locStr = Array.isArray(location) ? location[0] : location;
      if (!locStr || hop === MAX_REDIRECTS) {
        throw new Error('Too many or invalid redirects.');
      }
      const nextUrl = new URL(locStr, validated.url).toString();
      validated = await assertSafePublicUrl(nextUrl);
      continue;
    }

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`Remote server returned HTTP ${res.statusCode}.`);
    }

    const rawCt = res.headers['content-type'];
    const contentType = (Array.isArray(rawCt) ? rawCt[0] : rawCt || '').toLowerCase();
    return { finalUrl: validated.url.toString(), contentType, buffer: res.buffer };
  }

  throw new Error('Exceeded maximum redirects.');
}

function isLikelyGenericLogoUrl(urlStr: string): boolean {
  const lower = urlStr.toLowerCase();
  return /\/(favicon|apple-touch-icon|site-icon|brand-logo|default-og|og-default|placeholder|avatar)[^/]*\.(png|jpe?g|webp|gif|ico)(\?|$)/i.test(
    lower
  );
}

function isValidImageBuffer(buffer: Buffer, contentType: string): boolean {
  if (buffer.byteLength < MIN_CERTIFICATE_IMAGE_BYTES) {
    return false;
  }
  const ct = contentType.split(';')[0].trim();
  if (ct && !ct.startsWith('image/')) {
    return false;
  }
  if (ct === 'image/svg+xml') {
    return false;
  }

  // PNG
  if (
    buffer.byteLength >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return true;
  }
  // JPEG
  if (buffer.byteLength >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return true;
  }
  // WebP
  if (
    buffer.byteLength >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  // GIF
  const header6 = buffer.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return true;
  }

  return false;
}

function decodeBasicHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function extractMetaImageUrls(html: string, baseUrl: string): string[] {
  const candidates: string[] = [];
  const metaRegex = /<meta\b[^>]*>/gi;
  const linkRegex = /<link\b[^>]*>/gi;

  const getAttr = (tag: string, attrName: string): string | null => {
    const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
    const match = tag.match(re);
    if (!match) return null;
    return decodeBasicHtmlEntities((match[1] ?? match[2] ?? match[3] ?? '').trim());
  };

  for (const tag of html.match(metaRegex) ?? []) {
    const prop = (getAttr(tag, 'property') || getAttr(tag, 'name') || '').toLowerCase();
    if (
      prop === 'og:image' ||
      prop === 'og:image:secure_url' ||
      prop === 'twitter:image' ||
      prop === 'twitter:image:src'
    ) {
      const content = getAttr(tag, 'content');
      if (content) candidates.push(content);
    }
  }

  for (const tag of html.match(linkRegex) ?? []) {
    const rel = (getAttr(tag, 'rel') || '').toLowerCase();
    if (rel === 'image_src') {
      const href = getAttr(tag, 'href');
      if (href) candidates.push(href);
    }
  }

  const resolved: string[] = [];
  for (const candidate of candidates) {
    try {
      const abs = new URL(candidate, baseUrl).toString();
      if (!isLikelyGenericLogoUrl(abs) && !resolved.includes(abs)) {
        resolved.push(abs);
      }
    } catch {
      // Ignore malformed candidate URLs
    }
  }
  return resolved;
}

export async function resolveImageFromVerificationUrl(
  verificationUrl: string,
  forceRefresh = false
): Promise<{ ok: boolean; resolvedImageUrl: string; reason?: string }> {
  const trimmed = verificationUrl.trim();
  if (!trimmed) {
    return { ok: false, resolvedImageUrl: '', reason: 'No verification URL provided.' };
  }

  const cached = linkCheckCache.get(trimmed);
  if (!forceRefresh && cached && Date.now() - cached.checkedAt < LINK_CACHE_TTL_MS) {
    return { ok: cached.ok, resolvedImageUrl: cached.resolvedImageUrl };
  }

  try {
    const res = await safeFetchWithRedirects(
      trimmed,
      MAX_IMAGE_BYTES,
      'image/png,image/jpeg,image/webp,image/gif,text/html;q=0.9,*/*;q=0.1'
    );

    if (isValidImageBuffer(res.buffer, res.contentType)) {
      linkCheckCache.set(trimmed, {
        ok: true,
        resolvedImageUrl: res.finalUrl,
        checkedAt: Date.now(),
      });
      return { ok: true, resolvedImageUrl: res.finalUrl };
    }

    if (res.contentType.includes('text/html') || res.contentType.includes('application/xhtml+xml')) {
      const htmlSnippet = res.buffer.subarray(0, MAX_HTML_BYTES).toString('utf8');
      const candidates = extractMetaImageUrls(htmlSnippet, res.finalUrl);

      for (const candidateUrl of candidates) {
        try {
          const imgRes = await safeFetchWithRedirects(
            candidateUrl,
            MAX_IMAGE_BYTES,
            'image/png,image/jpeg,image/webp,image/gif,*/*;q=0.1'
          );
          if (isValidImageBuffer(imgRes.buffer, imgRes.contentType)) {
            linkCheckCache.set(trimmed, {
              ok: true,
              resolvedImageUrl: imgRes.finalUrl,
              checkedAt: Date.now(),
            });
            return { ok: true, resolvedImageUrl: imgRes.finalUrl };
          }
        } catch {
          // Try next candidate image
        }
      }
    }

    linkCheckCache.set(trimmed, { ok: false, resolvedImageUrl: '', checkedAt: Date.now() });
    return { ok: false, resolvedImageUrl: '', reason: 'No usable certificate image exposed by link.' };
  } catch (err) {
    linkCheckCache.set(trimmed, { ok: false, resolvedImageUrl: '', checkedAt: Date.now() });
    return {
      ok: false,
      resolvedImageUrl: '',
      reason: err instanceof Error ? err.message : 'Unable to reach verification URL.',
    };
  }
}

export function isPdfCertificateUrl(url?: string): boolean {
  if (!url) return false;
  const cleaned = url.trim().toLowerCase();
  return cleaned.startsWith('data:application/pdf') || /\.pdf(\?|#|$)/i.test(cleaned);
}

async function loadPdfBuffer(certificateUrl: string): Promise<Buffer> {
  const trimmed = certificateUrl.trim();
  if (trimmed.startsWith('/uploads/')) {
    const filename = path.basename(trimmed);
    const localPath = path.resolve(UPLOADS_DIR, filename);
    if (!localPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(localPath)) {
      throw new Error('Uploaded local PDF file could not be found.');
    }
    const stat = fs.statSync(localPath);
    if (stat.size > MAX_PDF_BYTES) {
      throw new Error('Uploaded PDF exceeds 10MB size limit.');
    }
    return fs.readFileSync(localPath);
  }

  if (trimmed.startsWith('data:application/pdf;base64,')) {
    const b64 = trimmed.slice('data:application/pdf;base64,'.length);
    const buf = Buffer.from(b64, 'base64');
    if (buf.byteLength > MAX_PDF_BYTES) {
      throw new Error('Uploaded PDF exceeds 10MB size limit.');
    }
    return buf;
  }

  const res = await safeFetchWithRedirects(trimmed, MAX_PDF_BYTES, 'application/pdf,*/*;q=0.5');
  return res.buffer;
}

export async function renderPdfFirstPageToStorage(
  certificateUrl: string,
  storageService: StorageService
): Promise<string> {
  const pdfBuffer = await loadPdfBuffer(certificateUrl);
  if (pdfBuffer.byteLength < 8 || pdfBuffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('Uploaded file is not a valid PDF document.');
  }

  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { createCanvas } = await import('@napi-rs/canvas');

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(pdfBuffer),
    useSystemFonts: true,
    verbosity: 0,
  });

  const renderWithTimeout = async (): Promise<Buffer> => {
    const doc = await loadingTask.promise;
    try {
      if (doc.numPages < 1) {
        throw new Error('PDF document contains no pages.');
      }
      if (doc.numPages > MAX_PDF_PAGES) {
        throw new Error(`PDF exceeds maximum supported page count (${MAX_PDF_PAGES}).`);
      }

      const page = await doc.getPage(1);
      try {
        const baseViewport = page.getViewport({ scale: 1 });
        if (baseViewport.width <= 0 || baseViewport.height <= 0) {
          throw new Error('PDF page has invalid dimensions.');
        }

        const maxSide = Math.max(baseViewport.width, baseViewport.height);
        const scale = Math.min(2, MAX_RENDER_DIMENSION / maxSide);
        const viewport = page.getViewport({ scale });
        const width = Math.max(1, Math.min(MAX_RENDER_DIMENSION, Math.ceil(viewport.width)));
        const height = Math.max(1, Math.min(MAX_RENDER_DIMENSION, Math.ceil(viewport.height)));

        const canvas = createCanvas(width, height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);

        const renderTask = page.render({
          canvas: canvas as unknown as HTMLCanvasElement,
          viewport,
        });
        await renderTask.promise;

        const pngBuffer = canvas.toBuffer('image/png');
        if (pngBuffer.byteLength < 512) {
          throw new Error('Rendered PDF preview image is empty.');
        }
        return pngBuffer;
      } finally {
        page.cleanup();
      }
    } finally {
      await loadingTask.destroy().catch(() => {});
    }
  };

  let timer: NodeJS.Timeout | null = null;
  try {
    const pngBuffer = await Promise.race([
      renderWithTimeout(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          void loadingTask.destroy().catch(() => {});
          reject(new Error('PDF preview rendering timed out.'));
        }, PDF_RENDER_TIMEOUT_MS);
      }),
    ]);

    return await storageService.uploadAsset(pngBuffer, 'image/png', 'png');
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function resolveCertificationPreview(
  cert: Pick<
    CertificationItem,
    'verificationUrl' | 'certificateImageUrl' | 'pdfPreviewUrl' | 'resolvedImageUrl' | 'previewStatus'
  >,
  storageService: StorageService,
  options: { forceRefresh?: boolean; previousCertificateFileUrl?: string } = {}
): Promise<{
  resolvedImageUrl: string;
  pdfPreviewUrl: string;
  previewStatus: CertificatePreviewStatus;
  previewCheckedAt: string;
}> {
  const nowIso = new Date().toISOString();
  const hasVerifyUrl = Boolean(cert.verificationUrl?.trim());
  const hasFileUrl = Boolean(cert.certificateImageUrl?.trim());
  const fileIsPdf = isPdfCertificateUrl(cert.certificateImageUrl);

  // 1. Ensure PDF first-page preview exists if a PDF is uploaded (avoid regenerating unnecessarily)
  let pdfPreviewUrl = cert.pdfPreviewUrl?.trim() || '';
  let pdfGenerationFailed = false;

  if (hasFileUrl && fileIsPdf) {
    const fileChanged =
      options.previousCertificateFileUrl !== undefined &&
      options.previousCertificateFileUrl.trim() !== cert.certificateImageUrl.trim();
    if (!pdfPreviewUrl || options.forceRefresh || fileChanged) {
      try {
        pdfPreviewUrl = await renderPdfFirstPageToStorage(cert.certificateImageUrl, storageService);
      } catch (err) {
        console.warn(
          '[cert-preview] PDF preview generation failed:',
          err instanceof Error ? err.message : 'Unknown error'
        );
        pdfPreviewUrl = '';
        pdfGenerationFailed = true;
      }
    }
  } else {
    pdfPreviewUrl = '';
  }

  // 2. Try resolving certificate image from verification URL
  let resolvedImageUrl = '';
  let linkOk = false;

  if (hasVerifyUrl) {
    const linkResult = await resolveImageFromVerificationUrl(
      cert.verificationUrl,
      Boolean(options.forceRefresh)
    );
    linkOk = linkResult.ok;
    resolvedImageUrl = linkResult.resolvedImageUrl;
  }

  // 3. Determine canonical status (preserving valid PDF preview if link check fails)
  let previewStatus: CertificatePreviewStatus = 'none';
  if (linkOk && resolvedImageUrl) {
    previewStatus = 'link_image';
  } else if (hasFileUrl && fileIsPdf) {
    if (pdfPreviewUrl) {
      previewStatus = 'pdf_preview';
    } else if (pdfGenerationFailed) {
      previewStatus = 'preview_failed';
    } else if (hasVerifyUrl) {
      previewStatus = 'link_unverified';
    }
  } else if (hasFileUrl && !fileIsPdf) {
    previewStatus = hasVerifyUrl && !linkOk ? 'link_unverified' : 'none';
  } else if (hasVerifyUrl && !linkOk) {
    previewStatus = 'link_unverified';
  }

  return {
    resolvedImageUrl,
    pdfPreviewUrl,
    previewStatus,
    previewCheckedAt: nowIso,
  };
}

function isSoftErrorHtmlPage(html: string): boolean {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const titleText = (titleMatch?.[1] ?? '').replace(/<[^>]+>/g, ' ').trim();
  const h1Text = (h1Match?.[1] ?? '').replace(/<[^>]+>/g, ' ').trim();
  const combined = `${titleText} ${h1Text}`.trim();
  if (!combined) return false;
  return /\b(404|403|500|502|503|not found|page not found|error 404|forbidden|access denied|certificate not found|credential not found|invalid credential|expired link|this page isn'?t available)\b/i.test(
    combined
  );
}

export async function checkVerificationUrlUsable(
  verificationUrl: string,
  forceRefresh = false
): Promise<{ usable: boolean; finalUrl: string }> {
  const trimmed = verificationUrl.trim();
  if (!trimmed) {
    return { usable: false, finalUrl: '' };
  }

  const cached = usableLinkCache.get(trimmed);
  if (!forceRefresh && cached) {
    const ttl = cached.usable ? USABLE_LINK_SUCCESS_TTL_MS : USABLE_LINK_FAILURE_TTL_MS;
    if (Date.now() - cached.checkedAt < ttl) {
      return { usable: cached.usable, finalUrl: cached.finalUrl };
    }
  }

  try {
    const res = await safeFetchWithRedirects(
      trimmed,
      MAX_IMAGE_BYTES,
      'text/html,application/xhtml+xml,application/pdf,image/png,image/jpeg,image/webp,image/gif;q=0.9,*/*;q=0.1'
    );

    const ct = res.contentType.split(';')[0].trim();
    let usable = false;

    if (ct.startsWith('image/')) {
      usable = isValidImageBuffer(res.buffer, res.contentType);
    } else if (ct === 'application/pdf') {
      usable = res.buffer.byteLength >= 64 && res.buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    } else if (ct === 'text/html' || ct === 'application/xhtml+xml') {
      const snippet = res.buffer.subarray(0, MAX_HTML_BYTES).toString('utf8');
      usable = res.buffer.byteLength >= 128 && !isSoftErrorHtmlPage(snippet);
    }

    const finalUrl = usable ? res.finalUrl : '';
    usableLinkCache.set(trimmed, { usable, finalUrl, checkedAt: Date.now() });
    return { usable, finalUrl };
  } catch {
    usableLinkCache.set(trimmed, { usable: false, finalUrl: '', checkedAt: Date.now() });
    return { usable: false, finalUrl: '' };
  }
}

function isSafeRedirectFallbackPath(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (/^\/uploads\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return true;
  }
  return extractPortfolioAssetPath(trimmed) !== null;
}

export async function resolveCertificateViewDestination(
  cert: Pick<CertificationItem, 'verificationUrl' | 'certificateImageUrl'>,
  options: { forceRefresh?: boolean } = {}
): Promise<
  | { available: true; destinationUrl: string; source: 'verification_url' | 'pdf' }
  | { available: false; destinationUrl: ''; source: 'unavailable' }
> {
  const verifyUrl = cert.verificationUrl?.trim() || '';
  if (verifyUrl) {
    const check = await checkVerificationUrlUsable(verifyUrl, Boolean(options.forceRefresh));
    if (check.usable && check.finalUrl) {
      return {
        available: true,
        destinationUrl: check.finalUrl,
        source: 'verification_url',
      };
    }
  }

  const fileUrl = cert.certificateImageUrl?.trim() || '';
  if (fileUrl && isSafeRedirectFallbackPath(fileUrl)) {
    return {
      available: true,
      destinationUrl: fileUrl,
      source: 'pdf',
    };
  }

  return {
    available: false,
    destinationUrl: '',
    source: 'unavailable',
  };
}
