import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { INITIAL_PORTFOLIO } from '../data/initialPortfolio.ts';
import { portfolioService } from '../services/dataProvider.ts';
import type { PortfolioState } from '../types/portfolio.ts';
import { useTheme } from './ThemeContext.tsx';

interface PortfolioContextValue {
  portfolio: PortfolioState;
  loading: boolean;
  error: string | null;
  persistenceMode: 'prototype-local' | 'supabase';
  refreshPortfolio: () => Promise<void>;
  applyPublicPortfolioUpdate: (next: PortfolioState) => void;
}

const PortfolioContext = createContext<PortfolioContextValue | null>(null);

export function PortfolioProvider({ children }: { children: React.ReactNode }) {
  const [portfolio, setPortfolio] = useState<PortfolioState>(INITIAL_PORTFOLIO);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persistenceMode, setPersistenceMode] = useState<'prototype-local' | 'supabase'>('prototype-local');
  const { syncAdminSiteDefault } = useTheme();

  const applyPublicPortfolioUpdate = useCallback(
    (next: PortfolioState) => {
      setPortfolio(next);
      syncAdminSiteDefault(
        next.siteSettings.defaultTheme,
        next.siteSettings.vibgyorPreset ?? 'blue'
      );
    },
    [syncAdminSiteDefault]
  );

  const refreshPortfolio = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await portfolioService.getPublicPortfolio();
      setPortfolio(res.portfolio);
      setPersistenceMode(res.persistenceMode);
      syncAdminSiteDefault(
        res.portfolio.siteSettings.defaultTheme,
        res.portfolio.siteSettings.vibgyorPreset ?? 'blue'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load portfolio data.');
    } finally {
      setLoading(false);
    }
  }, [syncAdminSiteDefault]);

  useEffect(() => {
    void refreshPortfolio();
  }, [refreshPortfolio]);

  return (
    <PortfolioContext.Provider
      value={{
        portfolio,
        loading,
        error,
        persistenceMode,
        refreshPortfolio,
        applyPublicPortfolioUpdate,
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
}

export function usePortfolio(): PortfolioContextValue {
  const ctx = useContext(PortfolioContext);
  if (!ctx) throw new Error('usePortfolio must be used inside PortfolioProvider');
  return ctx;
}
