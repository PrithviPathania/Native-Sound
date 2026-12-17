// Core Track, Genre, and Sorting data models for Native Sound.
// This module is the single source of truth used across
// the database, audio engine, hooks, and UI layers.

export type GenreSource = 'id3' | 'user' | 'ai';

export interface Genre {
  id: number;
  name: string;
  color: string;
  isBuiltin: boolean;
  createdAt?: string;
}

export interface TrackGenre extends Genre {
  source: GenreSource;
  isPrimary: boolean;
}

export type SortField = 'date_added' | 'artist' | 'title' | 'genre';
export type SortDirection = 'asc' | 'desc';

export interface SortConfig {
  sortBy: SortField;
  sortDir: SortDirection;
}

export type SortViewKey = 'library' | 'liked';

export interface TrackQueryOptions {
  sortBy?: SortField;
  sortDir?: SortDirection;
  genreIds?: number[];
  searchQuery?: string;
}

export interface Track {
  id: number;
  uri: string;                // Permanent URI inside app storage
  fileUri?: string;           // Alias for uri (backwards compatibility)
  title: string;
  artist: string;
  album?: string;
  duration?: number;          // Duration in seconds
  artworkUri?: string;        // Local URI or base64 data URI for artwork
  liked: boolean;             // Is favorite / liked
  isLiked?: boolean;          // Alias for liked (backwards compatibility)
  dateAdded?: string;         // Date string when track was added
  primaryGenre?: string | null;       // Synced primary genre name (null = Uncategorized)
  primaryGenreColor?: string | null;  // Hex color of the primary genre
  genres?: string[];                  // All assigned genre names (primary first)
  genreDetails?: TrackGenre[];        // Full genre objects with color, provenance, primary flag
}
