// Native Sound — Theme Context (context/ThemeContext.tsx)
// Provides dynamic theme management, instant reactive styling, font fallback safety,
// user-uploaded custom background images (ADR 06), and SQLite persistence.

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  type Theme,
  type ThemeMode,
  type ThemeColors,
  type ThemeTypography,
  DefaultTheme,
  Themes,
  isValidThemeMode,
} from '../constants/theme';
import {
  getSetting,
  setSetting,
  getCustomBackgroundUri,
  setCustomBackgroundUri,
  clearCustomBackgroundUri,
} from '../services/database';
import {
  pickAndSaveBackgroundImage,
  clearSavedBackgroundImage,
  verifyBackgroundImageExists,
} from '../services/backgroundImage';

export type BackgroundUpdateStatus = 'saved' | 'canceled' | 'error';

interface ThemeContextValue {
  theme: Theme;
  themeMode: ThemeMode;
  colors: ThemeColors;
  fonts: ThemeTypography;
  isBW: boolean;
  fontsReady: boolean;
  backgroundImageUri: string | null;
  hasCustomBackground: boolean;
  isUpdatingBackground: boolean;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
  setCustomBackground: () => Promise<BackgroundUpdateStatus>;
  setBackgroundImageUri: (uri: string | null) => Promise<void>;
  clearCustomBackground: () => Promise<void>;
  reportBackgroundLoadError: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  children: React.ReactNode;
  fontsReady?: boolean;
}

export function ThemeProvider({ children, fontsReady = true }: ThemeProviderProps) {
  const [themeMode, setMode] = useState<ThemeMode>('default');
  const [backgroundImageUri, setBackgroundImageUriState] = useState<string | null>(null);
  const [isUpdatingBackground, setIsUpdatingBackground] = useState(false);

  const userChangedRef = useRef(false);
  const userChangedBackgroundRef = useRef(false);
  const backgroundUriRef = useRef<string | null>(null);
  const isUpdatingBackgroundRef = useRef(false);

  useEffect(() => {
    backgroundUriRef.current = backgroundImageUri;
  }, [backgroundImageUri]);

  // Load saved theme preference and custom background image on app start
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

    getCustomBackgroundUri()
      .then(async (savedUri) => {
        if (cancelled || userChangedBackgroundRef.current || !savedUri) {
          return;
        }
        const exists = await verifyBackgroundImageExists(savedUri);
        if (cancelled || userChangedBackgroundRef.current) {
          return;
        }
        if (exists) {
          backgroundUriRef.current = savedUri;
          setBackgroundImageUriState(savedUri);
        } else {
          console.warn(
            '[ThemeContext] Saved custom background file is missing; falling back to active theme:',
            savedUri
          );
          await clearCustomBackgroundUri();
        }
      })
      .catch((err) => console.warn('[ThemeContext] Error loading custom background:', err));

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

  const clearCustomBackground = useCallback(async () => {
    const previousUri = backgroundUriRef.current;
    userChangedBackgroundRef.current = true;
    backgroundUriRef.current = null;
    setBackgroundImageUriState(null);
    try {
      await clearSavedBackgroundImage(previousUri);
    } catch (err) {
      console.warn('[ThemeContext] Failed to clear custom background:', err);
    }
  }, []);

  const setBackgroundImageUri = useCallback(
    async (uri: string | null) => {
      const trimmed = uri?.trim() ?? '';
      if (!trimmed) {
        await clearCustomBackground();
        return;
      }
      userChangedBackgroundRef.current = true;
      backgroundUriRef.current = trimmed;
      setBackgroundImageUriState(trimmed);
      try {
        await setCustomBackgroundUri(trimmed);
      } catch (err) {
        console.warn('[ThemeContext] Failed to persist custom background URI:', err);
      }
    },
    [clearCustomBackground]
  );

  const setCustomBackground = useCallback(async (): Promise<BackgroundUpdateStatus> => {
    if (isUpdatingBackgroundRef.current) {
      return 'canceled';
    }
    isUpdatingBackgroundRef.current = true;
    setIsUpdatingBackground(true);

    try {
      const result = await pickAndSaveBackgroundImage(backgroundUriRef.current);
      if (result.status === 'canceled') {
        return 'canceled';
      }
      userChangedBackgroundRef.current = true;
      backgroundUriRef.current = result.uri;
      setBackgroundImageUriState(result.uri);
      return 'saved';
    } catch (err) {
      console.warn('[ThemeContext] Failed to set custom background image:', err);
      return 'error';
    } finally {
      isUpdatingBackgroundRef.current = false;
      setIsUpdatingBackground(false);
    }
  }, []);

  const reportBackgroundLoadError = useCallback(() => {
    const brokenUri = backgroundUriRef.current;
    if (!brokenUri) return;
    console.warn(
      '[ThemeContext] Custom background image failed to load; reverting to active theme:',
      brokenUri
    );
    userChangedBackgroundRef.current = true;
    backgroundUriRef.current = null;
    setBackgroundImageUriState(null);
    clearSavedBackgroundImage(brokenUri).catch((err) =>
      console.warn('[ThemeContext] Failed to clean up unreadable background image:', err)
    );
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

  const hasCustomBackground = Boolean(backgroundImageUri);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: activeTheme,
      themeMode,
      colors: activeTheme.colors,
      fonts: resolvedFonts,
      isBW: themeMode === 'bw',
      fontsReady,
      backgroundImageUri,
      hasCustomBackground,
      isUpdatingBackground,
      setThemeMode,
      toggleTheme,
      setCustomBackground,
      setBackgroundImageUri,
      clearCustomBackground,
      reportBackgroundLoadError,
    }),
    [
      activeTheme,
      themeMode,
      resolvedFonts,
      fontsReady,
      backgroundImageUri,
      hasCustomBackground,
      isUpdatingBackground,
      setThemeMode,
      toggleTheme,
      setCustomBackground,
      setBackgroundImageUri,
      clearCustomBackground,
      reportBackgroundLoadError,
    ]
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
      backgroundImageUri: null,
      hasCustomBackground: false,
      isUpdatingBackground: false,
      setThemeMode: async () => {},
      toggleTheme: async () => {},
      setCustomBackground: async () => 'canceled',
      setBackgroundImageUri: async () => {},
      clearCustomBackground: async () => {},
      reportBackgroundLoadError: () => {},
    };
  }
  return ctx;
}

export default ThemeContext;
