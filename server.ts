import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import express from 'express';
import {
  extractBearerToken,
  getAuthMode,
  getEnvAdminPasscode,
  hashPasscode,
  isSessionSecretConfigured,
  issueSessionToken,
  issueTwoFactorChallengeToken,
  issueTwoFactorSetupToken,
  requireAdmin,
  revokeSessionToken,
  verifyAdminPasscode,
  verifySessionToken,
  verifyTwoFactorChallengeToken,
  verifyTwoFactorSetupToken,
} from './server/auth.ts';
import {
  checkAuthRateLimit,
  getAdminSecurityState,
  recordFailedAuthAttempt,
  resetAuthRateLimit,
  revokeTokenJti,
  saveAdminSecurityState,
} from './server/securityStore.ts';
import {
  buildOtpAuthUri,
  consumeRecoveryCode,
  decryptTotpSecret,
  encryptTotpSecret,
  generateQrCodeDataUrl,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  isTotpEncryptionConfigured,
  verifyTotpCode,
} from './server/totp.ts';
import {
  ensureStorageDirs,
  readDatabase,
  UPLOADS_DIR,
  writeDatabase,
} from './server/store.ts';
import {
  createPortfolioRepository,
  RepositoryError,
  toStableUuid,
  type PersistenceMode,
} from './server/portfolioRepository.ts';
import {
  createStorageService,
  MAX_UPLOAD_BYTES,
  StorageError,
  type AllowedStorageMimeType,
} from './server/storageService.ts';
import {
  resolveCertificateViewDestination,
  resolveCertificationPreview,
} from './server/certificateService.ts';
import {
  AkulAiInputError,
  AkulAiService,
  AkulAiServiceUnavailableError,
  checkAiRateLimit,
  checkGlobalAiRateLimit,
  getAkulAiConfig,
} from './server/ai/aiService.ts';
import { invalidatePortfolioContextCache } from './server/ai/portfolioContextService.ts';
import { DEFAULT_SECTION_HEADINGS } from './src/data/initialPortfolio.ts';
import type {
  AchievementItem,
  AndroidAppItem,
  CertificatePreviewStatus,
  CertificationItem,
  ContentStatus,
  EducationItem,
  EducationLevel,
  HeroConfig,
  PortfolioState,
  ProfileData,
  ProjectCategory,
  ProjectItem,
  SectionHeadings,
  SiteSettings,
  SocialLinks,
  ThemeMode,
  VibgyorPresetId,
} from './src/types/portfolio.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;

function parseAllowedOrigins(): Set<string> {
  const raw =
    process.env.CORS_ORIGINS?.trim() ||
    process.env.FRONTEND_URL?.trim() ||
    process.env.ALLOWED_ORIGIN?.trim() ||
    '';
  const origins = new Set<string>();
  for (const part of raw.split(',')) {
    const candidate = part.trim();
    if (!candidate || candidate === '*') continue;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        origins.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin entries
    }
  }
  return origins;
}

function normalizeOriginHeader(value: string): string | null {
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}
const ALLOWED_MIME_EXT: Record<AllowedStorageMimeType, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

const VALID_SECTIONS: Array<keyof PortfolioState> = [
  'profile',
  'hero',
  'projects',
  'androidApps',
  'education',
  'achievements',
  'certifications',
  'skills',
  'learningInterests',
  'socialLinks',
  'siteSettings',
];

function isSafeString(val: unknown, maxLen = 5000): val is string {
  return typeof val === 'string' && val.length <= maxLen;
}

const VALID_PROJECT_CATEGORIES: ProjectCategory[] = [
  'Web Development',
  'Android Development',
  'AI-Powered Applications',
  'Experimental Projects',
];

const VALID_CONTENT_STATUSES: ContentStatus[] = ['draft', 'published', 'archived', 'placeholder'];
const VALID_THEME_MODES: ThemeMode[] = ['dark', 'light', 'multicolor', 'vibgyor'];
const VALID_VIBGYOR_PRESETS: VibgyorPresetId[] = [
  'violet',
  'indigo',
  'blue',
  'green',
  'yellow',
  'orange',
  'red',
];
const VALID_HERO_POSITIONS: HeroConfig['photoObjectPosition'][] = [
  'center top',
  'center center',
  'center bottom',
  'left center',
  'right center',
];
const VALID_ACHIEVEMENT_CATEGORIES: AchievementItem['category'][] = [
  'Hackathon',
  'Academic',
  'Competition',
  'Technical',
  'Milestone',
];

function validateUploadMagicBytes(mimeType: string, buffer: Buffer): boolean {
  if (buffer.byteLength < 4) return false;
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.byteLength >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'application/pdf') {
    return buffer.byteLength >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimeType === 'image/svg+xml') {
    const head = buffer.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
    return head.startsWith('<svg') || head.startsWith('<?xml');
  }
  return false;
}

function isSafeExternalUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return Boolean(parsed.hostname && parsed.hostname.includes('.'));
  } catch {
    return false;
  }
}

function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return isSafeExternalUrl(trimmed);
}

function handleRepositoryError(res: express.Response, err: unknown, fallbackMessage: string): void {
  if (err instanceof RepositoryError) {
    const safeMsg =
      process.env.NODE_ENV === 'production' && err.statusCode >= 500
        ? fallbackMessage
        : err.message;
    res.status(err.statusCode).json({ error: safeMsg });
    return;
  }
  if (process.env.NODE_ENV === 'production') {
    console.error('[server-error]', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: fallbackMessage });
    return;
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  res.status(500).json({ error: message || fallbackMessage });
}

