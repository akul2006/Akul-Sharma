import { readDatabase, writeDatabase, type AdminSecurityRecord } from './store.ts';
import { getSupabaseAdminClient, isSupabaseConfigured } from './supabase.ts';

export const MAX_FAILED_AUTH_ATTEMPTS = 5;
export const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

interface IpRateEntry {
  failures: number;
  lockedUntilMs: number;
  windowStartMs: number;
}

const ipRateLimits = new Map<string, IpRateEntry>();

function defaultSecurityState(): AdminSecurityRecord {
  return {
    totpEnabled: false,
    totpSecretEnc: null,
    recoveryCodeHashes: [],
    failedAttempts: 0,
    lockedUntil: null,
    revokedJtis: [],
  };
}

interface AdminSecurityRow {
  id: string;
  totp_enabled: boolean;
  totp_secret_enc: string | null;
  recovery_code_hashes: unknown;
  failed_attempts: number;
  locked_until: string | null;
  revoked_jtis: unknown;
}

function normalizeRevokedJtis(raw: unknown): Array<{ jti: string; exp: number }> {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  return raw
    .filter(
      (item): item is { jti: string; exp: number } =>
        Boolean(item && typeof item === 'object' && typeof (item as { jti?: unknown }).jti === 'string' && typeof (item as { exp?: unknown }).exp === 'number')
    )
    .filter((item) => item.exp > now)
    .slice(-200);
}

export async function getAdminSecurityState(): Promise<AdminSecurityRecord> {
  if (!isSupabaseConfigured()) {
    const db = readDatabase();
    return {
      ...defaultSecurityState(),
      ...(db.adminSecurity ?? {}),
      recoveryCodeHashes: Array.isArray(db.adminSecurity?.recoveryCodeHashes)
        ? db.adminSecurity.recoveryCodeHashes
        : [],
      revokedJtis: normalizeRevokedJtis(db.adminSecurity?.revokedJtis),
    };
  }

  const sb = getSupabaseAdminClient();
  const { data, error } = await sb
    .from('admin_security')
    .select('*')
    .eq('id', 'singleton')
    .maybeSingle();

  if (error) {
    throw new Error(`Admin security store unavailable: ${error.message}`);
  }

  if (!data) {
    const { data: inserted, error: insertError } = await sb
      .from('admin_security')
      .upsert({ id: 'singleton' }, { onConflict: 'id' })
      .select('*')
      .single();
    if (insertError) {
      throw new Error(`Failed to initialize admin security store: ${insertError.message}`);
    }
    const row = inserted as AdminSecurityRow;
    return {
      totpEnabled: Boolean(row.totp_enabled),
      totpSecretEnc: row.totp_secret_enc ?? null,
      recoveryCodeHashes: Array.isArray(row.recovery_code_hashes)
        ? row.recovery_code_hashes.filter((x): x is string => typeof x === 'string')
        : [],
      failedAttempts: row.failed_attempts ?? 0,
      lockedUntil: row.locked_until ?? null,
      revokedJtis: normalizeRevokedJtis(row.revoked_jtis),
    };
  }

  const row = data as AdminSecurityRow;
  return {
    totpEnabled: Boolean(row.totp_enabled),
    totpSecretEnc: row.totp_secret_enc ?? null,
    recoveryCodeHashes: Array.isArray(row.recovery_code_hashes)
      ? row.recovery_code_hashes.filter((x): x is string => typeof x === 'string')
      : [],
    failedAttempts: row.failed_attempts ?? 0,
    lockedUntil: row.locked_until ?? null,
    revokedJtis: normalizeRevokedJtis(row.revoked_jtis),
  };
}

