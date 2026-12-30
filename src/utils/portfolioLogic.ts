import type { ProjectCategory, ProjectItem } from '../data/projects';

export type AppView =
  | 'ROOM'
  | 'LAPTOP_IMAGE_DESKTOP'
  | 'PORTFOLIO_OPEN'
  | 'KEYBOARD_OPEN'
  | 'ASCII_OPEN'
  | 'GUESTBOOK_OPEN'
  | 'GUESTBOOK_ADMIN';

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Ensures dragging to orbit the 3D scene never accidentally triggers an object click.
 */
export function isClickInteraction(
  downPos: Point2D,
  upPos: Point2D,
  thresholdPx: number = 6
): boolean {
  const dx = upPos.x - downPos.x;
  const dy = upPos.y - downPos.y;
  return Math.hypot(dx, dy) <= thresholdPx;
}

/**
 * Wraps an integer index safely within [0, length - 1].
 */
export function wrapCarouselIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}

/**
 * Shortest signed distance around a circular carousel of size `length`.
 */
export function getCircularOffset(index: number, activeIndex: number, length: number): number {
  if (length <= 0) return 0;
  let diff = index - activeIndex;
  const half = length / 2;
  if (diff > half) diff -= length;
  if (diff < -half) diff += length;
  return diff;
}

export interface CarouselCardVisual {
  visible: boolean;
  translateX: number;
  translateZ: number;
  rotateY: number;
  scale: number;
  opacity: number;
  zIndex: number;
  isCenter: boolean;
}

/**
 * Computes 3D angled card transforms for the certificate carousel.
 */
export function getCarouselCardTransform(
  offset: number,
  cardSpacingPx: number = 250
): CarouselCardVisual {
  const abs = Math.abs(offset);
  if (abs > 3) {
    return {
      visible: false,
      translateX: offset * cardSpacingPx,
      translateZ: -380,
      rotateY: offset > 0 ? -42 : 42,
      scale: 0.68,
      opacity: 0,
      zIndex: 0,
      isCenter: false,
    };
  }
  const isCenter = abs === 0;
  return {
    visible: true,
    translateX: offset * cardSpacingPx,
    translateZ: isCenter ? 40 : -abs * 110,
    rotateY: isCenter ? 0 : offset > 0 ? -24 - abs * 6 : 24 + abs * 6,
    scale: isCenter ? 1 : Math.max(0.74, 1 - abs * 0.11),
    opacity: isCenter ? 1 : Math.max(0.35, 1 - abs * 0.24),
    zIndex: 20 - abs,
    isCenter,
  };
}

export interface RippleOffset {
  dx: number;
  dy: number;
  intensity: number;
}

/**
 * Computes smooth cursor-reactive water ripple displacement for ASCII portrait characters.
 */
export function computeWaterRippleOffset(
  cellX: number,
  cellY: number,
  pointerX: number,
  pointerY: number,
  active: boolean,
  radius: number = 140,
  strength: number = 18,
  timeSec: number = 0
): RippleOffset {
  if (!active || radius <= 0) {
    return { dx: 0, dy: 0, intensity: 0 };
  }
  const vx = cellX - pointerX;
  const vy = cellY - pointerY;
  const dist = Math.hypot(vx, vy);
  if (dist >= radius || dist < 0.001) {
    return { dx: 0, dy: 0, intensity: 0 };
  }
  const falloff = 1 - dist / radius;
  const wave = Math.sin(dist * 0.12 - timeSec * 7.5) * 0.35 + 0.65;
  const magnitude = falloff * falloff * strength * wave;
  const nx = vx / dist;
  const ny = vy / dist;
  return {
    dx: nx * magnitude,
    dy: ny * magnitude,
    intensity: falloff,
  };
}

export const ASCII_RAMP = ' .:-=+*#%@';

/**
 * Maps grayscale luminance [0..255] to an ASCII character.
 */
export function brightnessToAsciiChar(luminance: number, ramp: string = ASCII_RAMP): string {
  const clamped = Math.max(0, Math.min(255, luminance));
  const idx = Math.round((clamped / 255) * (ramp.length - 1));
  return ramp[idx] ?? ' ';
}

export interface AsciiRgb {
  r: number;
  g: number;
  b: number;
}

/**
 * Balances bright sunlit highlights (e.g. white fabric) and lifts shaded facial midtones
 * so eyes, brows, and skin stay clear, even, and photographic in ASCII space.
 */
