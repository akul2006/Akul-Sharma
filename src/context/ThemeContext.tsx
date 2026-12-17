import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ThemeMode, VibgyorPresetId } from '../types/portfolio.ts';
import {
  applyVibgyorPresetVariables,
  clearVibgyorPresetVariables,
  getVibgyorPreset,
} from '../theme/vibgyorPresets.ts';

const VISITOR_THEME_KEY = 'akul_portfolio_visitor_theme';
const VISITOR_VIBGYOR_KEY = 'akul_portfolio_visitor_vibgyor';

function isValidThemeMode(val: string | null): val is ThemeMode {
  return val === 'dark' || val === 'light' || val === 'multicolor' || val === 'vibgyor';
}

function isValidVibgyorId(val: string | null): val is VibgyorPresetId {
  return (
    val === 'violet' ||
    val === 'indigo' ||
    val === 'blue' ||
    val === 'green' ||
    val === 'yellow' ||
    val === 'orange' ||
    val === 'red'
  );
}

interface ThemeContextValue {
  theme: ThemeMode;
  vibgyorPreset: VibgyorPresetId;
  hasVisitorOverride: boolean;
  setVisitorTheme: (mode: ThemeMode) => void;
  setVisitorVibgyorPreset: (preset: VibgyorPresetId) => void;
  resetVisitorThemeToSiteDefault: () => void;
  syncAdminSiteDefault: (defaultTheme: ThemeMode, adminVibgyorPreset: VibgyorPresetId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [siteDefaultTheme, setSiteDefaultTheme] = useState<ThemeMode>('light');
  const [siteVibgyorPreset, setSiteVibgyorPreset] = useState<VibgyorPresetId>('blue');

  const [visitorTheme, setVisitorThemeState] = useState<ThemeMode | null>(() => {
    try {
      const saved = localStorage.getItem(VISITOR_THEME_KEY);
      if (isValidThemeMode(saved)) return saved;
    } catch {
      // Ignore storage access errors
    }
    return null;
  });

  const [visitorVibgyorPreset, setVisitorVibgyorPresetState] = useState<VibgyorPresetId | null>(() => {
    try {
      const saved = localStorage.getItem(VISITOR_VIBGYOR_KEY);
      if (isValidVibgyorId(saved)) return saved;
    } catch {
      // Ignore storage access errors
    }
    return null;
  });

  const activeTheme = visitorTheme ?? siteDefaultTheme;
  const activeVibgyorPreset = visitorVibgyorPreset ?? siteVibgyorPreset;

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', activeTheme);

    if (activeTheme === 'vibgyor') {
      const preset = getVibgyorPreset(activeVibgyorPreset);
      applyVibgyorPresetVariables(root, preset);
      if (preset.isDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    } else {
      clearVibgyorPresetVariables(root);
      if (activeTheme === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    }
  }, [activeTheme, activeVibgyorPreset]);

  const setVisitorTheme = useCallback((mode: ThemeMode) => {
    setVisitorThemeState(mode);
    try {
      localStorage.setItem(VISITOR_THEME_KEY, mode);
    } catch {
      // Ignore
    }
  }, []);

  const setVisitorVibgyorPreset = useCallback((preset: VibgyorPresetId) => {
    setVisitorVibgyorPresetState(preset);
    setVisitorThemeState('vibgyor');
    try {
      localStorage.setItem(VISITOR_VIBGYOR_KEY, preset);
      localStorage.setItem(VISITOR_THEME_KEY, 'vibgyor');
    } catch {
      // Ignore
    }
  }, []);

  const resetVisitorThemeToSiteDefault = useCallback(() => {
    setVisitorThemeState(null);
    setVisitorVibgyorPresetState(null);
    try {
      localStorage.removeItem(VISITOR_THEME_KEY);
      localStorage.removeItem(VISITOR_VIBGYOR_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const syncAdminSiteDefault = useCallback(
    (defaultTheme: ThemeMode, adminVibgyorPreset: VibgyorPresetId) => {
      setSiteDefaultTheme(isValidThemeMode(defaultTheme) ? defaultTheme : 'light');
      setSiteVibgyorPreset(isValidVibgyorId(adminVibgyorPreset) ? adminVibgyorPreset : 'blue');
    },
    []
  );

  return (
    <ThemeContext.Provider
      value={{
        theme: activeTheme,
        vibgyorPreset: activeVibgyorPreset,
        hasVisitorOverride: visitorTheme !== null || visitorVibgyorPreset !== null,
        setVisitorTheme,
        setVisitorVibgyorPreset,
        resetVisitorThemeToSiteDefault,
        syncAdminSiteDefault,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
