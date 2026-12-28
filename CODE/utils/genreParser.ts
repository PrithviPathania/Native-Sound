// Native Sound — ID3 TCON Genre Parser & Normalization Utility
// Normalizes ID3v1 numeric genre codes, ID3v2 parenthesized codes,
// multi-genre delimiters, whitespace, and canonical genre names.

import { BUILTIN_GENRE_PRESETS } from '../constants/genres';

// Standard ID3v1 + Winamp extended genre codes (0–191)
export const ID3V1_GENRES: readonly string[] = [
  'Blues', 'Classic Rock', 'Country', 'Dance', 'Disco', 'Funk', 'Grunge',
  'Hip-Hop', 'Jazz', 'Metal', 'New Age', 'Oldies', 'Other', 'Pop', 'R&B',
  'Rap', 'Reggae', 'Rock', 'Techno', 'Industrial', 'Alternative', 'Ska',
  'Death Metal', 'Pranks', 'Soundtrack', 'Euro-Techno', 'Ambient',
  'Trip-Hop', 'Vocal', 'Jazz+Funk', 'Fusion', 'Trance', 'Classical',
  'Instrumental', 'Acid', 'House', 'Game', 'Sound Clip', 'Gospel', 'Noise',
  'Alternative Rock', 'Bass', 'Soul', 'Punk', 'Space', 'Meditative',
  'Instrumental Pop', 'Instrumental Rock', 'Ethnic', 'Gothic', 'Darkwave',
  'Techno-Industrial', 'Electronic', 'Pop-Folk', 'Eurodance', 'Dream',
  'Southern Rock', 'Comedy', 'Cult', 'Gangsta', 'Top 40', 'Christian Rap',
  'Pop/Funk', 'Jungle', 'Native American', 'Cabaret', 'New Wave',
  'Psychedelic', 'Rave', 'Showtunes', 'Trailer', 'Lo-fi', 'Tribal',
  'Acid Punk', 'Acid Jazz', 'Polka', 'Retro', 'Musical', 'Rock & Roll',
  'Hard Rock', 'Folk', 'Folk-Rock', 'National Folk', 'Swing', 'Fast Fusion',
  'Bebop', 'Latin', 'Revival', 'Celtic', 'Bluegrass', 'Avantgarde',
  'Gothic Rock', 'Progressive Rock', 'Psychedelic Rock', 'Symphonic Rock',
  'Slow Rock', 'Big Band', 'Chorus', 'Easy Listening', 'Acoustic', 'Humour',
  'Speech', 'Chanson', 'Opera', 'Chamber Music', 'Sonata', 'Symphony',
  'Booty Bass', 'Primus', 'Porn Groove', 'Satire', 'Slow Jam', 'Club',
  'Tango', 'Samba', 'Folklore', 'Ballad', 'Power Ballad', 'Rhythmic Soul',
  'Freestyle', 'Duet', 'Punk Rock', 'Drum Solo', 'A Cappella', 'Euro-House',
  'Dance Hall', 'Goa', 'Drum & Bass', 'Club-House', 'Hardcore', 'Terror',
  'Indie', 'BritPop', 'Negerpunk', 'Polsk Punk', 'Beat',
  'Christian Gangsta Rap', 'Heavy Metal', 'Black Metal', 'Crossover',
  'Contemporary Christian', 'Christian Rock', 'Merengue', 'Salsa',
  'Thrash Metal', 'Anime', 'JPop', 'Synthpop', 'Abstract', 'Art Rock',
  'Baroque', 'Bhangra', 'Big Beat', 'Breakbeat', 'Chillout', 'Downtempo',
  'Dub', 'EBM', 'Eclectic', 'Electro', 'Electroclash', 'Emo',
  'Experimental', 'Garage', 'Global', 'IDM', 'Illbient', 'Industro-Goth',
  'Jam Band', 'Krautrock', 'Leftfield', 'Lounge', 'Math Rock', 'New Romantic',
  'Nu-Breakz', 'Post-Punk', 'Post-Rock', 'Psytrance', 'Shoegaze',
  'Space Rock', 'Trop Rock', 'World Music', 'Neoclassical', 'Audiobook',
  'Audio Theatre', 'Neue Deutsche Welle', 'Podcast', 'Indie Rock', 'G-Funk',
  'Dubstep', 'Garage Rock', 'Psybient',
];

