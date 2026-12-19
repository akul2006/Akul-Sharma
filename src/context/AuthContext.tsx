import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiUrl } from '../utils/apiUrl.ts';

type AuthMode = 'env' | 'claimed' | 'unclaimed';

interface AuthContextValue {
  token: string | null;
  authMode: AuthMode;
  loadingStatus: boolean;
  isAuthenticated: boolean;
  requiresTwoFactor: boolean;
  refreshStatus: () => Promise<void>;
  claimPasscode: (passcode: string) => Promise<void>;
  login: (passcode: string) => Promise<void>;
  verifyTwoFactor: (code: string, isRecoveryCode?: boolean) => Promise<void>;
  cancelTwoFactor: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Keep admin token and 2FA challenge strictly in React memory
  const [token, setToken] = useState<string | null>(null);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>('unclaimed');
  const [loadingStatus, setLoadingStatus] = useState(true);

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(apiUrl('/api/auth/status'), { headers });
      if (res.ok) {
        const data = (await res.json()) as {
          authMode: AuthMode;
          authenticated: boolean;
        };
        setAuthMode(data.authMode);
        if (token && !data.authenticated) {
          setToken(null);
        }
      }
    } finally {
      setLoadingStatus(false);
    }
  }, [token]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const claimPasscode = useCallback(async (passcode: string) => {
    const res = await fetch(apiUrl('/api/auth/claim'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    const json = (await res.json()) as { token?: string; authMode?: AuthMode; error?: string };
    if (!res.ok || !json.token) {
      throw new Error(json.error || 'Failed to complete administrator setup.');
    }
    setChallengeToken(null);
    setToken(json.token);
    setAuthMode(json.authMode ?? 'claimed');
  }, []);

  const login = useCallback(async (passcode: string) => {
    const res = await fetch(apiUrl('/api/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    const json = (await res.json()) as {
      token?: string;
      requiresTwoFactor?: boolean;
      challengeToken?: string;
      authMode?: AuthMode;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(json.error || 'Authentication failed.');
    }
    if (json.requiresTwoFactor && json.challengeToken) {
      setChallengeToken(json.challengeToken);
      if (json.authMode) setAuthMode(json.authMode);
      return;
    }
    if (!json.token) {
      throw new Error(json.error || 'Authentication failed.');
    }
    setChallengeToken(null);
    setToken(json.token);
    if (json.authMode) setAuthMode(json.authMode);
  }, []);

  const verifyTwoFactor = useCallback(
    async (code: string, isRecoveryCode = false) => {
      if (!challengeToken) {
        throw new Error('Verification session expired. Please enter your passcode again.');
      }
      const res = await fetch(apiUrl('/api/auth/2fa/verify'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeToken, code, isRecoveryCode }),
      });
      const json = (await res.json()) as {
        token?: string;
        authMode?: AuthMode;
        error?: string;
      };
      if (!res.ok || !json.token) {
        throw new Error(json.error || 'Invalid verification code.');
      }
      setChallengeToken(null);
      setToken(json.token);
      if (json.authMode) setAuthMode(json.authMode);
    },
    [challengeToken]
  );

  const cancelTwoFactor = useCallback(() => {
    setChallengeToken(null);
  }, []);

  const logout = useCallback(async () => {
    const current = token;
    setToken(null);
    setChallengeToken(null);
    if (current) {
      await fetch(apiUrl('/api/auth/logout'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${current}` },
      }).catch(() => undefined);
    }
  }, [token]);

  return (
    <AuthContext.Provider
      value={{
        token,
        authMode,
        loadingStatus,
        isAuthenticated: Boolean(token),
        requiresTwoFactor: Boolean(challengeToken && !token),
        refreshStatus,
        claimPasscode,
        login,
        verifyTwoFactor,
        cancelTwoFactor,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
