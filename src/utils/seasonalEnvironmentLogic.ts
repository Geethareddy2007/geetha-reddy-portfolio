export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type Hemisphere = 'north' | 'south';

export interface SeasonMeta {
  id: SeasonId;
  label: string;
  shortLabel: string;
  morningWindowImage: string;
  nightWindowImage: string;
  accentHex: string;
}

export const EVENING_WINDOW_IMAGE = '/assets/aistudio/image_115378e5.jpg';

export const SEASON_META: Record<SeasonId, SeasonMeta> = {
  summer: {
    id: 'summer',
    label: 'Summer',
    shortLabel: 'Summer',
    morningWindowImage: '/assets/aistudio/image_2b7e9478.jpg',
    nightWindowImage: '/assets/aistudio/image_6ae97ddb.jpg',
    accentHex: '#D98A2B',
  },
  winter: {
    id: 'winter',
    label: 'Winter',
    shortLabel: 'Winter',
    morningWindowImage: '/assets/aistudio/image_63d8fc2b.jpg',
    nightWindowImage: '/assets/aistudio/image_43718948.jpg',
    accentHex: '#6D9DC5',
  },
  autumn: {
    id: 'autumn',
    label: 'Fall / Autumn',
    shortLabel: 'Fall',
    morningWindowImage: '/assets/aistudio/image_cb81b88f.jpg',
    nightWindowImage: '/assets/aistudio/image_ca109de0.jpg',
    accentHex: '#C85A28',
  },
  spring: {
    id: 'spring',
    label: 'Spring',
    shortLabel: 'Spring',
    morningWindowImage: '/assets/aistudio/image_34b13fa2.jpg',
    nightWindowImage: '/assets/aistudio/image_c12ae0ae.jpg',
    accentHex: '#B76E79',
  },
};

export const ORDERED_SEASONS: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
export const DEFAULT_HEMISPHERE: Hemisphere = 'north';

const SOUTHERN_TIMEZONE_PREFIXES = [
  'Australia/',
  'Antarctica/',
  'America/Argentina/',
];

const SOUTHERN_TIMEZONE_EXACT = new Set([
  'America/Asuncion',
  'America/Buenos_Aires',
  'America/Cordoba',
  'America/La_Paz',
  'America/Lima',
  'America/Mendoza',
  'America/Montevideo',
  'America/Punta_Arenas',
  'America/Rio_Branco',
  'America/Santiago',
  'America/Sao_Paulo',
  'America/Bahia',
  'America/Belem',
  'America/Campo_Grande',
  'America/Cuiaba',
  'America/Fortaleza',
  'America/Maceio',
  'America/Manaus',
  'America/Recife',
  'America/Rosario',
  'Africa/Gaborone',
  'Africa/Harare',
  'Africa/Johannesburg',
  'Africa/Kigali',
  'Africa/Kinshasa',
  'Africa/Luanda',
  'Africa/Lubumbashi',
  'Africa/Lusaka',
  'Africa/Maputo',
  'Africa/Maseru',
  'Africa/Mbabane',
  'Africa/Nairobi',
  'Africa/Dar_es_Salaam',
  'Africa/Windhoek',
  'Indian/Antananarivo',
  'Indian/Mauritius',
  'Indian/Reunion',
  'Asia/Jakarta',
  'Asia/Makassar',
  'Asia/Jayapura',
  'Asia/Dili',
  'Pacific/Auckland',
  'Pacific/Chatham',
  'Pacific/Fiji',
  'Pacific/Apia',
  'Pacific/Noumea',
  'Pacific/Port_Moresby',
  'Pacific/Tahiti',
  'Pacific/Tongatapu',
]);

const SOUTHERN_COUNTRY_CODES = new Set([
  'AR',
  'AU',
  'BO',
  'BR',
  'BW',
  'CL',
  'FJ',
  'LS',
  'MG',
  'MU',
  'MZ',
  'NA',
  'NZ',
  'PE',
  'PG',
  'PY',
  'SZ',
  'UY',
  'ZA',
  'ZM',
  'ZW',
]);

/**
 * Infers the visitor's hemisphere passively from browser timezone / locale,
 * defaulting gracefully to Northern Hemisphere when unavailable.
 */
export function inferHemisphereFromTimezoneAndLocale(
  timeZone?: string,
  locale?: string
): Hemisphere {
  if (timeZone) {
    if (
      SOUTHERN_TIMEZONE_PREFIXES.some((prefix) => timeZone.startsWith(prefix)) ||
      SOUTHERN_TIMEZONE_EXACT.has(timeZone)
    ) {
      return 'south';
    }
    return 'north';
  }

  if (locale) {
    const parts = locale.replace('_', '-').split('-');
    for (let i = 1; i < parts.length; i++) {
      const token = parts[i].toUpperCase();
      if (token.length === 2 && SOUTHERN_COUNTRY_CODES.has(token)) {
        return 'south';
      }
    }
  }

  return DEFAULT_HEMISPHERE;
}

export function detectVisitorHemisphere(): Hemisphere {
  if (typeof Intl === 'undefined' && typeof navigator === 'undefined') {
    return DEFAULT_HEMISPHERE;
  }
  let tz: string | undefined;
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    tz = undefined;
  }
  const locale = typeof navigator !== 'undefined' ? navigator.language : undefined;
  return inferHemisphereFromTimezoneAndLocale(tz, locale);
}

/**
 * Automatically detects the season from a visitor's local calendar date and hemisphere.
 * Northern Hemisphere ranges:
 * - Spring: Mar 1 – May 31 (months 2, 3, 4)
 * - Summer: Jun 1 – Aug 31 (months 5, 6, 7)
 * - Autumn/Fall: Sep 1 – Nov 30 (months 8, 9, 10)
 * - Winter: Dec 1 – Feb 28/29 (months 11, 0, 1)
 * Southern Hemisphere shifts by 6 months.
 */