const CANONICAL_ALIAS_MAP: Record<string, string> = {
  'hip hop': 'Hip-Hop',
  'hiphop': 'Hip-Hop',
  'hip-hop': 'Hip-Hop',
  'rnb': 'R&B',
  'r&b': 'R&B',
  'r & b': 'R&B',
  'rhythm and blues': 'R&B',
  'rhythm & blues': 'R&B',
  'lofi': 'Lo-fi',
  'lo fi': 'Lo-fi',
  'lo-fi': 'Lo-fi',
  'dnb': 'Drum & Bass',
  'd&b': 'Drum & Bass',
  'drum and bass': 'Drum & Bass',
  'drum & bass': 'Drum & Bass',
  'drum n bass': 'Drum & Bass',
  "drum 'n' bass": 'Drum & Bass',
  'alt': 'Alternative',
  'alt rock': 'Alternative',
  'chill': 'Chillout',
  'chill out': 'Chillout',
  'chill-out': 'Chillout',
  'synth wave': 'Synthwave',
  'deep-house': 'Deep House',
  'tech-house': 'Tech House',
  'electronica': 'Electronic',
  'electro': 'Electronic',
  'ost': 'Soundtrack',
};

const BUILTIN_CANONICAL_MAP: Record<string, string> = Object.fromEntries(
  BUILTIN_GENRE_PRESETS.map((preset) => [preset.name.toLowerCase(), preset.name])
);

const IGNORED_VALUES = new Set(['', 'none', 'null', 'undefined', 'unknown', 'n/a', 'other']);

/**
 * Resolves an ID3v1 numeric code (0–191) to its genre name, or null if out of range / ignored.
 */
export function resolveId3NumericGenre(code: number): string | null {
  if (!Number.isInteger(code) || code < 0 || code >= ID3V1_GENRES.length) {
    return null;
  }
  const name = ID3V1_GENRES[code];
  if (!name || IGNORED_VALUES.has(name.toLowerCase())) {
    return null;
  }
  return normalizeGenreName(name);
}

/**
 * Trims, collapses whitespace, and normalizes common aliases / built-in casing.
 */
export function normalizeGenreName(raw: string): string | null {
  const cleaned = raw.replace(/\0/g, '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();
  if (IGNORED_VALUES.has(lower)) return null;

  if (CANONICAL_ALIAS_MAP[lower]) {
    return CANONICAL_ALIAS_MAP[lower];
  }
  if (BUILTIN_CANONICAL_MAP[lower]) {
    return BUILTIN_CANONICAL_MAP[lower];
  }

  return cleaned;
}

/**
 * Parses raw ID3 TCON genre metadata into a deduplicated list of normalized genre names.
 *
 * Supported formats:
 * - Numeric ID3v1 codes: "17", "(17)", "(7)", "(17)(13)"
 * - ID3v2 hybrid: "(17)Rock", "(7)Hip-Hop; (14)R&B"
 * - Refinement tokens: "(RX)" -> "Remix", "(CR)" -> "Cover"
 * - Multi-genre delimiters: ";", ",", "|", "\0", "/"
 * - Escaped parentheses in ID3v2: "((" -> literal "("
 */
export function parseId3Genres(raw?: string | null): string[] {
  if (!raw || typeof raw !== 'string') return [];

  const results: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (name: string | null) => {
    if (!name) return;
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      results.push(name);
    }
  };

  // First split on null bytes (ID3v2.4 multi-value frames) and common delimiters
  // Note: preserve "R&B" and "Drum & Bass" since '&' is NOT a delimiter.
  const rawSegments = raw.split(/[\0;,|]+/);

  for (const segment of rawSegments) {
    let working = segment.trim();
    if (!working) continue;

    // Extract any parenthesized ID3v2 numeric / refinement tokens like (17), (7), (RX), (CR)
    const tokenRegex = /\((\d+|RX|CR)\)/gi;
    let match: RegExpExecArray | null;
    while ((match = tokenRegex.exec(working)) !== null) {
      const token = match[1].toUpperCase();
      if (token === 'RX') {
        pushUnique('Remix');
      } else if (token === 'CR') {
        pushUnique('Cover');
      } else {
        const numericCode = parseInt(token, 10);
        pushUnique(resolveId3NumericGenre(numericCode));
      }
    }

    // Remove extracted parenthesized tokens from remaining text and unescape "(("
    const remainder = working
      .replace(tokenRegex, ' ')
      .replace(/\(\(/g, '(')
      .trim();

    if (!remainder) continue;

    // Split remaining text on "/" (e.g., "Rock/Pop", "Hip-Hop/Rap", "R&B/Soul")
    const slashParts = remainder.split('/');
    for (const part of slashParts) {
      const trimmedPart = part.trim();
      if (!trimmedPart) continue;

      // Bare numeric code (e.g., "17" or "7")
      if (/^\d+$/.test(trimmedPart)) {
        const numericCode = parseInt(trimmedPart, 10);
        pushUnique(resolveId3NumericGenre(numericCode));
      } else {
        pushUnique(normalizeGenreName(trimmedPart));
      }
    }
  }

  return results;
}
