Title: ADR 05: Curated Color-Based Theme System

Status: Accepted

Context: Maintaining bespoke, asset-heavy custom themes (with hardcoded artwork, custom icons, and per-screen layout overrides) adds maintenance overhead, visual inconsistencies, and font scaling issues across screens. We want a simple, cohesive visual customization system that is easy to maintain and looks clean out of the box.

Decision: We will limit built-in themes to a small set of general, curated color-based themes (such as Classic and BW, expandable with additional color palettes) defined through centralized design tokens (`constants/theme.ts`) and persisted locally via SQLite (`ThemeContext`), rather than maintaining hardcoded custom-asset themes.

Consequences: UI layouts and typography remain consistent and predictable across all screens, adding or adjusting a color palette requires only a token definition, and the app avoids bundling unnecessary theme-specific artwork.