function getBaseUrl(req: express.Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && configured !== 'MY_APP_URL') {
    return configured.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function startServer() {
  if (process.env.NODE_ENV === 'production' && !isSessionSecretConfigured()) {
    throw new Error('SESSION_SECRET (minimum 16 characters) must be configured in production.');
  }
  ensureStorageDirs();
  const storageService = createStorageService();
  const repo = createPortfolioRepository(storageService);
  const akulAi = new AkulAiService();
  const getPersistenceMode = (): PersistenceMode => repo.mode;
  const app = express();
  // Trust exactly 1 reverse-proxy hop (Railway edge) so rightmost X-Forwarded-For
  // appended by Railway is used, preventing leftmost client-spoofed IP bypasses.
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.path.startsWith('/api/auth') || req.path.startsWith('/api/admin')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });
  const allowedOrigins = parseAllowedOrigins();

  app.use((req, res, next) => {
    const rawOrigin = req.headers.origin;
    if (!rawOrigin || typeof rawOrigin !== 'string') {
      next();
      return;
    }

    const requestOrigin = normalizeOriginHeader(rawOrigin);
    if (!requestOrigin) {
      res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
      return;
    }

    const host = req.get('host');
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
    const sameOrigin = host ? `${proto}://${host}` : '';
    if (sameOrigin && requestOrigin === sameOrigin) {
      next();
      return;
    }

    if (!allowedOrigins.has(requestOrigin)) {
      res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
      return;
    }

    res.setHeader('Access-Control-Allow-Origin', requestOrigin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  const aiJsonParser = express.json({ limit: '64kb' });
  const defaultJsonParser = express.json({ limit: '8mb' });

  app.use((req, res, next) => {
    const isAiChat = req.path === '/api/akul-ai/chat';
    const parser = isAiChat ? aiJsonParser : defaultJsonParser;
    parser(req, res, (err) => {
      if (!err) {
        next();
        return;
      }
      const status = (err as { status?: number }).status;
      if (status === 413) {
        res.status(413).json({
          error: isAiChat
            ? 'Request payload exceeds the 64KB limit for Akul AI.'
            : 'Request payload exceeds maximum allowed size.',
        });
        return;
      }
      res.status(400).json({ error: 'Invalid JSON request payload.' });
    });
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      ok: true,
      persistenceMode: getPersistenceMode(),
    });
  });

  // Serve uploaded assets safely with strict path confinement
  app.get('/uploads/:filename', (req, res) => {
    const rawName = path.basename(req.params.filename || '');
    if (!rawName || !/^[a-zA-Z0-9._-]+$/.test(rawName)) {
      res.status(400).json({ error: 'Invalid asset filename.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Asset not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // Dynamic SEO endpoints (domain-agnostic)
  app.get('/robots.txt', (req, res) => {
    const baseUrl = getBaseUrl(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const baseUrl = getBaseUrl(req);
      const pub = await repo.getPublicPortfolio();
      const staticRoutes = ['/', '/about', '/projects', '/android-lab', '/achievements', '/contact'];
      const projectRoutes = pub.projects.map((p) => `/projects/${encodeURIComponent(p.slug)}`);
      const appRoutes = pub.androidApps.map((a) => `/android-lab/${encodeURIComponent(a.slug)}`);
      const urls = [...staticRoutes, ...projectRoutes, ...appRoutes]
        .map(
          (route) =>
            `  <url>\n    <loc>${baseUrl}${route}</loc>\n    <changefreq>weekly</changefreq>\n  </url>`
        )
        .join('\n');

      res
        .type('application/xml')
        .send(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`
        );
    } catch (err) {
      handleRepositoryError(res, err, 'Failed to generate sitemap.');
    }
  });

  // Public Portfolio API
  app.get('/api/portfolio', async (_req, res) => {
    try {
      const portfolio = await repo.getPublicPortfolio();
      res.json({
        portfolio,
        persistenceMode: getPersistenceMode(),
      });
    } catch (err) {
      handleRepositoryError(res, err, 'Failed to load portfolio content.');
    }
  });

  // Public Certificate View Redirect (with PDF fallback)
  app.get('/api/certificates/:id/view', async (req, res) => {
    const certId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const renderUnavailable = (title: string, message: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 24px; }
      .card { max-width: 460px; background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 28px; text-align: center; }
      h1 { font-size: 20px; margin: 0 0 10px; }
      p { font-size: 14px; line-height: 1.6; color: #cbd5e1; margin: 0; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${title}</h1>
      <p>${message}</p>
    </div>
  </body>
</html>`;

    if (!certId) {
      res
        .status(404)
        .type('html')
        .send(
          renderUnavailable(
            'Certificate Not Found',
            'This certificate is not publicly available.'
          )
        );
      return;
    }

    try {
      const publicPortfolio = await repo.getPublicPortfolio();
      const cert = (publicPortfolio.certifications ?? []).find(
        (c) => c.id === certId && c.status === 'published'
      );
      if (!cert) {
        res
          .status(404)
          .type('html')
          .send(
            renderUnavailable(
              'Certificate Not Found',
              'This certificate is not publicly available.'
            )
          );
        return;
      }

      const resolved = await resolveCertificateViewDestination(cert);
      if (!resolved.available) {
        res
          .status(404)
          .type('html')
          .send(
            renderUnavailable(
              'Certificate Currently Unavailable',
              'Neither an active verification link nor an uploaded certificate file is currently available for this credential.'
            )
          );
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.redirect(302, resolved.destinationUrl);
    } catch {
      res
        .status(503)
        .type('html')
        .send(
          renderUnavailable(
            'Certificate Currently Unavailable',
            'Unable to open this certificate right now. Please try again later.'
          )
        );
    }
  });

  // Public Contact Form
  app.post('/api/contact', async (req, res) => {
    const { name, email, subject, message } = req.body ?? {};
    if (!isSafeString(name, 120) || name.trim().length < 2) {
      res.status(400).json({ error: 'Please provide your name (at least 2 characters).' });
      return;
    }
    if (!isSafeString(email, 180) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!isSafeString(message, 4000) || message.trim().length < 10) {
      res.status(400).json({ error: 'Please enter a message of at least 10 characters.' });
      return;
    }
    const cleanSubject = isSafeString(subject, 200) ? subject.trim() : 'Portfolio Inquiry';

    const inquiry = {
      id: crypto.randomUUID(),
      name: name.trim(),
      email: email.trim(),
      subject: cleanSubject || 'Portfolio Inquiry',
      message: message.trim(),
      createdAt: new Date().toISOString(),
      prototypeCaptured: repo.mode === 'prototype-local',
    };

    try {
      await repo.addContactInquiry(inquiry);
      const isPrototype = repo.mode === 'prototype-local';
      res.status(201).json({
        ok: true,
        prototypeMode: isPrototype,
        message: isPrototype
          ? 'Prototype Mode: Your inquiry was recorded in the local administrative inbox (email delivery is not connected).'
          : 'Your inquiry has been recorded in the administrative inbox.',
      });
    } catch (err) {
      handleRepositoryError(res, err, 'Failed to save contact inquiry.');
    }
  });

  // Public Akul AI Routes (no login required, rate-limited & grounded in public portfolio)
  app.get('/api/akul-ai/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(akulAi.getPublicHealth());
  });

  app.post('/api/akul-ai/chat', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cfg = getAkulAiConfig();
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').trim();
    const rate = checkAiRateLimit(clientIp, cfg.rateLimitPerMinute);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many requests to Akul AI. Please wait a moment before sending another message.',
      });
      return;
    }

    const globalRate = checkGlobalAiRateLimit(cfg.globalRateLimitPerHour);
    if (!globalRate.allowed) {
      res.setHeader('Retry-After', String(globalRate.retryAfterSeconds));
      res.status(503).json({
        error: 'Akul AI has reached its temporary hourly capacity. Please try again later.',
      });
      return;
    }

    try {
      const responsePayload = await akulAi.chat(req.body, repo);
      res.json(responsePayload);
    } catch (err) {
      if (err instanceof AkulAiInputError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      if (err instanceof AkulAiServiceUnavailableError) {
        if (err.retryAfterSeconds) {
          res.setHeader('Retry-After', String(err.retryAfterSeconds));
        }
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('[akul-ai-error]', err instanceof Error ? err.message : 'Unknown error');
      res.status(503).json({
        error: 'Akul AI is temporarily unavailable. Please try again shortly.',
      });
    }
  });

  // Admin Auth Routes
  app.get('/api/auth/status', async (req, res) => {
    const authMode =
      repo.mode === 'supabase' && !getEnvAdminPasscode() ? 'env' : getAuthMode();
    const token = extractBearerToken(req);
    const authenticated = Boolean(token && (await verifySessionToken(token)));
    res.json({
      authMode,
      authenticated,
      persistenceMode: getPersistenceMode(),
    });
  });

  app.post('/api/auth/claim', (req, res) => {
    if (repo.mode === 'supabase' && !getEnvAdminPasscode()) {
      res.status(503).json({
        error: 'ADMIN_PASSCODE must be configured in the server environment when Supabase persistence is active.',
      });
      return;
    }
    if (getAuthMode() !== 'unclaimed') {
      res.status(409).json({ error: 'Administrator credentials are already configured.' });
      return;
    }
    const { passcode } = req.body ?? {};
    if (!isSafeString(passcode, 128) || passcode.trim().length < 8) {
      res.status(400).json({ error: 'Choose an administrator passcode of at least 8 characters.' });
      return;
    }
    const db = readDatabase();
    if (db.adminCredentialHash) {
      res.status(409).json({ error: 'Administrator credentials are already claimed.' });
      return;
    }
    db.adminCredentialHash = hashPasscode(passcode.trim());
    writeDatabase(db);
    const token = issueSessionToken();
    res.status(201).json({ token, authMode: 'claimed' });
  });

  app.post('/api/auth/login', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    try {
      const rateLimit = await checkAuthRateLimit(clientIp);
      if (rateLimit.blocked) {
        res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
        res.status(429).json({
          error: 'Too many failed authentication attempts. Please try again later.',
        });
        return;
      }

      const { passcode } = req.body ?? {};
      if (!isSafeString(passcode, 128) || passcode.length === 0) {
        res.status(400).json({ error: 'Passcode is required.' });
        return;
      }

      const check = verifyAdminPasscode(passcode);
      if (!check.valid) {
        if (check.statusCode === 401) {
          const failure = await recordFailedAuthAttempt(clientIp);
          if (failure.locked) {
            res.setHeader('Retry-After', String(failure.retryAfterSeconds));
            res.status(429).json({
              error: 'Too many failed authentication attempts. Please try again later.',
            });
            return;
          }
        }
        res.status(check.statusCode ?? 401).json({
          error: check.errorMessage ?? 'Invalid credentials.',
        });
        return;
      }

      const sec = await getAdminSecurityState();
      if (sec.totpEnabled) {
        if (!isTotpEncryptionConfigured() || !sec.totpSecretEnc) {
          res.status(503).json({
            error: 'Two-factor authentication is enabled but server encryption is not configured.',
          });
          return;
        }
        const challengeToken = issueTwoFactorChallengeToken();
        res.json({
          requiresTwoFactor: true,
          challengeToken,
          authMode: check.authMode,
        });
        return;
      }

      await resetAuthRateLimit(clientIp);
      res.json({ token: issueSessionToken(), authMode: check.authMode });
    } catch (err) {
      handleRepositoryError(res, err, 'Authentication service unavailable.');
    }
  });

  app.post('/api/auth/2fa/verify', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    try {
      const rateLimit = await checkAuthRateLimit(clientIp);
      if (rateLimit.blocked) {
        res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
        res.status(429).json({
          error: 'Too many failed authentication attempts. Please try again later.',
        });
        return;
      }

      const { challengeToken, code, isRecoveryCode } = req.body ?? {};
      if (!isSafeString(challengeToken, 2000) || !isSafeString(code, 64)) {
        res.status(400).json({ error: 'Verification code and challenge token are required.' });
        return;
      }

      const challenge = verifyTwoFactorChallengeToken(challengeToken);
      if (!challenge) {
        res.status(401).json({ error: 'Verification session expired. Please sign in again.' });
        return;
      }

      const sec = await getAdminSecurityState();
      if (!sec.totpEnabled || !sec.totpSecretEnc) {
        res.status(400).json({ error: 'Two-factor authentication is not active.' });
        return;
      }

      if (!isTotpEncryptionConfigured()) {
        res.status(503).json({
          error: 'Two-factor authentication is enabled but server encryption is not configured.',
        });
        return;
      }

      let verified = false;
      let nextHashes = sec.recoveryCodeHashes;

      if (Boolean(isRecoveryCode)) {
        const consumed = consumeRecoveryCode(code, sec.recoveryCodeHashes);
        verified = consumed.valid;
        nextHashes = consumed.remainingHashes;
      } else {
        const secret = decryptTotpSecret(sec.totpSecretEnc);
        verified = verifyTotpCode(secret, code);
      }

      if (!verified) {
        const failure = await recordFailedAuthAttempt(clientIp);
        if (failure.locked) {
          res.setHeader('Retry-After', String(failure.retryAfterSeconds));
          res.status(429).json({
            error: 'Too many failed authentication attempts. Please try again later.',
          });
          return;
        }
        res.status(401).json({ error: 'Invalid verification code.' });
        return;
      }

      await saveAdminSecurityState({
        ...sec,
        recoveryCodeHashes: nextHashes,
        failedAttempts: 0,
        lockedUntil: null,
        revokedJtis: [...sec.revokedJtis, { jti: challenge.jti, exp: challenge.exp }],
      });
      await resetAuthRateLimit(clientIp);

      res.json({
        token: issueSessionToken(),
        authMode: getAuthMode(),
        recoveryCodesRemaining: nextHashes.length,
      });
    } catch (err) {
      handleRepositoryError(res, err, 'Two-factor verification failed.');
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      await revokeSessionToken(token);
    }
    res.json({ ok: true });
  });

  // Protected 2FA Management Routes
  app.get('/api/admin/2fa/status', requireAdmin, async (_req, res) => {
    try {
      const sec = await getAdminSecurityState();
      res.json({
        enabled: sec.totpEnabled,
        encryptionConfigured: isTotpEncryptionConfigured(),
        recoveryCodesRemaining: sec.recoveryCodeHashes.length,
      });
    } catch (err) {
      handleRepositoryError(res, err, 'Failed to load two-factor status.');
    }
  });

  app.post('/api/admin/2fa/setup', requireAdmin, async (_req, res) => {
    try {
      if (!isTotpEncryptionConfigured()) {
        res.status(503).json({
          error: 'TOTP_ENCRYPTION_KEY must be configured on the server before enabling 2FA.',
        });
        return;
      }
      const sec = await getAdminSecurityState();
      if (sec.totpEnabled) {
        res.status(409).json({
          error: 'Two-factor authentication is already enabled. Disable it first to re-enroll.',
        });
        return;
      }
      const secret = generateTotpSecret();
      const otpauthUri = buildOtpAuthUri(secret);
      const qrCodeDataUrl = await generateQrCodeDataUrl(otpauthUri);
      const setupToken = issueTwoFactorSetupToken(secret);
      res.json({
        qrCodeDataUrl,
        manualEntryKey: secret,
        setupToken,
      });
    } catch (err) {
      handleRepositoryError(res, err, 'Failed to initialize two-factor setup.');
    }
  });

  app.post('/api/admin/2fa/activate', requireAdmin, async (req, res) => {
    try {
      if (!isTotpEncryptionConfigured()) {
        res.status(503).json({
          error: 'TOTP_ENCRYPTION_KEY must be configured on the server.',
        });
        return;
      }
      const { setupToken, code } = req.body ?? {};
      if (!isSafeString(setupToken, 2000) || !isSafeString(code, 32)) {
        res.status(400).json({ error: 'Setup token and 6-digit authenticator code are required.' });
        return;
      }
      const setup = verifyTwoFactorSetupToken(setupToken);
      if (!setup || !setup.setupSecret) {
        res.status(400).json({ error: 'Setup session expired. Please generate a new QR code.' });
        return;
      }
      if (!verifyTotpCode(setup.setupSecret, code)) {
        res.status(400).json({ error: 'Invalid 6-digit authenticator code.' });
        return;
      }

      const encryptedSecret = encryptTotpSecret(setup.setupSecret);
      const recoveryCodes = generateRecoveryCodes(8);
      const recoveryCodeHashes = recoveryCodes.map(hashRecoveryCode);

      const sec = await getAdminSecurityState();
      if (sec.totpEnabled) {
        res.status(409).json({
          error: 'Two-factor authentication is already enabled. Disable it first to re-enroll.',
        });
        return;
      }
      await saveAdminSecurityState({
        ...sec,
        totpEnabled: true,
        totpSecretEnc: encryptedSecret,
        recoveryCodeHashes,
      });

      res.json({
        ok: true,
        recoveryCodes,
      });
    } catch (err) {
      handleRepositoryError(res, err, 'Failed to activate two-factor authentication.');
    }
  });

  app.post('/api/admin/2fa/recovery-codes/regenerate', requireAdmin, async (req, res) => {
    try {
      const { currentPasscode, code } = req.body ?? {};
      if (!isSafeString(currentPasscode, 128) || !isSafeString(code, 32)) {
        res.status(400).json({ error: 'Current passcode and 6-digit TOTP code are required.' });
        return;
      }
      const passCheck = verifyAdminPasscode(currentPasscode);
      if (!passCheck.valid) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }

      const sec = await getAdminSecurityState();
      if (!sec.totpEnabled || !sec.totpSecretEnc) {
        res.status(400).json({ error: 'Two-factor authentication is not enabled.' });
        return;
      }
      const secret = decryptTotpSecret(sec.totpSecretEnc);
      if (!verifyTotpCode(secret, code)) {
        res.status(401).json({ error: 'Invalid authenticator code.' });
        return;
      }

      const recoveryCodes = generateRecoveryCodes(8);
      const recoveryCodeHashes = recoveryCodes.map(hashRecoveryCode);
      await saveAdminSecurityState({
        ...sec,
        recoveryCodeHashes,
      });

      res.json({
        ok: true,
        recoveryCodes,
      });
    } catch (err) {
      handleRepositoryError(res, err, 'Failed to regenerate recovery codes.');
    }
  });

  app.post('/api/admin/2fa/disable', requireAdmin, async (req, res) => {
    try {
      const { currentPasscode, code, isRecoveryCode } = req.body ?? {};
      if (!isSafeString(currentPasscode, 128) || !isSafeString(code, 64)) {
        res.status(400).json({ error: 'Current passcode and verification code are required.' });
        return;
      }
      const passCheck = verifyAdminPasscode(currentPasscode);
      if (!passCheck.valid) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }

      const sec = await getAdminSecurityState();
      if (!sec.totpEnabled || !sec.totpSecretEnc) {
        res.status(400).json({ error: 'Two-factor authentication is not enabled.' });
        return;
      }

      let verified = false;
      if (Boolean(isRecoveryCode)) {
        verified = consumeRecoveryCode(code, sec.recoveryCodeHashes).valid;
      } else {
        const secret = decryptTotpSecret(sec.totpSecretEnc);
        verified = verifyTotpCode(secret, code);
      }

      if (!verified) {
        res.status(401).json({ error: 'Invalid verification code.' });
        return;
      }

      await saveAdminSecurityState({
        ...sec,
        totpEnabled: false,
        totpSecretEnc: null,
        recoveryCodeHashes: [],
      });

      res.json({ ok: true });
    } catch (err) {
      handleRepositoryError(res, err, 'Failed to disable two-factor authentication.');
    }
  });

  // Protected Admin Portfolio Routes
  app.get('/api/admin/portfolio', requireAdmin, async (_req, res) => {
    try {
      const { portfolio, inquiries } = await repo.getAdminPortfolio();
      res.json({
        ...portfolio,
        inquiries,
        persistenceMode: getPersistenceMode(),
      });
    } catch (err) {
      handleRepositoryError(res, err, 'Failed to load admin portfolio.');
    }
  });

  app.put('/api/admin/portfolio/:section', requireAdmin, async (req, res) => {
    const section = req.params.section as keyof PortfolioState;
    if (!VALID_SECTIONS.includes(section)) {
      res.status(400).json({ error: 'Invalid portfolio section.' });
      return;
    }
    const payload = req.body;
    if (payload === undefined || payload === null || typeof payload !== 'object') {
      res.status(400).json({ error: 'Invalid section payload.' });
      return;
    }

    let sanitizedPayload: unknown = payload;

    if (section === 'projects') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Projects payload must be a list.' });
        return;
      }

      const seenSlugs = new Set<string>();
      const cleanedProjects: ProjectItem[] = [];
      let featuredCount = 0;

      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each project entry must be an object.' });
          return;
        }

        const title = typeof item.title === 'string' ? item.title.trim() : '';
        const slugRaw = typeof item.slug === 'string' ? item.slug.trim() : '';
        const slug = slugRaw
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/(^-|-$)/g, '');
        const id = toStableUuid(item.id, 'projects');
        const shortDescription =
          typeof item.shortDescription === 'string' ? item.shortDescription.trim() : '';
        const detailedDescription =
          typeof item.detailedDescription === 'string' ? item.detailedDescription.trim() : '';
        const coverImageUrl =
          typeof item.coverImageUrl === 'string' ? item.coverImageUrl.trim() : '';
        const githubUrl = typeof item.githubUrl === 'string' ? item.githubUrl.trim() : '';
        const liveDemoUrl = typeof item.liveDemoUrl === 'string' ? item.liveDemoUrl.trim() : '';
        const category = item.category as ProjectCategory;
        const status = item.status as ContentStatus;
        const featured = Boolean(item.featured);
        const isPlaceholder = Boolean(item.isPlaceholder);

        if (!title || title.length > 160) {
          res.status(400).json({ error: 'Each project title must be between 1 and 160 characters.' });
          return;
        }
        if (!slug || slug.length > 140) {
          res.status(400).json({ error: `Project "${title}" requires a valid URL slug.` });
          return;
        }
        if (seenSlugs.has(slug)) {
          res.status(400).json({ error: `Duplicate project URL slug "${slug}". Each project slug must be unique.` });
          return;
        }
        seenSlugs.add(slug);

        if (!VALID_PROJECT_CATEGORIES.includes(category)) {
          res.status(400).json({ error: `Project "${title}" has an invalid category.` });
          return;
        }
        if (!VALID_CONTENT_STATUSES.includes(status)) {
          res.status(400).json({ error: `Project "${title}" has an invalid publication status.` });
          return;
        }
        if (shortDescription.length > 600) {
          res.status(400).json({ error: `Short description for "${title}" must be 600 characters or fewer.` });
          return;
        }
        if (detailedDescription.length > 12000) {
          res.status(400).json({ error: `Detailed description for "${title}" exceeds 12,000 characters.` });
          return;
        }
        if (coverImageUrl.length > 1000 || !isSafeMediaUrl(coverImageUrl)) {
          res.status(400).json({ error: `Cover image URL for "${title}" is invalid.` });
          return;
        }
        if (githubUrl.length > 500 || (githubUrl && !isSafeExternalUrl(githubUrl))) {
          res.status(400).json({
            error: `GitHub Repository URL for "${title}" must be a valid http:// or https:// URL.`,
          });
          return;
        }
        if (liveDemoUrl.length > 500 || (liveDemoUrl && !isSafeExternalUrl(liveDemoUrl))) {
          res.status(400).json({
            error: `Live Demo URL for "${title}" must be a valid http:// or https:// URL.`,
          });
          return;
        }

        if (featured && category === 'Android Development') {
          res.status(400).json({
            error: `Project "${title}" belongs to Android Development (Android Lab) and cannot be featured on the Projects page.`,
          });
          return;
        }
        if (featured && (status === 'draft' || status === 'archived')) {
          res.status(400).json({
            error: `Project "${title}" must be published before it can be featured in Featured Entries.`,
          });
          return;
        }

        if (featured) {
          featuredCount += 1;
        }

        const screenshots = Array.isArray(item.screenshots)
          ? item.screenshots
              .filter((s): s is string => typeof s === 'string' && s.trim().length <= 1000 && isSafeMediaUrl(s))
              .map((s) => s.trim())
          : [];
        const techStack = Array.isArray(item.techStack)
          ? item.techStack
              .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
              .map((t) => t.trim().slice(0, 60))
          : [];
        const keyFeatures = Array.isArray(item.keyFeatures)
          ? item.keyFeatures
              .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
              .map((f) => f.trim().slice(0, 500))
          : [];
        const developmentChallenges = Array.isArray(item.developmentChallenges)
          ? item.developmentChallenges
              .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
              .map((c) => c.trim().slice(0, 500))
          : [];

        const nowIso = new Date().toISOString();
        cleanedProjects.push({
          id,
          slug,
          title,
          shortDescription,
          detailedDescription,
          coverImageUrl,
          screenshots,
          techStack,
          category,
          keyFeatures,
          developmentChallenges,
          githubUrl,
          liveDemoUrl,
          status,
          featured,
          isPlaceholder,
          createdAt: typeof item.createdAt === 'string' && item.createdAt ? item.createdAt : nowIso,
          updatedAt: typeof item.updatedAt === 'string' && item.updatedAt ? item.updatedAt : nowIso,
        });
      }

      if (featuredCount > 2) {
        res.status(400).json({
          error: 'A maximum of 2 projects can be featured at any given time. Deselect one before featuring another.',
        });
        return;
      }

      sanitizedPayload = cleanedProjects;
    }

    if (section === 'androidApps') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Android applications payload must be a list.' });
        return;
      }

      const seenSlugs = new Set<string>();
      const cleanedApps: AndroidAppItem[] = [];

      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each Android application entry must be an object.' });
          return;
        }

        const name = typeof item.name === 'string' ? item.name.trim() : '';
        const slugRaw = typeof item.slug === 'string' ? item.slug.trim() : '';
        const slug = slugRaw
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/(^-|-$)/g, '');
        const id = toStableUuid(item.id, 'androidApps');
        const iconUrl = typeof item.iconUrl === 'string' ? item.iconUrl.trim() : '';
        const shortIntroduction =
          typeof item.shortIntroduction === 'string' ? item.shortIntroduction.trim() : '';
        const detailedDescription =
          typeof item.detailedDescription === 'string' ? item.detailedDescription.trim() : '';
        const architectureInfo =
          typeof item.architectureInfo === 'string' ? item.architectureInfo.trim() : '';
        const aiCapabilities =
          typeof item.aiCapabilities === 'string' ? item.aiCapabilities.trim() : '';
        const developmentStory =
          typeof item.developmentStory === 'string' ? item.developmentStory.trim() : '';
        const githubUrl = typeof item.githubUrl === 'string' ? item.githubUrl.trim() : '';
        const apkDownloadUrl =
          typeof item.apkDownloadUrl === 'string' ? item.apkDownloadUrl.trim() : '';
        const demoVideoUrl =
          typeof item.demoVideoUrl === 'string' ? item.demoVideoUrl.trim() : '';
        const status = item.status as ContentStatus;
        const isPlaceholder = Boolean(item.isPlaceholder);

        if (!name || name.length > 160) {
          res.status(400).json({ error: 'Each Android application name must be between 1 and 160 characters.' });
          return;
        }
        if (!slug || slug.length > 140) {
          res.status(400).json({ error: `Android application "${name}" requires a valid URL slug.` });
          return;
        }
        if (seenSlugs.has(slug)) {
          res.status(400).json({ error: `Duplicate Android application URL slug "${slug}".` });
          return;
        }
        seenSlugs.add(slug);

        if (!VALID_CONTENT_STATUSES.includes(status)) {
          res.status(400).json({ error: `Android application "${name}" has an invalid publication status.` });
          return;
        }
        if (shortIntroduction.length > 600) {
          res.status(400).json({ error: `Short introduction for "${name}" must be 600 characters or fewer.` });
          return;
        }
        if (detailedDescription.length > 12000) {
          res.status(400).json({ error: `Detailed description for "${name}" exceeds 12,000 characters.` });
          return;
        }
        if (architectureInfo.length > 2000 || aiCapabilities.length > 2000 || developmentStory.length > 8000) {
          res.status(400).json({ error: `Technical narrative fields for "${name}" exceed maximum length.` });
          return;
        }
        if (iconUrl.length > 1000 || !isSafeMediaUrl(iconUrl)) {
          res.status(400).json({ error: `Icon URL for "${name}" is invalid.` });
          return;
        }
        if (githubUrl.length > 500 || (githubUrl && !isSafeExternalUrl(githubUrl))) {
          res.status(400).json({
            error: `GitHub Repository URL for "${name}" must be a valid http:// or https:// URL.`,
          });
          return;
        }
        if (apkDownloadUrl.length > 1000 || (apkDownloadUrl && !isSafeMediaUrl(apkDownloadUrl))) {
          res.status(400).json({
            error: `APK Download URL for "${name}" must be a valid http(s):// URL or safe relative path.`,
          });
          return;
        }
        if (demoVideoUrl.length > 500 || (demoVideoUrl && !isSafeExternalUrl(demoVideoUrl))) {
          res.status(400).json({
            error: `Demo Video URL for "${name}" must be a valid http:// or https:// URL.`,
          });
          return;
        }

        const screenshots = Array.isArray(item.screenshots)
          ? item.screenshots
              .filter((s): s is string => typeof s === 'string' && s.trim().length <= 1000 && isSafeMediaUrl(s))
              .map((s) => s.trim())
          : [];
        const coreFeatures = Array.isArray(item.coreFeatures)
          ? item.coreFeatures
              .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
              .map((f) => f.trim().slice(0, 500))
          : [];
        const kotlinAndAndroidTech = Array.isArray(item.kotlinAndAndroidTech)
          ? item.kotlinAndAndroidTech
              .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
              .map((t) => t.trim().slice(0, 60))
          : [];

        const eligiblePublic = status === 'published' || status === 'placeholder';
        const featured = Boolean(item.featured) && eligiblePublic;
        const nowIso = new Date().toISOString();

        cleanedApps.push({
          id,
          slug,
          name,
          iconUrl,
          shortIntroduction,
          detailedDescription,
          screenshots,
          coreFeatures,
          kotlinAndAndroidTech,
          architectureInfo,
          aiCapabilities,
          developmentStory,
          githubUrl,
          apkDownloadUrl,
          demoVideoUrl,
          status,
          featured,
          isPlaceholder,
          createdAt: typeof item.createdAt === 'string' && item.createdAt ? item.createdAt : nowIso,
          updatedAt: typeof item.updatedAt === 'string' && item.updatedAt ? item.updatedAt : nowIso,
        });
      }

      sanitizedPayload = cleanedApps;
    }

    if (section === 'skills') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Technology stack payload must be a list.' });
        return;
      }
      const seen = new Set<string>();
      const cleanedSkills = [];
      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each technology entry must be an object.' });
          return;
        }
        const name = typeof item.name === 'string' ? item.name.trim() : '';
        const group = typeof item.group === 'string' ? item.group.trim() : '';
        const iconKey = typeof item.iconKey === 'string' && item.iconKey.trim() ? item.iconKey.trim().slice(0, 40) : 'code';
        const levelLabel = typeof item.levelLabel === 'string' ? item.levelLabel.trim() : '';
        const description = typeof item.description === 'string' ? item.description.trim() : '';
        const id = toStableUuid(item.id, 'skills');
        if (!name || name.length > 80) {
          res.status(400).json({ error: 'Each technology name must be between 1 and 80 characters.' });
          return;
        }
        if (!group || group.length > 80) {
          res.status(400).json({ error: 'Each technology must belong to a valid category.' });
          return;
        }
        if (levelLabel.length > 50) {
          res.status(400).json({ error: `Knowledge level for "${name}" must be 50 characters or fewer.` });
          return;
        }
        if (description.length > 200) {
          res.status(400).json({ error: `Description for "${name}" must be 200 characters or fewer.` });
          return;
        }
        const dedupeKey = `${name.toLowerCase()}::${group.toLowerCase()}`;
        if (seen.has(dedupeKey)) {
          res.status(400).json({ error: `Duplicate technology "${name}" in category "${group}".` });
          return;
        }
        seen.add(dedupeKey);
        cleanedSkills.push({
          id,
          name,
          group,
          iconKey,
          levelLabel,
          description,
          orderIndex: typeof item.orderIndex === 'number' && Number.isFinite(item.orderIndex) ? item.orderIndex : i + 1,
          published: typeof item.published === 'boolean' ? item.published : true,
        });
      }
      sanitizedPayload = cleanedSkills;
    }

    if (section === 'learningInterests') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Learning interests payload must be a list.' });
        return;
      }
      const seenTitles = new Set<string>();
      const cleanedInterests = [];
      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each learning interest must be an object.' });
          return;
        }
        const title = typeof item.title === 'string' ? item.title.trim() : '';
        const description = typeof item.description === 'string' ? item.description.trim() : '';
        const id = toStableUuid(item.id, 'learningInterests');
        if (!title || title.length > 120) {
          res.status(400).json({ error: 'Each learning topic title must be between 1 and 120 characters.' });
          return;
        }
        if (description.length > 260) {
          res.status(400).json({ error: `Description for "${title}" must be 260 characters or fewer.` });
          return;
        }
        const key = title.toLowerCase();
        if (seenTitles.has(key)) {
          res.status(400).json({ error: `Duplicate learning topic "${title}".` });
          return;
        }
        seenTitles.add(key);
        cleanedInterests.push({
          id,
          title,
          description,
          orderIndex: typeof item.orderIndex === 'number' && Number.isFinite(item.orderIndex) ? item.orderIndex : i + 1,
          published: typeof item.published === 'boolean' ? item.published : true,
        });
      }
      sanitizedPayload = cleanedInterests;
    }

    if (section === 'achievements') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Achievements payload must be a list.' });
        return;
      }
      const cleanedAchievements: AchievementItem[] = [];
      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each achievement entry must be an object.' });
          return;
        }
        const id = toStableUuid(item.id, 'achievements');
        const title = typeof item.title === 'string' ? item.title.trim() : '';
        const category = item.category as AchievementItem['category'];
        const dateLabel = typeof item.dateLabel === 'string' ? item.dateLabel.trim() : '';
        const issuerOrContext =
          typeof item.issuerOrContext === 'string' ? item.issuerOrContext.trim() : '';
        const description = typeof item.description === 'string' ? item.description.trim() : '';
        const externalUrl = typeof item.externalUrl === 'string' ? item.externalUrl.trim() : '';
        const mediaUrl = typeof item.mediaUrl === 'string' ? item.mediaUrl.trim() : '';
        const status = item.status as ContentStatus;

        if (!title || title.length > 180) {
          res.status(400).json({ error: 'Each achievement title must be between 1 and 180 characters.' });
          return;
        }
        if (!VALID_ACHIEVEMENT_CATEGORIES.includes(category)) {
          res.status(400).json({ error: `Achievement "${title}" has an invalid category.` });
          return;
        }
        if (!VALID_CONTENT_STATUSES.includes(status)) {
          res.status(400).json({ error: `Achievement "${title}" has an invalid status.` });
          return;
        }
        if (dateLabel.length > 80) {
          res.status(400).json({ error: `Date/year label for "${title}" must be 80 characters or fewer.` });
          return;
        }
        if (issuerOrContext.length > 240) {
          res.status(400).json({ error: `Organisation/event for "${title}" must be 240 characters or fewer.` });
          return;
        }
        if (description.length > 2000) {
          res.status(400).json({ error: `Description for "${title}" must be 2,000 characters or fewer.` });
          return;
        }
        if (externalUrl.length > 500 || (externalUrl && !isSafeExternalUrl(externalUrl))) {
          res.status(400).json({
            error: `External link for "${title}" must be a valid http:// or https:// URL.`,
          });
          return;
        }
        if (mediaUrl.length > 1000 || !isSafeMediaUrl(mediaUrl)) {
          res.status(400).json({ error: `Supporting file URL for "${title}" is invalid.` });
          return;
        }

        cleanedAchievements.push({
          id,
          title,
          category,
          dateLabel,
          issuerOrContext,
          description,
          externalUrl,
          mediaUrl,
          featured: typeof item.featured === 'boolean' ? item.featured : i === 0,
          isVerifiedInitial: Boolean(item.isVerifiedInitial),
          status,
          orderIndex:
            typeof item.orderIndex === 'number' && Number.isFinite(item.orderIndex)
              ? item.orderIndex
              : i + 1,
        });
      }
      sanitizedPayload = cleanedAchievements;
    }

    if (section === 'certifications') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Certifications payload must be a list.' });
        return;
      }
      let existingCertsMap = new Map<string, CertificationItem>();
      try {
        const currentAdmin = await repo.getAdminPortfolio();
        existingCertsMap = new Map(
          (currentAdmin.portfolio.certifications ?? []).map((c) => [c.id, c])
        );
      } catch {
        // Proceed without prior state if unavailable
      }

      const VALID_PREVIEW_STATUSES: CertificatePreviewStatus[] = [
        'none',
        'link_image',
        'pdf_preview',
        'link_unverified',
        'preview_failed',
      ];
      const cleanedCertifications: CertificationItem[] = [];
      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each certification entry must be an object.' });
          return;
        }
        const id = toStableUuid(item.id, 'certifications');
        const name = typeof item.name === 'string' ? item.name.trim() : '';
        const issuingOrganization =
          typeof item.issuingOrganization === 'string' ? item.issuingOrganization.trim() : '';
        const issueDate = typeof item.issueDate === 'string' ? item.issueDate.trim() : '';
        const credentialId = typeof item.credentialId === 'string' ? item.credentialId.trim() : '';
        const verificationUrl =
          typeof item.verificationUrl === 'string' ? item.verificationUrl.trim() : '';
        const certificateImageUrl =
          typeof item.certificateImageUrl === 'string' ? item.certificateImageUrl.trim() : '';
        const status = item.status as ContentStatus;

        if (!name || name.length > 200) {
          res.status(400).json({ error: 'Each certification title must be between 1 and 200 characters.' });
          return;
        }
        if (!issuingOrganization || issuingOrganization.length > 160) {
          res.status(400).json({
            error: `Issuing organisation for "${name}" must be between 1 and 160 characters.`,
          });
          return;
        }
        if (!VALID_CONTENT_STATUSES.includes(status)) {
          res.status(400).json({ error: `Certification "${name}" has an invalid publication status.` });
          return;
        }
        if (issueDate.length > 80) {
          res.status(400).json({ error: `Issue date for "${name}" must be 80 characters or fewer.` });
          return;
        }
        if (credentialId.length > 140) {
          res.status(400).json({ error: `Credential ID for "${name}" must be 140 characters or fewer.` });
          return;
        }
        if (verificationUrl.length > 1000 || (verificationUrl && !isSafeExternalUrl(verificationUrl))) {
          res.status(400).json({
            error: `Verification URL for "${name}" must be a valid http:// or https:// URL.`,
          });
          return;
        }
        if (certificateImageUrl.length > 1000 || !isSafeMediaUrl(certificateImageUrl)) {
          res.status(400).json({ error: `Certificate media URL for "${name}" is invalid.` });
          return;
        }

        const prev = existingCertsMap.get(id);
        let resolvedImageUrl =
          typeof item.resolvedImageUrl === 'string' && isSafeMediaUrl(item.resolvedImageUrl.trim())
            ? item.resolvedImageUrl.trim()
            : prev?.resolvedImageUrl ?? '';
        let pdfPreviewUrl =
          typeof item.pdfPreviewUrl === 'string' && isSafeMediaUrl(item.pdfPreviewUrl.trim())
            ? item.pdfPreviewUrl.trim()
            : prev?.pdfPreviewUrl ?? '';
        let previewStatus: CertificatePreviewStatus = VALID_PREVIEW_STATUSES.includes(
          item.previewStatus as CertificatePreviewStatus
        )
          ? (item.previewStatus as CertificatePreviewStatus)
          : prev?.previewStatus ?? 'none';
        let previewCheckedAt =
          typeof item.previewCheckedAt === 'string' ? item.previewCheckedAt : prev?.previewCheckedAt;

        const verifyUrlChanged = (prev?.verificationUrl ?? '').trim() !== verificationUrl;
        const fileUrlChanged = (prev?.certificateImageUrl ?? '').trim() !== certificateImageUrl;
        const needsResolution =
          verifyUrlChanged ||
          fileUrlChanged ||
          ((Boolean(verificationUrl) || Boolean(certificateImageUrl)) && previewStatus === 'none');

        if (needsResolution && (verificationUrl || certificateImageUrl)) {
          const resolved = await resolveCertificationPreview(
            {
              verificationUrl,
              certificateImageUrl,
              pdfPreviewUrl,
              resolvedImageUrl,
              previewStatus,
            },
            storageService,
            { previousCertificateFileUrl: prev?.certificateImageUrl }
          );
          resolvedImageUrl = resolved.resolvedImageUrl;
          pdfPreviewUrl = resolved.pdfPreviewUrl;
          previewStatus = resolved.previewStatus;
          previewCheckedAt = resolved.previewCheckedAt;
        } else if (!verificationUrl && !certificateImageUrl) {
          resolvedImageUrl = '';
          pdfPreviewUrl = '';
          previewStatus = 'none';
        }

        cleanedCertifications.push({
          id,
          name,
          issuingOrganization,
          issueDate,
          credentialId,
          verificationUrl,
          certificateImageUrl,
          resolvedImageUrl,
          pdfPreviewUrl,
          previewStatus,
          previewCheckedAt,
          featured: typeof item.featured === 'boolean' ? item.featured : true,
          orderIndex:
            typeof item.orderIndex === 'number' && Number.isFinite(item.orderIndex)
              ? item.orderIndex
              : i + 1,
          status,
        });
      }
      sanitizedPayload = cleanedCertifications;
    }

    if (section === 'profile') {
      const item = payload as Record<string, unknown>;
      const displayName = typeof item.displayName === 'string' ? item.displayName.trim() : '';
      const primaryTagline = typeof item.primaryTagline === 'string' ? item.primaryTagline.trim() : '';
      const supportingTagline = typeof item.supportingTagline === 'string' ? item.supportingTagline.trim() : '';
      const roleLabel = typeof item.roleLabel === 'string' ? item.roleLabel.trim() : '';
      const shortIntroduction = typeof item.shortIntroduction === 'string' ? item.shortIntroduction.trim() : '';
      const location = typeof item.location === 'string' ? item.location.trim() : '';
      const profilePhotoUrl = typeof item.profilePhotoUrl === 'string' ? item.profilePhotoUrl.trim() : '';
      const profilePhotoAlt = typeof item.profilePhotoAlt === 'string' ? item.profilePhotoAlt.trim() : '';

      if (!displayName || displayName.length > 120) {
        res.status(400).json({ error: 'Display name must be between 1 and 120 characters.' });
        return;
      }
      if (!primaryTagline || primaryTagline.length > 200) {
        res.status(400).json({ error: 'Primary tagline must be between 1 and 200 characters.' });
        return;
      }
      if (!supportingTagline || supportingTagline.length > 240) {
        res.status(400).json({ error: 'Supporting tagline must be between 1 and 240 characters.' });
        return;
      }
      if (roleLabel.length > 120 || shortIntroduction.length > 1000 || location.length > 160 || profilePhotoAlt.length > 240) {
        res.status(400).json({ error: 'One or more profile fields exceed maximum allowed length.' });
        return;
      }
      if (profilePhotoUrl.length > 1000 || !isSafeMediaUrl(profilePhotoUrl)) {
        res.status(400).json({ error: 'Profile photo URL is invalid.' });
        return;
      }

      const rawBio = (item.biography && typeof item.biography === 'object'
        ? item.biography
        : {}) as Record<string, unknown>;
      const journeyStages = Array.isArray(rawBio.journeyStages)
        ? rawBio.journeyStages
            .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
            .map((s, idx) => ({
              id: typeof s.id === 'string' && s.id.trim() ? s.id.trim().slice(0, 80) : `stage-${idx + 1}`,
              stageLabel: typeof s.stageLabel === 'string' ? s.stageLabel.trim().slice(0, 80) : '',
              title: typeof s.title === 'string' ? s.title.trim().slice(0, 160) : '',
              description: typeof s.description === 'string' ? s.description.trim().slice(0, 2000) : '',
            }))
        : [];

      const cleanedProfile: ProfileData = {
        displayName,
        primaryTagline,
        supportingTagline,
        roleLabel,
        shortIntroduction,
        biography: {
          homeIntroduction: typeof rawBio.homeIntroduction === 'string' ? rawBio.homeIntroduction.trim().slice(0, 4000) : '',
          introduction: typeof rawBio.introduction === 'string' ? rawBio.introduction.trim().slice(0, 4000) : '',
          academicBackground: typeof rawBio.academicBackground === 'string' ? rawBio.academicBackground.trim().slice(0, 4000) : '',
          technologyInterests: typeof rawBio.technologyInterests === 'string' ? rawBio.technologyInterests.trim().slice(0, 4000) : '',
          developmentJourney: typeof rawBio.developmentJourney === 'string' ? rawBio.developmentJourney.trim().slice(0, 4000) : '',
          journeyStages,
          problemSolvingMindset: typeof rawBio.problemSolvingMindset === 'string' ? rawBio.problemSolvingMindset.trim().slice(0, 4000) : '',
          currentLearningGoals: typeof rawBio.currentLearningGoals === 'string' ? rawBio.currentLearningGoals.trim().slice(0, 4000) : '',
          futureAmbitions: typeof rawBio.futureAmbitions === 'string' ? rawBio.futureAmbitions.trim().slice(0, 4000) : '',
        },
        location,
        profilePhotoUrl,
        profilePhotoAlt,
        updatedAt: new Date().toISOString(),
      };
      sanitizedPayload = cleanedProfile;
    }

    if (section === 'hero') {
      const item = payload as Record<string, unknown>;
      const photoUrl = typeof item.photoUrl === 'string' ? item.photoUrl.trim() : '';
      const photoAlt = typeof item.photoAlt === 'string' ? item.photoAlt.trim() : '';
      const photoObjectPosition = item.photoObjectPosition as HeroConfig['photoObjectPosition'];
      const primaryCtaLabel = typeof item.primaryCtaLabel === 'string' ? item.primaryCtaLabel.trim() : '';
      const primaryCtaLink = typeof item.primaryCtaLink === 'string' ? item.primaryCtaLink.trim() : '';
      const secondaryCtaLabel = typeof item.secondaryCtaLabel === 'string' ? item.secondaryCtaLabel.trim() : '';
      const secondaryCtaLink = typeof item.secondaryCtaLink === 'string' ? item.secondaryCtaLink.trim() : '';

      if (photoUrl.length > 1000 || !isSafeMediaUrl(photoUrl)) {
        res.status(400).json({ error: 'Hero photo URL is invalid.' });
        return;
      }
      if (photoAlt.length > 240 || primaryCtaLabel.length > 80 || secondaryCtaLabel.length > 80) {
        res.status(400).json({ error: 'One or more hero text fields exceed maximum allowed length.' });
        return;
      }
      if (!isSafeMediaUrl(primaryCtaLink) || !isSafeMediaUrl(secondaryCtaLink)) {
        res.status(400).json({ error: 'Hero CTA link must be a safe relative path or http(s) URL.' });
        return;
      }

      const cleanedHero: HeroConfig = {
        photoUrl,
        photoAlt,
        photoObjectPosition: VALID_HERO_POSITIONS.includes(photoObjectPosition)
          ? photoObjectPosition
          : 'center top',
        primaryCtaLabel,
        primaryCtaLink: primaryCtaLink || '/projects',
        secondaryCtaLabel,
        secondaryCtaLink: secondaryCtaLink || '/about',
        showPortrait: typeof item.showPortrait === 'boolean' ? item.showPortrait : true,
        updatedAt: new Date().toISOString(),
      };
      sanitizedPayload = cleanedHero;
    }

    if (section === 'education') {
      if (!Array.isArray(payload)) {
        res.status(400).json({ error: 'Education payload must be a list.' });
        return;
      }
      const VALID_EDUCATION_LEVELS: EducationLevel[] = ['university', 'class12', 'class10'];
      const cleanedEducation: EducationItem[] = [];
      for (let i = 0; i < payload.length; i += 1) {
        const item = payload[i] as Record<string, unknown> | null;
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Each education entry must be an object.' });
          return;
        }
        const recordType: EducationLevel = VALID_EDUCATION_LEVELS.includes(
          item.recordType as EducationLevel
        )
          ? (item.recordType as EducationLevel)
          : 'university';
        const isBoardRecord = recordType === 'class10' || recordType === 'class12';
        const degree =
          typeof item.degree === 'string' && item.degree.trim()
            ? item.degree.trim()
            : recordType === 'class12'
              ? 'Class 12th (Senior Secondary)'
              : recordType === 'class10'
                ? 'Class 10th (Secondary)'
                : '';
        const branch =
          typeof item.branch === 'string' && item.branch.trim()
            ? item.branch.trim()
            : isBoardRecord
              ? 'Board Examination'
              : '';
        const institution = typeof item.institution === 'string' ? item.institution.trim() : '';
        const academicYear = typeof item.academicYear === 'string' ? item.academicYear.trim() : '';
        const cgpa = typeof item.cgpa === 'string' ? item.cgpa.trim() : '';
        const sgpa = typeof item.sgpa === 'string' ? item.sgpa.trim() : '';
        const notes = typeof item.notes === 'string' ? item.notes.trim() : '';
        const boardName = typeof item.boardName === 'string' ? item.boardName.trim() : '';
        const passingYear = typeof item.passingYear === 'string' ? item.passingYear.trim() : '';

        if (!degree || degree.length > 160) {
          res.status(400).json({ error: 'Each education degree must be between 1 and 160 characters.' });
          return;
        }
        if (!branch || branch.length > 160) {
          res.status(400).json({ error: 'Each education branch must be between 1 and 160 characters.' });
          return;
        }
        if (
          institution.length > 200 ||
          academicYear.length > 80 ||
          cgpa.length > 40 ||
          sgpa.length > 40 ||
          notes.length > 2000 ||
          boardName.length > 160 ||
          passingYear.length > 40
        ) {
          res.status(400).json({ error: `One or more fields for "${degree}" exceed maximum length.` });
          return;
        }

        let marksObtained: number | null = null;
        let maxMarks: number | null = null;
        let percentage: number | null = null;

        if (isBoardRecord) {
          if (!boardName) {
            res.status(400).json({ error: `Board name is required for "${degree}".` });
            return;
          }
          if (!institution) {
            res.status(400).json({ error: `School/institution name is required for "${degree}".` });
            return;
          }
          if (!passingYear) {
            res.status(400).json({ error: `Passing year is required for "${degree}".` });
            return;
          }
          const rawMarks = Number(item.marksObtained);
          const rawMax = Number(item.maxMarks);
          if (!Number.isFinite(rawMarks) || rawMarks < 0) {
            res.status(400).json({ error: `Marks obtained for "${degree}" must be 0 or greater.` });
            return;
          }
          if (!Number.isFinite(rawMax) || rawMax <= 0) {
            res.status(400).json({ error: `Maximum marks for "${degree}" must be greater than 0.` });
            return;
          }
          if (rawMarks > rawMax) {
            res.status(400).json({ error: `Marks obtained cannot exceed maximum marks for "${degree}".` });
            return;
          }
          marksObtained = Number(rawMarks.toFixed(2));
          maxMarks = Number(rawMax.toFixed(2));
          percentage = Number(((marksObtained / maxMarks) * 100).toFixed(2));
        }

        cleanedEducation.push({
          id: toStableUuid(item.id, 'education'),
          degree,
          branch,
          institution,
          academicYear: academicYear || passingYear,
          cgpa,
          sgpa,
          isCurrent: isBoardRecord ? false : Boolean(item.isCurrent),
          notes,
          orderIndex: typeof item.orderIndex === 'number' && Number.isFinite(item.orderIndex) ? item.orderIndex : i + 1,
          recordType,
          boardName,
          passingYear,
          marksObtained,
          maxMarks,
          percentage,
        });
      }
      sanitizedPayload = cleanedEducation;
    }

    if (section === 'socialLinks') {
      const item = payload as Record<string, unknown>;
      const linkedin = typeof item.linkedin === 'string' ? item.linkedin.trim() : '';
      const github = typeof item.github === 'string' ? item.github.trim() : '';
      const email = typeof item.email === 'string' ? item.email.trim() : '';

      if (linkedin.length > 500 || (linkedin && !isSafeExternalUrl(linkedin))) {
        res.status(400).json({ error: 'LinkedIn URL must be a valid http:// or https:// URL.' });
        return;
      }
      if (github.length > 500 || (github && !isSafeExternalUrl(github))) {
        res.status(400).json({ error: 'GitHub URL must be a valid http:// or https:// URL.' });
        return;
      }
      if (email.length > 180 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
        res.status(400).json({ error: 'Contact email address is invalid.' });
        return;
      }

      const rawAdditional = Array.isArray(item.additionalLinks) ? item.additionalLinks : [];
      const additionalLinks: SocialLinks['additionalLinks'] = [];
      for (let i = 0; i < rawAdditional.length; i += 1) {
        const link = rawAdditional[i] as Record<string, unknown> | null;
        if (!link || typeof link !== 'object') continue;
        const label = typeof link.label === 'string' ? link.label.trim() : '';
        const url = typeof link.url === 'string' ? link.url.trim() : '';
        if (!label || label.length > 80) {
          res.status(400).json({ error: 'Each additional social link label must be between 1 and 80 characters.' });
          return;
        }
        if (!url || url.length > 500 || !isSafeExternalUrl(url)) {
          res.status(400).json({ error: `URL for "${label}" must be a valid http:// or https:// URL.` });
          return;
        }
        additionalLinks.push({
          id: typeof link.id === 'string' && link.id.trim() ? link.id.trim().slice(0, 80) : crypto.randomUUID(),
          label,
          url,
        });
      }

      const cleanedSocial: SocialLinks = {
        linkedin,
        github,
        email,
        additionalLinks,
      };
      sanitizedPayload = cleanedSocial;
    }

    if (section === 'siteSettings') {
      const item = payload as Record<string, unknown>;
      const siteTitle = typeof item.siteTitle === 'string' ? item.siteTitle.trim() : '';
      const tagline = typeof item.tagline === 'string' ? item.tagline.trim() : '';
      const metaDescription = typeof item.metaDescription === 'string' ? item.metaDescription.trim() : '';
      const canonicalDomainNote = typeof item.canonicalDomainNote === 'string' ? item.canonicalDomainNote.trim() : '';
      const contactFormNote = typeof item.contactFormNote === 'string' ? item.contactFormNote.trim() : '';
      const defaultTheme = item.defaultTheme as ThemeMode;
      const vibgyorPreset = item.vibgyorPreset as VibgyorPresetId;

      if (!siteTitle || siteTitle.length > 160) {
        res.status(400).json({ error: 'Site title must be between 1 and 160 characters.' });
        return;
      }
      if (!tagline || tagline.length > 200) {
        res.status(400).json({ error: 'Site tagline must be between 1 and 200 characters.' });
        return;
      }
      if (metaDescription.length > 500 || canonicalDomainNote.length > 300 || contactFormNote.length > 500) {
        res.status(400).json({ error: 'One or more site settings text fields exceed maximum allowed length.' });
        return;
      }
      if (!VALID_THEME_MODES.includes(defaultTheme)) {
        res.status(400).json({ error: 'Invalid default theme mode.' });
        return;
      }
      if (!VALID_VIBGYOR_PRESETS.includes(vibgyorPreset)) {
        res.status(400).json({ error: 'Invalid VIBGYOR color preset.' });
        return;
      }

      const rawHeadings =
        item.sectionHeadings && typeof item.sectionHeadings === 'object'
          ? (item.sectionHeadings as Record<string, unknown>)
          : {};
      const cleanedHeadings: SectionHeadings = {};
      for (const key of Object.keys(DEFAULT_SECTION_HEADINGS) as Array<keyof SectionHeadings>) {
        const val = rawHeadings[key];
        if (typeof val === 'string') {
          const trimmed = val.trim();
          if (trimmed.length > 200) {
            res.status(400).json({ error: `Section heading "${key}" must be 200 characters or fewer.` });
            return;
          }
          if (trimmed) {
            cleanedHeadings[key] = trimmed;
          }
        }
      }

      const cleanedSettings: SiteSettings = {
        siteTitle,
        tagline,
        metaDescription,
        canonicalDomainNote,
        defaultTheme,
        vibgyorPreset,
        showAndroidLabInNav: Boolean(item.showAndroidLabInNav),
        showCertificationsSection: Boolean(item.showCertificationsSection),
        contactFormNote,
        sectionHeadings: cleanedHeadings,
        updatedAt: new Date().toISOString(),
      };
      sanitizedPayload = cleanedSettings;
    }

    try {
      const result = await repo.updateSection(
        section,
        sanitizedPayload as PortfolioState[typeof section]
      );
      invalidatePortfolioContextCache();
      res.json({
        ok: true,
        section,
        data: result.data,
        publicPortfolio: result.publicPortfolio,
      });
    } catch (err) {
      handleRepositoryError(res, err, `Failed to save ${section} section.`);
    }
  });

  app.delete('/api/admin/inquiries/:id', requireAdmin, async (req, res) => {
    try {
      await repo.deleteInquiry(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      handleRepositoryError(res, err, 'Failed to remove inquiry.');
    }
  });

  app.post('/api/admin/certifications/resolve-preview', requireAdmin, async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const verificationUrl =
      typeof body.verificationUrl === 'string' ? body.verificationUrl.trim() : '';
    const certificateImageUrl =
      typeof body.certificateImageUrl === 'string' ? body.certificateImageUrl.trim() : '';
    const pdfPreviewUrl =
      typeof body.pdfPreviewUrl === 'string' ? body.pdfPreviewUrl.trim() : '';
    const forceRefresh = Boolean(body.forceRefresh);

    if (verificationUrl.length > 1000 || (verificationUrl && !isSafeExternalUrl(verificationUrl))) {
      res.status(400).json({ error: 'Verification URL must be a valid http:// or https:// URL.' });
      return;
    }
    if (certificateImageUrl.length > 1000 || !isSafeMediaUrl(certificateImageUrl)) {
      res.status(400).json({ error: 'Certificate media URL is invalid.' });
      return;
    }

    try {
      const result = await resolveCertificationPreview(
        {
          verificationUrl,
          certificateImageUrl,
          pdfPreviewUrl,
        },
        storageService,
        { forceRefresh }
      );
      res.json({ ok: true, ...result });
    } catch (err) {
      handleRepositoryError(res, err, 'Unable to resolve certificate preview.');
    }
  });

  // Admin Asset Upload Route (Data URL -> Supabase Storage or Local Uploads Fallback)
  app.post('/api/admin/upload', requireAdmin, async (req, res) => {
    const { dataUrl } = req.body ?? {};
    if (!isSafeString(dataUrl, 7_500_000)) {
      res.status(400).json({ error: 'Invalid or oversized file payload (max 5MB).' });
      return;
    }
    const match = /^data:(image\/[a-zA-Z0-9.+-]+|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, WebP images, or PDF documents are supported.' });
      return;
    }
    const mimeType = match[1].toLowerCase() as AllowedStorageMimeType;
    const ext = ALLOWED_MIME_EXT[mimeType];
    if (!ext) {
      res.status(400).json({ error: 'Unsupported file format. Use PNG, JPEG, WebP, or PDF.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.byteLength > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Uploaded file exceeds 5MB limit.' });
      return;
    }
    if (!validateUploadMagicBytes(mimeType, buffer)) {
      res.status(400).json({ error: 'Uploaded file contents do not match its declared file type.' });
      return;
    }
    try {
      const url = await storageService.uploadAsset(buffer, mimeType, ext);
      res.status(201).json({ url });
    } catch (err) {
      if (err instanceof StorageError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Failed to store uploaded file.' });
    }
  });

  // Vite Dev Middleware or Production Static Fallback
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distIndex = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir) && fs.existsSync(distIndex)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(distIndex);
      });
    } else {
      app.use((_req, res) => {
        res.status(404).json({ error: 'Not found.' });
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
