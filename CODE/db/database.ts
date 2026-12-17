// Native Sound — SQLite Database Service (db/database.ts)
// Manages tracks, genres, track_genres, settings, sorting, filtering, and title search.

import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import type {
  Genre,
  GenreSource,
  SortConfig,
  SortDirection,
  SortField,
  SortViewKey,
  Track,
  TrackGenre,
  TrackQueryOptions,
} from '../types/track';
import {
  BUILTIN_GENRE_PRESETS,
  DEFAULT_GENRE_COLOR,
  DEFAULT_SORT_CONFIG,
  DEFAULT_SORT_DIRECTION_BY_FIELD,
  assignGenreColor,
} from '../constants/genres';
import { readAudioDurationAsync } from '../utils/audioDuration';

let db: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!db) {
    db = await SQLite.openDatabaseAsync('native_sound.db');
    try {
      await db.execAsync('PRAGMA foreign_keys = ON;');
    } catch {
      // Ignore pragma errors in non-standard environments
    }
  }
  return db;
}

/** Internal test helper to reset cached DB handle if needed */
export function resetDbHandle(): void {
  db = null;
}

/**
 * Runs a callback inside a SQLite transaction.
 * Uses expo-sqlite's native withTransactionAsync when available, falling back
 * to explicit BEGIN/COMMIT/ROLLBACK for mocks or legacy wrappers.
 */
