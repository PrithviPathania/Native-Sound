# <img src="CODE/assets/native-sound-logo-outlined.svg" alt="Native Sound Logo" width="36" height="36" align="absmiddle" /> Native Sound

A dark-themed, offline music player built with React Native and Expo. Import MP3s from your device, organize your library, like your favorite tracks, manage your playback queue, customize the app across 7 curated themes, and enjoy playback with shuffle, repeat, and background audio support — all without ads or internet access.

---

## Themes

Native Sound includes **7 curated themes**, each with its own color palette and bundled typography, persisted locally via SQLite.

> **Note:** Selecting a theme styles the **entire app across all pages** (Library, Import Music, Liked Songs, Player Modal, Up Next Queue, and MiniPlayer). Below are the theme selector dropdown and side-by-side previews of the Library screen (empty state and with tracks) for each theme.

### Theme Selector Dropdown

| Theme Selector (7 Themes) |
|:-------------------------:|
| <img src="screenshots/themes/theme-selector.png" width="240" alt="Theme Selector Dropdown" /> |

### All 7 Themes (Empty Library vs. With Tracks)

| Theme | Empty Library | Library with Tracks |
|:-----:|:-------------:|:-------------------:|
| **Classic**<br>`Inter` | <img src="screenshots/themes/classic-empty.png" width="240" alt="Classic Theme - Empty Library" /> | <img src="screenshots/themes/classic-tracks.png" width="240" alt="Classic Theme - Library with Tracks" /> |
| **BW**<br>`Junge-Regular` | <img src="screenshots/themes/bw-empty.png" width="240" alt="BW Theme - Empty Library" /> | <img src="screenshots/themes/bw-tracks.png" width="240" alt="BW Theme - Library with Tracks" /> |
| **Crimson Crypt**<br>`Cinzel` | <img src="screenshots/themes/crimson-crypt-empty.jpg" width="240" alt="Crimson Crypt Theme - Empty Library" /> | <img src="screenshots/themes/crimson-crypt-tracks.png" width="240" alt="Crimson Crypt Theme - Library with Tracks" /> |
| **Asylum Tape**<br>`Special Elite` | <img src="screenshots/themes/asylum-tape-empty.png" width="240" alt="Asylum Tape Theme - Empty Library" /> | <img src="screenshots/themes/asylum-tape-tracks.png" width="240" alt="Asylum Tape Theme - Library with Tracks" /> |
| **Spectral Fog**<br>`IM Fell English` | <img src="screenshots/themes/spectral-fog-empty.jpg" width="240" alt="Spectral Fog Theme - Empty Library" /> | <img src="screenshots/themes/spectral-fog-tracks.png" width="240" alt="Spectral Fog Theme - Library with Tracks" /> |
| **Occult Grimoire**<br>`Pirata One` | <img src="screenshots/themes/occult-grimoire-empty.png" width="240" alt="Occult Grimoire Theme - Empty Library" /> | <img src="screenshots/themes/occult-grimoire-tracks.png" width="240" alt="Occult Grimoire Theme - Library with Tracks" /> |
| **Abyssal Void**<br>`Syne` | <img src="screenshots/themes/abyssal-void-empty.png" width="240" alt="Abyssal Void Theme - Empty Library" /> | <img src="screenshots/themes/abyssal-void-tracks.png" width="240" alt="Abyssal Void Theme - Library with Tracks" /> |

---

## App Pages & Features Showcase

> **Note:** Every page, modal, queue view, and mini-player adapts automatically to all 7 themes. Screenshots in this section are shown in the **Classic** theme for reference.

### Navigation, Import, Liked Songs & MiniPlayer

| Library (Tracks) | Import Music (+ MiniPlayer) | Liked Songs (+ MiniPlayer) |
|:----------------:|:---------------------------:|:--------------------------:|
| <img src="screenshots/themes/classic-tracks.png" width="240" alt="Library Page - Classic Theme" /> | <img src="screenshots/pages/import-music.png" width="240" alt="Import Music Page with MiniPlayer" /> | <img src="screenshots/pages/liked-songs.png" width="240" alt="Liked Songs Page with MiniPlayer" /> |

### Player Modal & Up Next Queue

| Player Modal (Now Playing) | Player Modal (Seeking / Progress) | Up Next Queue |
|:--------------------------:|:---------------------------------:|:-------------:|
| <img src="screenshots/pages/player-modal.png" width="240" alt="Player Modal - Now Playing" /> | <img src="screenshots/pages/player-seeking.png" width="240" alt="Player Modal - Mid-Track Seeking" /> | <img src="screenshots/pages/player-queue.jpg" width="240" alt="Player Modal - Up Next Queue" /> |