export async function saveAdminSecurityState(next: AdminSecurityRecord): Promise<void> {
  const cleanedRevoked = normalizeRevokedJtis(next.revokedJtis);
  if (!isSupabaseConfigured()) {
    const db = readDatabase();
    db.adminSecurity = {
      ...next,
      revokedJtis: cleanedRevoked,
    };
    writeDatabase(db);
    return;
  }

  const sb = getSupabaseAdminClient();
  const { error } = await sb.from('admin_security').upsert(
    {
      id: 'singleton',
      totp_enabled: next.totpEnabled,
      totp_secret_enc: next.totpSecretEnc,
      recovery_code_hashes: next.recoveryCodeHashes,
      failed_attempts: next.failedAttempts,
      locked_until: next.lockedUntil,
      revoked_jtis: cleanedRevoked,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(`Failed to persist admin security state: ${error.message}`);
  }
}

export async function checkAuthRateLimit(ip: string): Promise<{
  blocked: boolean;
  retryAfterSeconds: number;
}> {
  const now = Date.now();
  const ipEntry = ipRateLimits.get(ip);
  if (ipEntry && ipEntry.lockedUntilMs > now) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((ipEntry.lockedUntilMs - now) / 1000)),
    };
  }

  const state = await getAdminSecurityState();
  if (state.lockedUntil) {
    const lockedMs = Date.parse(state.lockedUntil);
    if (Number.isFinite(lockedMs) && lockedMs > now) {
      return {
        blocked: true,
        retryAfterSeconds: Math.max(1, Math.ceil((lockedMs - now) / 1000)),
      };
    }
  }

  return { blocked: false, retryAfterSeconds: 0 };
}

export async function recordFailedAuthAttempt(ip: string): Promise<{
  locked: boolean;
  retryAfterSeconds: number;
}> {
  const now = Date.now();
  const prevIp = ipRateLimits.get(ip);
  const withinWindow = prevIp && now - prevIp.windowStartMs <= LOCKOUT_WINDOW_MS;
  const nextIpFailures = withinWindow ? prevIp.failures + 1 : 1;
  const ipLockedUntil = nextIpFailures >= MAX_FAILED_AUTH_ATTEMPTS ? now + LOCKOUT_WINDOW_MS : 0;

  ipRateLimits.set(ip, {
    failures: nextIpFailures,
    windowStartMs: withinWindow ? prevIp.windowStartMs : now,
    lockedUntilMs: ipLockedUntil,
  });

  const state = await getAdminSecurityState();
  const currentLockedMs = state.lockedUntil ? Date.parse(state.lockedUntil) : 0;
  const baseFailures = currentLockedMs && currentLockedMs <= now ? 0 : state.failedAttempts;
  const nextFailures = baseFailures + 1;
  const shouldLock = nextFailures >= MAX_FAILED_AUTH_ATTEMPTS;
  const nextLockedUntil = shouldLock
    ? new Date(now + LOCKOUT_WINDOW_MS).toISOString()
    : null;

  await saveAdminSecurityState({
    ...state,
    failedAttempts: nextFailures,
    lockedUntil: nextLockedUntil,
  });

  if (shouldLock || ipLockedUntil > now) {
    console.warn(`[auth] Rate limit cooldown activated for repeated failed attempts (ip=${ip})`);
    return {
      locked: true,
      retryAfterSeconds: Math.ceil(LOCKOUT_WINDOW_MS / 1000),
    };
  }

  return { locked: false, retryAfterSeconds: 0 };
}

export async function resetAuthRateLimit(ip: string): Promise<void> {
  ipRateLimits.delete(ip);
  const state = await getAdminSecurityState();
  if (state.failedAttempts > 0 || state.lockedUntil) {
    await saveAdminSecurityState({
      ...state,
      failedAttempts: 0,
      lockedUntil: null,
    });
  }
}

export async function revokeTokenJti(jti: string, exp: number): Promise<void> {
  const state = await getAdminSecurityState();
  if (state.revokedJtis.some((entry) => entry.jti === jti)) {
    return;
  }
  await saveAdminSecurityState({
    ...state,
    revokedJtis: [...state.revokedJtis, { jti, exp }],
  });
}

export async function isTokenJtiRevoked(jti: string): Promise<boolean> {
  const state = await getAdminSecurityState();
  return state.revokedJtis.some((entry) => entry.jti === jti);
}
