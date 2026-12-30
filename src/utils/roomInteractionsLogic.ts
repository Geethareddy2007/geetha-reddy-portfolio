import type { SeasonId } from './seasonalEnvironmentLogic';

/**
 * Shared physical state for the interactive window sash, gentle indoor breeze,
 * visitor-local flip desk calendar, and falling bookshelf bookmark.
 */

export type WindowOpenState = 'closed' | 'open';

export const DEFAULT_WINDOW_OPEN_STATE: WindowOpenState = 'closed';

export function toggleWindowOpenState(current: WindowOpenState): WindowOpenState {
  return current === 'closed' ? 'open' : 'closed';
}

export function getWindowOpenTargetMix(state: WindowOpenState): number {
  return state === 'open' ? 1 : 0;
}

export function stepWindowSashMix(
  current: number,
  target: number,
  dtSeconds: number,
  speed = 6.2
): { mix: number; settled: boolean } {
  const dt = Math.max(0, Math.min(0.2, dtSeconds));
  const clampedTarget = Math.max(0, Math.min(1, target));
  const alpha = 1 - Math.exp(-speed * dt);
  const next = current + (clampedTarget - current) * alpha;
  if (Math.abs(clampedTarget - next) < 0.004) {
    return { mix: clampedTarget, settled: true };
  }
  return { mix: Math.max(0, Math.min(1, next)), settled: false };
}

export interface IndoorBreezeSample {
  /** Normalized gentle breeze energy in [0..1]. Strictly 0 when window is closed. */
  strength: number;
  /** Slow irregular gust wave in [0..1] for curtain billowing and cat ear/whisker cues. */
  gust: number;
  /** Signed gentle inward/outward sway offset in [-1..1]. */
  sway: number;
  /** Subtle flutter factor for lightweight paper/ribbon/calendar sheets in [0..1]. */
  paperFlutter: number;
  /** Suggested soft ambient wind audio level in [0..1]. Strictly 0 when closed. */
  audioLevel: number;
}

const SEASON_BREEZE_SCALE: Record<SeasonId, number> = {
  summer: 0.94,
  spring: 0.86,
  autumn: 0.80,
  winter: 0.72,
};

/**
 * Computes a calm, irregular indoor breeze strictly gated by `windowOpenMix`.
 * When `windowOpenMix <= 0.01`, every output channel is cleanly 0 so closed windows
 * never let indoor breeze or wind ambience enter the room.
 */
export function computeIndoorBreeze(
  windowOpenMix: number,
  season: SeasonId,
  elapsedSeconds: number
): IndoorBreezeSample {
  const open = Math.max(0, Math.min(1, windowOpenMix));
  if (open <= 0.01) {
    return { strength: 0, gust: 0, sway: 0, paperFlutter: 0, audioLevel: 0 };
  }

  const seasonScale = SEASON_BREEZE_SCALE[season] ?? 0.8;
  // Irregular multi-harmonic envelope so breeze feels organic and gentle, never storm-like.
  const waveA = 0.5 + 0.5 * Math.sin(elapsedSeconds * 0.72 + 0.4);
  const waveB = 0.5 + 0.5 * Math.sin(elapsedSeconds * 1.43 + 1.9);
  const lull = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(elapsedSeconds * 0.29 - 0.7));
  const gust = Math.max(0, Math.min(1, (waveA * 0.58 + waveB * 0.42) * lull));
  const strength = Math.max(0, Math.min(1, open * seasonScale * (0.5 + 0.5 * gust)));

  const sway =
    (Math.sin(elapsedSeconds * 1.18) * 0.62 +
      Math.sin(elapsedSeconds * 2.09 + 1.3) * 0.28 +
      Math.sin(elapsedSeconds * 0.53 - 0.8) * 0.1) *
    strength;

  const paperFlutter =
    strength * (0.5 + 0.5 * Math.sin(elapsedSeconds * 3.1 + Math.sin(elapsedSeconds * 1.3)));

  return {
    strength,
    gust,
    sway,
    paperFlutter,
    audioLevel: Math.min(1, strength * 0.9),
  };
}

// ---------------------------------------------------------------------------
// Visitor-local Flip Desk Calendar
// ---------------------------------------------------------------------------

