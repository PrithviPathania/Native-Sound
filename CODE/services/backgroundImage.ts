// Native Sound — Custom Background Image Storage Service (ADR 06)
// Picks local images via expo-document-picker, copies them into persistent
// app storage (Paths.document/backgrounds), verifies local file existence,
// and cleans up replaced or removed background files to prevent orphans.

import * as DocumentPicker from 'expo-document-picker';
import { File, Directory, Paths } from 'expo-file-system';
import * as FileSystemLegacy from 'expo-file-system/legacy';
import {
  setCustomBackgroundUri,
  clearCustomBackgroundUri,
} from '../services/database';

export const BACKGROUNDS_DIR_NAME = 'backgrounds';

const SUPPORTED_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'bmp',
  'heic',
  'heif',
  'avif',
]);

const MIME_TO_EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/avif': 'avif',
};

export interface PickedBackgroundAsset {
  uri: string;
  name?: string;
  mimeType?: string;
}

export type PickAndSaveBackgroundResult =
  | { status: 'saved'; uri: string }
  | { status: 'canceled' };

/**
 * Extracts a safe image file extension from a filename or MIME type.
 */
export function resolveImageExtension(fileName?: string, mimeType?: string): string {
  if (fileName) {
    const match = fileName.toLowerCase().match(/\.([a-z0-9]+)(?:\?.*)?$/);
    if (match && SUPPORTED_EXTENSIONS.has(match[1])) {
      return match[1];
    }
  }
  if (mimeType) {
    const normalized = mimeType.toLowerCase().split(';')[0].trim();
    if (MIME_TO_EXTENSION[normalized]) {
      return MIME_TO_EXTENSION[normalized];
    }
  }
  return 'jpg';
}

/**
 * Generates a unique filename so replacing a background never hits a stale image cache.
 */
export function createUniqueBackgroundFilename(fileName?: string, mimeType?: string): string {
  const ext = resolveImageExtension(fileName, mimeType);
  const randomSuffix = Math.random().toString(36).slice(2, 10);
  return `bg_${Date.now()}_${randomSuffix}.${ext}`;
}

function getBackgroundsDirectory(): Directory {
  return new Directory(Paths.document, BACKGROUNDS_DIR_NAME);
}

/**
 * Checks whether a URI belongs to Native Sound's managed backgrounds directory.
 * Prevents ever deleting arbitrary files outside app-owned background storage.
 */
export function isManagedBackgroundUri(uri: string | null | undefined): boolean {
  if (!uri || !uri.startsWith('file://')) return false;
  try {
    const dir = getBackgroundsDirectory();
    const base = dir.uri.endsWith('/') ? dir.uri : `${dir.uri}/`;
    return uri.startsWith(base);
  } catch {
    return uri.includes(`/${BACKGROUNDS_DIR_NAME}/`);
  }
}

/**
 * Opens the system document picker filtered to image files.
 * Returns null if the user cancels or selects nothing.
 */
export async function pickBackgroundImageAsset(): Promise<PickedBackgroundAsset | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['image/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  if (!asset?.uri) {
    return null;
  }

  return {
    uri: asset.uri,
    name: asset.name,
    mimeType: asset.mimeType,
  };
}

/**
 * Reads a web blob/data URI into a persistent data URL when running in a browser
 * where native expo-file-system storage is unavailable.
 */
async function convertWebUriToDataUrl(uri: string): Promise<string> {
  if (uri.startsWith('data:image/')) {
    return uri;
  }
  if (typeof fetch === 'function' && typeof FileReader !== 'undefined') {
    const response = await fetch(uri);
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Failed to encode web image as data URL'));
        }
      };
      reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
      reader.readAsDataURL(blob);
    });
  }
  return uri;
}

/**
 * Copies a picked image into persistent app storage (`Paths.document/backgrounds`).
 */
export async function saveBackgroundImageFromSource(
  sourceUri: string,
  fileName?: string,
  mimeType?: string
): Promise<string> {
  if (!sourceUri || !sourceUri.trim()) {
    throw new Error('Source image URI is empty');
  }

  // Handle web data/blob URLs gracefully when Paths.document is unavailable
  const hasDocumentPath = Boolean(Paths && Paths.document);
  if (!hasDocumentPath) {
    if (sourceUri.startsWith('data:image/') || sourceUri.startsWith('blob:')) {
      return convertWebUriToDataUrl(sourceUri);
    }
    throw new Error('Persistent document directory is unavailable');
  }

  // On Expo Web, expo-file-system may throw when instantiating native File/Directory
  try {
    const backgroundsDir = getBackgroundsDirectory();
    if (!(await Promise.resolve(backgroundsDir.exists))) {
      await Promise.resolve(backgroundsDir.create());
    }

    const uniqueName = createUniqueBackgroundFilename(fileName, mimeType);
    const destFile = new File(backgroundsDir, uniqueName);
    const sourceFile = new File(sourceUri);

    let copied = false;
    if (typeof (sourceFile as any).copy === 'function') {
      try {
        await Promise.resolve((sourceFile as any).copy(destFile));
        copied = true;
      } catch (copyErr) {
        console.warn('[BackgroundImage] Direct copy failed, falling back to base64 write:', copyErr);
      }
    }

    if (!copied) {
      const base64Image = await sourceFile.base64();
      await destFile.write(base64Image, { encoding: 'base64' });
    }

    return destFile.uri;
  } catch (fsErr) {
    if (sourceUri.startsWith('data:image/') || sourceUri.startsWith('blob:')) {
      return convertWebUriToDataUrl(sourceUri);
    }
    throw fsErr;
  }
}

