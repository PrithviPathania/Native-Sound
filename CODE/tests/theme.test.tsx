import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import {
  DefaultTheme,
  BWTheme,
  CrimsonCryptTheme,
  AsylumTapeTheme,
  SpectralFogTheme,
  OccultGrimoireTheme,
  AbyssalVoidTheme,
  Themes,
  THEME_OPTIONS,
  isValidThemeMode,
} from '../constants/theme';
import { getSetting, setSetting } from '../db/database';
import { resetInMemoryDb } from './setup';
import LibraryScreen from '../app/(tabs)/index';
import { AudioProvider } from '../context/AudioContext';

function ThemeConsumerTestComponent() {
  const { themeMode, colors, fonts, isBW, toggleTheme, setThemeMode } = useTheme();
  return (
    <div>
      <span data-testid="mode">{themeMode}</span>
      <span data-testid="font">{fonts.family ?? 'system'}</span>
      <span data-testid="font-bold">{fonts.familyBold ?? 'system'}</span>
      <span data-testid="primary-color">{colors.primary}</span>
      <span data-testid="danger-color">{colors.danger}</span>
      <span data-testid="bg-color">{colors.background}</span>
      <span data-testid="is-bw">{isBW ? 'yes' : 'no'}</span>
      <button data-testid="toggle-btn" onClick={toggleTheme}>
        Toggle
      </button>
      <button data-testid="set-bw-btn" onClick={() => setThemeMode('bw')}>
        Set BW
      </button>
      <button data-testid="set-crimson-btn" onClick={() => setThemeMode('crimson_crypt')}>
        Set Crimson
      </button>
      <button data-testid="set-abyssal-btn" onClick={() => setThemeMode('abyssal_void')}>
        Set Abyssal
      </button>
    </div>
  );
}

