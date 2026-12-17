Title: ADR 08: User-Managed Playlists

Status: Proposed

Context:
Native Sound currently organizes imported tracks in two flat views: the full local library (`tracks` table in `CODE/db/database.ts`) and a single Favorites list backed by the boolean `is_liked` column (`CODE/types/track.ts`). As a user's offline library grows, a single binary favorite flag is insufficient for organizing music by mood, activity, album order, or custom listening sessions. Users need the ability to create, edit, reorder, and play custom playlists while remaining 100% offline.

Decision:
In a future release, we will implement offline-first, user-managed playlists persisted in SQLite (`native_sound.db`) and integrated into Expo Router and `AudioContext`:

1. **Database Schema (`CODE/db/database.ts`)**:
   - Enable `PRAGMA foreign_keys = ON;` on database connection initialization.
   - Add a `playlists` table:
     - `id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL`
     - `name TEXT NOT NULL`
     - `description TEXT DEFAULT ''`
     - `artwork_uri TEXT` (optional custom cover or auto-derived from the first track's `artwork_uri`)
     - `created_at TEXT NOT NULL DEFAULT (datetime('now'))`
     - `updated_at TEXT NOT NULL DEFAULT (datetime('now'))`
   - Add a `playlist_tracks` join table:
     - `id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL`
     - `playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE`
     - `track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE`
     - `position INTEGER NOT NULL` (zero-based sort order within the playlist)
     - `added_at TEXT NOT NULL DEFAULT (datetime('now'))`
     - `UNIQUE(playlist_id, track_id)` (preventing accidental duplicates by default, with an optional confirmation prompt if a user explicitly tries to re-add a track)
   - Create an index on `playlist_tracks(playlist_id, position)` for fast ordered retrieval.

2. **Type & Service Layer (`CODE/types/playlist.ts`, `CODE/db/database.ts`)**:
   - Define `Playlist` and `PlaylistWithTracks` TypeScript interfaces.
   - Implement transactional CRUD helpers: `createPlaylist`, `renamePlaylist`, `deletePlaylist`, `getAllPlaylists` (including track count and total duration), `getPlaylistTracks`, `addTracksToPlaylist`, `removeTrackFromPlaylist`, and `reorderPlaylistTracks`.

3. **Navigation & UI (`CODE/app/`)**:
   - Add a Playlists tab or top-level library section listing all user playlists with track counts and cover art.
   - Add a dynamic playlist detail route (e.g., `CODE/app/playlist/[id].tsx`) rendered within the existing Expo Router stack (preserving the persistent `MiniPlayer` from ADR 02).
   - Provide "Add to Playlist" actions from track overflow menus in Library, Liked Songs, and the full-screen Player (`CODE/app/player.tsx`), as well as drag-to-reorder and swipe-to-remove gestures inside a playlist.

4. **Playback Integration (`CODE/context/AudioContext.tsx`)**:
   - Playing a track from a playlist sets the active playback queue to that playlist's ordered track list so Next/Previous, Shuffle, and Repeat operate within the playlist context.

Alternatives Considered:
- **Storing playlist IDs as a JSON column on `tracks`**: Rejected because querying membership, enforcing referential integrity when deleting tracks or playlists, and maintaining per-playlist track ordering become fragile and slow.
- **File-based `.m3u` playlist files**: Rejected as the primary storage format because SQLite already serves as the single source of truth for tracks and settings; `.m3u` export/import can be added later on top of the SQLite tables.

Consequences:
- **Positive**: Users gain full offline playlist creation, curation, and custom ordering with zero external dependencies. Cascading foreign keys automatically clean up playlist entries when a track is deleted from the library.
- **Positive**: Provides a reusable persistence target for downstream features such as converting AI Genre Clusters (ADR 12) into saved playlists with one tap.
- **Negative / Trade-offs**: Adds schema migration complexity in `initDatabase()`, requires careful `position` re-indexing on track removal/reordering, and increases UI surface area across library and player menus.
