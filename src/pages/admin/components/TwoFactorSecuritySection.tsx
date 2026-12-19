import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, RefreshCw, ShieldCheck, ShieldOff } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.tsx';
import { apiUrl } from '../../../utils/apiUrl.ts';

interface TwoFactorStatus {
  enabled: boolean;
  encryptionConfigured: boolean;
  recoveryCodesRemaining: number;
}

interface SetupPayload {
  qrCodeDataUrl: string;
  manualEntryKey: string;
  setupToken: string;
}

export function TwoFactorSecuritySection() {
  const { token } = useAuth();
  const [status, setStatus] = useState<TwoFactorStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [setupData, setSetupData] = useState<SetupPayload | null>(null);
  const [activateCode, setActivateCode] = useState('');
  const [recoveryCodesOnce, setRecoveryCodesOnce] = useState<string[] | null>(null);

  const [actionMode, setActionMode] = useState<'none' | 'regen' | 'disable'>('none');
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [useRecoveryForDisable, setUseRecoveryForDisable] = useState(false);

  const loadStatus = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/admin/2fa/status'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setStatus((await res.json()) as TwoFactorStatus);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleStartSetup = async () => {
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    setRecoveryCodesOnce(null);
    try {
      const res = await fetch(apiUrl('/api/admin/2fa/setup'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as Partial<SetupPayload> & { error?: string };
      if (!res.ok || !json.qrCodeDataUrl || !json.setupToken || !json.manualEntryKey) {
        throw new Error(json.error || 'Failed to initialize two-factor setup.');
      }
      setSetupData({
        qrCodeDataUrl: json.qrCodeDataUrl,
        manualEntryKey: json.manualEntryKey,
        setupToken: json.setupToken,
      });
      setActivateCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start 2FA setup.');
    } finally {
      setBusy(false);
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !setupData || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/admin/2fa/activate'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ setupToken: setupData.setupToken, code: activateCode }),
      });
      const json = (await res.json()) as { recoveryCodes?: string[]; error?: string };
      if (!res.ok || !json.recoveryCodes) {
        throw new Error(json.error || 'Failed to activate 2FA.');
      }
      setSetupData(null);
      setActivateCode('');
      setRecoveryCodesOnce(json.recoveryCodes);
      setMessage('Two-factor authentication is now enabled. Save your one-time recovery codes below.');
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(apiUrl('/api/admin/2fa/recovery-codes/regenerate'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPasscode, code: verifyCode }),
      });
      const json = (await res.json()) as { recoveryCodes?: string[]; error?: string };
      if (!res.ok || !json.recoveryCodes) {
        throw new Error(json.error || 'Failed to regenerate recovery codes.');
      }
      setRecoveryCodesOnce(json.recoveryCodes);
      setActionMode('none');
      setCurrentPasscode('');
      setVerifyCode('');
      setMessage('New backup recovery codes generated. Previous recovery codes are no longer valid.');
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate recovery codes.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(apiUrl('/api/admin/2fa/disable'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPasscode,
          code: verifyCode,
          isRecoveryCode: useRecoveryForDisable,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Failed to disable 2FA.');
      }
      setActionMode('none');
      setCurrentPasscode('');
      setVerifyCode('');
      setUseRecoveryForDisable(false);
      setRecoveryCodesOnce(null);
      setMessage('Two-factor authentication has been disabled.');
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disable 2FA.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="rounded-2xl border p-6 space-y-4"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            Two-Factor Authentication (TOTP)
          </h3>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Require a 6-digit authenticator app code after passcode sign-in.
          </p>
        </div>

        {status && (
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shrink-0"
            style={{
              backgroundColor: status.enabled ? 'var(--accent-tint)' : 'var(--bg-canvas)',
              color: status.enabled ? 'var(--accent-primary)' : 'var(--text-muted)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            {status.enabled ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldOff className="w-3.5 h-3.5" />}
            {status.enabled ? `Enabled · ${status.recoveryCodesRemaining} backup codes left` : 'Not Enabled'}
          </span>
        )}
      </div>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="text-xs font-medium" style={{ color: 'var(--accent-primary)' }} role="status">
          {message}
        </p>
      )}

      {recoveryCodesOnce && (
        <div
          className="rounded-xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--accent-primary)' }}
        >
          <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            One-Time Backup Recovery Codes (Save these now — they will not be shown again):
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tabular text-xs">
            {recoveryCodesOnce.map((code) => (
              <div
                key={code}
                className="px-2.5 py-1.5 rounded border text-center"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              >
                {code}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setRecoveryCodesOnce(null)}
            className="text-xs underline cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            I have saved these codes
          </button>
        </div>
      )}

      {loading ? (
        <div className="h-12 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--bg-canvas)' }} />
      ) : status && !status.enabled ? (
        setupData ? (
          <form onSubmit={handleActivate} className="space-y-4 pt-2">
            <div className="flex flex-col sm:flex-row gap-5 items-start">
              <img
                src={setupData.qrCodeDataUrl}
                alt="Authenticator QR code"
                className="w-40 h-40 rounded-xl border bg-white p-2 shrink-0"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
              <div className="space-y-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                <p>1. Scan this QR code with Google Authenticator, Microsoft Authenticator, or Authy.</p>
                <p>
                  2. Or enter this setup key manually:{' '}
                  <code className="px-2 py-0.5 rounded border font-mono-tabular select-all" style={{ borderColor: 'var(--border-hairline)' }}>
                    {setupData.manualEntryKey}
                  </code>
                </p>
                <p>3. Enter the current 6-digit code below to confirm and activate 2FA.</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="space-y-1 flex-1 max-w-xs">
                <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={activateCode}
                  onChange={(e) => setActivateCode(e.target.value)}
                  placeholder="123456"
                  className="w-full h-10 px-3 rounded-lg border text-sm font-mono-tabular"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 px-4 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
              >
                {busy ? 'Activating...' : 'Verify & Enable 2FA'}
              </button>
              <button
                type="button"
                onClick={() => setSetupData(null)}
                className="h-10 px-4 rounded-lg border text-xs cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-2">
            {!status.encryptionConfigured && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Server encryption key (<span className="font-mono-tabular">TOTP_ENCRYPTION_KEY</span>) is not configured yet.
              </p>
            )}
            <button
              type="button"
              disabled={busy || !status.encryptionConfigured}
              onClick={handleStartSetup}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
            >
              <KeyRound className="w-3.5 h-3.5" />
              {busy ? 'Preparing...' : 'Set Up Authenticator 2FA'}
            </button>
          </div>
        )
      ) : status && status.enabled ? (
        <div className="space-y-4">
          {actionMode === 'none' ? (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setActionMode('regen');
                  setError(null);
                  setMessage(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Regenerate Recovery Codes
              </button>
              <button
                type="button"
                onClick={() => {
                  setActionMode('disable');
                  setError(null);
                  setMessage(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-medium text-red-600 dark:text-red-400 cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <ShieldOff className="w-3.5 h-3.5" /> Disable 2FA
              </button>
            </div>
          ) : (
            <form
              onSubmit={actionMode === 'regen' ? handleRegenerateRecovery : handleDisable}
              className="rounded-xl border p-4 space-y-3"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
            >
              <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                {actionMode === 'regen'
                  ? 'Confirm identity to regenerate backup recovery codes'
                  : 'Confirm identity to disable two-factor authentication'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  required
                  value={currentPasscode}
                  onChange={(e) => setCurrentPasscode(e.target.value)}
                  placeholder="Current administrator passcode"
                  className="h-10 px-3 rounded-lg border text-xs"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
                <input
                  type="text"
                  required
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder={useRecoveryForDisable ? 'Recovery code (XXXX-XXXX)' : '6-digit TOTP code'}
                  className="h-10 px-3 rounded-lg border text-xs font-mono-tabular"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
              {actionMode === 'disable' && (
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={useRecoveryForDisable}
                    onChange={(e) => setUseRecoveryForDisable(e.target.checked)}
                  />
                  Using a backup recovery code instead of authenticator app
                </label>
              )}
              <div className="flex items-center gap-2.5">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
                  style={{
                    backgroundColor: actionMode === 'disable' ? '#DC2626' : 'var(--accent-primary)',
                    color: '#FFFFFF',
                  }}
                >
                  {busy ? 'Verifying...' : actionMode === 'regen' ? 'Regenerate Codes' : 'Confirm Disable'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionMode('none');
                    setCurrentPasscode('');
                    setVerifyCode('');
                    setUseRecoveryForDisable(false);
                  }}
                  className="px-3.5 py-2 rounded-lg border text-xs cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      ) : null}
    </div>
  );
}
