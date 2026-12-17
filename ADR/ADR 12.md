Title: ADR 12: AI-Powered Genre Clustering & Smart Sorting

Status: Proposed

Context:
Local audio libraries often suffer from missing, inconsistent, or fragmented genre tags (e.g., `"Hip-Hop"`, `"Hip Hop"`, `"rap"`, `"Trap"`, or blank tags across dozens of files). Even with manual Genre Tagging (ADR 10) and standard alphabetical Genre Sorting (ADR 11), closely related songs end up scattered across separate labels or dumped into `"Uncategorized"`. Users want an AI-powered sorting mode that researches song names and artists against one another across their library and groups related tracks into cohesive genre clusters for browsing and playback.

Decision:
In a future release, we will implement an opt-in, cached **AI Genre Clustering** pipeline that analyzes library track metadata to organize songs into unified genre clusters:

1. **Clustering & Research Pipeline (`CODE/services/aiGenreClusterer.ts`)**:
   - **Input**: Read lightweight text metadata (`id`, `title`, `artist`, `album`, existing `primary_genre` / `genres`) for tracks in SQLite. Never upload raw audio files.
   - **Cross-Track Research & Consolidation**:
     - Submit batched library metadata to an AI model / music-knowledge pipeline (e.g., structured-output LLM call optionally augmented by MusicBrainz/Last.fm genre lookup) instructed to:
       1. Identify each track's musical genre, sub-genre, and stylistic traits based on song title and artist.
       2. Compare songs across the library to merge synonymous or adjacent styles into a balanced set of cohesive clusters (e.g., consolidating `"Trap"`, `"Cloud Rap"`, and untagged songs by related artists into a single `"Trap & Cloud Rap"` cluster) rather than creating dozens of single-track buckets.
       3. Return structured JSON containing cluster definitions (`name`, `canonical_genre`, `description`, `keywords`) and per-track assignments (`track_id`, `cluster_id`, `confidence`, `reason`).
   - **Incremental Re-clustering**: Store a metadata fingerprint (`metadata_hash`) per track so subsequent runs only classify newly imported or renamed tracks against existing clusters unless the user explicitly triggers a full "Re-cluster Library".
   - **Fallback**: Unrecognized local recordings (e.g., voice memos or untitled demos) with low confidence are placed in an `"Unclassified / Local"` cluster rather than force-fitted inaccurately.

2. **Database Schema (`CODE/db/database.ts`)**:
   - Add an `ai_clusters` table:
     - `id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL`
     - `name TEXT NOT NULL`
     - `canonical_genre TEXT NOT NULL`
     - `description TEXT`
     - `keywords_json TEXT` (JSON array of style/sub-genre tags used for search and ADR 13 recommendations)
     - `is_user_modified INTEGER NOT NULL DEFAULT 0`
     - `updated_at TEXT NOT NULL DEFAULT (datetime('now'))`
   - Add an `ai_cluster_tracks` table:
     - `cluster_id INTEGER NOT NULL REFERENCES ai_clusters(id) ON DELETE CASCADE`
     - `track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE`
     - `confidence REAL NOT NULL DEFAULT 0.0`
     - `metadata_hash TEXT`
     - `assigned_at TEXT NOT NULL DEFAULT (datetime('now'))`
     - `PRIMARY KEY (cluster_id, track_id)`
   - **Non-Destructive by Default**: AI cluster assignments live separately from user-authored `track_genres` (ADR 10). Users can optionally tap "Apply AI Genres to Tags" to copy cluster genres into `track_genres` with `source = 'ai'`, never overwriting `source = 'user'` tags.

3. **UI & Playback Integration**:
   - Expose `"AI Genre Clusters"` inside the Library sort selector (ADR 11) and/or as a dedicated grouped view showing collapsible cluster cards with track counts and Play/Shuffle buttons.
   - Allow users to rename clusters, move a track to another cluster, merge two clusters, or save any cluster as a permanent playlist (ADR 08).

4. **Offline-First & Privacy Boundaries**:
   - Strictly opt-in: users explicitly trigger "Analyze & Sort with AI" when online, with clear notice that only song titles, artists, and album names are sent for classification.
   - Once computed, all clusters and track mappings are persisted in SQLite and remain 100% browsable and playable offline.

Alternatives Considered:
- **On-device audio-feature clustering (e.g., MFCC/BPM/embeddings)**: Rejected as the primary approach because extracting embeddings across an entire library is CPU-intensive on mobile and lacks cultural/artist genre context that researching song titles and artists provides.
- **Overwriting `tracks.primary_genre` directly**: Rejected to avoid destroying user-curated or accurate ID3 metadata if an AI classification is inaccurate.

Consequences:
- **Positive**: Automatically transforms messy or untagged local libraries into cohesive, playable genre clusters without manual tagging effort.
- **Positive**: Produces rich, structured cluster profiles (`canonical_genre`, `keywords_json`, representative tracks) that directly feed SoundCloud recommendation queries in ADR 13.
- **Negative / Trade-offs**: Requires network connectivity and an AI/API provider (introducing API key management, latency, and rate-limit/cost considerations) during the clustering step; obscure or generically named files (e.g., `track_01.mp3`) cannot be reliably researched by name alone.
