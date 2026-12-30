/**
 * Pure decoupled open-window cat cozy breeze & comfort state machine.
 * Coordinates three natural, spontaneous feline behaviours when the window is open:
 *   1. Enjoying the cool breeze near the window (ears, whiskers, slow blinks, watching outside).
 *   2. Occasionally leaving the window to walk naturally toward Geetha while she works at her desk.
 *   3. Occasionally nudging the folded blush-pink lap throw toward Geetha when she relaxes on the window seat,
 *      with Geetha noticing and draping it smoothly over her lap.
 *
 * Strictly gated by `windowOpenMix > 0.15` and pauses cleanly whenever the user interacts with the cat.
 * Zero Three.js or DOM imports so every invariant is unit-testable via `node:test`.
 */

import { WINDOW_SILL_Y, type CatSpotId, type Point3 } from './catBehaviorLogic.ts';

export type ThrowComfortPhase =
  | 'folded'
  | 'cat_approaching'
  | 'cat_nudging'
  | 'geetha_noticing'
  | 'geetha_draping'
  | 'cozy_covered';

export interface CatWindowComfortState {
  throwPhase: ThrowComfortPhase;
  phaseElapsed: number;
  /** Cooldown (seconds) before the next spontaneous lap-throw nudge may occur. */
  throwCooldown: number;
  /** Cooldown (seconds) before the cat walks from the open window to Geetha's desk chair. */
  deskVisitCooldown: number;
  /** Number of desk visits triggered by the open window breeze. */
  deskVisitsTriggered: number;
  /** Number of lap-throw comfort gestures completed. */
  throwGesturesCompleted: number;
  /** True when the current throw approach started from Geetha's lap instead of the cushion beside her. */
  startedFromLap?: boolean;
  /** Deterministic PRNG seed for organic, non-repetitive intervals. */
  seed: number;
}

export interface CatWindowComfortFrame {
  /** 0..1 cool-breeze enjoyment intensity while cat sits near the open window. */
  breezeEnjoyAmount: number;
  /** 0..1 whisker twitch boost while enjoying cool air. */
  whiskerTwitchAmount: number;
  /** 0..1 slow-blink relaxation boost near the open window. */
  relaxBlinkAmount: number;
  /** Current world position of the pink lap throw mesh (never floats or clips bench). */
  throwPos: Point3;
  throwYaw: number;
  /** 0 = neatly folded on the bench beside pillows, 1 = softly draped across Geetha's lap. */
  throwCoverMix: number;
  /** True when this comfort module should guide the cat's nudge pose/path. */
  guidingCatForThrow: boolean;
  /** Optional world position & yaw for the cat while approaching/nudging the throw. */
  catNudgePos: Point3 | null;
  catNudgeYaw: number;
  /** 0..1 paw nudge animation strength. */
  catNudgeAmount: number;
  /** True on the exact tick when the cat should begin walking naturally from window to Geetha's desk chair. */
  shouldWalkToGeethaDesk: boolean;
  /** 0..1 Geetha noticing/looking warmly down at the nudged lap throw. */
  geethaNoticeThrowAmount: number;
  throwPhase: ThrowComfortPhase;
}

// Bench bounds: x ∈ [1.325, 2.525], z ∈ [-1.53, +1.33], cushion surface y = 0.445
export const THROW_HALF_THICKNESS = 0.028;
export const THROW_FOLDED_POS: Point3 = { x: 1.94, y: WINDOW_SILL_Y + THROW_HALF_THICKNESS, z: 0.80 };
export const THROW_NUDGED_POS: Point3 = { x: 1.68, y: WINDOW_SILL_Y + THROW_HALF_THICKNESS, z: 0.36 };
export const THROW_LAP_DRAPE_POS: Point3 = { x: 1.44, y: 0.612, z: 0.02 };

export const CAT_NUDGE_START_POS: Point3 = { x: 1.66, y: WINDOW_SILL_Y, z: 0.52 };
export const CAT_NUDGE_BEHIND_THROW_POS: Point3 = { x: 1.96, y: WINDOW_SILL_Y, z: 0.96 };
export const CAT_NUDGE_END_POS: Point3 = { x: 1.72, y: WINDOW_SILL_Y, z: 0.54 };

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function nextRand(seed: number): { value: number; seed: number } {
  const s = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { value: s / 4294967296, seed: s };
}

