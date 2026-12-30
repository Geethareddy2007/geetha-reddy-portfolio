import type { DrawerId, DrawerMixes } from './drawerLogic';

export type EasterEggId = 'sticky-note' | 'bookmark' | 'crochet-friend' | 'polaroid';
export type EasterEggOverlayId = 'sticky-note' | 'bookmark' | 'polaroid';

export const DRAWER_INTERACTION_OPEN_THRESHOLD = 0.35;

export interface CrochetBounceState {
  active: boolean;
  elapsed: number;
  duration: number;
}

export interface CrochetBouncePose {
  active: boolean;
  bodyOffsetY: number;
  bodyScaleY: number;
  bodyScaleXZ: number;
  headRotZ: number;
  headRotX: number;
  earBobZ: number;
  armWaveZ: number;
}

export const IDLE_CROCHET_POSE: CrochetBouncePose = {
  active: false,
  bodyOffsetY: 0,
  bodyScaleY: 1,
  bodyScaleXZ: 1,
  headRotZ: 0,
  headRotX: 0,
  earBobZ: 0,
  armWaveZ: 0,
};

export function parseEasterEggId(id: string): EasterEggId | null {
  if (id === 'sticky-note' || id === 'bookmark' || id === 'crochet-friend' || id === 'polaroid') {
    return id;
  }
  return null;
}

/**
 * Only the sticky note and Polaroid are accessible in the open room.
 * Drawer-bound Easter eggs are active only when their owning drawer is slid open.
 */
export function isEasterEggAccessible(
  id: EasterEggId,
  drawerMixes: DrawerMixes
): boolean {
  if (id === 'bookmark') {
    return drawerMixes[0] >= DRAWER_INTERACTION_OPEN_THRESHOLD;
  }
  if (id === 'crochet-friend') {
    return drawerMixes[2] >= DRAWER_INTERACTION_OPEN_THRESHOLD;
  }
  return true;
}

/**
 * Maps a clicked Easter egg to its optional reveal overlay.
 * The crochet friend only plays an in-world animation and never opens a popup.
 */
export function resolveEasterEggOverlay(id: EasterEggId): EasterEggOverlayId | null {
  if (id === 'crochet-friend') {
    return null;
  }
  return id;
}

export function getOwningDrawerForEasterEgg(id: EasterEggId): DrawerId | null {
  if (id === 'bookmark') return 0;
  if (id === 'crochet-friend') return 2;
  return null;
}

export function startCrochetBounce(): CrochetBounceState {
  return {
    active: true,
    elapsed: 0,
    duration: 1.05,
  };
}

/**
 * Advances the miniature crochet friend's playful bounce & gentle head wiggle animation.
 * Pure damped spring-sine curve that settles cleanly back to rest.
 */
export function stepCrochetBounce(
  state: CrochetBounceState,
  dtSeconds: number
): { state: CrochetBounceState; pose: CrochetBouncePose } {
  if (!state.active) {
    return { state, pose: IDLE_CROCHET_POSE };
  }

  const clampedDt = Math.max(0, Math.min(0.1, dtSeconds));
  const nextElapsed = state.elapsed + clampedDt;

  if (nextElapsed >= state.duration) {
    return {
      state: { active: false, elapsed: 0, duration: state.duration },
      pose: IDLE_CROCHET_POSE,
    };
  }

  const t = nextElapsed / state.duration;
  const decay = Math.exp(-3.4 * t);
  const hopWave = Math.abs(Math.sin(t * Math.PI * 2.5));
  const wiggle = Math.sin(t * Math.PI * 4.5);

  const bodyOffsetY = hopWave * 0.028 * decay;
  // Subtle squash-and-stretch matching handmade soft plush feel
  const stretch = Math.sin(t * Math.PI * 5.0) * 0.065 * decay;
  const bodyScaleY = 1 + stretch;
  const bodyScaleXZ = 1 - stretch * 0.55;
  const headRotZ = wiggle * 0.24 * decay;
  const headRotX = -hopWave * 0.14 * decay;
  const earBobZ = Math.sin(t * Math.PI * 4.5 - 0.55) * 0.18 * decay;
  const armWaveZ = Math.sin(t * Math.PI * 5.0) * 0.26 * decay;

  return {
    state: { active: true, elapsed: nextElapsed, duration: state.duration },
    pose: {
      active: true,
      bodyOffsetY,
      bodyScaleY,
      bodyScaleXZ,
      headRotZ,
      headRotX,
      earBobZ,
      armWaveZ,
    },
  };
}

/**
 * Resolves the intended interactive target from distance-sorted raycast hits.
 * Because a drawer's hitbox encloses its open tray volume, an accessible Easter egg
 * living inside that exact open drawer takes priority over the enclosing drawer box.
 * Solid room props (like the monitor) still block hidden objects behind them.
 */
export function selectInteractiveHit(orderedHitIds: readonly string[]): string | null {
  if (orderedHitIds.length === 0) return null;
  const first = orderedHitIds[0];

  if (first === 'drawer-1' && orderedHitIds.includes('bookmark')) {
    return 'bookmark';
  }
  if (first === 'drawer-3' && orderedHitIds.includes('crochet-friend')) {
    return 'crochet-friend';
  }
  if (
    (first === 'curtains' || first === 'window-sash') &&
    orderedHitIds.includes('window-handle')
  ) {
    return 'window-handle';
  }
  if (first === 'shelf-book' && orderedHitIds.includes('falling-bookmark')) {
    return 'falling-bookmark';
  }

  return first;
}

