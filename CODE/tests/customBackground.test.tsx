import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import * as DocumentPicker from 'expo-document-picker';
import { Alert, Text } from 'react-native';
import {
  getCustomBackgroundUri,
  setCustomBackgroundUri,
  clearCustomBackgroundUri,
  deleteSetting,
  getSetting,
  setSetting,
} from '../db/database';
import {
  pickAndSaveBackgroundImage,
  clearSavedBackgroundImage,
  deleteBackgroundImageFile,
  verifyBackgroundImageExists,
  isManagedBackgroundUri,
  resolveImageExtension,
} from '../services/backgroundImage';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { AudioProvider } from '../context/AudioContext';
import AppBackground, { BACKGROUND_OVERLAY_COLOR } from '../components/AppBackground';
import LibraryScreen from '../app/(tabs)/index';
import {
  resetInMemoryDb,
  seedVirtualFile,
  removeVirtualFile,
  getVirtualFiles,
} from './setup';

function BackgroundHarness() {
  const {
    themeMode,
    colors,
    backgroundImageUri,
    hasCustomBackground,
    setCustomBackground,
    clearCustomBackground,
    setThemeMode,
  } = useTheme();

  return (
    <AppBackground>
      <Text testID="theme-mode">{themeMode}</Text>
      <Text testID="theme-bg">{colors.background}</Text>
      <Text testID="has-bg">{hasCustomBackground ? 'yes' : 'no'}</Text>
      <Text testID="bg-uri">{backgroundImageUri ?? 'none'}</Text>
      <button data-testid="pick-bg" onClick={() => setCustomBackground()}>
        Pick Background
      </button>
      <button data-testid="clear-bg" onClick={() => clearCustomBackground()}>
        Clear Background
      </button>
      <button data-testid="set-crimson" onClick={() => setThemeMode('crimson_crypt')}>
        Set Crimson
      </button>
    </AppBackground>
  );
}