| Queue Drag-to-Reorder (Dragging) | Queue Drag-to-Reorder (Repositioned) | Queue Swipe-to-Remove |
|:--------------------------------:|:------------------------------------:|:---------------------:|
| <img src="screenshots/pages/player-queue-reorder-drag.png" width="240" alt="Player Modal - Queue Drag-to-Reorder (Dragging)" /> | <img src="screenshots/pages/player-queue-reorder-swap.png" width="240" alt="Player Modal - Queue Drag-to-Reorder (Repositioned)" /> | <img src="screenshots/pages/player-queue-swipe.png" width="240" alt="Player Modal - Queue Swipe to Remove" /> |

### Genre Tagging, Sorting & Title-Only Search (ADR 10 & ADR 11)

| Library — Default Sort (Date Added) | Library — Artist Sort (A–Z) | Library — Genre / Tag Sort (Grouped) |
|:-----------------------------------:|:---------------------------:|:------------------------------------:|
| <img src="screenshots/features/library-default-sort.png" width="240" alt="Library with Default Date Added Sorting" /> | <img src="screenshots/features/library-artist-sort.png" width="240" alt="Library with Artist Sorting" /> | <img src="screenshots/features/library-genre-sort.png" width="240" alt="Library with Genre Sorting and Group Headers" /> |

| Color-Coded Genre Chips & Filter Bar | Manage Genres Sheet (36 Built-in Presets) | Creating a Global Custom Tag |
|:------------------------------------:|:-----------------------------------------:|:----------------------------:|
| <img src="screenshots/features/library-genre-chips.png" width="240" alt="Library with Color-Coded Genre Chips and Filter Bar" /> | <img src="screenshots/features/manage-genres-presets.png" width="240" alt="Manage Genres Sheet Showing Built-in Presets" /> | <img src="screenshots/features/manage-genres-create-custom.png" width="240" alt="Creating a Custom Tag in Manage Genres" /> |

| Custom Tag Assigned to Multiple Tracks | Liked Songs Independent Sorting | Library Title-Only Search |
|:--------------------------------------:|:-------------------------------:|:-------------------------:|
| <img src="screenshots/features/custom-tag-multi-tracks.png" width="240" alt="Custom Tag Assigned Across Multiple Tracks" /> | <img src="screenshots/features/liked-songs-sorting.png" width="240" alt="Liked Songs Independent Sorting Controls" /> | <img src="screenshots/features/library-title-search.png" width="240" alt="Library Title-Only Search" /> |

| Title Search + Multi-Tag Genre Filtering |
|:----------------------------------------:|
| <img src="screenshots/features/library-search-and-filter.png" width="240" alt="Library Title Search Combined with Genre Filtering" /> |

---

## App Guide

### Library Page (Home)

| CTA / Element | What It Does |
|---------------|--------------|
| **🎨 Theme Selector** (top right) | Opens a dropdown to switch between all 7 themes across the entire app |
| **📥 Import Songs** | Opens the Import page to add MP3s from your device |
| **❤️ Liked Songs** | Opens the Liked Songs page showing all favorited tracks |
| **▶️ Play All** | Plays the currently displayed sorted/filtered tracks sequentially and opens the player |
| **🔀 Shuffle All** | Shuffles the currently displayed sorted/filtered tracks and opens the player |
| **🔍 Title Search Bar** | Searches exclusively against song titles (case-insensitive partial match) with a 1-tap clear button, preserving active sort and genre filters |
| **↕️ Sort Selector & ↑/↓ Toggle** | Sorts tracks by **Date Added**, **Artist (A–Z)**, **Title (A–Z)**, or **Genre / Tag** (with `Uncategorized` last), persisting preferences across restarts |
| **🎛 Filter** | Toggles the scrollable color-coded multi-tag genre filter bar (matches tracks with ANY selected built-in or custom tag) |
| **🏷 Tags** | Opens the **Manage Genres** sheet to browse all 36 built-in presets, create globally reusable custom tags, or delete custom tags |
| **Track row** (tap) | Plays that track and syncs the playback queue to the currently sorted/filtered list |
| **🏷 Genre chip / Tag icon** (on track row) | Opens **Edit Tags** for that track to assign multiple tags, promote a Primary genre (`★`), or remove tags from the song |
| **❤ Heart** (on track row) | Toggles like/unlike |
| **🗑 Trash** (on track row) | Removes the track from your library |
| **Pull down** | Refreshes the track list from storage |

