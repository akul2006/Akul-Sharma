import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.tsx';

export function AdminAuthGate() {
  const {
    authMode,
    loadingStatus,
    requiresTwoFactor,
    claimPasscode,
    login,
    verifyTwoFactor,
    cancelTwoFactor,
  } = useAuth();
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSetup = authMode === 'unclaimed';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (requiresTwoFactor) {
      if (!totpCode.trim()) {
        setError(
          useRecoveryCode
            ? 'Enter one of your backup recovery codes.'
            : 'Enter the 6-digit code from your authenticator app.'
        );
        return;
      }
      setSubmitting(true);
      try {
        await verifyTwoFactor(totpCode, useRecoveryCode);
        setTotpCode('');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Verification failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (isSetup) {
      if (passcode.trim().length < 8) {
        setError('Passcode must be at least 8 characters long.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setError('Passcodes do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isSetup) {
        await claimPasscode(passcode);
      } else {
        await login(passcode);
      }
      setPasscode('');
      setConfirmPasscode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-8 space-y-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="space-y-2">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center mb-3"
            style={{
              backgroundColor: 'var(--accent-tint)',
              color: 'var(--accent-primary)',
            }}
          >
            {isSetup || requiresTwoFactor ? (
              <ShieldCheck className="w-5 h-5" />
            ) : (
              <Lock className="w-5 h-5" />
            )}
          </div>

          <h1 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {requiresTwoFactor
              ? 'Two-Factor Verification'
              : isSetup
              ? 'Initialize Administrator Access'
              : 'Administrator Sign In'}
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {requiresTwoFactor
              ? useRecoveryCode
                ? 'Enter one of your single-use backup recovery codes to complete sign-in.'
                : 'Enter the 6-digit verification code from your authenticator app.'
              : isSetup
              ? 'Exclusive workspace for Akul Sharma. Create an initial administrator passcode (minimum 8 characters) to lock and manage your portfolio.'
              : 'Enter your administrator passcode to edit projects, Android Lab apps, academic records, and site appearance.'}
          </p>
        </div>

        {loadingStatus ? (
          <div className="h-32 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--bg-surface-elevated)' }} />
        ) : requiresTwoFactor ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-totp" className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                {useRecoveryCode ? 'Recovery Code' : 'Authenticator Code (6 digits)'}
              </label>
              <input
                id="admin-totp"
                type="text"
                inputMode={useRecoveryCode ? 'text' : 'numeric'}
                autoComplete="one-time-code"
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder={useRecoveryCode ? 'XXXX-XXXX' : '123456'}
                className="w-full h-11 px-3.5 rounded-lg border text-sm font-mono-tabular tracking-wider"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            {error && (
              <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              {submitting ? 'Verifying...' : 'Verify & Unlock'}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setUseRecoveryCode((prev) => !prev);
                  setTotpCode('');
                  setError(null);
                }}
                className="hover:underline cursor-pointer"
                style={{ color: 'var(--accent-primary)' }}
              >
                {useRecoveryCode ? 'Use authenticator app instead' : 'Use a recovery code'}
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelTwoFactor();
                  setTotpCode('');
                  setUseRecoveryCode(false);
                  setError(null);
                }}
                className="hover:underline cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Back to passcode
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-passcode" className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                {isSetup ? 'Choose Administrator Passcode' : 'Administrator Passcode'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={isSetup ? 'Minimum 8 characters' : 'Enter passcode'}
                className="w-full h-11 px-3.5 rounded-lg border text-sm"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            {isSetup && (
              <div className="space-y-1.5">
                <label htmlFor="admin-passcode-confirm" className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Confirm Passcode
                </label>
                <input
                  id="admin-passcode-confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full h-11 px-3.5 rounded-lg border text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            )}

            {error && (
              <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
            >
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              {submitting
                ? 'Verifying...'
                : isSetup
                ? 'Claim Administrator Access'
                : 'Continue'}
            </button>
          </form>
        )}

        <div className="pt-4 border-t flex items-center justify-between text-xs" style={{ borderColor: 'var(--border-hairline)' }}>
          <Link to="/" className="inline-flex items-center gap-1.5 hover:underline" style={{ color: 'var(--text-muted)' }}>
            <ArrowLeft className="w-3.5 h-3.5" /> Return to Public Site
          </Link>
          <span style={{ color: 'var(--text-muted)' }}>Single Admin Only</span>
        </div>
      </div>
    </div>
  );
}
