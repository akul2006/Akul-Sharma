import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiUrl } from '../utils/apiUrl.ts';

type AuthMode = 'env' | 'claimed' | 'unclaimed';

interface AuthContextValue {
  token: string | null;
  authMode: AuthMode;
  loadingStatus: boolean;
  isAuthenticated: boolean;
  refreshStatus: () => Promise<void>;
  claimPasscode: (passcode: string) => Promise<void>;
  login: (passcode: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Keep admin token strictly in React memory (never persisted in localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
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
    setToken(json.token);
    setAuthMode(json.authMode ?? 'claimed');
  }, []);

  const login = useCallback(async (passcode: string) => {
    const res = await fetch(apiUrl('/api/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    const json = (await res.json()) as { token?: string; authMode?: AuthMode; error?: string };
    if (!res.ok || !json.token) {
      throw new Error(json.error || 'Authentication failed.');
    }
    setToken(json.token);
    if (json.authMode) setAuthMode(json.authMode);
  }, []);

  const logout = useCallback(async () => {
    const current = token;
    setToken(null);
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
        refreshStatus,
        claimPasscode,
        login,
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
