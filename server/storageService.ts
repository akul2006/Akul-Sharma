import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PortfolioState } from '../src/types/portfolio.ts';
import { ensureStorageDirs, UPLOADS_DIR } from './store.ts';
import { getSupabaseAdminClient, isSupabaseConfigured } from './supabase.ts';

export const PORTFOLIO_ASSETS_BUCKET =
  process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'portfolio-assets';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const ALLOWED_STORAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
] as const;

export type AllowedStorageMimeType = (typeof ALLOWED_STORAGE_MIME_TYPES)[number];

export class StorageError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'StorageError';
    this.statusCode = statusCode;
  }
}

export interface StorageService {
  readonly mode: 'local' | 'supabase';
  uploadAsset(buffer: Buffer, mimeType: AllowedStorageMimeType, ext: string): Promise<string>;
  deleteAssets?(objectPaths: string[]): Promise<void>;
}

export class LocalDiskStorage implements StorageService {
  readonly mode = 'local' as const;

  async uploadAsset(
    buffer: Buffer,
    _mimeType: AllowedStorageMimeType,
    ext: string
  ): Promise<string> {
    ensureStorageDirs();
    const filename = `asset_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      throw new StorageError('Invalid upload destination.', 400);
    }
    fs.writeFileSync(targetPath, buffer);
    return `/uploads/${filename}`;
  }
}

export async function ensurePortfolioAssetsBucket(
  client: SupabaseClient = getSupabaseAdminClient(),
  bucketName: string = PORTFOLIO_ASSETS_BUCKET
): Promise<{ created: boolean; bucketName: string }> {
  const { data: buckets, error: listError } = await client.storage.listBuckets();
  if (listError) {
    throw new StorageError('Unable to verify Supabase Storage buckets.', 503);
  }

  const exists = (buckets ?? []).some((b) => b.id === bucketName || b.name === bucketName);
  if (exists) {
    return { created: false, bucketName };
  }

  const { error: createError } = await client.storage.createBucket(bucketName, {
    public: true,
    fileSizeLimit: MAX_UPLOAD_BYTES,
    allowedMimeTypes: [...ALLOWED_STORAGE_MIME_TYPES],
  });

  if (createError) {
    const msg = createError.message.toLowerCase();
    if (msg.includes('already exists')) {
      return { created: false, bucketName };
    }
    throw new StorageError('Failed to create Supabase Storage bucket.', 503);
  }

  return { created: true, bucketName };
}

export class SupabaseStorageService implements StorageService {
  readonly mode = 'supabase' as const;
  private readonly client: SupabaseClient;
  private readonly bucketName: string;

  constructor(
    client: SupabaseClient = getSupabaseAdminClient(),
    bucketName: string = PORTFOLIO_ASSETS_BUCKET
  ) {
    this.client = client;
    this.bucketName = bucketName;
  }

  async uploadAsset(
    buffer: Buffer,
    mimeType: AllowedStorageMimeType,
    ext: string
  ): Promise<string> {
    if (buffer.byteLength > MAX_UPLOAD_BYTES) {
      throw new StorageError('Uploaded file exceeds 5MB limit.', 400);
    }

    const { data: bucketInfo, error: bucketError } = await this.client.storage.getBucket(
      this.bucketName
    );
    if (bucketError || !bucketInfo) {
      throw new StorageError(
        'Configured storage bucket is missing or unavailable.',
        503
      );
    }

    const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase();
    const objectPath = `portfolio/uploads/${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${safeExt}`;

    const { error: uploadError } = await this.client.storage
      .from(this.bucketName)
      .upload(objectPath, buffer, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) {
      const msg = uploadError.message.toLowerCase();
      if (msg.includes('bucket') && msg.includes('not found')) {
        throw new StorageError(
          'Configured storage bucket is missing or unavailable.',
          503
        );
      }
      if (msg.includes('mime') || msg.includes('size') || msg.includes('payload')) {
        throw new StorageError('Uploaded file was rejected by storage policy.', 400);
      }
      throw new StorageError('Failed to upload asset to storage.', 502);
    }

    const { data: publicData } = this.client.storage
      .from(this.bucketName)
      .getPublicUrl(objectPath);

    if (!publicData?.publicUrl) {
      throw new StorageError('Failed to resolve public URL for uploaded asset.', 502);
    }

    return publicData.publicUrl;
  }

  async deleteAssets(objectPaths: string[]): Promise<void> {
    const uniquePaths = Array.from(new Set(objectPaths.filter(Boolean)));
    if (uniquePaths.length === 0) return;

    const { error } = await this.client.storage.from(this.bucketName).remove(uniquePaths);
    if (error) {
      throw new StorageError(`Failed to delete obsolete storage objects: ${error.message}`, 502);
    }
  }
}

export function extractPortfolioAssetPath(
  rawUrl: string,
  bucketName: string = PORTFOLIO_ASSETS_BUCKET,
  supabaseUrl: string | undefined = process.env.SUPABASE_URL?.trim()
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || !supabaseUrl) return null;

  let parsedUrl: URL;
  let configuredOrigin: string;
  try {
    parsedUrl = new URL(trimmed);
    configuredOrigin = new URL(supabaseUrl).origin;
  } catch {
    return null;
  }

  if (parsedUrl.origin !== configuredOrigin) {
    return null;
  }

  const prefix = `/storage/v1/object/public/${bucketName}/`;
  if (!parsedUrl.pathname.startsWith(prefix)) {
    return null;
  }

  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(parsedUrl.pathname.slice(prefix.length));
  } catch {
    return null;
  }

  if (
    !decodedPath ||
    decodedPath.startsWith('/') ||
    decodedPath.includes('\\') ||
    decodedPath.split('/').some((seg) => seg === '..' || seg === '.')
  ) {
    return null;
  }

  return decodedPath;
}

export function collectPortfolioMediaUrls(portfolio: PortfolioState): Set<string> {
  const urls = new Set<string>();
  const add = (value: unknown) => {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed) urls.add(trimmed);
    }
  };

  add(portfolio.profile?.profilePhotoUrl);
  add(portfolio.hero?.photoUrl);

  for (const proj of portfolio.projects ?? []) {
    add(proj.coverImageUrl);
    for (const shot of proj.screenshots ?? []) add(shot);
  }

  for (const app of portfolio.androidApps ?? []) {
    add(app.iconUrl);
    for (const shot of app.screenshots ?? []) add(shot);
  }

  for (const ach of portfolio.achievements ?? []) {
    add(ach.mediaUrl);
  }

  for (const cert of portfolio.certifications ?? []) {
    add(cert.certificateImageUrl);
    add(cert.pdfPreviewUrl);
  }

  return urls;
}

export async function cleanupObsoletePortfolioAssets(
  previous: PortfolioState,
  next: PortfolioState,
  storage: StorageService,
  bucketName: string = PORTFOLIO_ASSETS_BUCKET
): Promise<void> {
  if (storage.mode !== 'supabase' || typeof storage.deleteAssets !== 'function') {
    return;
  }

  const prevPaths = new Set<string>();
  for (const url of collectPortfolioMediaUrls(previous)) {
    const pathKey = extractPortfolioAssetPath(url, bucketName);
    if (pathKey) prevPaths.add(pathKey);
  }

  if (prevPaths.size === 0) return;

  const nextPaths = new Set<string>();
  for (const url of collectPortfolioMediaUrls(next)) {
    const pathKey = extractPortfolioAssetPath(url, bucketName);
    if (pathKey) nextPaths.add(pathKey);
  }

  const obsolete = Array.from(prevPaths).filter((pathKey) => !nextPaths.has(pathKey));
  if (obsolete.length === 0) return;

  try {
    await storage.deleteAssets(obsolete);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown storage cleanup error.';
    console.warn(`[storage-cleanup] Non-fatal error deleting ${obsolete.length} obsolete asset(s): ${message}`);
  }
}

export function createStorageService(): StorageService {
  if (isSupabaseConfigured()) {
    return new SupabaseStorageService(getSupabaseAdminClient(), PORTFOLIO_ASSETS_BUCKET);
  }
  return new LocalDiskStorage();
}
