Title: ADR 05: Curated Token-Based Theme & Typography System

Status: Closed (Implemented)

Context: Maintaining bespoke, asset-heavy custom themes (with hardcoded artwork, custom icons, and per-screen layout overrides) adds maintenance overhead, visual inconsistencies, and font scaling issues across screens. At the same time, users benefit from expressive, cohesive dark palettes paired with distinctive typography that still share a single layout and component hierarchy.

Decision: We define all built-in themes through centralized color and typography design tokens (`CODE/constants/theme.ts`), load bundled `.ttf` fonts via `expo-font` (`CODE/app/_layout.tsx`, `CODE/app.json`) with automatic fallback to the default system font on load failure, and persist the active theme locally via SQLite (`CODE/context/ThemeContext.tsx`). Alongside Classic (`default` / Inter) and BW (`bw` / Junge-Regular), the registry includes five curated dark horror themes—**Crimson Crypt** (`Cinzel`), **Asylum Tape** (`Special Elite`), **Spectral Fog** (`IM Fell English`), **Occult Grimoire** (`Pirata One`), and **Abyssal Void** (`Syne`)—applied consistently across Library, Liked Songs, Import Music, Player, MiniPlayer, and QueueList without altering layouts, spacing, navigation, or icons.

Consequences: UI layouts and navigation remain identical and predictable across all screens; adding or tuning a theme requires only a token definition and optional font entry; high-contrast foreground tokens (`onPrimary`) preserve legibility across bright accents without tinting user album artwork; and custom font failures gracefully degrade to system typography.
