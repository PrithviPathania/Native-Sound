Title: ADR 09: AI Lyrics Transcription

Status: Proposed

Context:
Native Sound imports arbitrary local audio files (MP3) via `CODE/services/fileImporter.ts`. Most local files lack embedded ID3 lyric frames (`USLT` / `SYLT`), and offline or unreleased recordings cannot be reliably matched against external lyric databases. Users want lyrics available for any song in the full-screen player (`CODE/app/player.tsx`). However, running AI speech-to-text transcription automatically on every song during file import would severely degrade import performance—especially during multi-file batch imports—consuming heavy CPU/battery, delaying library availability, and potentially failing when offline.

Decision:
In a future release, we will implement **on-demand, user-triggered AI lyrics transcription** as the default workflow, paired with an optional, opt-in background auto-transcription setting (disabled by default) that never blocks the file import pipeline:

1. **Execution Trigger & Scheduling**:
   - **Primary Mode (On-Demand — Default)**: Users tap a "Transcribe Lyrics" action on a selected track (in `CODE/app/player.tsx` or a track's context menu). Transcription runs asynchronously for that single song with a visible progress/loading indicator and cancellation support.
   - **Optional Mode (Post-Import Background Queue — Off by Default)**: A Settings toggle (`auto_transcribe_on_import`, persisted in SQLite `settings`) allows users who want lyrics on every song to automatically enqueue newly imported tracks into a throttled, serial background job queue *after* `importAudioFiles()` finishes saving the track to `Paths.document` and SQLite. This ensures imports remain fast and responsive while transcribing in the background (pausing on low battery or app backgrounding as appropriate).

2. **Transcription Engine Architecture (`CODE/services/lyricsTranscriber.ts`)**:
   - Define a provider-agnostic `LyricsTranscriptionProvider` interface returning plain text and optional timestamped segments (`{ startMs: number; endMs: number; text: string }[]`).
   - **Offline-First Provider (Preferred)**: Integrate an on-device Whisper-class speech-to-text runtime (e.g., `whisper.rn` using a quantized `tiny` or `base` GGML model downloaded once on user opt-in into `Paths.document/models/`) to uphold Native Sound's offline-first principle (ADR 03).
   - **Optional Cloud Provider**: Support an opt-in cloud speech-to-text API fallback for users who prefer faster turnaround, higher vocal-separation accuracy, or smaller device storage footprint when online.

3. **Persistence & Caching (`CODE/db/database.ts`, `CODE/types/track.ts`)**:
   - Add a `track_lyrics` table in `native_sound.db`:
     - `track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE`
     - `plain_text TEXT NOT NULL`
     - `synced_segments_json TEXT` (JSON array of `{ startMs, endMs, text }` for time-synced scrolling)
     - `language TEXT`
     - `status TEXT NOT NULL` (`'pending' | 'processing' | 'completed' | 'failed'`)
     - `provider TEXT NOT NULL` (`'whisper_local' | 'cloud_api' | 'embedded_id3' | 'user_edited'`)
     - `updated_at TEXT NOT NULL DEFAULT (datetime('now'))`
   - Cache completed transcriptions permanently in SQLite so a song is never re-transcribed unless the user explicitly chooses "Re-transcribe" or edits the lyrics manually.

4. **Player UI (`CODE/app/player.tsx`)**:
   - Add a collapsible/toggleable Lyrics view in the full-screen player that highlights the active line using `AudioContext` playback position when `synced_segments_json` is available, falling back to scrollable plain text otherwise.

Alternatives Considered:
- **Synchronous transcription during `importAudioFiles()`**: Rejected because transcribing even a 3–4 minute track can take seconds to tens of seconds on mobile hardware; running it inline during batch imports would freeze or drastically slow down importing and waste compute on tracks the user may never view lyrics for.
- **External lyrics lookup APIs only (e.g., Genius/Musixmatch)**: Rejected as the sole mechanism because it breaks offline-first usage and fails on local demos, instrumentals, remixes, or poorly tagged files.

Consequences:
- **Positive**: Preserves fast, non-blocking audio imports while still allowing users to generate lyrics for any individual song—or every song via the opt-in background queue.
- **Positive**: Once transcribed, lyrics are stored locally in SQLite and work 100% offline with synced playback highlighting.
- **Negative / Trade-offs**: On-device Whisper models require native bindings (Expo Development Build / prebuild rather than Expo Go) and ~75–150 MB of on-device model storage. Singing vocals over dense instrumentation can reduce raw speech-to-text accuracy, so manual lyric editing and re-transcription controls will be needed.
