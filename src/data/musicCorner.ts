/**
 * Editable configuration for the Music Corner wall-mounted turntable/CD display.
 * No invented song titles, album names, or placeholder streaming URLs.
 * Add real Spotify/YouTube/audio links anytime by setting `playlistUrl`.
 */

export interface MusicEntry {
  id: string;
  label: string;
  category: 'Artist' | 'Collection';
  accentHex: string;
  /** Leave null until a real personal playlist link is configured */
  playlistUrl: string | null;
}

export const MUSIC_CORNER_TITLE = 'THE SOUNDTRACK OF MY LIFE';
export const MUSIC_CORNER_SUBTITLE = 'Different songs, different moods, endless memories.';

export const MUSIC_CORNER_STORAGE_KEY = 'gigi_music_corner_links_v1';

export const DEFAULT_MUSIC_ENTRIES: MusicEntry[] = [
  {
    id: 'taylor-swift',
    label: 'Taylor Swift',
    category: 'Artist',
    accentHex: '#E8BFC5',
    playlistUrl: null,
  },
  {
    id: 'bts',
    label: 'BTS',
    category: 'Artist',
    accentHex: '#B76E79',
    playlistUrl: null,
  },
  {
    id: 'the-weeknd',
    label: 'The Weeknd',
    category: 'Artist',
    accentHex: '#49372D',
    playlistUrl: null,
  },
  {
    id: 'hindi-songs',
    label: 'Hindi songs',
    category: 'Collection',
    accentHex: '#A3B18A',
    playlistUrl: null,
  },
];

export function isValidPlaylistUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
