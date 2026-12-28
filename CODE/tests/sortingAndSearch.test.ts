/**
 * ADR 11 & Title-Only Search Tests
 * Covers all 4 sort modes (asc/desc), Uncategorized-last ordering, custom tags in sorting,
 * multi-tag filtering, independent persistent preferences, and strict title-only search.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  initDatabase,
  insertTrack,
  getAllTracks,
  getLikedTracks,
  toggleLikeTrack,
  getAllGenres,
  createGenre,
  addGenreToTrack,
  setPrimaryGenre,
  getSortPreference,
  setSortPreference,
} from '../db/database';
import { resetInMemoryDb } from './setup';

describe('ADR 11: Library Sorting, Multi-Tag Filtering & Title-Only Search', () => {
  beforeEach(async () => {
    resetInMemoryDb();
    await initDatabase();
  });

  async function seedSampleTracks() {
    const allGenres = await getAllGenres();
    const rock = allGenres.find((g) => g.name === 'Rock')!;
    const ambient = allGenres.find((g) => g.name === 'Ambient')!;
    const electronic = allGenres.find((g) => g.name === 'Electronic')!;
    const customCloudRap = await createGenre('Midnight Synth');

    const t1 = await insertTrack({
      title: 'Zebra Dawn',
      artist: 'Bravo',
      album: 'Solar Echoes',
      fileUri: 'file:///songs/1.mp3',
      dateAdded: '2026-01-01T10:00:00.000Z',
    });
    const t2 = await insertTrack({
      title: 'Alpha Horizon',
      artist: 'Charlie',
      album: 'Neon Drift',
      fileUri: 'file:///songs/2.mp3',
      dateAdded: '2026-01-03T10:00:00.000Z',
    });
    const t3 = await insertTrack({
      title: 'Midnight Echo',
      artist: 'Alpha',
      album: 'Velvet Noise',
      fileUri: 'file:///songs/3.mp3',
      dateAdded: '2026-01-02T10:00:00.000Z',
    });
    const t4 = await insertTrack({
      title: 'Quiet Storm',
      artist: 'Alpha',
      album: 'Untagged Album',
      fileUri: 'file:///songs/4.mp3',
      dateAdded: '2026-01-04T10:00:00.000Z',
    });

    // t1: Rock (primary) + Electronic
    await addGenreToTrack(t1.id, rock.id, { source: 'user', makePrimary: true });
    await addGenreToTrack(t1.id, electronic.id, { source: 'user' });
    // t2: Ambient (primary)
    await addGenreToTrack(t2.id, ambient.id, { source: 'user', makePrimary: true });
    // t3: Midnight Synth (custom tag, primary) + Electronic
    await addGenreToTrack(t3.id, customCloudRap.id, { source: 'user', makePrimary: true });
    await addGenreToTrack(t3.id, electronic.id, { source: 'user' });
    // t4: Uncategorized (no genre)

    return { t1, t2, t3, t4, rock, ambient, electronic, customCloudRap };
  }

  it('sorts by Date Added (desc newest first and asc oldest first)', async () => {
    await seedSampleTracks();

    const desc = await getAllTracks({ sortBy: 'date_added', sortDir: 'desc' });
    expect(desc.map((t) => t.title)).toEqual([
      'Quiet Storm',
      'Alpha Horizon',
      'Midnight Echo',
      'Zebra Dawn',
    ]);

    const asc = await getAllTracks({ sortBy: 'date_added', sortDir: 'asc' });
    expect(asc.map((t) => t.title)).toEqual([
      'Zebra Dawn',
      'Midnight Echo',
      'Alpha Horizon',
      'Quiet Storm',
    ]);
  });

  it('sorts by Artist (A-Z and Z-A) with deterministic Title tie-breaking', async () => {
    await seedSampleTracks();

    const asc = await getAllTracks({ sortBy: 'artist', sortDir: 'asc' });
    // Alpha has Midnight Echo and Quiet Storm -> Midnight Echo before Quiet Storm
    expect(asc.map((t) => t.title)).toEqual([
      'Midnight Echo',
      'Quiet Storm',
      'Zebra Dawn',
      'Alpha Horizon',
    ]);

    const desc = await getAllTracks({ sortBy: 'artist', sortDir: 'desc' });
    expect(desc.map((t) => t.title)).toEqual([
      'Alpha Horizon',
      'Zebra Dawn',
      'Quiet Storm',
      'Midnight Echo',
    ]);
  });

  it('sorts by Title (A-Z and Z-A)', async () => {
    await seedSampleTracks();

    const asc = await getAllTracks({ sortBy: 'title', sortDir: 'asc' });
    expect(asc.map((t) => t.title)).toEqual([
      'Alpha Horizon',
      'Midnight Echo',
      'Quiet Storm',
      'Zebra Dawn',
    ]);

    const desc = await getAllTracks({ sortBy: 'title', sortDir: 'desc' });
    expect(desc.map((t) => t.title)).toEqual([
      'Zebra Dawn',
      'Quiet Storm',
      'Midnight Echo',
      'Alpha Horizon',
    ]);
  });

  it('sorts by Genre (including custom tags), puts Uncategorized LAST in both directions, and updates immediately on primary change', async () => {
    const { t1, ambient } = await seedSampleTracks();

    // ASC: Ambient (t2) -> Midnight Synth (t3) -> Rock (t1) -> Uncategorized (t4)
    const asc = await getAllTracks({ sortBy: 'genre', sortDir: 'asc' });
    expect(asc.map((t) => t.primaryGenre)).toEqual([
      'Ambient',
      'Midnight Synth',
      'Rock',
      null,
    ]);
    expect(asc[3].title).toBe('Quiet Storm');

    // DESC: Rock (t1) -> Midnight Synth (t3) -> Ambient (t2) -> Uncategorized (t4 STILL LAST!)
    const desc = await getAllTracks({ sortBy: 'genre', sortDir: 'desc' });
    expect(desc.map((t) => t.primaryGenre)).toEqual([
      'Rock',
      'Midnight Synth',
      'Ambient',
      null,
    ]);
    expect(desc[3].title).toBe('Quiet Storm');

    // Changing t1's primary tag to Ambient immediately moves it into the Ambient group
    await setPrimaryGenre(t1.id, ambient.id);
    const updatedAsc = await getAllTracks({ sortBy: 'genre', sortDir: 'asc' });
    // Ambient has t1 (Bravo) and t2 (Charlie) -> sorted by artist tie-breaker: Bravo before Charlie!
    expect(updatedAsc.map((t) => t.title)).toEqual([
      'Zebra Dawn',
      'Alpha Horizon',
      'Midnight Echo',
      'Quiet Storm',
    ]);
  });

  it('filters by one or multiple tags (OR semantics, including custom & secondary tags) combined with sorting', async () => {
    const { rock, ambient, electronic, customCloudRap } = await seedSampleTracks();

    // Filter by secondary tag (Electronic -> t1 and t3)
    const elec = await getAllTracks({
      genreIds: [electronic.id],
      sortBy: 'title',
      sortDir: 'asc',
    });
    expect(elec.map((t) => t.title)).toEqual(['Midnight Echo', 'Zebra Dawn']);

    // Filter by custom tag (Midnight Synth -> t3)
    const customOnly = await getAllTracks({ genreIds: [customCloudRap.id] });
    expect(customOnly.map((t) => t.title)).toEqual(['Midnight Echo']);

    // Multi-tag filter: Ambient OR Rock -> t2 and t1, sorted by Title DESC
    const multi = await getAllTracks({
      genreIds: [ambient.id, rock.id],
      sortBy: 'title',
      sortDir: 'desc',
    });
    expect(multi.map((t) => t.title)).toEqual(['Zebra Dawn', 'Alpha Horizon']);
  });

  it('persists Library and Liked Songs sort preferences independently', async () => {
    // Defaults
    expect(await getSortPreference('library')).toEqual({ sortBy: 'date_added', sortDir: 'desc' });
    expect(await getSortPreference('liked')).toEqual({ sortBy: 'date_added', sortDir: 'desc' });

    await setSortPreference('library', { sortBy: 'genre', sortDir: 'asc' });
    await setSortPreference('liked', { sortBy: 'artist', sortDir: 'desc' });

    expect(await getSortPreference('library')).toEqual({ sortBy: 'genre', sortDir: 'asc' });
    expect(await getSortPreference('liked')).toEqual({ sortBy: 'artist', sortDir: 'desc' });

    // Verify Liked Songs query respects sorting
    const { t1, t2, t3 } = await seedSampleTracks();
    await toggleLikeTrack(t1.id);
    await toggleLikeTrack(t2.id);
    await toggleLikeTrack(t3.id);

    const likedByArtistDesc = await getLikedTracks({ sortBy: 'artist', sortDir: 'desc' });
    expect(likedByArtistDesc.map((t) => t.artist)).toEqual(['Charlie', 'Bravo', 'Alpha']);
  });

  it('performs strict title-only case-insensitive partial search combined with sorting and genre filtering', async () => {
    const { electronic } = await seedSampleTracks();

    // Case-insensitive partial title match
    const byTitle = await getAllTracks({ searchQuery: 'eChO' });
    expect(byTitle.map((t) => t.title)).toEqual(['Midnight Echo']);

    // Artist name MUST NOT match ("Charlie" and "Bravo" are only in artist column)
    expect(await getAllTracks({ searchQuery: 'Charlie' })).toEqual([]);
    expect(await getAllTracks({ searchQuery: 'Bravo' })).toEqual([]);

    // Album name MUST NOT match ("Velvet Noise" and "Neon Drift" are only in album column)
    expect(await getAllTracks({ searchQuery: 'Velvet' })).toEqual([]);
    expect(await getAllTracks({ searchQuery: 'Neon Drift' })).toEqual([]);

    // Genre/tag name MUST NOT match ("Rock", "Ambient", "Electronic" are only in genres)
    expect(await getAllTracks({ searchQuery: 'Rock' })).toEqual([]);
    expect(await getAllTracks({ searchQuery: 'Ambient' })).toEqual([]);
    expect(await getAllTracks({ searchQuery: 'Electronic' })).toEqual([]);

    // Title search combined with sorting ("a" matches Alpha Horizon, Zebra Dawn)
    const searchSorted = await getAllTracks({
      searchQuery: 'a',
      sortBy: 'title',
      sortDir: 'desc',
    });
    expect(searchSorted.map((t) => t.title)).toEqual(['Zebra Dawn', 'Alpha Horizon']);

    // Title search combined with genre filter (Electronic + title containing "o" -> Midnight Echo)
    const searchPlusFilter = await getAllTracks({
      searchQuery: 'o',
      genreIds: [electronic.id],
      sortBy: 'title',
      sortDir: 'asc',
    });
    expect(searchPlusFilter.map((t) => t.title)).toEqual(['Midnight Echo']);

    // Clearing search restores all tracks
    const cleared = await getAllTracks({ searchQuery: '' });
    expect(cleared).toHaveLength(4);
  });
});
