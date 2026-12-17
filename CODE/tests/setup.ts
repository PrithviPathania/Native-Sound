/**
 * Test Setup
 *
 * This file fakes all the native modules (audio, database, files, router, etc.)
 * so our tests can run without a real phone or database.
 *
 * It runs automatically before every test file (configured in vitest.config.ts).
 *
 * Exported helpers:
 *   - resetInMemoryDb()  — clears the fake database between tests
 *   - setMockPathname()  — changes the current screen path for router tests
 *   - mockRouter         — mocked Expo Router navigation methods
 */

import { vi } from 'vitest';
import React from 'react';

// ── Fake Audio Player ────────────────────────────────────────────────
// Pretends to be expo-audio. Tracks play/pause state and notifies listeners.

let isPlaying = false;
let playerCurrentTime = 0;
type StatusListener = (status: Record<string, unknown>) => void;
const listeners = new Set<StatusListener>();

function getStatus() {
  return { playing: isPlaying, currentTime: playerCurrentTime, duration: 180, didJustFinish: false, error: null };
}

function notifyListeners() {
  listeners.forEach((cb) => cb(getStatus()));
}

const fakePlayer = {
  volume: 1.0,
  duration: 180,
  play: vi.fn(() => {
    isPlaying = true;
    notifyListeners();
  }),
  pause: vi.fn(() => {
    isPlaying = false;
    notifyListeners();
  }),
  seekTo: vi.fn(async (seconds: number) => {
    playerCurrentTime = seconds;
    notifyListeners();
  }),
  replace: vi.fn(() => {
    playerCurrentTime = 0;
    isPlaying = false;
  }),
  addListener: vi.fn((_event: string, cb: StatusListener) => {
    listeners.add(cb);
    cb(getStatus()); // fire once immediately so the component gets initial state
    return { remove: vi.fn(() => listeners.delete(cb)) };
  }),
  remove: vi.fn(),
};

vi.mock('expo-audio', () => ({
  setAudioModeAsync: vi.fn(async () => {}),
  createAudioPlayer: vi.fn(() => fakePlayer),
}));

// ── Fake Database ────────────────────────────────────────────────────
// An in-memory relational store that faithfully emulates our SQLite tables:
// tracks, genres, track_genres, settings, transactions, LIKE, EXISTS, COLLATE NOCASE, and ORDER BY.

interface TrackRow {
  id: number;
  title: string;
  artist: string;
  album: string;
  file_uri: string;
  duration: number | null;
  artwork_uri: string | null;
  is_liked: number;
  date_added: string;
  primary_genre: string | null;
}

interface GenreRow {
  id: number;
  name: string;
  color: string;
  is_builtin: number;
  created_at: string;
}

interface TrackGenreRow {
  track_id: number;
  genre_id: number;
  source: string;
  is_primary: number;
}

const rows: TrackRow[] = [];
const genres: GenreRow[] = [];
const trackGenres: TrackGenreRow[] = [];
let nextId = 1;
let nextGenreId = 1;
const settingsStore = new Map<string, string>();

/** Clears all rows so each test starts with a fresh database. */
export function resetInMemoryDb() {
  rows.length = 0;
  genres.length = 0;
  trackGenres.length = 0;
  nextId = 1;
  nextGenreId = 1;
  settingsStore.clear();
}

function cmpNocase(a: string | null | undefined, b: string | null | undefined): number {
  const aa = (a ?? '').toLowerCase();
  const bb = (b ?? '').toLowerCase();
  if (aa < bb) return -1;
  if (aa > bb) return 1;
  return 0;
}

function matchesSqlLike(text: string, pattern: string): boolean {
  // Convert SQL LIKE pattern (with '\' escape) to a case-insensitive RegExp
  let regexStr = '^';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '\\' && i + 1 < pattern.length) {
      const next = pattern[++i];
      regexStr += next.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    } else if (ch === '%') {
      regexStr += '.*';
    } else if (ch === '_') {
      regexStr += '.';
    } else {
      regexStr += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  regexStr += '$';
  return new RegExp(regexStr, 'i').test(text);
}

