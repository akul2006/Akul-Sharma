import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { isTokenJtiRevoked, revokeTokenJti } from './securityStore.ts';
import { readDatabase } from './store.ts';
import { isSupabaseConfigured } from './supabase.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
const revokedTokens = new Set<string>();

export type TokenScope = 'admin-session' | '2fa-challenge' | '2fa-setup';

interface SignedTokenPayload {
  sub: 'akul-admin';
  scope: TokenScope;
  jti: string;
  exp: number;
  setupSecret?: string;
}

function getSigningSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET (at least 16 characters) is required in production.');
  }
  return EPHEMERAL_SECRET;
}

export function isSessionSecretConfigured(): boolean {
  const configured = process.env.SESSION_SECRET?.trim();
  return Boolean(configured && configured.length >= 16);
}

export function getEnvAdminPasscode(): string | null {
  const raw = process.env.ADMIN_PASSCODE?.trim();
  return raw && raw.length > 0 ? raw : null;
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyScryptPasscode(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(hexHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function verifyEnvPasscode(input: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

export function verifyAdminPasscode(passcode: string): {
  valid: boolean;
  authMode: 'env' | 'claimed' | 'unclaimed';
  errorMessage?: string;
  statusCode?: number;
} {
  const envPass = getEnvAdminPasscode();
  if (envPass) {
    return verifyEnvPasscode(passcode, envPass)
      ? { valid: true, authMode: 'env' }
      : { valid: false, authMode: 'env', errorMessage: 'Invalid credentials.', statusCode: 401 };
  }

  if (isSupabaseConfigured()) {
    return {
      valid: false,
      authMode: 'env',
      errorMessage: 'Administrator authentication is not configured on the server.',
      statusCode: 503,
    };
  }

  const db = readDatabase();
  if (!db.adminCredentialHash) {
    return {
      valid: false,
      authMode: 'unclaimed',
      errorMessage: 'Administrator passcode not yet claimed. Complete initial setup first.',
      statusCode: 409,
    };
  }
  return verifyScryptPasscode(passcode, db.adminCredentialHash)
    ? { valid: true, authMode: 'claimed' }
    : { valid: false, authMode: 'claimed', errorMessage: 'Invalid credentials.', statusCode: 401 };
}

function signToken(payloadObj: SignedTokenPayload): string {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function verifySignedToken(
  token: string,
  expectedScope: TokenScope
): SignedTokenPayload | null {
  if (!token || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  let expectedSig: string;
  try {
    expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(payload)
      .digest('base64url');
  } catch {
    return null;
  }

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as Partial<SignedTokenPayload>;
    if (
      decoded.sub !== 'akul-admin' ||
      decoded.scope !== expectedScope ||
      typeof decoded.jti !== 'string' ||
      !decoded.jti ||
      typeof decoded.exp !== 'number' ||
      decoded.exp <= Date.now()
    ) {
      return null;
    }
    return decoded as SignedTokenPayload;
  } catch {
    return null;
  }
}

export function issueSessionToken(): string {
  return signToken({
    sub: 'akul-admin',
    scope: 'admin-session',
    jti: crypto.randomUUID(),
    exp: Date.now() + 12 * 60 * 60 * 1000,
  });
}

export function issueTwoFactorChallengeToken(): string {
  return signToken({
    sub: 'akul-admin',
    scope: '2fa-challenge',
    jti: crypto.randomUUID(),
    exp: Date.now() + 5 * 60 * 1000,
  });
}

export function issueTwoFactorSetupToken(secret: string): string {
  return signToken({
    sub: 'akul-admin',
    scope: '2fa-setup',
    jti: crypto.randomUUID(),
    exp: Date.now() + 10 * 60 * 1000,
    setupSecret: secret,
  });
}

export function verifyTwoFactorChallengeToken(token: string): SignedTokenPayload | null {
  return verifySignedToken(token, '2fa-challenge');
}

export function verifyTwoFactorSetupToken(token: string): SignedTokenPayload | null {
  const decoded = verifySignedToken(token, '2fa-setup');
  if (!decoded || typeof decoded.setupSecret !== 'string' || !decoded.setupSecret) {
    return null;
  }
  return decoded;
}

export async function verifySessionToken(token: string): Promise<boolean> {
  const decoded = verifySignedToken(token, 'admin-session');
  if (!decoded) return false;
  try {
    const revoked = await isTokenJtiRevoked(decoded.jti);
    return !revoked;
  } catch {
    return false;
  }
}

export async function revokeSessionToken(token: string): Promise<void> {
  if (!token) return;
  revokedTokens.add(token);
  const decoded = verifySignedToken(token, 'admin-session');
  if (decoded) {
    await revokeTokenJti(decoded.jti, decoded.exp).catch(() => undefined);
  }
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

export function getAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  if (getEnvAdminPasscode()) return 'env';
  if (isSupabaseConfigured()) return 'env';
  const db = readDatabase();
  if (db.adminCredentialHash) return 'claimed';
  return 'unclaimed';
}

export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token || !(await verifySessionToken(token))) {
    res.status(401).json({ error: 'Administrator sign-in required.' });
    return;
  }
  next();
}
