Title: ADR 10: Genre Tagging & Metadata Management

Status: Closed (Implemented)

Context:
Currently, `CODE/services/fileImporter.ts` extracts `title`, `artist`, `album`, and `picture` via `expo-music-info-2`, and the `tracks` table in `CODE/db/database.ts` (mirrored by `CODE/types/track.ts`) has no genre field. Without structured genre metadata, users cannot categorize their local music by style, filter by genre, or enable downstream features like Genre Sorting (ADR 11) and AI Genre Clustering (ADR 12).

Decision:
In a future release, we will introduce first-class genre tagging supporting automatic ID3 ingestion, multiple tags per track, and full user editing offline:

1. **Database Schema (`CODE/db/database.ts`)**:
   - Add a `primary_genre TEXT` column to the `tracks` table (via safe `ALTER TABLE` migration in `initDatabase()`) with an index `idx_tracks_primary_genre` for fast display and deterministic sorting.
   - Add a normalized `genres` table:
     - `id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL`
     - `name TEXT NOT NULL UNIQUE COLLATE NOCASE`
     - `created_at TEXT NOT NULL DEFAULT (datetime('now'))`
   - Add a many-to-many `track_genres` join table:
     - `track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE`
     - `genre_id INTEGER NOT NULL REFERENCES genres(id) ON DELETE CASCADE`
     - `source TEXT NOT NULL DEFAULT 'user'` (`'id3' | 'user' | 'ai'`)
     - `is_primary INTEGER NOT NULL DEFAULT 0`
     - `PRIMARY KEY (track_id, genre_id)`
   - Maintain `tracks.primary_genre` in sync with the row where `is_primary = 1` (or `NULL` when untagged).

2. **ID3 Extraction & Normalization (`CODE/services/fileImporter.ts`)**:
   - Extend metadata extraction during import to read the ID3 `genre` (`TCON`) tag when present.
   - Normalize raw ID3v1 numeric genre codes (e.g., `(17)` -> `Rock`, `(7)` -> `Hip-Hop`), trim whitespace, and split multi-genre delimiters (e.g., `;` or `/` where appropriate) into individual `genres` entries marked with `source = 'id3'`.
   - Leave `primary_genre` as `NULL` (displayed in UI as `"Uncategorized"`) when no tag is embedded.
   - Provide a background migration/rescan utility (similar to `fixMissingDurations()` in `CODE/db/database.ts`) to optionally backfill ID3 genres for previously imported tracks.

3. **Type Model & UI (`CODE/types/track.ts`, Library & Player UI)**:
   - Extend `Track` with `primaryGenre?: string | null` and `genres?: string[]`.
   - Add a "Manage Genres" / "Edit Tags" sheet accessible from track menus and `CODE/app/player.tsx` featuring:
     - Interactive tag chips showing current genres on the track, with the ability to star/promote one as the primary genre.
     - Autocomplete suggestions from existing `genres` in SQLite plus free-text creation of custom tags.
     - Optional multi-select bulk tagging from the Library screen.
   - Display a subtle genre pill on track detail views and enable filtering the library by one or more genre tags.

Alternatives Considered:
- **Single `genre TEXT` column on `tracks` only**: Rejected because many tracks span multiple genres (e.g., `"Ambient"`, `"Electronic"`), and a single string cannot cleanly track tag provenance (`id3` vs `user` vs `ai`) needed to prevent AI Sorting (ADR 12) from overwriting manual user edits.

Consequences:
- **Positive**: Supports both simple single-genre display/sorting (`primary_genre`) and rich multi-tag filtering (`track_genres`) completely offline.
- **Positive**: Provenance tracking (`source`) protects user-curated tags from being clobbered by automated ID3 rescans or AI clustering.
- **Negative / Trade-offs**: Requires keeping `tracks.primary_genre` synchronized with `track_genres` inside SQLite transactions and handling inconsistent or malformed ID3 `TCON` strings across diverse audio formats (MP3, M4A, FLAC, WAV).