function sortTrackRows(list: TrackRow[], sql: string): TrackRow[] {
  const copy = [...list];
  const orderIdx = sql.indexOf('ORDER BY');
  if (orderIdx === -1) return copy;
  const clause = sql.slice(orderIdx + 8).trim();

  if (clause.includes('t.primary_genre')) {
    const isDesc = clause.includes('t.primary_genre COLLATE NOCASE DESC');
    copy.sort((a, b) => {
      const aEmpty = !a.primary_genre || a.primary_genre.trim() === '' ? 1 : 0;
      const bEmpty = !b.primary_genre || b.primary_genre.trim() === '' ? 1 : 0;
      if (aEmpty !== bEmpty) return aEmpty - bEmpty; // Uncategorized ALWAYS last
      const gCmp = cmpNocase(a.primary_genre, b.primary_genre);
      if (gCmp !== 0) return isDesc ? -gCmp : gCmp;
      const aCmp = cmpNocase(a.artist, b.artist);
      if (aCmp !== 0) return aCmp;
      const tCmp = cmpNocase(a.title, b.title);
      if (tCmp !== 0) return tCmp;
      return a.id - b.id;
    });
    return copy;
  }

  if (clause.startsWith('t.artist')) {
    const isDesc = clause.includes('t.artist COLLATE NOCASE DESC');
    copy.sort((a, b) => {
      const aCmp = cmpNocase(a.artist, b.artist);
      if (aCmp !== 0) return isDesc ? -aCmp : aCmp;
      const tCmp = cmpNocase(a.title, b.title);
      if (tCmp !== 0) return isDesc ? -tCmp : tCmp;
      return isDesc ? b.id - a.id : a.id - b.id;
    });
    return copy;
  }

  if (clause.startsWith('t.title')) {
    const isDesc = clause.includes('t.title COLLATE NOCASE DESC');
    copy.sort((a, b) => {
      const tCmp = cmpNocase(a.title, b.title);
      if (tCmp !== 0) return isDesc ? -tCmp : tCmp;
      const aCmp = cmpNocase(a.artist, b.artist);
      if (aCmp !== 0) return isDesc ? -aCmp : aCmp;
      return isDesc ? b.id - a.id : a.id - b.id;
    });
    return copy;
  }

  if (clause.includes('date_added ASC')) {
    copy.sort((a, b) => {
      if (a.date_added !== b.date_added) {
        return a.date_added < b.date_added ? -1 : 1;
      }
      return a.id - b.id;
    });
    return copy;
  }

  if (clause.includes('date_added DESC') || clause.includes('id DESC')) {
    copy.sort((a, b) => {
      if (a.date_added !== b.date_added) {
        return a.date_added > b.date_added ? -1 : 1;
      }
      return b.id - a.id;
    });
    return copy;
  }

  return copy;
}

