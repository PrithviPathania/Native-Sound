Title: ADR 06: User-Uploaded Custom Background Images

Status: Proposed

Context: While built-in color themes cover general preferences, users may want deeper personalization by setting their own background image from their device without relying on bundled assets or cloud storage.

Decision: In a future release, we will support user-uploaded background images using `expo-document-picker` (or `expo-image-picker`) to select a local image file, `expo-file-system` to copy it into persistent app storage (`Paths.document`), and SQLite (`settings` table) to store the local file URI, rendering it behind screens with a semi-transparent dark overlay to preserve text readability.

Consequences: Users can personalize the app's look 100% offline with any local image while keeping the app bundle small; however, we will need to handle image scaling, contrast overlays for legibility, and graceful fallback to the active color theme if the file is removed or fails to load.
