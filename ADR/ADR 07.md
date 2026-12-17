Title: ADR 07: User-Uploaded Custom Fonts

Status: Proposed

Context: Bundling decorative or niche fonts directly in the app limits user choice and can cause readability or scaling issues for users who prefer different typography. Users may want to import their own `.ttf` or `.otf` font files from local storage.

Decision: In a future release, we will allow users to import custom `.ttf` or `.otf` font files via `expo-document-picker`, copy them into persistent app storage (`Paths.document`) using `expo-file-system`, persist the active font path in SQLite, and load them dynamically at runtime with `expo-font` (`Font.loadAsync`), falling back to the theme's default font if loading fails.

Consequences: Gives users full typographic customization completely offline without bloating the app binary; however, arbitrary user fonts can vary widely in glyph width and line height, requiring defensive layout styling (such as `flexShrink`, `numberOfLines`, and flexible container heights) and file validation on import.
