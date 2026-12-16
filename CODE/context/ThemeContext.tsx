// Native Sound — Theme Context (context/ThemeContext.tsx)
// Provides dynamic theme management, instant reactive styling, font fallback safety, and SQLite persistence.

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  type Theme,
  type ThemeMode,
  type ThemeColors,
  type ThemeTypography,
  DefaultTheme,
  Themes,
  isValidThemeMode,
} from '../constants/theme';
import { getSetting, setSetting } from '../services/database';

interface ThemeContextValue {
  theme: Theme;
  themeMode: ThemeMode;
  colors: ThemeColors;
  fonts: ThemeTypography;
  isBW: boolean;
  fontsReady: boolean;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  children: React.ReactNode;
  fontsReady?: boolean;
}

export function ThemeProvider({ children, fontsReady = true }: ThemeProviderProps) {
  const [themeMode, setMode] = useState<ThemeMode>('default');
  const userChangedRef = React.useRef(false);

  // Load saved theme preference on app start
  useEffect(() => {
    let cancelled = false;
    getSetting('theme', 'default')
      .then((savedMode) => {
        if (
          !cancelled &&
          !userChangedRef.current &&
          isValidThemeMode(savedMode)
        ) {
          setMode(savedMode);
        }
      })
      .catch((err) => console.warn('[ThemeContext] Error loading theme setting:', err));
    return () => {
      cancelled = true;
    };
  }, []);

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    const safeMode: ThemeMode = isValidThemeMode(mode) ? mode : 'default';
    userChangedRef.current = true;
    setMode(safeMode);
    try {
      await setSetting('theme', safeMode);
    } catch (err) {
      console.warn('[ThemeContext] Failed to persist theme:', err);
    }
  }, []);

  const toggleTheme = useCallback(async () => {
    userChangedRef.current = true;
    setMode((prev) => {
      const next: ThemeMode = prev === 'default' ? 'bw' : 'default';
      setSetting('theme', next).catch((err) =>
        console.warn('[ThemeContext] Failed to persist theme:', err)
      );
      return next;
    });
  }, []);

  const activeTheme = useMemo(() => Themes[themeMode] ?? DefaultTheme, [themeMode]);

  // Gracefully fall back to the default system font when custom fonts fail to load
  const resolvedFonts = useMemo<ThemeTypography>(() => {
    if (fontsReady) {
      return activeTheme.fonts;
    }
    return {
      ...activeTheme.fonts,
      family: undefined,
      familyBold: undefined,
      fontFamily: undefined,
      fontFamilyBold: undefined,
      disableSyntheticBold: false,
    };
  }, [activeTheme.fonts, fontsReady]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: activeTheme,
      themeMode,
      colors: activeTheme.colors,
      fonts: resolvedFonts,
      isBW: themeMode === 'bw',
      fontsReady,
      setThemeMode,
      toggleTheme,
    }),
    [activeTheme, themeMode, resolvedFonts, fontsReady, setThemeMode, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    // Fallback gracefully to DefaultTheme if used outside ThemeProvider
    return {
      theme: DefaultTheme,
      themeMode: 'default',
      colors: DefaultTheme.colors,
      fonts: DefaultTheme.fonts,
      isBW: false,
      fontsReady: true,
      setThemeMode: async () => {},
      toggleTheme: async () => {},
    };
  }
  return ctx;
}

export default ThemeContext;
