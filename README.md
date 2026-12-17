# <img src="CODE/assets/native-sound-logo-outlined.svg" alt="Native Sound Logo" width="36" height="36" align="absmiddle" /> Native Sound

A dark-themed, offline music player built with React Native and Expo. Import MP3s from your device, organize your library, like your favorite tracks, manage your playback queue, customize the app across 7 curated themes or your own custom background image, and enjoy playback with shuffle, repeat, and background audio support — all without ads or internet access.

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

## Custom Background Images

Personalize Native Sound 100% offline by uploading any local image from your device as a full-screen app background. Selected images are copied into persistent app storage, saved in SQLite, and rendered behind screens with a semi-transparent dark overlay to preserve text readability.

> **Note:** Custom backgrounds work alongside any of the 7 built-in color themes and typography sets. Replacing or resetting your background automatically cleans up previous files, and if a saved image is ever missing or fails to load, the app gracefully falls back to your active color theme.

| Default Theme (Before) | Custom Background (After) | Background Controls (Dropdown) |
|:----------------------:|:-------------------------:|:------------------------------:|
| <img src="screenshots/themes/custom-background-before.png" width="240" alt="Library Page - Default Classic Theme" /> | <img src="screenshots/themes/custom-background-after.png" width="240" alt="Library Page - Custom Background with Dark Contrast Overlay" /> | <img src="screenshots/themes/custom-background-settings.png" width="240" alt="Theme Dropdown - Replace and Reset Background Controls" /> |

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

---

## App Guide

### Library Page (Home)

| CTA / Element | What It Does |
|---------------|--------------|
| **🎨 Theme Selector** (top right) | Opens a dropdown to switch between all 7 themes and manage your custom background image across the entire app |
| **🖼️ Custom / Replace Background** (in dropdown) | Opens your device's file picker to upload or replace a full-screen local background image |
| **🔄 Reset Background** (in dropdown) | Removes the custom background image and restores the active color theme |
| **📥 Import Songs** | Opens the Import page to add MP3s from your device |
| **❤️ Liked Songs** | Opens the Liked Songs page showing all favorited tracks |
| **▶️ Play All** | Plays the first track in your library sequentially and opens the player |
| **🔀 Shuffle All** | Picks a random track, enables shuffle mode, and opens the player |
| **Track row** (tap) | Plays that track and opens the player modal |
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
| **Track row** (tap) | Plays that track and opens the player (currently playing track is highlighted) |
| **❤ Heart** (on track row) | Unlikes the track, removing it from this list |

---

### General Behaviors

| Feature | Description |
|---------|-------------|
| **Global themes** | 7 built-in themes with custom fonts apply across every screen and persist locally |
| **Custom backgrounds** | Upload any local image to render behind screens with a dark contrast overlay; gracefully falls back to the active color theme if removed or unreadable |
| **Background playback** | Music plays when app is in background or screen is locked |
| **Cross-screen playback** | Music continues uninterrupted when navigating between screens |
| **Offline first** | All tracks and custom backgrounds are stored locally on device, no internet needed |
| **Data persistence** | Library, likes, selected theme, custom background, and playback state survive app restarts |
| **Shuffle** | Random order, no repeats until all tracks played |
| **Repeat all** | Loops entire library continuously |
| **Repeat one** | Repeats current song indefinitely |

---

## License & Third-Party Notices

Native Sound's original source code and documentation are licensed under the **MIT License** — see [LICENSE](LICENSE).

Third-party bundled fonts, icons, and software dependencies are **not** relicensed under MIT and remain governed by their respective licenses (including **SIL Open Font License 1.1**, **Apache License 2.0**, **MIT**, **BSD**, and **ISC**). See:

- [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) — Consolidated third-party copyright notices, font attributions, and dependency licenses.
- [CODE/assets/fonts/FONTS_LICENSE.md](CODE/assets/fonts/FONTS_LICENSE.md) — Copyright notices, Reserved Font Names, and full license texts ([OFL-1.1.txt](CODE/assets/fonts/OFL-1.1.txt), [APACHE-2.0.txt](CODE/assets/fonts/APACHE-2.0.txt)) for bundled `.ttf` fonts.
