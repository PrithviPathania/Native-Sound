Title: ADR 11: Library Sorting

Status: Closed (Implemented)

Context:
Tracks in Native Sound's Library and Liked Songs screens are currently queried and rendered in a single fixed order from `CODE/db/database.ts`. As users import more local audio files, locating tracks or listening in a preferred sequence becomes cumbersome. Users need standard, responsive sorting options—specifically **Date Added**, **Artist (A–Z)**, **Title (A–Z)**, and **Genre**—with ascending/descending toggle support and persistent preferences.

Decision:
In a future release, we will implement SQLite-backed, persistent sorting across library views:

1. **Supported Sort Modes & Semantics**:
   - Define strongly typed sort definitions:
     - `SortField = 'date_added' | 'artist' | 'title' | 'genre'`
     - `SortDirection = 'asc' | 'desc'`
   - Default behaviors when switching fields:
     - **Date Added**: `desc` (newest imports first), toggleable to `asc` (oldest first).
     - **Artist (A–Z)**: `asc` (`artist COLLATE NOCASE ASC`, tie-breaker `title COLLATE NOCASE ASC`), toggleable to `desc` (Z–A).
     - **Title (A–Z)**: `asc` (`title COLLATE NOCASE ASC`, tie-breaker `artist COLLATE NOCASE ASC`), toggleable to `desc` (Z–A).
     - **Genre**: `asc` (`primary_genre COLLATE NOCASE ASC`, tie-breaker `artist COLLATE NOCASE ASC, title COLLATE NOCASE ASC`), toggleable to `desc`. Tracks with `NULL` or empty `primary_genre` (ADR 10) are explicitly sorted last using `CASE WHEN primary_genre IS NULL OR TRIM(primary_genre) = '' THEN 1 ELSE 0 END ASC` so untagged songs group cleanly under `"Uncategorized"` at the bottom instead of cluttering the top.

2. **Database Query Layer (`CODE/db/database.ts`)**:
   - Update track retrieval helpers (`getAllTracks`, `getLikedTracks`) to accept `{ sortBy: SortField; sortDir: SortDirection }`.
   - Map `(sortBy, sortDir)` through a strict static allowlist to SQL `ORDER BY` clauses (never interpolating arbitrary strings into SQL).
   - Add SQLite indexes on `tracks(date_added)`, `tracks(artist COLLATE NOCASE)`, `tracks(title COLLATE NOCASE)`, and `tracks(primary_genre COLLATE NOCASE)` so sorting remains instantaneous on libraries with thousands of tracks.

3. **Persistence & UI Integration**:
   - Persist the active sort configuration per view (e.g., `sort_library`, `sort_liked`) as JSON in the existing SQLite `settings` table so preferences survive app restarts.
   - Add a compact sort control bar / modal selector in the Library and Liked Songs headers displaying the active sort label and direction icon (styled using the centralized theme tokens from ADR 05).
   - When sorting by Genre (or Artist), optionally display sticky section headers or visual group dividers.
   - Pass the currently sorted track array into `AudioContext` when playback starts so Next/Previous track navigation matches the user's visible sort order.

Alternatives Considered:
- **Client-side JavaScript `Array.prototype.sort()` only**: Rejected as the sole mechanism because SQLite indexed ordering scales better for large libraries, avoids redundant re-sorting across React re-renders, and keeps sorting logic centralized in `CODE/db/database.ts`.

Consequences:
- **Positive**: Delivers fast, deterministic, offline sorting across all four requested dimensions with persistent user preferences and consistent playback queue ordering.
- **Positive**: Cleanly integrates with Genre Tagging (ADR 10) and provides the UI hook point where AI Sorting / Clustering (ADR 12) can appear as an additional sorting mode.
- **Negative / Trade-offs**: Genre sorting relies on ADR 10 being implemented first (though untagged tracks are handled gracefully via `"Uncategorized"` fallback). Adding secondary indexes slightly increases SQLite write overhead on track insertion, which is negligible for local library sizes.