export function createInitialCatWindowComfortState(seed = 40291): CatWindowComfortState {
  return {
    throwPhase: 'folded',
    phaseElapsed: 0,
    throwCooldown: 1.4,
    deskVisitCooldown: 14.0,
    deskVisitsTriggered: 0,
    throwGesturesCompleted: 0,
    seed,
  };
}

export function stepCatWindowComfort(
  state: CatWindowComfortState,
  input: {
    dtSeconds: number;
    windowOpenMix: number;
    catSpot: CatSpotId;
    catPhase: string;
    geethaAtWindow: boolean;
    geethaAtDesk: boolean;
    interactionLocked: boolean;
    reducedMotion: boolean;
    catInLap?: boolean;
  }
): { state: CatWindowComfortState; frame: CatWindowComfortFrame } {
  const dt = clamp(input.dtSeconds, 0, 0.1);
  const windowOpen = !input.reducedMotion && input.windowOpenMix > 0.15;
  const openStrength = windowOpen ? clamp((input.windowOpenMix - 0.15) / 0.85, 0, 1) : 0;

  let seed = state.seed;
  let throwPhase = state.throwPhase;
  let phaseElapsed = state.phaseElapsed + dt;
  let throwCooldown = Math.max(0, state.throwCooldown - dt);
  let deskVisitCooldown = Math.max(0, state.deskVisitCooldown - dt);
  let deskVisitsTriggered = state.deskVisitsTriggered;
  let throwGesturesCompleted = state.throwGesturesCompleted;
  let startedFromLap = Boolean(state.startedFromLap);
  let shouldWalkToGeethaDesk = false;

  // Pause/reset conflicting autonomous throw gestures if user interacts with cat or window closes
  if (!windowOpen || input.interactionLocked) {
    if (throwPhase !== 'folded' && !input.geethaAtWindow) {
      throwPhase = 'folded';
      phaseElapsed = 0;
    } else if (!windowOpen && throwPhase !== 'folded' && throwPhase !== 'cozy_covered') {
      throwPhase = 'folded';
      phaseElapsed = 0;
    }
  } else if (input.geethaAtWindow && input.catSpot === 5) {
    // When Geetha is relaxing near the open window and cat is on the window cushion
    if (throwPhase === 'folded' && throwCooldown <= 0) {
      throwPhase = 'cat_approaching';
      startedFromLap = Boolean(input.catInLap);
      phaseElapsed = 0;
    } else if (throwPhase === 'cat_approaching' && phaseElapsed >= 1.15) {
      throwPhase = 'cat_nudging';
      phaseElapsed = 0;
    } else if (throwPhase === 'cat_nudging' && phaseElapsed >= 1.8) {
      throwPhase = 'geetha_noticing';
      phaseElapsed = 0;
    } else if (throwPhase === 'geetha_noticing' && phaseElapsed >= 0.9) {
      throwPhase = 'geetha_draping';
      phaseElapsed = 0;
    } else if (throwPhase === 'geetha_draping' && phaseElapsed >= 1.25) {
      throwPhase = 'cozy_covered';
      phaseElapsed = 0;
      throwGesturesCompleted += 1;
      const r = nextRand(seed);
      seed = r.seed;
      throwCooldown = 26 + r.value * 18;
    }
  } else if (input.geethaAtDesk) {
    // Once Geetha moves to her desk, fold/reset throw quietly if left on the bench
    if (throwPhase !== 'folded') {
      throwPhase = 'folded';
      phaseElapsed = 0;
    }
    // Occasionally leave the open window and walk naturally toward Geetha's gaming chair
    const calmAtWindow =
      input.catSpot === 5 &&
      (input.catPhase === 'idle' ||
        input.catPhase === 'sleeping' ||
        input.catPhase === 'watching_window');
    if (calmAtWindow && deskVisitCooldown <= 0) {
      shouldWalkToGeethaDesk = true;
      deskVisitsTriggered += 1;
      const r = nextRand(seed);
      seed = r.seed;
      deskVisitCooldown = 24 + r.value * 20;
    }
  }

  // Compute physical throw transform & cat nudge kinematics
  let throwPos: Point3 = { ...THROW_FOLDED_POS };
  let throwYaw = 0.24;
  let throwCoverMix = 0;
  let guidingCatForThrow = false;
  let catNudgePos: Point3 | null = null;
  let catNudgeYaw = -0.82;
  let catNudgeAmount = 0;
  let geethaNoticeThrowAmount = 0;

  if (throwPhase === 'cat_approaching') {
    const t = smoothstep(phaseElapsed / 1.15);
    guidingCatForThrow = true;
    const startX = startedFromLap ? 1.40 : CAT_NUDGE_START_POS.x;
    const startY = startedFromLap ? 0.668 : CAT_NUDGE_START_POS.y;
    const startZ = startedFromLap ? 0.05 : CAT_NUDGE_START_POS.z;
    const hopLift = startedFromLap ? Math.sin(t * Math.PI) * 0.16 : Math.sin(t * Math.PI) * 0.02;
    const midOutBias = startedFromLap ? -Math.sin(t * Math.PI) * 0.18 : 0;
    catNudgePos = {
      x: lerp(startX, CAT_NUDGE_BEHIND_THROW_POS.x, t) + midOutBias,
      y: Math.max(WINDOW_SILL_Y, lerp(startY, CAT_NUDGE_BEHIND_THROW_POS.y, t) + hopLift),
      z: lerp(startZ, CAT_NUDGE_BEHIND_THROW_POS.z, t),
    };
    catNudgeYaw = lerp(startedFromLap ? 0.62 : -0.82, -2.55, t); // turns nose toward the pink lap throw
  } else if (throwPhase === 'cat_nudging') {
    const t = smoothstep(phaseElapsed / 1.8);
    guidingCatForThrow = true;
    // Physically push throw straight along cushion surface toward Geetha (zero floating!)
    throwPos = {
      x: lerp(THROW_FOLDED_POS.x, THROW_NUDGED_POS.x, t),
      y: WINDOW_SILL_Y + THROW_HALF_THICKNESS,
      z: lerp(THROW_FOLDED_POS.z, THROW_NUDGED_POS.z, t),
    };
    throwYaw = lerp(0.24, 0.56, t);
    catNudgePos = {
      x: lerp(CAT_NUDGE_BEHIND_THROW_POS.x, CAT_NUDGE_END_POS.x, t),
      y: WINDOW_SILL_Y,
      z: lerp(CAT_NUDGE_BEHIND_THROW_POS.z, CAT_NUDGE_END_POS.z, t),
    };
    catNudgeYaw = -2.55;
    catNudgeAmount = Math.sin(t * Math.PI);
  } else if (throwPhase === 'geetha_noticing') {
    const t = smoothstep(phaseElapsed / 0.9);
    throwPos = { ...THROW_NUDGED_POS };
    throwYaw = 0.56;
    geethaNoticeThrowAmount = t;
  } else if (throwPhase === 'geetha_draping') {
    const t = smoothstep(phaseElapsed / 1.25);
    const arcLift = Math.sin(t * Math.PI) * 0.14;
    throwPos = {
      x: lerp(THROW_NUDGED_POS.x, THROW_LAP_DRAPE_POS.x, t),
      y: lerp(THROW_NUDGED_POS.y, THROW_LAP_DRAPE_POS.y, t) + arcLift,
      z: lerp(THROW_NUDGED_POS.z, THROW_LAP_DRAPE_POS.z, t),
    };
    throwYaw = lerp(0.56, 1.98, t);
    throwCoverMix = t;
    geethaNoticeThrowAmount = 1 - t * 0.45;
  } else if (throwPhase === 'cozy_covered') {
    throwPos = { ...THROW_LAP_DRAPE_POS };
    throwYaw = 1.98;
    throwCoverMix = 1;
    geethaNoticeThrowAmount = 0.35;
  }

  // Cool breeze comfort reactions strictly when window is open AND cat is at the window spot
  const nearOpenWindow = windowOpen && input.catSpot === 5;
  const breezeEnjoyAmount = nearOpenWindow ? openStrength : 0;
  const whiskerTwitchAmount = nearOpenWindow ? openStrength * 0.9 : 0;
  const relaxBlinkAmount = nearOpenWindow ? openStrength * 0.7 : 0;

  return {
    state: {
      throwPhase,
      phaseElapsed,
      throwCooldown,
      deskVisitCooldown,
      deskVisitsTriggered,
      throwGesturesCompleted,
      startedFromLap,
      seed,
    },
    frame: {
      breezeEnjoyAmount,
      whiskerTwitchAmount,
      relaxBlinkAmount,
      throwPos,
      throwYaw,
      throwCoverMix,
      guidingCatForThrow,
      catNudgePos,
      catNudgeYaw,
      catNudgeAmount,
      shouldWalkToGeethaDesk,
      geethaNoticeThrowAmount,
      throwPhase,
    },
  };
}