describe('Theme System & Multi-Theme Architecture', () => {
  beforeEach(() => {
    resetInMemoryDb();
    vi.clearAllMocks();
  });

  describe('Theme Definitions', () => {
    it('defines DefaultTheme with Inter fonts and standard colors', () => {
      expect(DefaultTheme.fonts.family).toBe('Inter');
      expect(DefaultTheme.fonts.familyBold).toBe('Inter-Bold');
      expect(DefaultTheme.colors.primary).toBe('#0d6efd');
      expect(DefaultTheme.colors.danger).toBe('#dc3545');
    });

    it('defines BWTheme with "Junge-Regular" font and pure white monochrome accents', () => {
      expect(BWTheme.fonts.family).toBe('Junge-Regular');
      expect(BWTheme.fonts.familyBold).toBe('Junge-Regular');
      expect(BWTheme.colors.primary).toBe('#ffffff');
      expect(BWTheme.colors.danger).toBe('#ffffff');
      expect(BWTheme.colors.textPrimary).toBe('#ffffff');
      expect(BWTheme.colors.iconColor).toBe('#ffffff');
    });

    it('defines all 5 dark horror themes with exact color tokens and custom TTF fonts', () => {
      expect(THEME_OPTIONS).toHaveLength(7);
      expect(THEME_OPTIONS.map((t) => t.key)).toEqual([
        'default',
        'bw',
        'crimson_crypt',
        'asylum_tape',
        'spectral_fog',
        'occult_grimoire',
        'abyssal_void',
      ]);

      // 1. Crimson Crypt
      expect(CrimsonCryptTheme.fonts.family).toBe('Cinzel');
      expect(CrimsonCryptTheme.colors.background).toBe('#0D0A0B');
      expect(CrimsonCryptTheme.colors.surface).toBe('#1A1315');
      expect(CrimsonCryptTheme.colors.border).toBe('#4A1C24');
      expect(CrimsonCryptTheme.colors.textPrimary).toBe('#EFE6E8');
      expect(CrimsonCryptTheme.colors.textMuted).toBe('#B39CA0');
      expect(CrimsonCryptTheme.colors.primary).toBe('#C93B4B');
      expect(CrimsonCryptTheme.colors.cardIconBg).toBe('#C93B4B');
      expect(CrimsonCryptTheme.colors.cardIconColor).toBe('#EFE6E8');

      // 2. Asylum Tape
      expect(AsylumTapeTheme.fonts.family).toBe('Special Elite');
      expect(AsylumTapeTheme.colors.background).toBe('#0F1210');
      expect(AsylumTapeTheme.colors.surface).toBe('#191E1B');
      expect(AsylumTapeTheme.colors.border).toBe('#343E37');
      expect(AsylumTapeTheme.colors.textPrimary).toBe('#E4E8DF');
      expect(AsylumTapeTheme.colors.textMuted).toBe('#99A396');
      expect(AsylumTapeTheme.colors.primary).toBe('#C8A24A');
      expect(AsylumTapeTheme.colors.trashIconColor).toBe('#A85544');
      expect(AsylumTapeTheme.colors.cardIconBg).toBe('#2F251D');

      // 3. Spectral Fog
      expect(SpectralFogTheme.fonts.family).toBe('IM Fell English');
      expect(SpectralFogTheme.colors.background).toBe('#0B1014');
      expect(SpectralFogTheme.colors.surface).toBe('#141E24');
      expect(SpectralFogTheme.colors.border).toBe('#2B3E47');
      expect(SpectralFogTheme.colors.textPrimary).toBe('#E3ECF0');
      expect(SpectralFogTheme.colors.textMuted).toBe('#94A8B2');
      expect(SpectralFogTheme.colors.primary).toBe('#68B5B8');
      expect(SpectralFogTheme.colors.cardIconBg).toBe('#1D2C33');

      // 4. Occult Grimoire
      expect(OccultGrimoireTheme.fonts.family).toBe('Pirata One');
      expect(OccultGrimoireTheme.colors.background).toBe('#0E0B12');
      expect(OccultGrimoireTheme.colors.surface).toBe('#191421');
      expect(OccultGrimoireTheme.colors.border).toBe('#3B2D4D');
      expect(OccultGrimoireTheme.colors.textPrimary).toBe('#ECE7F2');
      expect(OccultGrimoireTheme.colors.textMuted).toBe('#A499B3');
      expect(OccultGrimoireTheme.colors.primary).toBe('#A275D6');
      expect(OccultGrimoireTheme.colors.danger).toBe('#C25E7A');
      expect(OccultGrimoireTheme.colors.cardIconBg).toBe('#2A1F38');
      expect(OccultGrimoireTheme.colors.cardIconLikedBg).toBe('#3A212C');

      // 5. Abyssal Void
      expect(AbyssalVoidTheme.fonts.family).toBe('Syne');
      expect(AbyssalVoidTheme.colors.background).toBe('#090D12');
      expect(AbyssalVoidTheme.colors.surface).toBe('#131A24');
      expect(AbyssalVoidTheme.colors.border).toBe('#2A3647');
      expect(AbyssalVoidTheme.colors.textPrimary).toBe('#E6ECF5');
      expect(AbyssalVoidTheme.colors.textMuted).toBe('#92A0B5');
      expect(AbyssalVoidTheme.colors.primary).toBe('#5EC49E');
      expect(AbyssalVoidTheme.colors.dropdownBorder).toBe('#5EC49E');
      expect(AbyssalVoidTheme.colors.cardIconBg).toBe('#1B2634');

      expect(Object.keys(Themes)).toHaveLength(7);
      expect(isValidThemeMode('occult_grimoire')).toBe(true);
      expect(isValidThemeMode('unknown_theme')).toBe(false);
    });
  });

  describe('Database Settings Key-Value Store', () => {
    it('stores and retrieves settings via SQLite', async () => {
      const initial = await getSetting('theme', 'default');
      expect(initial).toBe('default');

      await setSetting('theme', 'crimson_crypt');
      const updated = await getSetting('theme', 'default');
      expect(updated).toBe('crimson_crypt');
    });
  });

  describe('ThemeProvider & useTheme', () => {
    it('renders with default theme and cycles between default and BW themes', async () => {
      await act(async () => {
        render(
          <ThemeProvider>
            <ThemeConsumerTestComponent />
          </ThemeProvider>
        );
      });

      expect(screen.getByTestId('mode').textContent).toBe('default');
      expect(screen.getByTestId('font').textContent).toBe('Inter');
      expect(screen.getByTestId('primary-color').textContent).toBe('#0d6efd');
      expect(screen.getByTestId('is-bw').textContent).toBe('no');

      // Cycle 1: default -> bw
      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle-btn'));
      });

      expect(screen.getByTestId('mode').textContent).toBe('bw');
      expect(screen.getByTestId('font').textContent).toBe('Junge-Regular');
      expect(screen.getByTestId('is-bw').textContent).toBe('yes');

      // Cycle 2: bw -> default
      await act(async () => {
        fireEvent.click(screen.getByTestId('toggle-btn'));
      });

      expect(screen.getByTestId('mode').textContent).toBe('default');
      expect(screen.getByTestId('font').textContent).toBe('Inter');
      expect(screen.getByTestId('is-bw').textContent).toBe('no');
    });

    it('persists horror theme selection and restores it on remount', async () => {
      const { unmount } = await act(async () =>
        render(
          <ThemeProvider>
            <ThemeConsumerTestComponent />
          </ThemeProvider>
        )
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('set-crimson-btn'));
      });

      expect(screen.getByTestId('mode').textContent).toBe('crimson_crypt');
      expect(screen.getByTestId('font').textContent).toBe('Cinzel');
      expect(screen.getByTestId('bg-color').textContent).toBe('#0D0A0B');
      expect(await getSetting('theme', 'default')).toBe('crimson_crypt');

      unmount();

      // Simulate app restart — ThemeProvider hydrates from SQLite
      await act(async () => {
        render(
          <ThemeProvider>
            <ThemeConsumerTestComponent />
          </ThemeProvider>
        );
      });

      expect(screen.getByTestId('mode').textContent).toBe('crimson_crypt');
      expect(screen.getByTestId('font').textContent).toBe('Cinzel');
    });

    it('falls back to system font when fontsReady is false', async () => {
      await act(async () => {
        render(
          <ThemeProvider fontsReady={false}>
            <ThemeConsumerTestComponent />
          </ThemeProvider>
        );
      });

      await act(async () => {
        fireEvent.click(screen.getByTestId('set-abyssal-btn'));
      });

      expect(screen.getByTestId('mode').textContent).toBe('abyssal_void');
      expect(screen.getByTestId('font').textContent).toBe('system');
      expect(screen.getByTestId('font-bold').textContent).toBe('system');
      expect(screen.getByTestId('primary-color').textContent).toBe('#5EC49E');
    });
  });

  describe('Library Screen Theme Dropdown', () => {
    it('renders the theme dropdown trigger and switches between BW and horror themes', async () => {
      await act(async () => {
        render(
          <ThemeProvider>
            <AudioProvider>
              <LibraryScreen />
            </AudioProvider>
          </ThemeProvider>
        );
      });

      const dropdownTrigger = screen.getByLabelText(/Tap to choose theme/i);
      expect(dropdownTrigger).toBeDefined();
      expect(screen.getByLabelText('Native Sound Logo')).toBeDefined();
      expect(screen.getByText('Classic')).toBeDefined();

      // Tap trigger to open dropdown
      await act(async () => {
        fireEvent.click(dropdownTrigger);
      });

      // Verify BW and horror theme options are present
      const bwOption = screen.getByLabelText('Switch to BW theme');
      expect(bwOption).toBeDefined();
      expect(screen.getByLabelText('Switch to Crimson Crypt theme')).toBeDefined();
      expect(screen.getByLabelText('Switch to Asylum Tape theme')).toBeDefined();
      expect(screen.getByLabelText('Switch to Spectral Fog theme')).toBeDefined();
      expect(screen.getByLabelText('Switch to Occult Grimoire theme')).toBeDefined();
      expect(screen.getByLabelText('Switch to Abyssal Void theme')).toBeDefined();

      // Click BW option
      await act(async () => {
        fireEvent.click(bwOption);
      });
      expect(screen.getByText('BW')).toBeDefined();

      // Re-open dropdown and switch to Occult Grimoire
      await act(async () => {
        fireEvent.click(screen.getByLabelText(/Tap to choose theme/i));
      });
      await act(async () => {
        fireEvent.click(screen.getByLabelText('Switch to Occult Grimoire theme'));
      });
      expect(screen.getByText('Occult Grimoire')).toBeDefined();
    });
  });
});
