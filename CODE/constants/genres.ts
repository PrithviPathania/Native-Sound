// Native Sound — Built-in Genre Presets & Deterministic Color System
// Provides all 36 predefined genres with curated distinguishable colors,
// deterministic custom tag color assignment, and WCAG-aware chip styling.

import type { SortConfig, SortDirection, SortField } from '../types/track';

export interface BuiltinGenrePreset {
  name: string;
  color: string;
}

export const BUILTIN_GENRE_PRESETS: readonly BuiltinGenrePreset[] = [
  { name: 'Pop', color: '#E84393' },
  { name: 'Rock', color: '#E03E3E' },
  { name: 'Hip-Hop', color: '#F39C12' },
  { name: 'Rap', color: '#D35400' },
  { name: 'R&B', color: '#9B59B6' },
  { name: 'Soul', color: '#C06C84' },
  { name: 'Jazz', color: '#D4AC0D' },
  { name: 'Blues', color: '#2E86C1' },
  { name: 'Classical', color: '#A569BD' },
  { name: 'Country', color: '#CA8A04' },
  { name: 'Folk', color: '#6AB04C' },
  { name: 'Indie', color: '#16A085' },
  { name: 'Alternative', color: '#54A0FF' },
  { name: 'Metal', color: '#7F8C8D' },
  { name: 'Punk', color: '#FF3838' },
  { name: 'Funk', color: '#FF7F50' },
  { name: 'Disco', color: '#FF6B81' },
  { name: 'Reggae', color: '#27AE60' },
  { name: 'Gospel', color: '#F1C40F' },
  { name: 'Soundtrack', color: '#487EB0' },
  { name: 'Electronic', color: '#00A8FF' },
  { name: 'House', color: '#00CEC9' },
  { name: 'Deep House', color: '#0984E3' },
  { name: 'Tech House', color: '#1ABC9C' },
  { name: 'Techno', color: '#6C5CE7' },
  { name: 'Trance', color: '#3742FA' },
  { name: 'Drum & Bass', color: '#E67E22' },
  { name: 'Dubstep', color: '#8E44AD' },
  { name: 'Ambient', color: '#5F9EA0' },
  { name: 'Downtempo', color: '#636E72' },
  { name: 'Chillout', color: '#4BCFFA' },
  { name: 'Lo-fi', color: '#E17055' },
  { name: 'Synthwave', color: '#FD79A8' },
  { name: 'Experimental', color: '#A29BFE' },
  { name: 'Plugg', color: '#55EFC4' },
  { name: 'Cloud', color: '#74B9FF' },
] as const;

export const CUSTOM_TAG_PALETTE: readonly string[] = [
  '#FF6B6B',
  '#4ECDC4',
  '#45B7D1',
  '#FFA07A',
  '#98D8C8',
  '#F7DC6F',
  '#BB8FCE',
  '#82E0AA',
  '#F8C471',
  '#85C1E9',
  '#F1948A',
  '#76D7C4',
  '#C39BD3',
  '#F0B27A',
  '#7FB3D5',
  '#73C6B6',
  '#E59866',
  '#AF7AC5',
  '#5DADE2',
  '#52BE80',
  '#EC7063',
  '#48C9B0',
  '#F4D03F',
  '#EB984E',
  '#5499C7',
  '#CD6155',
  '#45B39D',
  '#A569BD',
  '#58D68D',
  '#F5B041',
  '#DC7633',
  '#5D6D7E',
] as const;

export const UNCATEGORIZED_LABEL = 'Uncategorized';
export const DEFAULT_GENRE_COLOR = '#74B9FF';

export const DEFAULT_SORT_CONFIG: SortConfig = {
  sortBy: 'date_added',
  sortDir: 'desc',
};

export const DEFAULT_SORT_DIRECTION_BY_FIELD: Record<SortField, SortDirection> = {
  date_added: 'desc',
  artist: 'asc',
  title: 'asc',
  genre: 'asc',
};

export interface SortOptionMeta {
  field: SortField;
  label: string;
  shortLabel: string;
  defaultDir: SortDirection;
  ascLabel: string;
  descLabel: string;
}

export const SORT_OPTIONS: readonly SortOptionMeta[] = [
  {
    field: 'date_added',
    label: 'Date Added',
    shortLabel: 'Date Added',
    defaultDir: 'desc',
    ascLabel: 'Oldest First',
    descLabel: 'Newest First',
  },
  {
    field: 'artist',
    label: 'Artist (A–Z)',
    shortLabel: 'Artist',
    defaultDir: 'asc',
    ascLabel: 'A–Z',
    descLabel: 'Z–A',
  },
  {
    field: 'title',
    label: 'Title (A–Z)',
    shortLabel: 'Title',
    defaultDir: 'asc',
    ascLabel: 'A–Z',
    descLabel: 'Z–A',
  },
  {
    field: 'genre',
    label: 'Genre / Tag',
    shortLabel: 'Genre',
    defaultDir: 'asc',
    ascLabel: 'A–Z',
    descLabel: 'Z–A',
  },
] as const;

// ---------------------------------------------------------------------------
// Deterministic Hash & Color Assignment
// ---------------------------------------------------------------------------

