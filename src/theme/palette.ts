/**
 * Balanced Romantic Earthy Palette — Pink, Brown, Green & Warm Neutrals
 * Distribution: ~35% Neutrals, ~25% Pink, ~20% Brown, ~20% Green.
 *
 * IMPORTANT: The Gigi mascot character (both SVG and 3D shelf figurine)
 * uses GIGI_MASCOT_PINK exclusively and must NEVER adopt brown or green.
 */
export const THEME_PALETTE = {
  pink: {
    blush: '#E8BFC5',
    dustyRose: '#B76E79',
    soft: '#F3DDE0',
  },
  brown: {
    cocoa: '#795548',
    deepEspresso: '#49372D',
    warmTaupe: '#A68A78',
  },
  green: {
    sage: '#A3B18A',
    forest: '#344E41',
    softMint: '#D4E8D0',
  },
  neutral: {
    warmCream: '#F7EFE5',
    ivory: '#FFFDF9',
    softBeige: '#E8DED2',
  },
} as const;

export const GIGI_MASCOT_PINK = {
  bodyMain: '#E8BFC5',
  shadow: '#B76E79',
  highlight: '#F3DDE0',
  glossWhite: '#FFFFFF',
  eyeInk: '#49372D',
} as const;

export const THREE_THEME_HEX = {
  blushPink: 0xe8bfc5,
  dustyRose: 0xb76e79,
  softPink: 0xf3dde0,
  cocoaBrown: 0x795548,
  deepEspresso: 0x49372d,
  warmTaupe: 0xa68a78,
  sageGreen: 0xa3b18a,
  forestGreen: 0x344e41,
  softMint: 0xd4e8d0,
  warmCream: 0xf7efe5,
  ivory: 0xfffdf9,
  softBeige: 0xe8ded2,
} as const;
