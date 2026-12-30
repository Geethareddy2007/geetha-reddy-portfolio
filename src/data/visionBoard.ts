/**
 * Pure configuration and editorial content for the Personal Vision Board.
 * Keep this file free of image binary imports so unit tests can run cleanly.
 */

export type VisionThemeId = 'career' | 'education' | 'lifestyle' | 'travel' | 'personal';

export type VisionImageKey =
  | 'career'
  | 'education'
  | 'lifestyle'
  | 'paris'
  | 'aurora'
  | 'maker';

export interface VisionPinItem {
  id: string;
  theme: VisionThemeId;
  title: string;
  caption: string;
  note: string;
  /** Optional photo slot referencing visionBoardImages.ts; null renders a delicate illustrated postcard/note */
  imageKey: VisionImageKey | null;
  kind: 'photo' | 'note' | 'stamp';
  cardTint: string;
  /** Slight handmade corkboard tilt (radians) */
  rotation: number;
  /** Normalized pin coordinates on the 3D corkboard (-0.5..+0.5) */
  x: number;
  y: number;
  w: number;
  h: number;
  tapeStyle: 'pushpin-pink' | 'pushpin-sage' | 'pushpin-gold' | 'washi-blush' | 'washi-sage' | 'clip';
}

export interface VisionThemeMeta {
  id: VisionThemeId;
  label: string;
  accentHex: string;
  bgTint: string;
  summary: string;
}

export const VISION_AFFIRMATION = 'YOU CAN DO IT, BABY.';

export const VISION_THEMES: VisionThemeMeta[] = [
  {
    id: 'career',
    label: 'CAREER DREAMS',
    accentHex: '#B76E79',
    bgTint: '#F3DDE0',
    summary: 'Living and working abroad, teaching at a university, and building meaningful AI research.',
  },
  {
    id: 'education',
    label: 'EDUCATION',
    accentHex: '#344E41',
    bgTint: '#D4E8D0',
    summary: "Master's degree abroad, focused GATE preparation, and inspiring campuses.",
  },
  {
    id: 'lifestyle',
    label: 'DREAM LIFESTYLE',
    accentHex: '#795548',
    bgTint: '#F7EFE5',
    summary: 'Financial independence, quiet peace, comfort, freedom, and a loyal, loving life partner.',
  },
  {
    id: 'travel',
    label: 'TRAVEL THE WORLD',
    accentHex: '#A3B18A',
    bgTint: '#E8DED2',
    summary: 'Paris, London, New York, the Northern Lights, and wandering every corner of the map.',
  },
  {
    id: 'personal',
    label: 'PERSONAL DREAMS',
    accentHex: '#B76E79',
    bgTint: '#FFFDF9',
    summary: 'A personal home library, reading deeply, owning a 3D printer, and making meaningful projects.',
  },
];