export function balancePortraitExposure(
  rawLum: number,
  faceProximity: number = 0,
  isDarkEyeFeature: boolean = false
): number {
  const clamped = Math.max(0, Math.min(255, rawLum));
  // Roll off extreme bright fabric highlights (> 180) so white clothing never overpowers the face
  const highlightBalanced = clamped > 180 ? 180 + (clamped - 180) * 0.45 : clamped;
  if (isDarkEyeFeature && highlightBalanced < 42) {
    return highlightBalanced * 0.85;
  }
  // Virtual studio fill light across the face & neck (lifts shaded skin cleanly without washing out dark pupils)
  const fillAmount =
    highlightBalanced > 28
      ? (1 - highlightBalanced / 255) * 52 * Math.max(0, Math.min(1, faceProximity))
      : 0;
  return Math.max(0, Math.min(255, highlightBalanced + fillAmount));
}

/**
 * Maps sharpened luminance [0..255] through a perceptual curve so facial midtones
 * choose crisp, evenly spaced ASCII characters while preserving dark eye/brow contrast.
 */
export function computePortraitTone(sharpenedLum: number): number {
  const norm = Math.max(0, Math.min(1, (sharpenedLum - 8) / 172));
  const shadowGuard = Math.min(1, norm / 0.16);
  const liftedNorm = norm * (1 - shadowGuard) + Math.pow(norm, 0.52) * shadowGuard;
  return liftedNorm * 255;
}

/**
 * Computes perceptually lifted, contrast-preserving RGB values for colored ASCII portrait cells
 * on a dark terminal canvas so natural skin, hair, lips, and highlights pop clearly.
 */
export function computeColoredAsciiRgb(
  r: number,
  g: number,
  b: number,
  sharpenedLum: number,
  scanBoost: number = 0,
  rippleIntensity: number = 0
): AsciiRgb {
  const norm = Math.max(0, Math.min(1, (sharpenedLum - 8) / 172 + scanBoost + rippleIntensity * 0.16));
  const shadowGuard = Math.min(1, norm / 0.16);
  const liftedNorm = norm * (1 - shadowGuard) + Math.pow(norm, 0.5) * shadowGuard;
  const liftedLum = liftedNorm * 255;
  const origLum = Math.max(18, 0.299 * r + 0.587 * g + 0.114 * b);
  const scale = Math.min(3.8, liftedLum / origLum);

  const sr = r * scale;
  const sg = g * scale;
  const sb = b * scale;

  const satFactor = 1.16;
  const outR = Math.round(Math.max(0, Math.min(255, liftedLum + (sr - liftedLum) * satFactor)));
  const outG = Math.round(Math.max(0, Math.min(255, liftedLum + (sg - liftedLum) * satFactor)));
  const outB = Math.round(Math.max(0, Math.min(255, liftedLum + (sb - liftedLum) * satFactor)));

  return { r: outR, g: outG, b: outB };
}

export function filterProjectsByCategory(
  projects: ProjectItem[],
  category: ProjectCategory
): ProjectItem[] {
  if (category === 'all') return projects;
  return projects.filter((p) => p.category === category);
}

/**
 * Parses URL search parameters so ?autostart=1 or ?view=... jumps directly to a view.
 */
export function parseInitialViewFromSearch(search: string): AppView {
  const params = new URLSearchParams(search);
  const raw = params.get('view');
  if (raw === 'PORTFOLIO_OPEN' || raw === 'portfolio') return 'PORTFOLIO_OPEN';
  if (raw === 'LAPTOP_IMAGE_DESKTOP' || raw === 'laptop') return 'LAPTOP_IMAGE_DESKTOP';
  if (raw === 'KEYBOARD_OPEN' || raw === 'keyboard') return 'KEYBOARD_OPEN';
  if (raw === 'ASCII_OPEN' || raw === 'ascii') return 'ASCII_OPEN';
  if (raw === 'GUESTBOOK_OPEN' || raw === 'guestbook') return 'GUESTBOOK_OPEN';
  if (raw === 'GUESTBOOK_ADMIN' || raw === 'guestbook-admin') return 'GUESTBOOK_ADMIN';
  if (raw === 'ROOM' || raw === 'room') return 'ROOM';
  if (params.get('autostart') === '1') return 'PORTFOLIO_OPEN';
  return 'ROOM';
}