export function detectSeasonFromDate(
  date: Date,
  hemisphere: Hemisphere = DEFAULT_HEMISPHERE
): SeasonId {
  const rawMonth = date.getMonth(); // 0 = Jan .. 11 = Dec
  const effectiveMonth = hemisphere === 'south' ? (rawMonth + 6) % 12 : rawMonth;

  if (effectiveMonth >= 2 && effectiveMonth <= 4) return 'spring';
  if (effectiveMonth >= 5 && effectiveMonth <= 7) return 'summer';
  if (effectiveMonth >= 8 && effectiveMonth <= 10) return 'autumn';
  return 'winter';
}

// Strict 3D cube boundaries (always strictly inside the miniature room walls & floor)
const STUDY_SHIFT_X = -1.1;

export const ROOM_CUBE_BOUNDS = {
  minX: -3.65,
  maxX: 2.44,
  minY: 0.008,
  maxY: 3.54,
  minZ: -2.2,
  maxZ: 2.36,
} as const;

export function isPointInsideRoomCube(x: number, y: number, z: number): boolean {
  return (
    x >= ROOM_CUBE_BOUNDS.minX &&
    x <= ROOM_CUBE_BOUNDS.maxX &&
    y >= ROOM_CUBE_BOUNDS.minY &&
    y <= ROOM_CUBE_BOUNDS.maxY &&
    z >= ROOM_CUBE_BOUNDS.minZ &&
    z <= ROOM_CUBE_BOUNDS.maxZ
  );
}

export function clampPointToRoomCube(
  x: number,
  y: number,
  z: number
): { x: number; y: number; z: number } {
  return {
    x: Math.max(ROOM_CUBE_BOUNDS.minX, Math.min(ROOM_CUBE_BOUNDS.maxX, x)),
    y: Math.max(ROOM_CUBE_BOUNDS.minY, Math.min(ROOM_CUBE_BOUNDS.maxY, y)),
    z: Math.max(ROOM_CUBE_BOUNDS.minZ, Math.min(ROOM_CUBE_BOUNDS.maxZ, z)),
  };
}

/**
 * Checks whether (x, z) falls inside a protected interactive or hero object footprint
 * (character/chair, monitor, keyboard, mouse, diary, lamp, headphone egg stand, PC tower, plants).
 */
export function isProtectedInteractiveZone(x: number, z: number): boolean {
  // Character + gaming chair zone shifted with the desk
  const dxPerson = x - (-0.18 + STUDY_SHIFT_X);
  const dzPerson = z - -0.14;
  if (dxPerson * dxPerson + dzPerson * dzPerson < 0.72 * 0.72) {
    return true;
  }

  // Inside shifted desk footprint
  const dx = x - STUDY_SHIFT_X;
  if (dx >= -1.96 && dx <= 1.68 && z >= -2.02 && z <= -0.62) {
    // Monitor & rear area
    if (dx >= -1.08 && dx <= 0.72 && z >= -1.82 && z <= -1.34) return true;
    // Keyboard, desk mat, mouse & mug
    if (dx >= -0.88 && dx <= 0.8 && z >= -1.5 && z <= -0.74) return true;
    // Diary & pen
    if (dx >= -1.42 && dx <= -0.88 && z >= -1.18 && z <= -0.66) return true;
    // Headphone egg stand & teardrop lamp
    if (dx >= -1.82 && dx <= -1.02 && z >= -1.56 && z <= -1.02) return true;
    // PC tower
    if (dx >= 0.86 && dx <= 1.56 && z >= -1.86 && z <= -0.96) return true;
    // Desk right seasonal pot
    const dxPlant = dx - 1.48;
    const dzPlant = z - -0.82;
    if (dxPlant * dxPlant + dzPlant * dzPlant < 0.24 * 0.24) return true;
    // Compact digital desk clock
    if (dx >= 0.85 && dx <= 1.29 && z >= -0.92 && z <= -0.68) return true;
  }

  // Built-in window library bookshelf towers (left & right of window)
  if (x >= 1.36 && ((z >= -2.28 && z <= -1.5) || (z >= 1.3 && z <= 2.18))) {
    return true;
  }

  return false;
}

/**
 * Returns the floor/surface Y height beneath falling particles at (x, z) so snowflakes,
 * petals, and leaves disappear cleanly on contact without piling up.
 */
export function getSurfaceLandingY(x: number, z: number): number | null {
  if (
    x < ROOM_CUBE_BOUNDS.minX ||
    x > ROOM_CUBE_BOUNDS.maxX ||
    z < ROOM_CUBE_BOUNDS.minZ ||
    z > ROOM_CUBE_BOUNDS.maxZ
  ) {
    return null;
  }

  if (isProtectedInteractiveZone(x, z)) {
    return null;
  }

  // Right wall built-in window seat cushion
  if (x >= 1.32 && x <= 2.48 && z >= -1.5 && z <= 1.3) {
    return 0.445;
  }

  // Desk surface corners/perimeter (tabletop surfaceY = 1.108, shifted left)
  const dx = x - STUDY_SHIFT_X;
  if (dx >= -1.88 && dx <= 1.6 && z >= -1.94 && z <= -0.7) {
    return 1.112;
  }

  // Central wavy carpet top (approximate ellipse centered under the chair at (-1.28, -0.24))
  const rX = (x - -1.28) / 1.58;
  const rZ = (z - -0.24) / 1.18;
  if (rX * rX + rZ * rZ <= 1.0) {
    return 0.04;
  }

  // Hardwood floor
  return 0.008;
}
