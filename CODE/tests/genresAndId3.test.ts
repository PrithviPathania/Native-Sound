/**
 * ADR 10 Tests — Genre Tagging, Built-in Presets, Custom Tags, Colors, and ID3 Metadata
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as DocumentPicker from 'expo-document-picker';
import MusicInfo from 'expo-music-info-2';
import {
  initDatabase,
  seedBuiltinGenres,
  getAllGenres,
  createGenre,
  deleteCustomGenre,
  insertTrack,
  getTrackById,
  getTrackGenres,
  addGenreToTrack,
  removeGenreFromTrack,
  setPrimaryGenre,
  applyId3GenresToTrack,
} from '../db/database';
import {
  BUILTIN_GENRE_PRESETS,
  assignGenreColor,
  getContrastRatio,
  getGenreChipThemeColors,
} from '../constants/genres';
import { parseId3Genres } from '../utils/genreParser';
import { importAudioFiles, rescanLibraryGenres } from '../services/fileImporter';
import { resetInMemoryDb } from './setup';

const REQUIRED_PRESETS = [
  'Pop', 'Rock', 'Hip-Hop', 'Rap', 'R&B', 'Soul', 'Jazz', 'Blues',
  'Classical', 'Country', 'Folk', 'Indie', 'Alternative', 'Metal', 'Punk',
  'Funk', 'Disco', 'Reggae', 'Gospel', 'Soundtrack', 'Electronic', 'House',
  'Deep House', 'Tech House', 'Techno', 'Trance', 'Drum & Bass', 'Dubstep',
  'Ambient', 'Downtempo', 'Chillout', 'Lo-fi', 'Synthwave', 'Experimental',
  'Plugg', 'Cloud',
];

describe('ADR 10: Genre Management & Presets', () => {
  beforeEach(async () => {
    resetInMemoryDb();
    vi.clearAllMocks();
    await initDatabase();
  });

  it('seeds all 36 required built-in genre presets idempotently without duplicates', async () => {
    const initial = await getAllGenres();
    const names = initial.map((g) => g.name);

    for (const preset of REQUIRED_PRESETS) {
      expect(names).toContain(preset);
    }
    expect(initial.length).toBeGreaterThanOrEqual(BUILTIN_GENRE_PRESETS.length);
    expect(initial.every((g) => g.isBuiltin && g.color.startsWith('#'))).toBe(true);

    // Re-running initDatabase and seedBuiltinGenres must NOT duplicate presets
    await initDatabase();
    await seedBuiltinGenres();
    const afterReinit = await getAllGenres();
    expect(afterReinit.length).toBe(initial.length);
  });

  it('creates globally reusable custom tags and prevents case-insensitive duplicates', async () => {
    // Built-in duplicate check: Cloud, cloud, CLOUD must resolve to the same entry
    const c1 = await createGenre('Cloud');
    const c2 = await createGenre('cloud');
    const c3 = await createGenre('  CLOUD  ');
    expect(c1.id).toBe(c2.id);
    expect(c2.id).toBe(c3.id);

    // Custom tag creation + case-insensitive matching
    const custom1 = await createGenre('Dream Pop');
    const custom2 = await createGenre('dream pop');
    const custom3 = await createGenre('DREAM   POP');
    expect(custom1.isBuiltin).toBe(false);
    expect(custom1.color).toMatch(/^#[0-9A-F]{6}$/i);
    expect(custom2.id).toBe(custom1.id);
    expect(custom3.id).toBe(custom1.id);

    // Persists globally in genres table
    const all = await getAllGenres();
    const found = all.find((g) => g.id === custom1.id);
    expect(found).toBeDefined();
    expect(found?.name).toBe('Dream Pop');
    expect(found?.color).toBe(custom1.color);
  });

  it('assigns one custom tag to multiple tracks and removes from one without deleting global tag', async () => {
    const customTag = await createGenre('Late Night Vibes');
    const t1 = await insertTrack({ title: 'Track A', artist: 'Artist A', fileUri: 'file:///a.mp3' });
    const t2 = await insertTrack({ title: 'Track B', artist: 'Artist B', fileUri: 'file:///b.mp3' });

    await addGenreToTrack(t1.id, customTag.id, { source: 'user' });
    await addGenreToTrack(t2.id, customTag.id, { source: 'user' });

    const track1Before = await getTrackById(t1.id);
    const track2Before = await getTrackById(t2.id);
    expect(track1Before?.primaryGenre).toBe('Late Night Vibes');
    expect(track2Before?.primaryGenre).toBe('Late Night Vibes');

    // Remove tag from Track A only
    await removeGenreFromTrack(t1.id, customTag.id);

    const track1After = await getTrackById(t1.id);
    const track2After = await getTrackById(t2.id);
    expect(track1After?.primaryGenre).toBeNull();
    expect(track1After?.genres).toEqual([]);
    // Track B still has the tag
    expect(track2After?.primaryGenre).toBe('Late Night Vibes');

    // Global tag still exists in genres table for future reuse
    const allGenres = await getAllGenres();
    expect(allGenres.some((g) => g.id === customTag.id)).toBe(true);
  });

  it('supports multiple genres per track and keeps primary_genre synchronized on changes', async () => {
    const all = await getAllGenres();
    const rock = all.find((g) => g.name === 'Rock')!;
    const ambient = all.find((g) => g.name === 'Ambient')!;
    const synthwave = all.find((g) => g.name === 'Synthwave')!;

    const track = await insertTrack({ title: 'Multi Tag', artist: 'Artist', fileUri: 'file:///m.mp3' });

    // First added tag automatically becomes primary
    await addGenreToTrack(track.id, rock.id, { source: 'user' });
    await addGenreToTrack(track.id, ambient.id, { source: 'user' });
    await addGenreToTrack(track.id, synthwave.id, { source: 'user' });

    let loaded = await getTrackById(track.id);
    expect(loaded?.primaryGenre).toBe('Rock');
    expect(loaded?.genres).toEqual(['Rock', 'Ambient', 'Synthwave']);

    // Promote Synthwave to primary
    await setPrimaryGenre(track.id, synthwave.id);
    loaded = await getTrackById(track.id);
    expect(loaded?.primaryGenre).toBe('Synthwave');
    expect(loaded?.genreDetails?.find((g) => g.isPrimary)?.name).toBe('Synthwave');

    // Remove primary (Synthwave) -> automatically promotes remaining tag (Ambient)
    await removeGenreFromTrack(track.id, synthwave.id);
    loaded = await getTrackById(track.id);
    expect(loaded?.primaryGenre).toBe('Ambient');
    expect(loaded?.genres).toEqual(['Ambient', 'Rock']);
  });

  it('globally deletes custom tags and resyncs tracks, while protecting built-in presets', async () => {
    const all = await getAllGenres();
    const pop = all.find((g) => g.name === 'Pop')!;
    const customTag = await createGenre('Vapor Trap');

    // Built-in preset cannot be deleted
    await expect(deleteCustomGenre(pop.id)).rejects.toThrow(/built-in/i);

    const t1 = await insertTrack({ title: 'Only Custom', artist: 'A', fileUri: 'file:///c1.mp3' });
    const t2 = await insertTrack({ title: 'Custom + Pop', artist: 'B', fileUri: 'file:///c2.mp3' });

    await addGenreToTrack(t1.id, customTag.id, { source: 'user' });
    await addGenreToTrack(t2.id, customTag.id, { source: 'user', makePrimary: true });
    await addGenreToTrack(t2.id, pop.id, { source: 'user' });

    await deleteCustomGenre(customTag.id);

    const afterGenres = await getAllGenres();
    expect(afterGenres.some((g) => g.id === customTag.id)).toBe(false);
    expect(afterGenres.some((g) => g.id === pop.id)).toBe(true);

    // t1 becomes Uncategorized (null); t2 promotes Pop to primary_genre
    expect((await getTrackById(t1.id))?.primaryGenre).toBeNull();
    expect((await getTrackById(t2.id))?.primaryGenre).toBe('Pop');
  });

  it('assigns deterministic distinguishable colors with WCAG-readable contrast in dark and light themes', async () => {
    const colorA = assignGenreColor('Hyperpop');
    const colorB = assignGenreColor('hyperpop');
    expect(colorA).toBe(colorB);

    const tag1 = await createGenre('Hyperpop');
    const tag2 = await createGenre('Shoegaze');
    expect(tag1.color).not.toBe(tag2.color);

    // Dark theme contrast check
    const darkChip = getGenreChipThemeColors(tag1.color, '#1e1e1e', false);
    expect(getContrastRatio(darkChip.textColor, '#1e1e1e')).toBeGreaterThanOrEqual(4.5);

    // Light theme contrast check
    const lightChip = getGenreChipThemeColors(tag1.color, '#FFFFFF', false);
    expect(getContrastRatio(lightChip.textColor, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);

    // Selected chip contrast check
    const selectedChip = getGenreChipThemeColors(tag1.color, '#1e1e1e', true);
    expect(getContrastRatio(selectedChip.textColor, selectedChip.backgroundColor)).toBeGreaterThanOrEqual(4.0);
  });
});

describe('ADR 10: ID3 Genre Extraction & Normalization', () => {
  beforeEach(async () => {
    resetInMemoryDb();
    vi.clearAllMocks();
    await initDatabase();
  });

  it('normalizes numeric ID3v1 codes, parenthesized tokens, and multiple delimiters', () => {
    expect(parseId3Genres('(17)')).toEqual(['Rock']);
    expect(parseId3Genres('(7)')).toEqual(['Hip-Hop']);
    expect(parseId3Genres('13')).toEqual(['Pop']);
    expect(parseId3Genres('(17)(13)')).toEqual(['Rock', 'Pop']);
    expect(parseId3Genres('(17)Rock')).toEqual(['Rock']);
    expect(parseId3Genres('(7)Hip Hop; (14)R&B')).toEqual(['Hip-Hop', 'R&B']);
    expect(parseId3Genres('Ambient / Lo-Fi, Chillout | Synthwave')).toEqual([
      'Ambient',
      'Lo-fi',
      'Chillout',
      'Synthwave',
    ]);
    expect(parseId3Genres('Jazz\0Blues\0Soul')).toEqual(['Jazz', 'Blues', 'Soul']);
    expect(parseId3Genres('  drum and bass ;  R&B/Soul  ')).toEqual([
      'Drum & Bass',
      'R&B',
      'Soul',
    ]);
    expect(parseId3Genres('')).toEqual([]);
    expect(parseId3Genres('   ')).toEqual([]);
    expect(parseId3Genres('(999)')).toEqual([]);
    expect(parseId3Genres(null)).toEqual([]);
  });

  it('extracts ID3 genre during import, reuses existing genres, and marks source as id3', async () => {
    vi.spyOn(DocumentPicker, 'getDocumentAsync').mockResolvedValueOnce({
      canceled: false,
      assets: [
        { uri: 'file:///picker/rock.mp3', name: 'Band - Anthem.mp3', mimeType: 'audio/mpeg', size: 1024 },
        { uri: 'file:///picker/untagged.mp3', name: 'Solo - Plain.mp3', mimeType: 'audio/mpeg', size: 1024 },
      ],
    } as any);

    vi.spyOn(MusicInfo, 'getMusicInfoAsync')
      .mockResolvedValueOnce({
        title: 'Anthem',
        artist: 'Band',
        album: 'Debut',
        genre: '(17); Electronic',
      })
      .mockResolvedValueOnce({
        title: 'Plain',
        artist: 'Solo',
        album: 'Acoustic',
        genre: undefined,
      });

    const genresCountBefore = (await getAllGenres()).length;
    const imported = await importAudioFiles();

    expect(imported).toHaveLength(2);
    // First track: Rock (primary) + Electronic, both source = 'id3'
    expect(imported[0].primaryGenre).toBe('Rock');
    expect(imported[0].genres).toEqual(['Rock', 'Electronic']);
    expect(imported[0].genreDetails?.every((g) => g.source === 'id3')).toBe(true);

    // Reused built-in Rock and Electronic without creating duplicates
    expect((await getAllGenres()).length).toBe(genresCountBefore);

    // Second track: no genre metadata -> Uncategorized (null)
    expect(imported[1].primaryGenre).toBeNull();
    expect(imported[1].genres).toEqual([]);
  });

  it('preserves manually assigned user tags during ID3 rescans', async () => {
    const all = await getAllGenres();
    const jazz = all.find((g) => g.name === 'Jazz')!;

    const manualTrack = await insertTrack({
      title: 'Curated Track',
      artist: 'Artist',
      fileUri: 'file:///songs/curated.mp3',
    });
    const legacyTrack = await insertTrack({
      title: 'Legacy Track',
      artist: 'Artist',
      fileUri: 'file:///songs/legacy.mp3',
    });

    // User manually assigns Jazz to manualTrack
    await addGenreToTrack(manualTrack.id, jazz.id, { source: 'user' });

    // Rescan returns Metal for both tracks
    vi.spyOn(MusicInfo, 'getMusicInfoAsync').mockResolvedValue({
      genre: '(9)Metal',
    });

    const stats = await rescanLibraryGenres();
    expect(stats.updated).toBe(1);

    // Manual user tag is completely preserved (NOT overwritten by Metal)
    const curatedTags = await getTrackGenres(manualTrack.id);
    expect(curatedTags.map((g) => g.name)).toEqual(['Jazz']);
    expect(curatedTags[0].source).toBe('user');

    // Legacy untagged track is backfilled with Metal (source = 'id3')
    const legacyTags = await getTrackGenres(legacyTrack.id);
    expect(legacyTags.map((g) => g.name)).toEqual(['Metal']);
    expect(legacyTags[0].source).toBe('id3');

    // Also verify applyId3GenresToTrack directly refuses to overwrite user tags
    await applyId3GenresToTrack(manualTrack.id, ['Punk', 'Pop']);
    expect((await getTrackGenres(manualTrack.id)).map((g) => g.name)).toEqual(['Jazz']);
  });
});