/**
 * Verifies that a stored background URI still exists on disk (or is a valid web data/http/blob URI).
 */
export async function verifyBackgroundImageExists(uri: string | null | undefined): Promise<boolean> {
  if (!uri || !uri.trim()) return false;

  if (
    uri.startsWith('data:image/') ||
    uri.startsWith('blob:') ||
    uri.startsWith('http://') ||
    uri.startsWith('https://')
  ) {
    return true;
  }

  try {
    const file = new File(uri);
    const exists = await Promise.resolve(file.exists);
    return Boolean(exists);
  } catch (err) {
    console.warn(`[BackgroundImage] Failed to verify file existence for ${uri}:`, err);
    return false;
  }
}

/**
 * Deletes a single managed custom background file from persistent storage.
 */
export async function deleteBackgroundImageFile(uri: string | null | undefined): Promise<void> {
  if (!uri || !isManagedBackgroundUri(uri)) {
    return;
  }

  try {
    const file = new File(uri);
    const exists = await Promise.resolve(file.exists);
    if (exists && typeof (file as any).delete === 'function') {
      await Promise.resolve((file as any).delete());
      return;
    }
  } catch (err) {
    console.warn(`[BackgroundImage] File.delete() failed for ${uri}, trying legacy deleteAsync:`, err);
  }

  try {
    await FileSystemLegacy.deleteAsync(uri, { idempotent: true });
  } catch (legacyErr) {
    console.warn(`[BackgroundImage] Failed to delete background file ${uri}:`, legacyErr);
  }
}

/**
 * Sweeps any orphaned files in `Paths.document/backgrounds` other than `activeUri`.
 */
export async function cleanupOrphanedBackgroundImages(activeUri?: string | null): Promise<void> {
  try {
    if (!Paths || !Paths.document) return;
    const backgroundsDir = getBackgroundsDirectory();
    const exists = await Promise.resolve(backgroundsDir.exists);
    if (!exists || typeof (backgroundsDir as any).list !== 'function') {
      return;
    }

    const entries = await Promise.resolve((backgroundsDir as any).list());
    if (!Array.isArray(entries)) return;

    for (const entry of entries) {
      const entryUri: string | undefined = entry?.uri;
      if (entryUri && entryUri !== activeUri && isManagedBackgroundUri(entryUri)) {
        try {
          if (typeof entry.delete === 'function') {
            await Promise.resolve(entry.delete());
          } else {
            await deleteBackgroundImageFile(entryUri);
          }
        } catch (err) {
          console.warn(`[BackgroundImage] Failed deleting orphan ${entryUri}:`, err);
        }
      }
    }
  } catch (err) {
    console.warn('[BackgroundImage] Orphan cleanup warning:', err);
  }
}

/**
 * Full end-to-end flow: pick local image -> copy to persistent storage ->
 * persist URI in SQLite -> clean up previous/orphaned files.
 *
 * Writes the new file and updates SQLite BEFORE deleting the previous file
 * so the user never loses their existing background if copying fails.
 */
export async function pickAndSaveBackgroundImage(
  previousUri?: string | null
): Promise<PickAndSaveBackgroundResult> {
  const asset = await pickBackgroundImageAsset();
  if (!asset) {
    return { status: 'canceled' };
  }

  const savedUri = await saveBackgroundImageFromSource(asset.uri, asset.name, asset.mimeType);
  await setCustomBackgroundUri(savedUri);

  // Clean up previous background file (and any leftover orphans) after new one is safely saved
  if (previousUri && previousUri !== savedUri) {
    await deleteBackgroundImageFile(previousUri);
  }
  await cleanupOrphanedBackgroundImages(savedUri);

  return { status: 'saved', uri: savedUri };
}

/**
 * Clears the persisted custom background URI from SQLite and removes stored files.
 */
export async function clearSavedBackgroundImage(currentUri?: string | null): Promise<void> {
  await clearCustomBackgroundUri();
  if (currentUri) {
    await deleteBackgroundImageFile(currentUri);
  }
  await cleanupOrphanedBackgroundImages(null);
}