async function runInTransaction<T>(
  database: SQLite.SQLiteDatabase,
  task: () => Promise<T>
): Promise<T> {
  if (typeof (database as any).withTransactionAsync === 'function') {
    let result!: T;
    await (database as any).withTransactionAsync(async () => {
      result = await task();
    });
    return result;
  }

  await database.execAsync('BEGIN TRANSACTION;');
  try {
    const result = await task();
    await database.execAsync('COMMIT;');
    return result;
  } catch (err) {
    try {
      await database.execAsync('ROLLBACK;');
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Static SQL Allowlists & Validators (Never interpolate user input into SQL)
// ---------------------------------------------------------------------------
const VALID_SORT_FIELDS: ReadonlySet<SortField> = new Set([
  'date_added',
  'artist',
  'title',
  'genre',
]);

const VALID_SORT_DIRECTIONS: ReadonlySet<SortDirection> = new Set(['asc', 'desc']);

const VALID_GENRE_SOURCES: ReadonlySet<GenreSource> = new Set(['id3', 'user', 'ai']);

export function isValidSortField(value: unknown): value is SortField {
  return typeof value === 'string' && VALID_SORT_FIELDS.has(value as SortField);
}

export function isValidSortDirection(value: unknown): value is SortDirection {
  return typeof value === 'string' && VALID_SORT_DIRECTIONS.has(value as SortDirection);
}

export const SORT_ORDER_SQL: Readonly<Record<SortField, Readonly<Record<SortDirection, string>>>> =
  Object.freeze({
    date_added: Object.freeze({
      desc: 't.date_added DESC, t.id DESC',
      asc: 't.date_added ASC, t.id ASC',
    }),
    artist: Object.freeze({
      asc: 't.artist COLLATE NOCASE ASC, t.title COLLATE NOCASE ASC, t.id ASC',
      desc: 't.artist COLLATE NOCASE DESC, t.title COLLATE NOCASE DESC, t.id DESC',
    }),
    title: Object.freeze({
      asc: 't.title COLLATE NOCASE ASC, t.artist COLLATE NOCASE ASC, t.id ASC',
      desc: 't.title COLLATE NOCASE DESC, t.artist COLLATE NOCASE DESC, t.id DESC',
    }),
    genre: Object.freeze({
      asc: "CASE WHEN t.primary_genre IS NULL OR TRIM(t.primary_genre) = '' THEN 1 ELSE 0 END ASC, t.primary_genre COLLATE NOCASE ASC, t.artist COLLATE NOCASE ASC, t.title COLLATE NOCASE ASC, t.id ASC",
      desc: "CASE WHEN t.primary_genre IS NULL OR TRIM(t.primary_genre) = '' THEN 1 ELSE 0 END ASC, t.primary_genre COLLATE NOCASE DESC, t.artist COLLATE NOCASE ASC, t.title COLLATE NOCASE ASC, t.id ASC",
    }),
  });

function resolveSortClause(sortBy?: SortField, sortDir?: SortDirection): string {
  const safeField: SortField = isValidSortField(sortBy) ? sortBy : DEFAULT_SORT_CONFIG.sortBy;
  const safeDir: SortDirection = isValidSortDirection(sortDir)
    ? sortDir
    : DEFAULT_SORT_DIRECTION_BY_FIELD[safeField];
  return SORT_ORDER_SQL[safeField][safeDir];
}

function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, '\\$&');
}

// ---------------------------------------------------------------------------
// Database Initialization, Migrations & Built-in Genre Seeding
// ---------------------------------------------------------------------------
export async function initDatabase(): Promise<void> {
  const database = await getDb();
  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS tracks (
      id            INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      title         TEXT    NOT NULL,
      artist        TEXT    NOT NULL DEFAULT 'Unknown Artist',
      album         TEXT    DEFAULT 'Unknown Album',
      file_uri      TEXT    NOT NULL UNIQUE,
      duration      REAL,
      artwork_uri   TEXT,
      is_liked      INTEGER NOT NULL DEFAULT 0,
      date_added    TEXT    DEFAULT (datetime('now')),
      primary_genre TEXT
    );

    CREATE TABLE IF NOT EXISTS settings (
      key           TEXT    PRIMARY KEY NOT NULL,
      value         TEXT    NOT NULL
    );

    CREATE TABLE IF NOT EXISTS genres (
      id            INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      name          TEXT    NOT NULL UNIQUE COLLATE NOCASE,
      color         TEXT    NOT NULL DEFAULT '#74B9FF',
      is_builtin    INTEGER NOT NULL DEFAULT 0,
      created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS track_genres (
      track_id      INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
      genre_id      INTEGER NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
      source        TEXT    NOT NULL DEFAULT 'user',
      is_primary    INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (track_id, genre_id)
    );
  `);

  // Safe migrations for existing installations
  const migrations = [
    `ALTER TABLE tracks ADD COLUMN album TEXT DEFAULT 'Unknown Album';`,
    `ALTER TABLE tracks ADD COLUMN artwork_uri TEXT;`,
    `ALTER TABLE tracks ADD COLUMN date_added TEXT DEFAULT (datetime('now'));`,
    `ALTER TABLE tracks ADD COLUMN primary_genre TEXT;`,
    `ALTER TABLE genres ADD COLUMN color TEXT NOT NULL DEFAULT '#74B9FF';`,
    `ALTER TABLE genres ADD COLUMN is_builtin INTEGER NOT NULL DEFAULT 0;`,
  ];
  for (const sql of migrations) {
    try {
      await database.execAsync(sql);
    } catch {
      // Column already exists
    }
  }

  // Performance indexes for sorting & multi-genre filtering
  await database.execAsync(`
    CREATE INDEX IF NOT EXISTS idx_tracks_date_added ON tracks(date_added);
    CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_tracks_title ON tracks(title COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_tracks_primary_genre ON tracks(primary_genre COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_track_genres_genre_id ON track_genres(genre_id, track_id);
    CREATE INDEX IF NOT EXISTS idx_track_genres_track_primary ON track_genres(track_id, is_primary);
  `);

  // Safe idempotent seeding of all built-in genre presets
  await seedBuiltinGenres();

  // Background migration: re-scan and fix any legacy songs stored with duration: 0 or NULL
  fixMissingDurations().catch((err) =>
    console.warn('[DB] Background duration fix error:', err)
  );
}

/**
 * Safely seeds built-in genre presets without creating duplicates on repeated runs.
 */
export async function seedBuiltinGenres(): Promise<void> {
  const database = await getDb();
  await runInTransaction(database, async () => {
    for (const preset of BUILTIN_GENRE_PRESETS) {
      await database.runAsync(
        `INSERT OR IGNORE INTO genres (name, color, is_builtin) VALUES (?, ?, 1)`,
        preset.name,
        preset.color
      );
      await database.runAsync(
        `UPDATE genres
         SET is_builtin = 1,
             color = CASE WHEN color IS NULL OR TRIM(color) = '' THEN ? ELSE color END
         WHERE name = ? COLLATE NOCASE`,
        preset.color,
        preset.name
      );
    }
  });
}

// ---------------------------------------------------------------------------
// Fix Missing Durations Migration
// ---------------------------------------------------------------------------
export async function fixMissingDurations(): Promise<void> {
  try {
    const database = await getDb();
    const rows = await database.getAllAsync<{ id: number; file_uri: string }>(
      'SELECT id, file_uri FROM tracks WHERE duration IS NULL OR duration <= 0'
    );
    for (const row of rows) {
      if (row.file_uri) {
        const dur = await readAudioDurationAsync(row.file_uri);
        if (dur > 0) {
          await updateTrackDuration(row.id, dur);
        }
      }
    }
  } catch (err) {
    console.warn('[DB] Error fixing missing durations:', err);
  }
}

// ---------------------------------------------------------------------------
// Row Mappers & Hydration Helpers
// ---------------------------------------------------------------------------
interface RawTrackRow {
  id: number;
  title: string;
  artist: string;
  album: string | null;
  file_uri: string;
  duration: number | null;
  artwork_uri: string | null;
  is_liked: number;
  date_added: string | null;
  primary_genre?: string | null;
}

interface RawGenreRow {
  id: number;
  name: string;
  color: string | null;
  is_builtin: number;
  created_at?: string | null;
}

interface RawTrackGenreJoinRow {
  track_id: number;
  id: number;
  name: string;
  color: string | null;
  is_builtin: number;
  created_at?: string | null;
  source: string;
  is_primary: number;
}

function mapGenreRow(row: RawGenreRow): Genre {
  return {
    id: row.id,
    name: row.name,
    color: row.color || assignGenreColor(row.name),
    isBuiltin: row.is_builtin === 1,
    createdAt: row.created_at ?? undefined,
  };
}

function mapTrackGenreRow(row: RawTrackGenreJoinRow): TrackGenre {
  const safeSource: GenreSource = VALID_GENRE_SOURCES.has(row.source as GenreSource)
    ? (row.source as GenreSource)
    : 'user';
  return {
    id: row.id,
    name: row.name,
    color: row.color || assignGenreColor(row.name),
    isBuiltin: row.is_builtin === 1,
    createdAt: row.created_at ?? undefined,
    source: safeSource,
    isPrimary: row.is_primary === 1,
  };
}

async function hydrateTracksWithGenres(
  database: SQLite.SQLiteDatabase,
  rows: RawTrackRow[]
): Promise<Track[]> {
  if (rows.length === 0) return [];

  const genresByTrackId = new Map<number, TrackGenre[]>();
  const trackIds = rows.map((r) => r.id);

  // Batch fetch track genres in chunks (avoid SQLite parameter limit & N+1 queries)
  const CHUNK_SIZE = 400;
  for (let i = 0; i < trackIds.length; i += CHUNK_SIZE) {
    const chunk = trackIds.slice(i, i + CHUNK_SIZE);
    const placeholders = chunk.map(() => '?').join(', ');
    const joinRows = await database.getAllAsync<RawTrackGenreJoinRow>(
      `SELECT tg.track_id, g.id, g.name, g.color, g.is_builtin, g.created_at, tg.source, tg.is_primary
       FROM track_genres tg
       INNER JOIN genres g ON g.id = tg.genre_id
       WHERE tg.track_id IN (${placeholders})
       ORDER BY tg.is_primary DESC, g.name COLLATE NOCASE ASC`,
      ...chunk
    );

    for (const jr of joinRows) {
      const list = genresByTrackId.get(jr.track_id) ?? [];
      list.push(mapTrackGenreRow(jr));
      genresByTrackId.set(jr.track_id, list);
    }
  }

  return rows.map((row) => {
    const details = genresByTrackId.get(row.id) ?? [];
    const primaryItem = details.find((g) => g.isPrimary) ?? details[0] ?? null;
    const primaryGenre =
      row.primary_genre && row.primary_genre.trim() !== ''
        ? row.primary_genre
        : primaryItem?.name ?? null;
    const primaryGenreColor = primaryItem
      ? primaryItem.color
      : primaryGenre
        ? assignGenreColor(primaryGenre)
        : null;

    return {
      id: row.id,
      uri: row.file_uri,
      fileUri: row.file_uri,
      title: row.title,
      artist: row.artist,
      album: row.album ?? 'Unknown Album',
      duration: row.duration && row.duration > 0 ? Math.round(row.duration) : 0,
      artworkUri: row.artwork_uri ?? undefined,
      liked: row.is_liked === 1,
      isLiked: row.is_liked === 1,
      dateAdded: row.date_added ?? undefined,
      primaryGenre,
      primaryGenreColor,
      genres: details.map((d) => d.name),
      genreDetails: details,
    };
  });
}

// ---------------------------------------------------------------------------
// Track CRUD & Querying (Sorting, Multi-Tag Filtering, Title-Only Search)
// ---------------------------------------------------------------------------
export interface InsertTrackData {
  title: string;
  artist?: string;
  album?: string;
  fileUri: string;
  duration?: number;
  artworkUri?: string;
  primaryGenre?: string | null;
  dateAdded?: string;
}

export async function insertTrack(data: InsertTrackData): Promise<Track> {
  const database = await getDb();
  const title = data.title || 'Unknown Title';
  const artist = data.artist || 'Unknown Artist';
  const album = data.album || 'Unknown Album';
  const fileUri = data.fileUri;
  const duration = data.duration && data.duration > 0 ? Math.round(data.duration) : 0;
  const artworkUri = data.artworkUri ?? null;
  const dateAdded = data.dateAdded || new Date().toISOString();
  const primaryGenre = data.primaryGenre?.trim() ? data.primaryGenre.trim() : null;

  const result = await database.runAsync(
    `INSERT INTO tracks (title, artist, album, file_uri, duration, artwork_uri, is_liked, date_added, primary_genre)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    title,
    artist,
    album,
    fileUri,
    duration,
    artworkUri,
    dateAdded,
    primaryGenre
  );

  const newId = result.lastInsertRowId;
  return {
    id: newId,
    uri: fileUri,
    fileUri,
    title,
    artist,
    album,
    duration,
    artworkUri: artworkUri ?? undefined,
    liked: false,
    isLiked: false,
    dateAdded,
    primaryGenre,
    primaryGenreColor: primaryGenre ? assignGenreColor(primaryGenre) : null,
    genres: primaryGenre ? [primaryGenre] : [],
    genreDetails: [],
  };
}

export async function updateTrackDuration(id: number, duration: number): Promise<void> {
  const database = await getDb();
  await database.runAsync('UPDATE tracks SET duration = ? WHERE id = ?', duration, id);
}

async function queryTracks(
  likedOnly: boolean,
  options: TrackQueryOptions = {}
): Promise<Track[]> {
  const database = await getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (likedOnly) {
    conditions.push('t.is_liked = 1');
  }

  // Title-only case-insensitive partial search (parameterized, NEVER matches artist/album/genre)
  const trimmedSearch = options.searchQuery?.trim();
  if (trimmedSearch) {
    const escaped = escapeLikePattern(trimmedSearch.toLowerCase());
    conditions.push("LOWER(t.title) LIKE ? ESCAPE '\\'");
    params.push(`%${escaped}%`);
  }

  // Multi-tag genre filtering (OR semantics: returns tracks containing ANY of the selected tags)
  if (options.genreIds && options.genreIds.length > 0) {
    const validIds = Array.from(
      new Set(options.genreIds.filter((id) => Number.isInteger(id) && id > 0))
    );
    if (validIds.length > 0) {
      const placeholders = validIds.map(() => '?').join(', ');
      conditions.push(
        `EXISTS (SELECT 1 FROM track_genres tg WHERE tg.track_id = t.id AND tg.genre_id IN (${placeholders}))`
      );
      params.push(...validIds);
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderByClause = resolveSortClause(options.sortBy, options.sortDir);

  const sql = `SELECT t.* FROM tracks t ${whereClause} ORDER BY ${orderByClause}`;
  const rows = await database.getAllAsync<RawTrackRow>(sql, ...params);

  return hydrateTracksWithGenres(database, rows);
}

export async function getAllTracks(options?: TrackQueryOptions): Promise<Track[]> {
  return queryTracks(false, options);
}

export async function getLikedTracks(options?: TrackQueryOptions): Promise<Track[]> {
  return queryTracks(true, options);
}

export async function getTrackById(trackId: number): Promise<Track | null> {
  const database = await getDb();
  const row = await database.getFirstAsync<RawTrackRow>(
    'SELECT * FROM tracks WHERE id = ?',
    trackId
  );
  if (!row) return null;
  const hydrated = await hydrateTracksWithGenres(database, [row]);
  return hydrated[0] ?? null;
}

export async function toggleLikeTrack(id: number): Promise<boolean> {
  const database = await getDb();
  const row = await database.getFirstAsync<{ is_liked: number }>(
    'SELECT is_liked FROM tracks WHERE id = ?',
    id
  );
  if (!row) throw new Error(`Track with id ${id} not found`);

  const newValue = row.is_liked === 1 ? 0 : 1;
  await database.runAsync('UPDATE tracks SET is_liked = ? WHERE id = ?', newValue, id);
  return newValue === 1;
}

export async function deleteTrack(id: number): Promise<void> {
  const database = await getDb();
  const row = await database.getFirstAsync<{ file_uri: string; artwork_uri: string | null }>(
    'SELECT file_uri, artwork_uri FROM tracks WHERE id = ?',
    id
  );

  if (row) {
    if (row.file_uri) {
      try {
        await FileSystem.deleteAsync(row.file_uri, { idempotent: true });
      } catch (err) {
        console.warn(`[DB] Failed to delete audio file: ${row.file_uri}`, err);
      }
    }
    if (row.artwork_uri && row.artwork_uri.startsWith('file://')) {
      try {
        await FileSystem.deleteAsync(row.artwork_uri, { idempotent: true });
      } catch (err) {
        console.warn(`[DB] Failed to delete artwork file: ${row.artwork_uri}`, err);
      }
    }
  }

  await runInTransaction(database, async () => {
    await database.runAsync('DELETE FROM track_genres WHERE track_id = ?', id);
    await database.runAsync('DELETE FROM tracks WHERE id = ?', id);
  });
}

// ---------------------------------------------------------------------------
// Global Genre Management (Built-in Presets & Custom Reusable Tags)
// ---------------------------------------------------------------------------
export async function getAllGenres(): Promise<Genre[]> {
  const database = await getDb();
  const rows = await database.getAllAsync<RawGenreRow>(
    'SELECT id, name, color, is_builtin, created_at FROM genres ORDER BY is_builtin ASC, name COLLATE NOCASE ASC'
  );
  return rows.map(mapGenreRow);
}

/**
 * Creates a globally reusable genre/tag in SQLite or returns the existing one
 * if a case-insensitive match already exists (e.g., Cloud / cloud / CLOUD).
 */
export async function createGenre(
  rawName: string,
  options?: { color?: string; isBuiltin?: boolean }
): Promise<Genre> {
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    throw new Error('Genre name cannot be empty');
  }

  const database = await getDb();

  // Case-insensitive duplicate check
  const existing = await database.getFirstAsync<RawGenreRow>(
    'SELECT id, name, color, is_builtin, created_at FROM genres WHERE name = ? COLLATE NOCASE',
    trimmed
  );
  if (existing) {
    return mapGenreRow(existing);
  }

  // Gather existing colors so newly created custom tags pick a distinguishable color
  const allExisting = await database.getAllAsync<{ color: string | null }>(
    'SELECT color FROM genres'
  );
  const usedColors = allExisting
    .map((r) => r.color)
    .filter((c): c is string => Boolean(c));

  const assignedColor =
    options?.color?.trim() || assignGenreColor(trimmed, usedColors) || DEFAULT_GENRE_COLOR;
  const isBuiltinInt = options?.isBuiltin ? 1 : 0;

  await database.runAsync(
    `INSERT OR IGNORE INTO genres (name, color, is_builtin) VALUES (?, ?, ?)`,
    trimmed,
    assignedColor,
    isBuiltinInt
  );

  const inserted = await database.getFirstAsync<RawGenreRow>(
    'SELECT id, name, color, is_builtin, created_at FROM genres WHERE name = ? COLLATE NOCASE',
    trimmed
  );
  if (!inserted) {
    throw new Error(`Failed to create or retrieve genre "${trimmed}"`);
  }
  return mapGenreRow(inserted);
}

/**
 * Globally deletes a user-created custom genre and resynchronizes primary_genre
 * on all affected tracks inside a single transaction.
 * Refuses to delete built-in preset genres.
 */
export async function deleteCustomGenre(genreId: number): Promise<void> {
  const database = await getDb();
  const genre = await database.getFirstAsync<RawGenreRow>(
    'SELECT id, name, color, is_builtin FROM genres WHERE id = ?',
    genreId
  );
  if (!genre) return;
  if (genre.is_builtin === 1) {
    throw new Error(`Cannot delete built-in genre "${genre.name}"`);
  }

  await runInTransaction(database, async () => {
    const affectedRows = await database.getAllAsync<{ track_id: number }>(
      'SELECT track_id FROM track_genres WHERE genre_id = ?',
      genreId
    );
    const affectedTrackIds = affectedRows.map((r) => r.track_id);

    await database.runAsync('DELETE FROM track_genres WHERE genre_id = ?', genreId);
    await database.runAsync('DELETE FROM genres WHERE id = ?', genreId);

    for (const trackId of affectedTrackIds) {
      await syncTrackPrimaryGenreInTx(database, trackId);
    }
  });
}

// ---------------------------------------------------------------------------
// Track <-> Genre Assignment & Primary Genre Synchronization
// ---------------------------------------------------------------------------
async function syncTrackPrimaryGenreInTx(
  database: SQLite.SQLiteDatabase,
  trackId: number
): Promise<string | null> {
  const assigned = await database.getAllAsync<RawTrackGenreJoinRow>(
    `SELECT tg.track_id, g.id, g.name, g.color, g.is_builtin, g.created_at, tg.source, tg.is_primary
     FROM track_genres tg
     INNER JOIN genres g ON g.id = tg.genre_id
     WHERE tg.track_id = ?
     ORDER BY tg.is_primary DESC, g.name COLLATE NOCASE ASC`,
    trackId
  );

  if (assigned.length === 0) {
    await database.runAsync('UPDATE tracks SET primary_genre = NULL WHERE id = ?', trackId);
    return null;
  }

  const existingPrimary = assigned.find((row) => row.is_primary === 1);
  const chosen = existingPrimary ?? assigned[0];

  if (!existingPrimary) {
    await database.runAsync(
      'UPDATE track_genres SET is_primary = 1 WHERE track_id = ? AND genre_id = ?',
      trackId,
      chosen.id
    );
  }

  await database.runAsync(
    'UPDATE tracks SET primary_genre = ? WHERE id = ?',
    chosen.name,
    trackId
  );
  return chosen.name;
}

export async function getTrackGenres(trackId: number): Promise<TrackGenre[]> {
  const database = await getDb();
  const rows = await database.getAllAsync<RawTrackGenreJoinRow>(
    `SELECT tg.track_id, g.id, g.name, g.color, g.is_builtin, g.created_at, tg.source, tg.is_primary
     FROM track_genres tg
     INNER JOIN genres g ON g.id = tg.genre_id
     WHERE tg.track_id = ?
     ORDER BY tg.is_primary DESC, g.name COLLATE NOCASE ASC`,
    trackId
  );
  return rows.map(mapTrackGenreRow);
}

/**
 * Assigns an existing genre to a track inside a transaction.
 * Automatically designates it as primary if the track has no genres yet
 * or if `makePrimary` is true.
 */
export async function addGenreToTrack(
  trackId: number,
  genreId: number,
  options?: { source?: GenreSource; makePrimary?: boolean }
): Promise<TrackGenre[]> {
  const database = await getDb();
  const source: GenreSource =
    options?.source && VALID_GENRE_SOURCES.has(options.source) ? options.source : 'user';
  const makePrimary = options?.makePrimary ?? false;

  await runInTransaction(database, async () => {
    const existingLinks = await database.getAllAsync<{
      genre_id: number;
      source: string;
      is_primary: number;
    }>('SELECT genre_id, source, is_primary FROM track_genres WHERE track_id = ?', trackId);

    const hasPrimary = existingLinks.some((l) => l.is_primary === 1);
    const shouldBePrimary = makePrimary || !hasPrimary;
    const existingLink = existingLinks.find((l) => l.genre_id === genreId);

    if (shouldBePrimary) {
      await database.runAsync(
        'UPDATE track_genres SET is_primary = 0 WHERE track_id = ?',
        trackId
      );
    }

    if (existingLink) {
      // Preserve 'user' provenance — never downgrade a user tag to 'id3' or 'ai'
      const nextSource: GenreSource =
        existingLink.source === 'user' && source !== 'user' ? 'user' : source;
      const nextPrimary = shouldBePrimary ? 1 : existingLink.is_primary;
      await database.runAsync(
        'UPDATE track_genres SET source = ?, is_primary = ? WHERE track_id = ? AND genre_id = ?',
        nextSource,
        nextPrimary,
        trackId,
        genreId
      );
    } else {
      await database.runAsync(
        'INSERT INTO track_genres (track_id, genre_id, source, is_primary) VALUES (?, ?, ?, ?)',
        trackId,
        genreId,
        source,
        shouldBePrimary ? 1 : 0
      );
    }

    await syncTrackPrimaryGenreInTx(database, trackId);
  });

  return getTrackGenres(trackId);
}

/**
 * Removes a genre association from a single track WITHOUT deleting the global genre entry.
 * Resynchronizes primary_genre if the removed genre was primary.
 */
export async function removeGenreFromTrack(
  trackId: number,
  genreId: number
): Promise<TrackGenre[]> {
  const database = await getDb();
  await runInTransaction(database, async () => {
    await database.runAsync(
      'DELETE FROM track_genres WHERE track_id = ? AND genre_id = ?',
      trackId,
      genreId
    );
    await syncTrackPrimaryGenreInTx(database, trackId);
  });
  return getTrackGenres(trackId);
}

/**
 * Designates one tag on a track as its primary genre (adding it if not yet linked)
 * and updates `tracks.primary_genre` atomically.
 */
export async function setPrimaryGenre(
  trackId: number,
  genreId: number
): Promise<TrackGenre[]> {
  return addGenreToTrack(trackId, genreId, { source: 'user', makePrimary: true });
}

/**
 * Applies ID3-extracted genre names to a track with source = 'id3'.
 * Protects manual user curation: if the track already has any user-assigned tags
 * (`source = 'user'`), existing tags and primary genre are NEVER overwritten.
 */
export async function applyId3GenresToTrack(
  trackId: number,
  genreNames: string[]
): Promise<TrackGenre[]> {
  const cleaned = genreNames.map((n) => n.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return getTrackGenres(trackId);
  }

  const database = await getDb();
  const existing = await database.getAllAsync<{
    genre_id: number;
    source: string;
    is_primary: number;
  }>('SELECT genre_id, source, is_primary FROM track_genres WHERE track_id = ?', trackId);

  // Never overwrite manually assigned user tags during ID3 rescans
  if (existing.some((row) => row.source === 'user')) {
    return getTrackGenres(trackId);
  }

  // Ensure every genre exists globally (reusing existing entries case-insensitively)
  const resolvedGenres: Genre[] = [];
  const seenIds = new Set<number>();
  for (const name of cleaned) {
    const genre = await createGenre(name);
    if (!seenIds.has(genre.id)) {
      seenIds.add(genre.id);
      resolvedGenres.push(genre);
    }
  }

  await runInTransaction(database, async () => {
    const hasPrimary = existing.some((row) => row.is_primary === 1);
    for (let i = 0; i < resolvedGenres.length; i++) {
      const genre = resolvedGenres[i];
      const alreadyLinked = existing.some((row) => row.genre_id === genre.id);
      const isPrimary = !hasPrimary && i === 0 ? 1 : 0;
      if (!alreadyLinked) {
        await database.runAsync(
          'INSERT OR IGNORE INTO track_genres (track_id, genre_id, source, is_primary) VALUES (?, ?, ?, ?)',
          trackId,
          genre.id,
          'id3',
          isPrimary
        );
      }
    }
    await syncTrackPrimaryGenreInTx(database, trackId);
  });

  return getTrackGenres(trackId);
}

// ---------------------------------------------------------------------------
// Settings Key-Value Storage & Persistent Sort Preferences
// ---------------------------------------------------------------------------
export const SORT_SETTING_KEYS: Readonly<Record<SortViewKey, string>> = Object.freeze({
  library: 'sort_library',
  liked: 'sort_liked',
});

export async function getSetting(key: string, defaultValue: string = ''): Promise<string> {
  try {
    const database = await getDb();
    const row = await database.getFirstAsync<{ value: string }>(
      'SELECT value FROM settings WHERE key = ?',
      key
    );
    return row?.value ?? defaultValue;
  } catch (err) {
    console.warn(`[DB] Failed to get setting "${key}":`, err);
    return defaultValue;
  }
}

export async function setSetting(key: string, value: string): Promise<void> {
  try {
    const database = await getDb();
    await database.runAsync(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      value
    );
  } catch (err) {
    console.warn(`[DB] Failed to set setting "${key}":`, err);
  }
}

export async function getSortPreference(view: SortViewKey): Promise<SortConfig> {
  const key = SORT_SETTING_KEYS[view];
  const raw = await getSetting(key, '');
  if (!raw) {
    return { ...DEFAULT_SORT_CONFIG };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<SortConfig>;
    if (isValidSortField(parsed.sortBy) && isValidSortDirection(parsed.sortDir)) {
      return { sortBy: parsed.sortBy, sortDir: parsed.sortDir };
    }
  } catch {
    // Fall back to default on malformed JSON
  }
  return { ...DEFAULT_SORT_CONFIG };
}

export async function setSortPreference(view: SortViewKey, config: SortConfig): Promise<void> {
  const key = SORT_SETTING_KEYS[view];
  const safeSortBy: SortField = isValidSortField(config.sortBy)
    ? config.sortBy
    : DEFAULT_SORT_CONFIG.sortBy;
  const safeSortDir: SortDirection = isValidSortDirection(config.sortDir)
    ? config.sortDir
    : DEFAULT_SORT_DIRECTION_BY_FIELD[safeSortBy];
  await setSetting(key, JSON.stringify({ sortBy: safeSortBy, sortDir: safeSortDir }));
}