vi.mock('expo-sqlite', () => ({
  openDatabaseAsync: vi.fn(async () => ({
    execAsync: vi.fn(async () => {}),

    withTransactionAsync: vi.fn(async (task: () => Promise<void>) => {
      const snapRows = rows.map((r) => ({ ...r }));
      const snapGenres = genres.map((g) => ({ ...g }));
      const snapTrackGenres = trackGenres.map((tg) => ({ ...tg }));
      try {
        await task();
      } catch (err) {
        rows.splice(0, rows.length, ...snapRows);
        genres.splice(0, genres.length, ...snapGenres);
        trackGenres.splice(0, trackGenres.length, ...snapTrackGenres);
        throw err;
      }
    }),

    runAsync: vi.fn(async (sql: string, ...params: any[]) => {
      const normSql = sql.replace(/\s+/g, ' ').trim();

      // Settings
      if (normSql.includes('INSERT INTO settings') || normSql.includes('INSERT OR REPLACE INTO settings')) {
        const [key, value] = params;
        settingsStore.set(key, String(value));
        return { changes: 1 };
      }

      // Tracks
      if (normSql.startsWith('INSERT INTO tracks')) {
        const [title, artist, album, fileUri, duration, artworkUri, dateAdded, primaryGenre] = params;
        const row: TrackRow = {
          id: nextId++,
          title: title || 'Unknown Title',
          artist: artist || 'Unknown Artist',
          album: album || 'Unknown Album',
          file_uri: fileUri,
          duration: duration ?? 0,
          artwork_uri: artworkUri ?? null,
          is_liked: 0,
          date_added: dateAdded || new Date().toISOString(),
          primary_genre: primaryGenre ?? null,
        };
        rows.push(row);
        return { lastInsertRowId: row.id, changes: 1 };
      }

      if (normSql.startsWith('UPDATE tracks SET is_liked')) {
        const [isLiked, id] = params;
        const found = rows.find((r) => r.id === id);
        if (found) found.is_liked = isLiked;
        return { changes: found ? 1 : 0 };
      }

      if (normSql.startsWith('UPDATE tracks SET duration')) {
        const [duration, id] = params;
        const found = rows.find((r) => r.id === id);
        if (found) found.duration = duration;
        return { changes: found ? 1 : 0 };
      }

      if (normSql.startsWith('UPDATE tracks SET primary_genre = NULL')) {
        const [id] = params;
        const found = rows.find((r) => r.id === id);
        if (found) found.primary_genre = null;
        return { changes: found ? 1 : 0 };
      }

      if (normSql.startsWith('UPDATE tracks SET primary_genre = ?')) {
        const [primaryGenre, id] = params;
        const found = rows.find((r) => r.id === id);
        if (found) found.primary_genre = primaryGenre;
        return { changes: found ? 1 : 0 };
      }

      if (normSql.startsWith('DELETE FROM tracks')) {
        const [id] = params;
        const idx = rows.findIndex((r) => r.id === id);
        if (idx !== -1) rows.splice(idx, 1);
        // Cascade delete track_genres
        for (let i = trackGenres.length - 1; i >= 0; i--) {
          if (trackGenres[i].track_id === id) trackGenres.splice(i, 1);
        }
        return { changes: idx !== -1 ? 1 : 0 };
      }

      // Genres
      if (normSql.startsWith('INSERT OR IGNORE INTO genres') || normSql.startsWith('INSERT INTO genres')) {
        const [name, color, isBuiltin] = params;
        const existing = genres.find((g) => g.name.toLowerCase() === String(name).toLowerCase());
        if (existing) {
          return { changes: 0, lastInsertRowId: existing.id };
        }
        const row: GenreRow = {
          id: nextGenreId++,
          name: String(name),
          color: String(color || '#74B9FF'),
          is_builtin: isBuiltin ? 1 : 0,
          created_at: new Date().toISOString(),
        };
        genres.push(row);
        return { changes: 1, lastInsertRowId: row.id };
      }

      if (normSql.startsWith('UPDATE genres SET is_builtin = 1')) {
        const [fallbackColor, name] = params;
        const found = genres.find((g) => g.name.toLowerCase() === String(name).toLowerCase());
        if (found) {
          found.is_builtin = 1;
          if (!found.color || found.color.trim() === '') {
            found.color = String(fallbackColor);
          }
          return { changes: 1 };
        }
        return { changes: 0 };
      }

      if (normSql.startsWith('DELETE FROM genres')) {
        const [id] = params;
        const idx = genres.findIndex((g) => g.id === id);
        if (idx !== -1) genres.splice(idx, 1);
        for (let i = trackGenres.length - 1; i >= 0; i--) {
          if (trackGenres[i].genre_id === id) trackGenres.splice(i, 1);
        }
        return { changes: idx !== -1 ? 1 : 0 };
      }

      // track_genres
      if (
        normSql.startsWith('INSERT INTO track_genres') ||
        normSql.startsWith('INSERT OR IGNORE INTO track_genres')
      ) {
        const [trackId, genreId, source, isPrimary] = params;
        const exists = trackGenres.find(
          (tg) => tg.track_id === trackId && tg.genre_id === genreId
        );
        if (exists) return { changes: 0 };
        trackGenres.push({
          track_id: trackId,
          genre_id: genreId,
          source: String(source || 'user'),
          is_primary: isPrimary ? 1 : 0,
        });
        return { changes: 1 };
      }

      if (normSql.startsWith('UPDATE track_genres SET is_primary = 0 WHERE track_id = ?')) {
        const [trackId] = params;
        let changes = 0;
        for (const tg of trackGenres) {
          if (tg.track_id === trackId) {
            tg.is_primary = 0;
            changes++;
          }
        }
        return { changes };
      }

      if (normSql.startsWith('UPDATE track_genres SET is_primary = 1 WHERE track_id = ? AND genre_id = ?')) {
        const [trackId, genreId] = params;
        const found = trackGenres.find((tg) => tg.track_id === trackId && tg.genre_id === genreId);
        if (found) found.is_primary = 1;
        return { changes: found ? 1 : 0 };
      }

      if (normSql.startsWith('UPDATE track_genres SET source = ?, is_primary = ?')) {
        const [source, isPrimary, trackId, genreId] = params;
        const found = trackGenres.find((tg) => tg.track_id === trackId && tg.genre_id === genreId);
        if (found) {
          found.source = String(source);
          found.is_primary = isPrimary ? 1 : 0;
        }
        return { changes: found ? 1 : 0 };
      }

      if (normSql.startsWith('DELETE FROM track_genres WHERE track_id = ? AND genre_id = ?')) {
        const [trackId, genreId] = params;
        const idx = trackGenres.findIndex(
          (tg) => tg.track_id === trackId && tg.genre_id === genreId
        );
        if (idx !== -1) trackGenres.splice(idx, 1);
        return { changes: idx !== -1 ? 1 : 0 };
      }

      if (normSql.startsWith('DELETE FROM track_genres WHERE track_id = ?')) {
        const [trackId] = params;
        let changes = 0;
        for (let i = trackGenres.length - 1; i >= 0; i--) {
          if (trackGenres[i].track_id === trackId) {
            trackGenres.splice(i, 1);
            changes++;
          }
        }
        return { changes };
      }

      if (normSql.startsWith('DELETE FROM track_genres WHERE genre_id = ?')) {
        const [genreId] = params;
        let changes = 0;
        for (let i = trackGenres.length - 1; i >= 0; i--) {
          if (trackGenres[i].genre_id === genreId) {
            trackGenres.splice(i, 1);
            changes++;
          }
        }
        return { changes };
      }

      return { changes: 0 };
    }),

    getAllAsync: vi.fn(async (sql: string, ...params: any[]) => {
      const normSql = sql.replace(/\s+/g, ' ').trim();

      // Join track_genres + genres
      if (normSql.includes('FROM track_genres tg INNER JOIN genres g')) {
        let filteredLinks: TrackGenreRow[];
        if (normSql.includes('WHERE tg.track_id IN')) {
          const idSet = new Set(params);
          filteredLinks = trackGenres.filter((tg) => idSet.has(tg.track_id));
        } else {
          const trackId = params[0];
          filteredLinks = trackGenres.filter((tg) => tg.track_id === trackId);
        }

        const joined = filteredLinks
          .map((tg) => {
            const g = genres.find((item) => item.id === tg.genre_id);
            if (!g) return null;
            return {
              track_id: tg.track_id,
              id: g.id,
              name: g.name,
              color: g.color,
              is_builtin: g.is_builtin,
              created_at: g.created_at,
              source: tg.source,
              is_primary: tg.is_primary,
            };
          })
          .filter(Boolean) as any[];

        joined.sort((a, b) => {
          if (a.is_primary !== b.is_primary) return b.is_primary - a.is_primary;
          return cmpNocase(a.name, b.name);
        });
        return joined;
      }

      // Raw track_genres lookups
      if (normSql.includes('FROM track_genres WHERE track_id = ?')) {
        const trackId = params[0];
        return trackGenres
          .filter((tg) => tg.track_id === trackId)
          .map((tg) => ({ ...tg }));
      }

      if (normSql.includes('FROM track_genres WHERE genre_id = ?')) {
        const genreId = params[0];
        return trackGenres
          .filter((tg) => tg.genre_id === genreId)
          .map((tg) => ({ track_id: tg.track_id }));
      }

      // Genres table
      if (normSql.includes('FROM genres')) {
        if (normSql.startsWith('SELECT color FROM genres')) {
          return genres.map((g) => ({ color: g.color }));
        }
        return [...genres]
          .sort((a, b) => {
            if (a.is_builtin !== b.is_builtin) return a.is_builtin - b.is_builtin;
            return cmpNocase(a.name, b.name);
          })
          .map((g) => ({ ...g }));
      }

      // Missing durations query
      if (normSql.includes('WHERE duration IS NULL OR duration <= 0')) {
        return rows.filter((r) => r.duration === null || r.duration <= 0);
      }

      // Tracks query (with liked filter, title-only LIKE search, multi-genre EXISTS filter, and ORDER BY)
      let result = [...rows];
      let paramIdx = 0;

      if (normSql.includes('is_liked = 1')) {
        result = result.filter((r) => r.is_liked === 1);
      }

      if (normSql.includes('LOWER(t.title) LIKE ?')) {
        const pattern = String(params[paramIdx++]);
        result = result.filter((r) => matchesSqlLike(r.title.toLowerCase(), pattern));
      }

      if (normSql.includes('EXISTS (SELECT 1 FROM track_genres tg WHERE tg.track_id = t.id AND tg.genre_id IN')) {
        const remainingGenreIds = new Set(params.slice(paramIdx));
        result = result.filter((r) =>
          trackGenres.some(
            (tg) => tg.track_id === r.id && remainingGenreIds.has(tg.genre_id)
          )
        );
      }

      return sortTrackRows(result, normSql).map((r) => ({ ...r }));
    }),

    getFirstAsync: vi.fn(async (sql: string, ...params: any[]) => {
      const normSql = sql.replace(/\s+/g, ' ').trim();

      if (normSql.includes('FROM settings WHERE key = ?')) {
        const key = params[0];
        if (settingsStore.has(key)) {
          return { value: settingsStore.get(key)! };
        }
        return null;
      }

      if (normSql.includes('FROM genres WHERE name = ? COLLATE NOCASE')) {
        const name = String(params[0]).toLowerCase();
        const found = genres.find((g) => g.name.toLowerCase() === name);
        return found ? { ...found } : null;
      }

      if (normSql.includes('FROM genres WHERE id = ?')) {
        const id = params[0];
        const found = genres.find((g) => g.id === id);
        return found ? { ...found } : null;
      }

      const foundTrack = rows.find((r) => r.id === params[0]);
      return foundTrack ? { ...foundTrack } : null;
    }),
  })),
}));