/** FNV-1a 32-bit hash over normalized lowercase tag name */
export function hashGenreName(name: string): number {
  const normalized = name.trim().toLowerCase();
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    [r, g, b] = [c, x, 0];
  } else if (hue < 120) {
    [r, g, b] = [x, c, 0];
  } else if (hue < 180) {
    [r, g, b] = [0, c, x];
  } else if (hue < 240) {
    [r, g, b] = [0, x, c];
  } else if (hue < 300) {
    [r, g, b] = [x, 0, c];
  } else {
    [r, g, b] = [c, 0, x];
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Deterministically assigns a distinguishable hex color to a genre/tag name.
 * Built-in genres always receive their curated preset color.
 * Custom tags hash deterministically into the curated palette and avoid
 * collisions with `existingColors` when provided.
 */
export function assignGenreColor(name: string, existingColors?: Iterable<string>): string {
  const trimmed = name.trim();
  const preset = BUILTIN_GENRE_PRESETS.find(
    (p) => p.name.toLowerCase() === trimmed.toLowerCase()
  );
  if (preset) return preset.color;

  const hash = hashGenreName(trimmed || 'tag');
  const used = new Set<string>();
  if (existingColors) {
    for (const c of existingColors) {
      if (c) used.add(c.toUpperCase());
    }
  }

  const startIdx = hash % CUSTOM_TAG_PALETTE.length;
  for (let offset = 0; offset < CUSTOM_TAG_PALETTE.length; offset++) {
    const candidate = CUSTOM_TAG_PALETTE[(startIdx + offset) % CUSTOM_TAG_PALETTE.length];
    if (!used.has(candidate.toUpperCase())) {
      return candidate;
    }
  }

  // Fallback when all palette colors are in use: deterministic golden-angle HSL
  const hue = (hash * 137.508) % 360;
  const sat = 62 + (hash % 18); // 62–79%
  const light = 54 + ((hash >> 4) % 12); // 54–65%
  return hslToHex(hue, sat, light);
}

// ---------------------------------------------------------------------------
// Contrast & Theme-Aware Tag Chip Color Helpers
// ---------------------------------------------------------------------------

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function parseHexColor(hex: string): RgbColor {
  const cleaned = (hex || DEFAULT_GENRE_COLOR).replace('#', '').trim();
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (!isNaN(r) && !isNaN(g) && !isNaN(b)) return { r, g, b };
  }
  if (cleaned.length >= 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!isNaN(r) && !isNaN(g) && !isNaN(b)) return { r, g, b };
  }
  return { r: 116, g: 185, b: 255 };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/** WCAG 2.1 relative luminance (0 = black, 1 = white) */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = parseHexColor(hex);
  const linearize = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

/** WCAG 2.1 contrast ratio (1.0 to 21.0) */
export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function mixRgb(a: RgbColor, b: RgbColor, weightB: number): RgbColor {
  const w = Math.max(0, Math.min(1, weightB));
  return {
    r: a.r * (1 - w) + b.r * w,
    g: a.g * (1 - w) + b.g * w,
    b: a.b * (1 - w) + b.b * w,
  };
}

export interface GenreChipThemeColors {
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  dotColor: string;
}

/**
 * Produces readable, theme-compatible chip colors for both dark and light surfaces
 * while preserving the tag's assigned color identity.
 */
export function getGenreChipThemeColors(
  tagHex: string,
  surfaceHex: string = '#1e1e1e',
  selected: boolean = false
): GenreChipThemeColors {
  const safeTag = tagHex || DEFAULT_GENRE_COLOR;
  const tagRgb = parseHexColor(safeTag);
  const surfaceLum = getRelativeLuminance(surfaceHex);
  const isLightSurface = surfaceLum > 0.5;

  if (selected) {
    const whiteContrast = getContrastRatio(safeTag, '#FFFFFF');
    const darkContrast = getContrastRatio(safeTag, '#111111');
    const textColor = whiteContrast >= darkContrast ? '#FFFFFF' : '#111111';
    return {
      backgroundColor: safeTag,
      borderColor: safeTag,
      textColor,
      dotColor: textColor,
    };
  }

  if (isLightSurface) {
    // Light theme: soft tinted background, darkened foreground text for WCAG >= 4.5:1
    const surfaceRgb = parseHexColor(surfaceHex);
    const blendedBg = rgbToHex(mixRgb(surfaceRgb, tagRgb, 0.16));
    let fgRgb = tagRgb;
    let fgHex = rgbToHex(fgRgb);
    let step = 0.15;
    while (getContrastRatio(fgHex, blendedBg) < 4.5 && step <= 0.95) {
      fgRgb = mixRgb(tagRgb, { r: 10, g: 10, b: 10 }, step);
      fgHex = rgbToHex(fgRgb);
      step += 0.15;
    }
    return {
      backgroundColor: `rgba(${tagRgb.r}, ${tagRgb.g}, ${tagRgb.b}, 0.16)`,
      borderColor: `rgba(${tagRgb.r}, ${tagRgb.g}, ${tagRgb.b}, 0.45)`,
      textColor: fgHex,
      dotColor: safeTag,
    };
  }

  // Dark theme: translucent tinted pill + lightened legible text for WCAG >= 4.5:1
  const surfaceRgb = parseHexColor(surfaceHex);
  const blendedBg = rgbToHex(mixRgb(surfaceRgb, tagRgb, 0.2));
  let fgRgb = mixRgb(tagRgb, { r: 255, g: 255, b: 255 }, 0.35);
  let fgHex = rgbToHex(fgRgb);
  let step = 0.5;
  while (getContrastRatio(fgHex, blendedBg) < 4.5 && step <= 0.95) {
    fgRgb = mixRgb(tagRgb, { r: 255, g: 255, b: 255 }, step);
    fgHex = rgbToHex(fgRgb);
    step += 0.15;
  }

  return {
    backgroundColor: `rgba(${tagRgb.r}, ${tagRgb.g}, ${tagRgb.b}, 0.18)`,
    borderColor: `rgba(${tagRgb.r}, ${tagRgb.g}, ${tagRgb.b}, 0.52)`,
    textColor: fgHex,
    dotColor: safeTag,
  };
}