export const VISION_PIN_ITEMS: VisionPinItem[] = [
  // Top-left: CAREER DREAMS
  {
    id: 'career-research',
    theme: 'career',
    title: 'AI & Research Abroad',
    caption: 'Professor & builder',
    note: 'Living and working abroad, becoming a university professor, and building a meaningful career in technology, AI, and research.',
    imageKey: 'career',
    kind: 'photo',
    cardTint: '#FFFDF9',
    rotation: -0.05,
    x: -0.33,
    y: 0.26,
    w: 0.23,
    h: 0.28,
    tapeStyle: 'pushpin-pink',
  },
  {
    id: 'career-note',
    theme: 'career',
    title: 'Career Note',
    caption: 'Teach, research, lead',
    note: 'A calm office overlooking a green campus abroad — mentoring students, publishing curious AI research, and contributing work that matters.',
    imageKey: null,
    kind: 'note',
    cardTint: '#F3DDE0',
    rotation: 0.04,
    x: -0.34,
    y: 0.01,
    w: 0.18,
    h: 0.14,
    tapeStyle: 'washi-sage',
  },

  // Top-right: EDUCATION
  {
    id: 'education-campus',
    theme: 'education',
    title: "Master's Abroad",
    caption: 'Campus & library mornings',
    note: "Pursuing a Master's degree abroad surrounded by quiet limestone libraries, warm study lamps, and lifelong academic curiosity.",
    imageKey: 'education',
    kind: 'photo',
    cardTint: '#FFFDF9',
    rotation: 0.045,
    x: 0.33,
    y: 0.26,
    w: 0.23,
    h: 0.28,
    tapeStyle: 'pushpin-sage',
  },
  {
    id: 'education-gate',
    theme: 'education',
    title: 'GATE Preparation',
    caption: 'Steady daily focus',
    note: 'Consistent effort for GATE preparation and graduation ambitions — one focused morning and one solved problem at a time.',
    imageKey: null,
    kind: 'note',
    cardTint: '#D4E8D0',
    rotation: -0.04,
    x: 0.34,
    y: 0.01,
    w: 0.18,
    h: 0.14,
    tapeStyle: 'clip',
  },

  // Bottom-center-right: DREAM LIFESTYLE
  {
    id: 'lifestyle-home',
    theme: 'lifestyle',
    title: 'Peace & Freedom',
    caption: 'Soft mornings for two',
    note: 'Financial independence, comfort, freedom, and a peaceful, happy life shared with a loyal, loving life partner — quiet tea mornings and sunlit rooms.',
    imageKey: 'lifestyle',
    kind: 'photo',
    cardTint: '#FFFDF9',
    rotation: -0.025,
    x: 0.1,
    y: -0.26,
    w: 0.2,
    h: 0.26,
    tapeStyle: 'washi-blush',
  },
  {
    id: 'lifestyle-note',
    theme: 'lifestyle',
    title: 'Dream Lifestyle',
    caption: 'Comfort & freedom',
    note: 'Building gentle wealth, lasting comfort, emotional peace, and the freedom to choose a life filled with warmth and kindness.',
    imageKey: null,
    kind: 'note',
    cardTint: '#F7EFE5',
    rotation: 0.045,
    x: 0.1,
    y: 0.27,
    w: 0.17,
    h: 0.14,
    tapeStyle: 'pushpin-gold',
  },

  // Bottom-left & bottom-center: TRAVEL THE WORLD
  {
    id: 'travel-paris',
    theme: 'travel',
    title: 'Paris at Dusk',
    caption: 'Eiffel Tower balconies',
    note: 'Watching pastel golden dusk glow over Paris and the Eiffel Tower — unhurried walks, pastry mornings, and city lights.',
    imageKey: 'paris',
    kind: 'photo',
    cardTint: '#FFFDF9',
    rotation: -0.045,
    x: -0.34,
    y: -0.26,
    w: 0.2,
    h: 0.26,
    tapeStyle: 'pushpin-gold',
  },
  {
    id: 'travel-aurora',
    theme: 'travel',
    title: 'Northern Lights',
    caption: 'Under quiet skies',
    note: 'Standing beneath soft emerald and blush ribbons of the Northern Lights above a snowy Nordic horizon.',
    imageKey: 'aurora',
    kind: 'photo',
    cardTint: '#FFFDF9',
    rotation: 0.03,
    x: -0.12,
    y: -0.27,
    w: 0.19,
    h: 0.25,
    tapeStyle: 'washi-sage',
  },
  {
    id: 'travel-postcards',
    theme: 'travel',
    title: 'London • New York • World',
    caption: 'Passport dreams',
    note: 'Exploring London bridges, New York skylines, Kyoto lanes, Swiss mountains, and discovering new places all around the world.',
    imageKey: null,
    kind: 'stamp',
    cardTint: '#E8DED2',
    rotation: -0.05,
    x: -0.09,
    y: 0.27,
    w: 0.16,
    h: 0.14,
    tapeStyle: 'pushpin-pink',
  },

  // Bottom-right: PERSONAL DREAMS
  {
    id: 'personal-maker',
    theme: 'personal',
    title: 'Library & 3D Printer',
    caption: 'Read, build & create',
    note: 'Filling a personal library with loved books, reading more every month, owning a 3D printer, and crafting personal and professional projects.',
    imageKey: 'maker',
    kind: 'photo',
    cardTint: '#FFFDF9',
    rotation: 0.04,
    x: 0.33,
    y: -0.26,
    w: 0.2,
    h: 0.26,
    tapeStyle: 'pushpin-pink',
  },
];