// ── Fake File System ─────────────────────────────────────────────────
vi.mock('expo-file-system', () => ({
  Directory: vi.fn().mockImplementation((_parent: unknown, name: string) => ({
    uri: `file:///documents/${name}`,
    exists: Promise.resolve(true),
    create: vi.fn(async () => {}),
  })),
  File: vi.fn().mockImplementation((parentOrUri: string, name?: string) => ({
    uri: name ? `file:///documents/songs/${name}` : parentOrUri,
    base64: vi.fn(async () => 'fake_base64'),
    write: vi.fn(async () => {}),
  })),
  Paths: { document: 'file:///documents' },
}));

vi.mock('expo-file-system/legacy', () => ({
  deleteAsync: vi.fn(async () => {}),
}));

// ── Fake Music Metadata Reader ───────────────────────────────────────
vi.mock('expo-music-info-2', () => ({
  default: {
    getMusicInfoAsync: vi.fn(async () => ({
      title: 'Parsed Title',
      artist: 'Parsed Artist',
      album: 'Parsed Album',
      picture: { pictureData: 'data:image/jpeg;base64,fake' },
    })),
  },
}));

// ── Fake Router ──────────────────────────────────────────────────────
let currentPath = '/';

export function setMockPathname(path: string) {
  currentPath = path;
}