export interface FormattedCalendarDate {
  dateKey: string; // YYYY-MM-DD in visitor's local timezone
  monthShort: string; // e.g. DEC
  dayNumber: string; // e.g. 24
  weekdayShort: string; // e.g. THU
  year: string; // e.g. 2026
}

export function formatVisitorLocalCalendarDate(
  date: Date,
  timezone?: string,
  locale = 'en-US'
): FormattedCalendarDate {
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const tzOpts = timezone ? { timeZone: timezone } : {};

  try {
    const parts = new Intl.DateTimeFormat(locale, {
      ...tzOpts,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(safeDate);
    const y = parts.find((p) => p.type === 'year')?.value ?? String(safeDate.getFullYear());
    const m = parts.find((p) => p.type === 'month')?.value ?? String(safeDate.getMonth() + 1).padStart(2, '0');
    const d = parts.find((p) => p.type === 'day')?.value ?? String(safeDate.getDate()).padStart(2, '0');

    const monthShort = new Intl.DateTimeFormat(locale, { ...tzOpts, month: 'short' })
      .format(safeDate)
      .toUpperCase();
    const weekdayShort = new Intl.DateTimeFormat(locale, { ...tzOpts, weekday: 'short' })
      .format(safeDate)
      .toUpperCase();
    const dayNumber = String(Number(d));

    return {
      dateKey: `${y}-${m}-${d}`,
      monthShort,
      dayNumber,
      weekdayShort,
      year: y,
    };
  } catch {
    const y = String(safeDate.getFullYear());
    const m = String(safeDate.getMonth() + 1).padStart(2, '0');
    const d = String(safeDate.getDate()).padStart(2, '0');
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const weekdays = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    return {
      dateKey: `${y}-${m}-${d}`,
      monthShort: months[safeDate.getMonth()],
      dayNumber: String(safeDate.getDate()),
      weekdayShort: weekdays[safeDate.getDay()],
      year: y,
    };
  }
}

export interface CalendarFlipState {
  displayed: FormattedCalendarDate;
  flippingFrom: FormattedCalendarDate | null;
  flipProgress: number; // 0..1
  flipDuration: number;
  flipsCompleted: number;
}

export function createCalendarFlipState(initialDate: FormattedCalendarDate): CalendarFlipState {
  return {
    displayed: initialDate,
    flippingFrom: null,
    flipProgress: 0,
    flipDuration: 0.92,
    flipsCompleted: 0,
  };
}

export function stepCalendarFlip(
  state: CalendarFlipState,
  targetDate: FormattedCalendarDate,
  dtSeconds: number,
  reducedMotion = false
): CalendarFlipState {
  const dt = Math.max(0, Math.min(0.1, dtSeconds));

  if (state.flippingFrom === null && targetDate.dateKey !== state.displayed.dateKey) {
    if (reducedMotion) {
      return {
        ...state,
        displayed: targetDate,
        flippingFrom: null,
        flipProgress: 0,
        flipsCompleted: state.flipsCompleted + 1,
      };
    }
    return {
      ...state,
      flippingFrom: state.displayed,
      displayed: targetDate,
      flipProgress: 0,
    };
  }

  if (state.flippingFrom !== null) {
    const nextProgress = state.flipProgress + dt / state.flipDuration;
    if (nextProgress >= 1) {
      return {
        ...state,
        flippingFrom: null,
        flipProgress: 0,
        flipsCompleted: state.flipsCompleted + 1,
      };
    }
    return {
      ...state,
      flipProgress: nextProgress,
    };
  }

  return state;
}

// ---------------------------------------------------------------------------
// Falling Bookshelf Bookmark Physics & State Machine
// ---------------------------------------------------------------------------

export type FallingBookmarkPhase = 'in_book' | 'falling' | 'resting' | 'returning';

export interface BookmarkVec3 {
  x: number;
  y: number;
  z: number;
}

export interface FallingBookmarkState {
  phase: FallingBookmarkPhase;
  pos: BookmarkVec3;
  vel: BookmarkVec3;
  rot: BookmarkVec3;
  phaseElapsed: number;
  fallCount: number;
  bookPullMix: number; // 0 = flush on shelf, 1 = nudged slightly forward
  cooldownTimer: number; // prevents spamming/constant falling
  startPos: BookmarkVec3;
  restPos: BookmarkVec3;
}

export const BOOKMARK_FALL_COOLDOWN_SEC = 10.0;
const BOOKMARK_GRAVITY = 2.6;

export function createInitialFallingBookmarkState(
  startPos: BookmarkVec3,
  restPos: BookmarkVec3
): FallingBookmarkState {
  return {
    phase: 'in_book',
    pos: { ...startPos },
    vel: { x: 0, y: 0, z: 0 },
    rot: { x: 0, y: 0, z: 0 },
    phaseElapsed: 0,
    fallCount: 0,
    bookPullMix: 0,
    cooldownTimer: 0,
    startPos: { ...startPos },
    restPos: { ...restPos },
  };
}

export function triggerBookmarkBookInteraction(
  state: FallingBookmarkState,
  ignoreCooldown = false
): { state: FallingBookmarkState; didDrop: boolean } {
  if (state.phase === 'falling' || state.phase === 'returning') {
    return { state, didDrop: false };
  }
  if (state.phase === 'resting') {
    return {
      state: {
        ...state,
        phase: 'returning',
        phaseElapsed: 0,
        bookPullMix: 0.45,
      },
      didDrop: false,
    };
  }
  if (!ignoreCooldown && state.cooldownTimer > 0) {
    // Still give the book a gentle tactile tug without spamming drops
    return {
      state: {
        ...state,
        bookPullMix: 0.65,
      },
      didDrop: false,
    };
  }
  return {
    state: {
      ...state,
      phase: 'falling',
      pos: { ...state.startPos },
      vel: { x: -0.26, y: 0.14, z: -0.18 },
      rot: { x: 0.08, y: 0.12, z: 0.06 },
      phaseElapsed: 0,
      fallCount: state.fallCount + 1,
      bookPullMix: 1.0,
      cooldownTimer: BOOKMARK_FALL_COOLDOWN_SEC,
    },
    didDrop: true,
  };
}

export function pickupFallingBookmark(state: FallingBookmarkState): {
  state: FallingBookmarkState;
  didReturn: boolean;
} {
  if (state.phase !== 'resting' && state.phase !== 'falling') {
    return { state, didReturn: false };
  }
  return {
    state: {
      ...state,
      phase: 'returning',
      phaseElapsed: 0,
      bookPullMix: 0.5,
    },
    didReturn: true,
  };
}

/**
 * Advances falling bookmark physics with gravity, soft air-drag leaf flutter,
 * collision floor clamping (never sinks beneath target surface), and smooth return arc.
 */
export function stepFallingBookmark(
  state: FallingBookmarkState,
  dtSeconds: number,
  breezeStrength = 0,
  reducedMotion = false
): FallingBookmarkState {
  const dt = Math.max(0, Math.min(0.08, dtSeconds));
  const nextCooldown = Math.max(0, state.cooldownTimer - dt);
  const targetBookPull = state.phase === 'in_book' ? 0 : state.phase === 'falling' ? 0.85 : 0.35;
  const bookPullMix =
    state.bookPullMix + (targetBookPull - state.bookPullMix) * (1 - Math.exp(-5.5 * dt));

  if (state.phase === 'in_book') {
    return {
      ...state,
      cooldownTimer: nextCooldown,
      bookPullMix: Math.abs(bookPullMix) < 0.005 ? 0 : bookPullMix,
      pos: { ...state.startPos },
      rot: {
        x: 0,
        y: 0,
        z: breezeStrength > 0.01 ? Math.sin(state.phaseElapsed * 3.1) * 0.14 * breezeStrength : 0,
      },
      phaseElapsed: state.phaseElapsed + dt,
    };
  }

  if (state.phase === 'resting') {
    return {
      ...state,
      cooldownTimer: nextCooldown,
      bookPullMix,
      pos: { ...state.restPos },
      rot: {
        x: Math.PI / 2,
        y: 0.36 + (breezeStrength > 0.01 ? Math.sin(state.phaseElapsed * 2.4) * 0.02 * breezeStrength : 0),
        z: 0,
      },
      phaseElapsed: state.phaseElapsed + dt,
    };
  }

  if (state.phase === 'returning') {
    const duration = reducedMotion ? 0.05 : 0.65;
    const t = Math.min(1, (state.phaseElapsed + dt) / duration);
    const e = 1 - Math.pow(1 - t, 3);
    if (t >= 1) {
      return {
        ...state,
        phase: 'in_book',
        pos: { ...state.startPos },
        vel: { x: 0, y: 0, z: 0 },
        rot: { x: 0, y: 0, z: 0 },
        phaseElapsed: 0,
        bookPullMix: 0,
        cooldownTimer: nextCooldown,
      };
    }
    const arcLift = Math.sin(t * Math.PI) * 0.24;
    return {
      ...state,
      phaseElapsed: state.phaseElapsed + dt,
      cooldownTimer: nextCooldown,
      bookPullMix,
      pos: {
        x: state.restPos.x + (state.startPos.x - state.restPos.x) * e,
        y: state.restPos.y + (state.startPos.y - state.restPos.y) * e + arcLift,
        z: state.restPos.z + (state.startPos.z - state.restPos.z) * e,
      },
      rot: {
        x: (Math.PI / 2) * (1 - e),
        y: 0.36 * (1 - e),
        z: Math.sin(t * Math.PI) * 0.22,
      },
    };
  }

  // Falling phase with realistic paper drag + lateral glide toward the open window seat cushion
  if (reducedMotion) {
    return {
      ...state,
      phase: 'resting',
      pos: { ...state.restPos },
      vel: { x: 0, y: 0, z: 0 },
      rot: { x: Math.PI / 2, y: 0.36, z: 0 },
      phaseElapsed: 0,
      cooldownTimer: nextCooldown,
      bookPullMix,
    };
  }

  const nextElapsed = state.phaseElapsed + dt;
  const flutterX = Math.sin(nextElapsed * 5.2) * (0.28 + breezeStrength * 0.14);
  const flutterZ = Math.cos(nextElapsed * 4.4) * 0.22;
  const pullX = (state.restPos.x - state.pos.x) * 1.6;
  const pullZ = (state.restPos.z - state.pos.z) * 1.6;

  // Paper air resistance limits terminal velocity for a graceful floating fall
  const vy = Math.max(-0.78, state.vel.y - BOOKMARK_GRAVITY * dt * 0.55 + Math.abs(Math.sin(nextElapsed * 5.2)) * 0.25 * dt);
  const vx = (state.vel.x + (pullX + flutterX) * dt) * Math.exp(-1.5 * dt);
  const vz = (state.vel.z + (pullZ + flutterZ) * dt) * Math.exp(-1.5 * dt);

  let nx = state.pos.x + vx * dt;
  let ny = state.pos.y + vy * dt;
  let nz = state.pos.z + vz * dt;

  // Collision landing on the cream window seat cushion — strictly never sinks below restPos.y
  if (ny <= state.restPos.y) {
    return {
      ...state,
      phase: 'resting',
      pos: { ...state.restPos },
      vel: { x: 0, y: 0, z: 0 },
      rot: { x: Math.PI / 2, y: 0.36, z: 0 },
      phaseElapsed: 0,
      cooldownTimer: nextCooldown,
      bookPullMix,
    };
  }

  // Soft lateral guide keeps bookmark clear of the shelf wood face during drop
  if (nx > state.startPos.x + 0.02) {
    nx = state.startPos.x + 0.02;
  }

  const settleBlend = Math.max(0, Math.min(1, 1 - (ny - state.restPos.y) / 0.35));
  return {
    ...state,
    phaseElapsed: nextElapsed,
    cooldownTimer: nextCooldown,
    bookPullMix,
    pos: { x: nx, y: ny, z: nz },
    vel: { x: vx, y: vy, z: vz },
    rot: {
      x: (Math.PI / 2) * settleBlend + Math.sin(nextElapsed * 4.8) * 0.55 * (1 - settleBlend),
      y: 0.36 * settleBlend + nextElapsed * 1.15 * (1 - settleBlend),
      z: Math.cos(nextElapsed * 5.2) * 0.48 * (1 - settleBlend),
    },
  };
}

/**
 * Pure check for whether the bookmark is currently resting in the open shelf book or fallen.
 */
export function isBookmarkInteractiveState(phase: FallingBookmarkPhase): boolean {
  return phase === 'resting' || phase === 'falling';
}
