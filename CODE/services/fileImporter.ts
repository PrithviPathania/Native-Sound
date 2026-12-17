// Native Sound — File Importer Service
// Uses expo-music-info-2 for ID3 tags (including TCON genre) and expo-audio for duration extraction.

import * as DocumentPicker from 'expo-document-picker';
import { File, Directory, Paths } from 'expo-file-system';
import MusicInfo from 'expo-music-info-2';
import {
  applyId3GenresToTrack,
  getAllTracks,
  insertTrack,
} from '../db/database';
import { readAudioDurationAsync } from '../utils/audioDuration';
import { parseId3Genres } from '../utils/genreParser';
import type { Track } from '../types/track';

export { readAudioDurationAsync, parseId3Genres };

export async function importAudioFiles(): Promise<Track[]> {
  // Step 1 — Open document picker (do NOT copy to cache)
  const result = await DocumentPicker.getDocumentAsync({
    type: ['audio/*', 'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-m4a', 'audio/flac'],
    copyToCacheDirectory: false,
    multiple: true,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return [];
  }

  // Step 2 — Ensure persistent directories using modern Directory API
  const songsDir = new Directory(Paths.document, 'songs');
  const artworksDir = new Directory(Paths.document, 'artworks');

  if (!(await songsDir.exists)) {
    await songsDir.create();
  }
  if (!(await artworksDir.exists)) {
    await artworksDir.create();
  }

  const importedTracks: Track[] = [];

  for (let i = 0; i < result.assets.length; i++) {
    const asset = result.assets[i];
    const sourceUri = asset.uri;
    const originalName = asset.name || `track_${Date.now()}_${i}.mp3`;

    const safeName = `${Date.now()}_${i}_${originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const destFile = new File(songsDir, safeName);

    try {
      // Step 3 — Read source audio file as base64 and write to persistent storage
      const sourceFile = new File(sourceUri);
      const base64Audio = await sourceFile.base64();
      await destFile.write(base64Audio, { encoding: 'base64' });

      // Metadata defaults from filename
      const nameWithoutExt = originalName.replace(/\.[^/.]+$/, '').trim();
      let title = nameWithoutExt || 'Unknown Title';
      let artist = 'Unknown Artist';
      let album = 'Unknown Album';
      let duration: number | undefined;
      let artworkUri: string | undefined;
      let extractedGenres: string[] = [];

      // Parse "Artist - Title" filename format if present as default
      if (nameWithoutExt.includes(' - ')) {
        const parts = nameWithoutExt.split(' - ');
        if (parts.length >= 2 && parts[0].trim() && parts[1].trim()) {
          artist = parts[0].trim();
          title = parts.slice(1).join(' - ').trim();
        }
      }

      // Step 4 — Extract ID3 metadata (including TCON genre) using expo-music-info-2
      try {
        const metadata = await MusicInfo.getMusicInfoAsync(destFile.uri, {
          title: true,
          artist: true,
          album: true,
          genre: true,
          picture: true,
        });

        if (metadata) {
          if (metadata.title?.trim()) title = metadata.title.trim();
          if (metadata.artist?.trim()) artist = metadata.artist.trim();
          if (metadata.album?.trim()) album = metadata.album.trim();
          if (metadata.genre) {
            extractedGenres = parseId3Genres(metadata.genre);
          }

          if (metadata.picture?.pictureData) {
            try {
              const rawPic = metadata.picture.pictureData;
              const base64Clean = rawPic.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
              let ext = 'jpg';
              if (rawPic.includes('image/png')) ext = 'png';

              const artFile = new File(artworksDir, `art_${Date.now()}_${i}.${ext}`);
              await artFile.write(base64Clean, { encoding: 'base64' });
              artworkUri = artFile.uri;
            } catch (artErr) {
              console.warn('[Importer] Failed saving artwork picture:', artErr);
              artworkUri = metadata.picture.pictureData;
            }
          }
        }
      } catch (metaErr) {
        console.warn(`[Importer] MusicInfo metadata extraction failed for ${originalName}:`, metaErr);
      }

      // Step 5 — Extract duration asynchronously via expo-audio player
      duration = await readAudioDurationAsync(destFile.uri);
      const durationInSeconds = !duration || isNaN(duration) || duration <= 0 ? 0 : Math.round(duration);

      // Step 6 — Save track record to SQLite database
      const newTrack = await insertTrack({
        title,
        artist,
        album,
        fileUri: destFile.uri,
        duration: durationInSeconds,
        artworkUri,
        primaryGenre: null,
      });

      // Step 7 — Normalize & persist ID3 genres with source = 'id3'
      if (extractedGenres.length > 0) {
        try {
          const assigned = await applyId3GenresToTrack(newTrack.id, extractedGenres);
          const primary = assigned.find((g) => g.isPrimary) ?? assigned[0] ?? null;
          newTrack.genreDetails = assigned;
          newTrack.genres = assigned.map((g) => g.name);
          newTrack.primaryGenre = primary?.name ?? null;
          newTrack.primaryGenreColor = primary?.color ?? null;
        } catch (genreErr) {
          console.warn(`[Importer] Failed saving ID3 genres for ${originalName}:`, genreErr);
        }
      }

      importedTracks.push(newTrack);
    } catch (importErr) {
      console.error(`[Importer] Failed importing file ${originalName}:`, importErr);
    }
  }

  return importedTracks;
}

/**
 * Optional background migration/rescan utility to backfill ID3 TCON genre metadata
 * for previously imported tracks.
 * Never overwrites tracks that already have manually assigned user tags (`source = 'user'`).
 */
export async function rescanLibraryGenres(): Promise<{ scanned: number; updated: number }> {
  let scanned = 0;
  let updated = 0;

  try {
    const tracks = await getAllTracks();
    for (const track of tracks) {
      const uri = track.uri || track.fileUri;
      if (!uri) continue;

      // Skip tracks that already have manual user-assigned genres
      if (track.genreDetails?.some((g) => g.source === 'user')) {
        continue;
      }

      scanned += 1;
      try {
        const metadata = await MusicInfo.getMusicInfoAsync(uri, {
          title: false,
          artist: false,
          album: false,
          genre: true,
          picture: false,
        });

        if (metadata?.genre) {
          const parsed = parseId3Genres(metadata.genre);
          if (parsed.length > 0) {
            const beforeCount = track.genreDetails?.length ?? 0;
            const after = await applyId3GenresToTrack(track.id, parsed);
            if (after.length > beforeCount) {
              updated += 1;
            }
          }
        }
      } catch (err) {
        console.warn(`[Importer] ID3 genre rescan failed for track ${track.id}:`, err);
      }
    }
  } catch (err) {
    console.warn('[Importer] rescanLibraryGenres error:', err);
  }

  return { scanned, updated };
}