describe('ADR 06: User-Uploaded Custom Background Images', () => {
  beforeEach(() => {
    resetInMemoryDb();
    vi.clearAllMocks();
  });

  describe('SQLite settings persistence & reset', () => {
    it('persists, reads, updates, and clears the custom background URI in settings', async () => {
      expect(await getCustomBackgroundUri()).toBeNull();

      await setCustomBackgroundUri('file:///documents/backgrounds/bg_1.png');
      expect(await getCustomBackgroundUri()).toBe('file:///documents/backgrounds/bg_1.png');

      await setCustomBackgroundUri('file:///documents/backgrounds/bg_2.jpg');
      expect(await getCustomBackgroundUri()).toBe('file:///documents/backgrounds/bg_2.jpg');

      await clearCustomBackgroundUri();
      expect(await getCustomBackgroundUri()).toBeNull();
    });

    it('deletes arbitrary settings keys cleanly via deleteSetting', async () => {
      await setSetting('custom_key', 'value_1');
      expect(await getSetting('custom_key', 'fallback')).toBe('value_1');

      await deleteSetting('custom_key');
      expect(await getSetting('custom_key', 'fallback')).toBe('fallback');
    });
  });

  describe('Persistent storage (Paths.document/backgrounds) & cleanup', () => {
    it('copies selected image into Paths.document/backgrounds and persists URI', async () => {
      vi.spyOn(DocumentPicker, 'getDocumentAsync').mockResolvedValueOnce({
        canceled: false,
        assets: [
          {
            uri: 'file:///cache/wallpaper.png',
            name: 'wallpaper.png',
            mimeType: 'image/png',
            size: 4096,
          },
        ],
      } as any);

      const result = await pickAndSaveBackgroundImage();
      expect(result.status).toBe('saved');
      if (result.status !== 'saved') return;

      expect(result.uri).toMatch(/^file:\/\/\/documents\/backgrounds\/bg_\d+_[a-z0-9]+\.png$/);
      expect(await verifyBackgroundImageExists(result.uri)).toBe(true);
      expect(await getCustomBackgroundUri()).toBe(result.uri);
      expect(getVirtualFiles()).toEqual([result.uri]);
    });

    it('creates a unique filename on replacement and cleans up the previous & orphaned files', async () => {
      // Seed an orphaned leftover file in backgrounds/
      const orphanUri = 'file:///documents/backgrounds/bg_orphan.jpg';
      seedVirtualFile(orphanUri);

      vi.spyOn(DocumentPicker, 'getDocumentAsync')
        .mockResolvedValueOnce({
          canceled: false,
          assets: [{ uri: 'file:///cache/first.jpg', name: 'first.jpg', mimeType: 'image/jpeg' }],
        } as any)
        .mockResolvedValueOnce({
          canceled: false,
          assets: [{ uri: 'file:///cache/second.webp', name: 'second.webp', mimeType: 'image/webp' }],
        } as any);

      const first = await pickAndSaveBackgroundImage();
      expect(first.status).toBe('saved');
      if (first.status !== 'saved') return;

      // Orphan should already be cleaned up after first save
      expect(getVirtualFiles()).toEqual([first.uri]);

      const second = await pickAndSaveBackgroundImage(first.uri);
      expect(second.status).toBe('saved');
      if (second.status !== 'saved') return;

      // Replacement uses a distinct URI (no stale cache) and removes the old file
      expect(second.uri).not.toBe(first.uri);
      expect(second.uri).toMatch(/\.webp$/);
      expect(await verifyBackgroundImageExists(first.uri)).toBe(false);
      expect(await verifyBackgroundImageExists(second.uri)).toBe(true);
      expect(await getCustomBackgroundUri()).toBe(second.uri);
      expect(getVirtualFiles()).toEqual([second.uri]);
    });

    it('removes stored files and SQLite setting on clearSavedBackgroundImage', async () => {
      const storedUri = 'file:///documents/backgrounds/bg_active.png';
      seedVirtualFile(storedUri);
      await setCustomBackgroundUri(storedUri);

      await clearSavedBackgroundImage(storedUri);

      expect(await getCustomBackgroundUri()).toBeNull();
      expect(await verifyBackgroundImageExists(storedUri)).toBe(false);
      expect(getVirtualFiles()).toEqual([]);
    });

    it('refuses to delete files outside the managed backgrounds directory', async () => {
      const outsideUri = 'file:///documents/songs/my_song.mp3';
      seedVirtualFile(outsideUri);
      expect(isManagedBackgroundUri(outsideUri)).toBe(false);

      await deleteBackgroundImageFile(outsideUri);
      expect(getVirtualFiles()).toContain(outsideUri);
    });

    it('resolves safe extensions from filename or MIME type with jpg fallback', () => {
      expect(resolveImageExtension('photo.PNG', undefined)).toBe('png');
      expect(resolveImageExtension('no_ext', 'image/webp')).toBe('webp');
      expect(resolveImageExtension('weird.exe', 'application/octet-stream')).toBe('jpg');
    });
  });

  describe('Picker cancellation & missing/broken image fallback', () => {
    it('leaves existing background and files untouched when picker is canceled', async () => {
      const existingUri = 'file:///documents/backgrounds/bg_existing.jpg';
      seedVirtualFile(existingUri);
      await setCustomBackgroundUri(existingUri);

      vi.spyOn(DocumentPicker, 'getDocumentAsync').mockResolvedValueOnce({
        canceled: true,
        assets: null,
      } as any);

      const result = await pickAndSaveBackgroundImage(existingUri);
      expect(result.status).toBe('canceled');
      expect(await getCustomBackgroundUri()).toBe(existingUri);
      expect(getVirtualFiles()).toEqual([existingUri]);
    });

    it('falls back to active color theme on startup when saved file is missing and clears stale DB URI', async () => {
      // Save a URI in SQLite without seeding the file on disk (simulates deleted file)
      await setSetting('theme', 'crimson_crypt');
      await setCustomBackgroundUri('file:///documents/backgrounds/bg_deleted.jpg');

      await act(async () => {
        render(
          <ThemeProvider>
            <BackgroundHarness />
          </ThemeProvider>
        );
      });

      expect(screen.getByTestId('theme-mode').textContent).toBe('crimson_crypt');
      expect(screen.getByTestId('has-bg').textContent).toBe('no');
      expect(screen.getByTestId('bg-uri').textContent).toBe('none');
      expect(screen.queryByTestId('custom-background-image')).toBeNull();
      expect(screen.queryByTestId('custom-background-overlay')).toBeNull();
      // Stale setting should be automatically cleaned up
      expect(await getCustomBackgroundUri()).toBeNull();
    });

    it('restores saved background image on startup when file exists on disk', async () => {
      const validUri = 'file:///documents/backgrounds/bg_valid.png';
      seedVirtualFile(validUri);
      await setCustomBackgroundUri(validUri);

      await act(async () => {
        render(
          <ThemeProvider>
            <BackgroundHarness />
          </ThemeProvider>
        );
      });

      expect(screen.getByTestId('has-bg').textContent).toBe('yes');
      expect(screen.getByTestId('bg-uri').textContent).toBe(validUri);
      expect(screen.getByTestId('custom-background-image')).toBeDefined();
      expect(screen.getByTestId('custom-background-overlay')).toBeDefined();
    });
  });

  describe('AppBackground rendering & runtime image error recovery', () => {
    it('renders background image and semi-transparent dark overlay when active, and falls back on image error', async () => {
      // Intercept react-native-web's internal ImageLoader `new window.Image()` so we can
      // trigger a real runtime decode/load failure on `<Image onError={...} />`.
      const OriginalImage = window.Image;
      let lastLoadedImage: HTMLImageElement | null = null;
      class MockWindowImage extends OriginalImage {
        constructor() {
          super();
          lastLoadedImage = this;
        }
      }
      window.Image = MockWindowImage as unknown as typeof window.Image;

      try {
        vi.spyOn(DocumentPicker, 'getDocumentAsync').mockResolvedValueOnce({
          canceled: false,
          assets: [{ uri: 'file:///cache/custom.png', name: 'custom.png', mimeType: 'image/png' }],
        } as any);

        await act(async () => {
          render(
            <ThemeProvider>
              <BackgroundHarness />
            </ThemeProvider>
          );
        });

        // Initially no custom background image or overlay
        expect(screen.queryByTestId('custom-background-image')).toBeNull();
        expect(screen.queryByTestId('custom-background-overlay')).toBeNull();

        // Upload a background image
        await act(async () => {
          fireEvent.click(screen.getByTestId('pick-bg'));
        });

        const imageEl = screen.getByTestId('custom-background-image');
        const overlayEl = screen.getByTestId('custom-background-overlay');
        expect(imageEl).toBeDefined();
        expect(overlayEl).toBeDefined();
        expect(overlayEl.getAttribute('style') || '').toContain('rgba(0, 0, 0, 0.6)');
        expect(BACKGROUND_OVERLAY_COLOR).toBe('rgba(0, 0, 0, 0.60)');

        // Simulate image failing to decode/load at runtime (corrupted/unreadable file)
        expect(lastLoadedImage).not.toBeNull();
        await act(async () => {
          lastLoadedImage?.onerror?.(new Event('error'));
        });

        // Immediately falls back to active color theme and clears broken setting
        expect(screen.getByTestId('has-bg').textContent).toBe('no');
        expect(screen.queryByTestId('custom-background-image')).toBeNull();
        expect(screen.queryByTestId('custom-background-overlay')).toBeNull();
        expect(await getCustomBackgroundUri()).toBeNull();
      } finally {
        window.Image = OriginalImage;
      }
    });

    it('keeps custom background active when switching color themes and removes it on clear', async () => {
      const savedUri = 'file:///documents/backgrounds/bg_keep.jpg';
      seedVirtualFile(savedUri);
      await setCustomBackgroundUri(savedUri);

      await act(async () => {
        render(
          <ThemeProvider>
            <BackgroundHarness />
          </ThemeProvider>
        );
      });

      expect(screen.getByTestId('has-bg').textContent).toBe('yes');

      // Switch color theme -> custom background stays active
      await act(async () => {
        fireEvent.click(screen.getByTestId('set-crimson'));
      });
      expect(screen.getByTestId('theme-mode').textContent).toBe('crimson_crypt');
      expect(screen.getByTestId('has-bg').textContent).toBe('yes');

      // Clear custom background -> falls back cleanly to Crimson Crypt theme
      await act(async () => {
        fireEvent.click(screen.getByTestId('clear-bg'));
      });
      expect(screen.getByTestId('has-bg').textContent).toBe('no');
      expect(screen.queryByTestId('custom-background-image')).toBeNull();
      expect(await getCustomBackgroundUri()).toBeNull();
      expect(getVirtualFiles()).toEqual([]);
    });
  });

  describe('Library Appearance Dropdown UI controls', () => {
    it('supports uploading, replacing, and resetting the custom background from the dropdown menu', async () => {
      const alertSpy = vi.spyOn(Alert, 'alert').mockImplementation(() => {});

      vi.spyOn(DocumentPicker, 'getDocumentAsync')
        .mockResolvedValueOnce({
          canceled: false,
          assets: [{ uri: 'file:///cache/bg1.png', name: 'bg1.png', mimeType: 'image/png' }],
        } as any)
        .mockResolvedValueOnce({
          canceled: false,
          assets: [{ uri: 'file:///cache/bg2.jpg', name: 'bg2.jpg', mimeType: 'image/jpeg' }],
        } as any);

      await act(async () => {
        render(
          <ThemeProvider>
            <AudioProvider>
              <AppBackground>
                <LibraryScreen />
              </AppBackground>
            </AudioProvider>
          </ThemeProvider>
        );
      });

      // Open theme/appearance dropdown
      await act(async () => {
        fireEvent.click(screen.getByLabelText(/Tap to choose theme/i));
      });

      const uploadBtn = screen.getByLabelText('Upload custom background image');
      expect(uploadBtn).toBeDefined();
      expect(screen.queryByLabelText('Reset custom background image')).toBeNull();

      // Upload first background
      await act(async () => {
        fireEvent.click(uploadBtn);
      });

      const firstUri = await getCustomBackgroundUri();
      expect(firstUri).toMatch(/\.png$/);
      expect(screen.getByTestId('custom-background-image')).toBeDefined();

      // Re-open dropdown -> now shows Replace Background and Reset Background
      await act(async () => {
        fireEvent.click(screen.getByLabelText(/Tap to choose theme/i));
      });

      const replaceBtn = screen.getByLabelText('Replace custom background image');
      const resetBtn = screen.getByLabelText('Reset custom background image');
      expect(replaceBtn).toBeDefined();
      expect(resetBtn).toBeDefined();

      // Replace background
      await act(async () => {
        fireEvent.click(replaceBtn);
      });

      const secondUri = await getCustomBackgroundUri();
      expect(secondUri).toMatch(/\.jpg$/);
      expect(secondUri).not.toBe(firstUri);
      expect(getVirtualFiles()).toEqual([secondUri]);

      // Re-open dropdown and reset back to color theme
      await act(async () => {
        fireEvent.click(screen.getByLabelText(/Tap to choose theme/i));
      });
      await act(async () => {
        fireEvent.click(screen.getByLabelText('Reset custom background image'));
      });

      expect(await getCustomBackgroundUri()).toBeNull();
      expect(screen.queryByTestId('custom-background-image')).toBeNull();
      expect(getVirtualFiles()).toEqual([]);
      expect(alertSpy).not.toHaveBeenCalled();

      alertSpy.mockRestore();
    });

    it('handles picker cancellation silently from the UI without alerting', async () => {
      const alertSpy = vi.spyOn(Alert, 'alert').mockImplementation(() => {});
      vi.spyOn(DocumentPicker, 'getDocumentAsync').mockResolvedValueOnce({
        canceled: true,
        assets: null,
      } as any);

      await act(async () => {
        render(
          <ThemeProvider>
            <AudioProvider>
              <AppBackground>
                <LibraryScreen />
              </AppBackground>
            </AudioProvider>
          </ThemeProvider>
        );
      });

      await act(async () => {
        fireEvent.click(screen.getByLabelText(/Tap to choose theme/i));
      });
      await act(async () => {
        fireEvent.click(screen.getByLabelText('Upload custom background image'));
      });

      expect(await getCustomBackgroundUri()).toBeNull();
      expect(screen.queryByTestId('custom-background-image')).toBeNull();
      expect(alertSpy).not.toHaveBeenCalled();

      alertSpy.mockRestore();
    });
  });
});
