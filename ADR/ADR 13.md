Title: ADR 13: SoundCloud Discovery Connector & Cluster Recommendations

Status: Proposed

Context:
Native Sound is built as an offline-first local audio player (ADR 03), meaning users currently have no way to discover new music related to their imported library without leaving the app. With AI Genre Clustering (ADR 12) grouping a user's tracks into cohesive genre clusters, Native Sound has rich stylistic context about what the user listens to. Users want a SoundCloud connector that surfaces 5–10 recommended SoundCloud tracks closely matching each AI genre cluster and lets them preview snippets directly from the SoundCloud webpage inside the app.

Decision:
In a future release, we will implement an opt-in **SoundCloud Discovery Connector** integrated with AI Genre Clusters (ADR 12) and rendered via sanctioned web/embed snippet views:

1. **Cluster-Driven Recommendation Pipeline (`CODE/services/soundcloudConnector.ts`)**:
   - For a selected `ai_clusters` entry (ADR 12), construct a discovery query from the cluster's `canonical_genre`, `keywords_json`, and a sample of representative artists/styles in that cluster.
   - Query SoundCloud's official API / oEmbed endpoints (via a lightweight backend proxy if OAuth client credentials must be kept off-device) to retrieve candidate tracks, then rank and select **5–10 recommended SoundCloud tracks** closest to the cluster's genre profile.
   - Filter out tracks whose normalized `(title, artist)` closely matches tracks already present in the user's local `tracks` table so recommendations remain fresh.

2. **Webpage Snippet Preview & Audio Handoff**:
   - Render each recommended track's preview using SoundCloud's official **oEmbed / Widget Player** inside a sandboxed `react-native-webview` modal/sheet (or allow opening the full SoundCloud webpage snippet via `expo-web-browser` / `expo-linking` for external navigation).
   - **Audio Focus Coordination**: Hook into `CODE/context/AudioContext.tsx` so that opening or starting playback in a SoundCloud snippet automatically pauses local `expo-audio` playback, preventing overlapping audio streams.
   - **Strict TOS & Offline Boundaries**: Never download, scrape, or cache SoundCloud audio streams into local `Paths.document` storage. Native Sound remains a discovery preview connector for SoundCloud, not a stream-ripping or full streaming client.

3. **Local Caching & Offline Degradation (`CODE/db/database.ts`)**:
   - Add a `cluster_recommendations` table in `native_sound.db`:
     - `id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL`
     - `cluster_id INTEGER NOT NULL REFERENCES ai_clusters(id) ON DELETE CASCADE`
     - `soundcloud_track_id TEXT`
     - `title TEXT NOT NULL`
     - `artist TEXT NOT NULL`
     - `genre_tag TEXT`
     - `artwork_url TEXT`
     - `permalink_url TEXT NOT NULL`
     - `embed_html TEXT`
     - `rank INTEGER NOT NULL`
     - `fetched_at TEXT NOT NULL DEFAULT (datetime('now'))`
   - Cache the 5–10 recommendations per cluster with a configurable TTL (e.g., 48 hours) and a manual "Refresh Recommendations" action.
   - When the device is offline, display cached recommendation cards with a clear `"Connect to the internet to preview on SoundCloud"` state rather than throwing errors.

4. **UI Integration**:
   - Inside each AI Genre Cluster view (ADR 12), include a collapsible `"Discover on SoundCloud (5–10 Tracks)"` section displaying recommendation cards (artwork, title, artist, matched genre pill, "Preview Snippet" button, and "Open on SoundCloud" link).

Alternatives Considered:
- **Full SoundCloud OAuth streaming SDK integration**: Rejected because SoundCloud API access/quotas are restrictive, maintaining full streaming playback duplicates `AudioContext`, and it would dilute Native Sound's core identity as a lightweight offline-first local player.
- **Headless HTML scraping of `soundcloud.com`**: Rejected as brittle against markup changes and prone to Terms of Service violations and anti-bot blocks.

Consequences:
- **Positive**: Connects the user's offline library and AI Genre Clusters (ADR 12) to live music discovery with 5–10 tailored SoundCloud previews per cluster, without bloating local storage or violating platform TOS.
- **Positive**: Gracefully degrades when offline so core local playback (ADR 03) is never disrupted.
- **Negative / Trade-offs**: Introduces a new dependency (`react-native-webview` and/or `expo-web-browser`), requires ongoing maintenance if SoundCloud updates its API/oEmbed policies, and requires a small proxy service if API credentials cannot be safely embedded in the mobile binary.