---

### Import Page

| CTA / Element | What It Does |
|---------------|--------------|
| **← Library** | Returns to the Library page |
| **Browse Local Storage** | Opens your device's file picker to select one or more MP3s |

**Flow:** Tap Browse Local Storage → pick MP3s → files copy to app storage → metadata extracted → tracks appear in library → confirmation with option to go to Library.

---

### Player Modal & Up Next Queue

| CTA / Element | What It Does |
|---------------|--------------|
| **Swipe down / ⌄** | Dismisses the player, song keeps playing |
| **Album art** | Embedded artwork or music note placeholder |
| **Track title** | Current song title |
| **Artist name** | Current artist name |
| **🏷 Genre chips / Edit Tags** | Displays color-coded genre pills (primary starred) and opens the **Edit Tags** sheet for the playing track |
| **Progress slider** | Drag to seek to any position |
| **Elapsed time** (left) | Current position (mm:ss) |
| **Remaining time** (right) | Time remaining (-mm:ss) |
| **⏮ Previous** | Skips to the previous track |
| **▶ / ⏸ Play/Pause** | Toggles playback |
| **⏭ Next** | Skips to the next track |
| **🔀 Shuffle** | Toggles shuffle mode |
| **❤ Heart** | Likes/unlikes current track |
| **🔁 Repeat** | Cycles: off → repeat all → repeat one |
| **☰ Queue** | Toggles the **Up Next** queue panel (supports drag-to-reorder and swipe-left to remove) |
| **Volume slider** | Adjusts playback volume |

---

### MiniPlayer (Bottom Bar)

| CTA / Element | What It Does |
|---------------|--------------|
| **Artwork thumbnail** | 40x40px album art or placeholder |
| **Track info** (tap) | Opens the full player modal |
| **▶ / ⏸ Play/Pause** | Toggles playback |
| **Progress bar** | Thin accent line along the top showing playback progress |

Appears when a track is loaded. Hidden when the full player modal is open.

---

### Liked Songs Page

| CTA / Element | What It Does |
|---------------|--------------|
| **← Library** | Returns to the Library page |
| **↕️ Sort Selector & ↑/↓ Toggle** | Independently sorts Liked Songs by Date Added, Artist, Title, or Genre (persisted separately from Library) |
| **Track row** (tap) | Plays that track and syncs the playback queue to the active Liked Songs sort order |
| **🏷 Genre chip / Tag icon** (on track row) | Opens **Edit Tags** for that track |
| **❤ Heart** (on track row) | Unlikes the track, removing it from this list |

---

### General Behaviors

| Feature | Description |
|---------|-------------|
| **Global themes** | 7 built-in themes with custom fonts apply across every screen and persist locally |
| **Background playback** | Music plays when app is in background or screen is locked |
| **Cross-screen playback** | Music continues uninterrupted when navigating between screens |
| **Offline first** | All tracks stored locally on device, no internet needed |
| **Data persistence** | Library, likes, genres/custom tags, independent sort preferences, selected theme, and playback state survive app restarts |
| **Genre tagging & ID3 import** | 36 built-in presets, globally reusable custom tags with deterministic colors, automatic ID3 `TCON` extraction on import, and user-tag provenance protection |
| **Queue synchronization** | Next/Previous and Up Next always follow the active sorted and filtered Library or Liked Songs order |
| **Shuffle** | Random order, no repeats until all tracks played |
| **Repeat all** | Loops entire library continuously |
| **Repeat one** | Repeats current song indefinitely |

---

## License & Third-Party Notices

Native Sound's original source code and documentation are licensed under the **MIT License** — see [LICENSE](LICENSE).

Third-party bundled fonts, icons, and software dependencies are **not** relicensed under MIT and remain governed by their respective licenses (including **SIL Open Font License 1.1**, **Apache License 2.0**, **MIT**, **BSD**, and **ISC**). See:

- [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) — Consolidated third-party copyright notices, font attributions, and dependency licenses.
- [CODE/assets/fonts/FONTS_LICENSE.md](CODE/assets/fonts/FONTS_LICENSE.md) — Copyright notices, Reserved Font Names, and full license texts ([OFL-1.1.txt](CODE/assets/fonts/OFL-1.1.txt), [APACHE-2.0.txt](CODE/assets/fonts/APACHE-2.0.txt)) for bundled `.ttf` fonts.