export const mockRouter = {
  push: vi.fn(),
  back: vi.fn(),
  navigate: vi.fn(),
  replace: vi.fn(),
  dismiss: vi.fn(),
  canGoBack: vi.fn(() => true),
};

vi.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  usePathname: () => currentPath,
  useFocusEffect: (cb: () => void) => {
    React.useEffect(() => { cb(); }, [cb]);
  },
}));

// ── Fake Icons ───────────────────────────────────────────────────────
// Renders a plain <span> instead of a real vector icon.
// Both the barrel and the "@expo/vector-icons/Ionicons" subpath are mocked.

const MockIonicons = ({ name }: { name: string }) =>
  React.createElement('span', { 'data-testid': `icon-${name}` });

vi.mock('@expo/vector-icons', () => ({
  Ionicons: MockIonicons,
}));

vi.mock('@expo/vector-icons/Ionicons', () => ({
  default: MockIonicons,
}));

// ── Fake Document Picker ─────────────────────────────────────────────
vi.mock('expo-document-picker', () => ({
  getDocumentAsync: vi.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///picker/song1.mp3', name: 'Artist - Song.mp3' }],
  })),
}));

// ── Fake Styles ──────────────────────────────────────────────────────
vi.mock('../styles/bootstrap', () => ({
  s: new Proxy({}, { get: () => ({}) }),
}));

// ── Fake SVG ─────────────────────────────────────────────────────────
vi.mock('react-native-svg', () => {
  const MockSvg = ({ children, accessibilityLabel, ...props }: any) =>
    React.createElement('svg', { ...props, 'aria-label': accessibilityLabel }, children);
  const MockEl = ({ children, ...props }: any) => React.createElement('g', props, children);
  return {
    __esModule: true,
    default: MockSvg,
    Svg: MockSvg,
    Defs: MockEl,
    Mask: MockEl,
    Rect: MockEl,
    G: MockEl,
    Path: MockEl,
  };
});

// ── Fake Safe Area Context ───────────────────────────────────────────
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
  SafeAreaView: ({ children, style }: any) => React.createElement('div', { style }, children),
}));
