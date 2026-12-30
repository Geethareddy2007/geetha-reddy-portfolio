/**
 * Pure decoupled continuous work-and-rest daily routine state machine for Geetha.
 * Repeats naturally inside the existing 3D room:
 *   ARRIVING (existing intro)
 *     -> WORKING (exact 3 full minutes, wall-clock tracked)
 *     -> GETTING_TIRED (gradual fatigue, slowing typing, relaxing shoulders)
 *     -> SEARCHING_FOR_CAT (stands from chair, locates live cat anywhere in room)
 *     -> WALKING_TO_CAT (collision-free floor route around desk/chair)
 *     -> PICKING_UP_CAT (gently wakes sleeping cat, cups flanks, cradles securely)
 *     -> WALKING_TO_WINDOW (carries cradled cat smoothly to window couch)
 *     -> OPENING_CURTAINS (if curtains are closed; skipped if already open — never touches window)
 *     -> OPENING_WINDOW (physically reaches & turns brass handle; skipped if already open)
 *     -> RELAXING (exact 2 full minutes seated against pillows, breeze & cat comfort)
 *     -> PLACING_CAT_DOWN (collision-free arc onto empty cushion; stands fully upright)
 *     -> CLOSING_WINDOW (if window is open, physically closes exposed brass handle while standing upright)
 *     -> CLOSING_CURTAINS (optional mood-based decision while standing upright — never touches window)
 *     -> RETURNING_TO_DESK (smooth step-down to floor + collision-free route back to gaming chair)
 *     -> SITTING_AT_DESK (smooth alignment & hands to keyboard -> resumes exact monitor session)
 *     -> repeats continuously forever.
 *
 * Zero Three.js or DOM imports so every invariant is unit-testable via `node:test`.
 */

import { WINDOW_SILL_Y, type CatSpotId, type Point3 } from './catBehaviorLogic.ts';
import { THROW_FOLDED_POS } from './catWindowComfortLogic.ts';
import {
  getFloorHeightAtWorld,
  HARDWOOD_FLOOR_Y,
  HIP_TO_CUSHION_RADIUS_LOCAL,
  LEG_THIGH_LEN,
  LEG_TOTAL_LEN,
  solveSeatedFootIK,
} from './footIKLogic.ts';
import {
  INTRO_CAT_CUSHION_POS,
  INTRO_CAT_CUSHION_YAW,
  INTRO_CAT_LAP_POS,
  INTRO_CAT_LAP_YAW,
  INTRO_CHAIR_SEATED_POS,
  INTRO_WALK_WAYPOINTS,
  INTRO_WINDOW_SEAT_PERSON_POS,
  INTRO_WINDOW_SEAT_YAW,
  sampleCatPlacementArc,
  type FiveFingerPose,
  type IntroLegPose,
} from './introSequenceLogic.ts';
import {
  KEYBOARD_HAND_LEFT_LOCAL,
  KEYBOARD_HAND_RIGHT_LOCAL,
  PERSON_BASE_SCALE,
} from './personBehaviorLogic.ts';

export type DailyRoutinePhase =
  | 'ARRIVING'
  | 'WORKING'
  | 'GETTING_TIRED'
  | 'SEARCHING_FOR_CAT'
  | 'WALKING_TO_CAT'
  | 'PICKING_UP_CAT'
  | 'WALKING_TO_WINDOW'
  | 'OPENING_CURTAINS'
  | 'OPENING_WINDOW'
  | 'RELAXING'
  | 'PLACING_CAT_DOWN'
  | 'CLOSING_CURTAINS'
  | 'CLOSING_WINDOW'
  | 'RETURNING_TO_DESK'
  | 'SITTING_AT_DESK';

// Exact requested durations (wall-clock milliseconds)
export const ROUTINE_WORK_DURATION_MS = 3 * 60 * 1000; // 3 full minutes
export const ROUTINE_RELAX_DURATION_MS = 2 * 60 * 1000; // 2 full minutes

// Transition durations (seconds)
export const ROUTINE_TIRED_DURATION_SEC = 5.5;
export const ROUTINE_SEARCH_DURATION_SEC = 2.4;
export const ROUTINE_PICKUP_DURATION_SEC = 2.8;
export const ROUTINE_OPEN_CURTAINS_DURATION_SEC = 2.6;
export const ROUTINE_OPEN_WINDOW_DURATION_SEC = 2.6;
export const ROUTINE_PLACE_CAT_DURATION_SEC = 4.2;
export const ROUTINE_CLOSE_CURTAINS_DURATION_SEC = 2.9;
export const ROUTINE_CLOSE_WINDOW_DURATION_SEC = 2.7;
export const ROUTINE_STEP_DOWN_DURATION_SEC = 1.35;
export const ROUTINE_SIT_DURATION_SEC = 1.5;
export const ROUTINE_WALK_SPEED_MPS = 0.92; // calm, natural walking speed

export const STANDING_HIP_BASE_Y = LEG_TOTAL_LEN * PERSON_BASE_SCALE; // 1.338m
// Exact operable window sash slide distance from buildRoomScene.ts (paneW=2.78 -> sashHalfW=1.39 -> *0.62)
export const WINDOW_SASH_SLIDE_Z = (2.78 / 2) * 0.62; // 0.8618m
// Exact closed brass window handle world coordinates in buildRoomScene.ts
export const WINDOW_HANDLE_WORLD_POS: Point3 = { x: 2.46, y: 1.76, z: -0.04 };
// Exact curtain front face & seam coordinates (from buildRoomScene.ts curtainGroup)
export const CURTAIN_FRONT_X = 2.46;
export const CURTAIN_CENTER_Z = -0.1;
// Comfortable chest/shoulder contact height while kneeling upright on the window-bench cushion
export const CURTAIN_HAND_Y = 1.88;

// Anatomically exact kneeling posture on the pink window-bench cushion (WINDOW_SILL_Y = 0.445).
// Thigh=0.375 local (0.604m world), Shin=0.402 local (0.647m world), Knee radius=0.066 local (0.106m world).
export const KNEEL_KNEE_RADIUS_LOCAL = 0.066;
export const KNEEL_HIP_PITCH = 0.14;     // natural gentle forward thigh balance
export const KNEEL_KNEE_BEND = 1.71;     // hipPitch - kneeBend = -1.57 rad => shins rest flat along cushion
export const KNEEL_ANKLE_PITCH = -2.80;  // plantarflexed laces/vamp resting softly behind her on cushion
export const KNEEL_LEFT_LEG_POSE: IntroLegPose = {
  hipPitch: KNEEL_HIP_PITCH,
  kneeBend: KNEEL_KNEE_BEND,
  anklePitch: KNEEL_ANKLE_PITCH,
  hipYaw: 0.06,
};
export const KNEEL_RIGHT_LEG_POSE: IntroLegPose = {
  hipPitch: KNEEL_HIP_PITCH,
  kneeBend: KNEEL_KNEE_BEND,
  anklePitch: KNEEL_ANKLE_PITCH,
  hipYaw: -0.06,
};
// Exact hip world Y where both knee caps bottom out flush on WINDOW_SILL_Y (0.445m)
export const KNEEL_HIP_WORLD_Y =
  WINDOW_SILL_Y +
  (LEG_THIGH_LEN * Math.cos(KNEEL_HIP_PITCH) + KNEEL_KNEE_RADIUS_LOCAL) * PERSON_BASE_SCALE; // ~1.149m

// Kneeling position on the clear center-back half of the pink window bench cushion.
// Both knees rest visibly on the cushion, shins & feet extend behind her, torso stays upright,
// and hands reach curtains/handle comfortably without clipping the wall, bridge, or cat.
export const WINDOW_BENCH_KNEEL_POS: Point3 = {
  x: 2.08,
  y: KNEEL_HIP_WORLD_Y,
  z: -0.14,
};
export const WINDOW_CURTAIN_PERSON_POS: Point3 = WINDOW_BENCH_KNEEL_POS;
// Slight 3/4 room-side angle facing the curtains (+X, gently toward viewer +Z) so Geetha never turns flat into the wall
export const WINDOW_CURTAIN_FACE_YAW = -Math.PI / 2 - 0.14;
// Kneeling positions for sliding the open brass window handle back toward closed (right-hand ergonomic alignment)
export const WINDOW_CLOSE_HANDLE_KNEEL_OPEN_POS: Point3 = {
  x: 2.04,
  y: KNEEL_HIP_WORLD_Y,
  z: -1.00,
};
export const WINDOW_CLOSE_HANDLE_KNEEL_CLOSED_POS: Point3 = {
  x: 2.04,
  y: KNEEL_HIP_WORLD_Y,
  z: -0.14,
};
// Safe seated approach position on the window couch facing slightly toward the handle (+X)
export const WINDOW_OPEN_REACH_PERSON_POS: Point3 = {
  x: 1.78,
  y: WINDOW_SILL_Y + HIP_TO_CUSHION_RADIUS_LOCAL * PERSON_BASE_SCALE,
  z: -0.04,
};
// Cozy cross-legged posture seated deeper against the window-couch pillows (zero bench clipping!)
export const CROSS_LEG_PERSON_POS: Point3 = {
  x: 2.04,
  y: 0.582,
  z: -0.02,
};
export const CROSS_LEG_PERSON_YAW = 1.98;
export const CROSS_LEG_CAT_LAP_POS: Point3 = {
  x: 1.78,
  y: 0.678,
  z: 0.04,
};
// Cat local +Z is head/nose -> -1.15 points head (-0.91, 0, +0.41) toward visitor & open window!
export const CROSS_LEG_CAT_LAP_YAW = -1.15;
export const CROSS_LEG_THROW_DRAPE_POS: Point3 = {
  x: 1.76,
  y: 0.760,
  z: 0.07,
};
export const CROSS_LEG_THROW_DRAPE_YAW = CROSS_LEG_PERSON_YAW;
export const CROSS_LEG_LEFT_POSE: IntroLegPose = {
  hipPitch: 1.44,
  kneeBend: 2.20,
  anklePitch: -0.92,
  hipYaw: 0.74,
  hipSpin: 1.48,
  ankleYaw: 0.28,
  ankleRoll: -0.34,
};
export const CROSS_LEG_RIGHT_POSE: IntroLegPose = {
  hipPitch: 1.45,
  kneeBend: 2.26,
  anklePitch: -0.96,
  hipYaw: -0.76,
  hipSpin: -1.52,
  ankleYaw: -0.28,
  ankleRoll: 0.34,
};
export const CHAIR_EXIT_POINT = { x: -0.74, z: -0.14 };
export const WINDOW_BENCH_APPROACH = { x: 1.04, z: 0.04 };

export type CurtainRoutineDecision =
  | 'opened'
  | 'closed'
  | 'left_open'
  | 'skipped_already_open'
  | 'skipped_already_closed';

export interface CurtainMoodContext {
  lightingMode?: 'day' | 'evening' | 'night';
  season?: 'spring' | 'summer' | 'autumn' | 'winter';
  windowIsOpen: boolean;
  recentDecisions?: readonly boolean[];
  cyclesCompleted?: number;
}

/**
 * Computes a natural, mood-based probability (clamped to [0.15, 0.85]) that Geetha
 * decides to close the curtains before returning to her desk.
 */
export function computeCloseCurtainsProbability(ctx: CurtainMoodContext): number {
  let prob = 0.48; // balanced default (evening mood)
  if (ctx.lightingMode === 'night') {
    prob = 0.66; // cozier, more private at night
  } else if (ctx.lightingMode === 'day') {
    prob = 0.30; // usually leaves curtains open for daylight
  } else if (ctx.lightingMode === 'evening') {
    prob = 0.48;
  }

  if (ctx.season === 'winter') {
    prob += 0.10;
  } else if (ctx.season === 'autumn') {
    prob += 0.05;
  } else if (ctx.season === 'spring') {
    prob -= 0.05;
  } else if (ctx.season === 'summer') {
    prob -= 0.08;
  }

  // Prefer keeping fresh airflow unobstructed when the window is open
  prob += ctx.windowIsOpen ? -0.12 : 0.04;

  // Soft anti-repetition bias (never a strict alternating pattern!)
  const hist = ctx.recentDecisions ?? [];
  if (hist.length >= 2) {
    const last = hist[hist.length - 1];
    const prev = hist[hist.length - 2];
    if (last === prev) {
      prob += last ? -0.18 : 0.18;
    }
  } else if (hist.length === 1) {
    prob += hist[0] ? -0.05 : 0.05;
  }

  return clamp(prob, 0.15, 0.85);
}

/**
 * Stochastic mood-based decision for whether Geetha closes the open curtains before returning to work.
 */
export function decideCloseCurtainsOnReturn(
  ctx: CurtainMoodContext,
  randomValue = Math.random()
): boolean {
  const r = clamp(Number.isFinite(randomValue) ? randomValue : 0.5, 0, 0.999999);
  return r < computeCloseCurtainsProbability(ctx);
}

export interface DailyRoutineState {
  phase: DailyRoutinePhase;
  /** Last wall-clock timestamp (ms) seen by the routine. */
  lastNowMs: number;
  /** Elapsed real time (ms) in the current timed phase (WORKING / RELAXING). */
  timerElapsedMs: number;
  /** Elapsed animation time (sec) in current transition phase. */
  phaseElapsedSec: number;
  /** Number of completed full work+relax cycles. */
  cyclesCompleted: number;
  /** Number of times Geetha physically opened the window herself. */
  windowOpensByGeetha: number;
  /** Number of times Geetha physically opened the curtains herself. */
  curtainOpensByGeetha: number;
  /** Number of times Geetha physically closed the curtains herself. */
  curtainClosesByGeetha: number;
  /** Number of times Geetha physically closed the window herself before returning to work. */
  windowClosesByGeetha: number;
  /** Most recent curtain routine decision/outcome for inspection and diagnostics. */
  lastCurtainDecision: CurtainRoutineDecision | null;
  /** Rolling history (max 4) of return-to-work curtain close decisions (true = closed). */
  curtainCloseHistory: boolean[];
  /** True once Geetha has acted on (or resolved) curtains in the current curtain phase. */
  actedOnCurtainsThisPhase: boolean;
  /** True once Geetha has triggered (or resolved) closing the window in CLOSING_WINDOW. */
  actedOnWindowCloseThisPhase: boolean;
  /** Snapshot of whether the curtains were open when the current curtain phase began. */
  curtainPhaseStartOpen: boolean;
  /** True when RETURNING_TO_DESK starts standing upright on the bench cushion and must step down cleanly first. */
  needsBenchStepDown: boolean;
  /** Exact bench XZ position to step down from when entering RETURNING_TO_DESK. */
  stepDownOrigin: Point3;
  /** Whether the routine is currently paused due to visitor interaction. */
  pausedByUser: boolean;
  /** Active collision-free walk polyline (XZ) and progress distance. */
  walkWaypoints: { x: number; z: number }[];
  walkTotalDist: number;
  walkDist: number;
  /** Snapshot of the cat's position & yaw when Geetha starts reaching to pick it up. */
  catPickupOrigin: Point3;
  catPickupYaw: number;
  /** True once Geetha has physically triggered opening the window in this cycle. */
  openedWindowThisCycle: boolean;
  /** True once Geetha has gently woken a sleeping cat during pickup. */
  wokeCatThisPickup: boolean;
  /** Alternates cozy lap vs beside-her cushion settling across relaxation breaks. */
  catOnLapThisRelax: boolean;
  /** Smoothly tracks elapsed seconds for natural breathing/blinking/gazing. */
  routineAnimTime: number;
}

export interface DailyRoutineStepInput {
  nowMs: number;
  dtSeconds: number;
  catWorldPos: Point3;
  catYaw: number;
  catSpot: CatSpotId;
  catPhase: string;
  windowIsOpen: boolean;
  /** Current shared curtain state (`true` = open, `false` = closed). Defaults to `true` when omitted. */
  curtainsAreOpen?: boolean;
  /** Current room lighting mood influencing return-to-work curtain choice. */
  lightingMode?: 'day' | 'evening' | 'night';
  /** Current season influencing cozy vs airy curtain choice. */
  season?: 'spring' | 'summer' | 'autumn' | 'winter';
  /** Optional RNG override for deterministic unit testing. */
  randomFn?: () => number;
  userInteracting: boolean;
  reducedMotion: boolean;
}

export interface DailyRoutineEvents {
  requestWakeCat: boolean;
  requestOpenWindow: boolean;
  requestCloseWindow: boolean;
  requestOpenCurtains: boolean;
  requestCloseCurtains: boolean;
  requestSettleCatOnWindow: boolean;
  requestResumeDeskWork: boolean;
}

export interface DailyRoutinePose {
  phase: DailyRoutinePhase;
  /** True when the routine drives Geetha's world root, legs, torso, head, and arms directly. */
  overridePerson: boolean;
  /** True when Geetha is physically holding/carrying/placing the white cat. */
  controllingCat: boolean;
  /** True when autonomous cat roaming/jumping must pause cleanly. */
  pauseAutonomousCat: boolean;
  /** True when the monitor must stay paused on the exact saved code session. */
  pauseMonitorWork: boolean;
  /** 0..1 gentle tired body-language energy applied while wrapping up desk work. */
  fatigueAmount: number;
  /** 0..1 progress inside the current phase (or timed session). */
  phaseProgress: number;
  /** True while Geetha is seated relaxing on the pink window couch (enables lap throw comfort!). */
  atWindowRelaxing: boolean;
  /** True while Geetha is working at the gaming chair. */
  atDeskWorking: boolean;
  /** True while Geetha is physically reaching/operating the window handle. */
  operatingWindowHandle: boolean;
  /** True while Geetha is physically opening or closing the curtains. */
  operatingCurtains: boolean;
  /** 0..1 gentle hand-contact ripple impulse driving curtain fabric response. */
  curtainTouchStrength: number;

  personWorldPos: Point3;
  personYaw: number;
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  breathY: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  blinkAmount: number;
  smileBoost: number;

  leftLeg: IntroLegPose;
  rightLeg: IntroLegPose;
  leftHandTarget: Point3;
  rightHandTarget: Point3;
  leftElbowPole: Point3;
  rightElbowPole: Point3;
  leftWristPitch: number;
  leftWristRoll: number;
  rightWristPitch: number;
  rightWristRoll: number;
  leftFingers: FiveFingerPose;
  rightFingers: FiveFingerPose;

  catWorldPos: Point3;
  catYaw: number;
  catPetAmount: number;
  catSlowBlinkAmount: number;
  catHeldAmount: number;

  /** True when the routine directly drives the existing blush-pink knit lap throw. */
  controlsLapThrow: boolean;
  throwPos: Point3;
  throwYaw: number;
  /** 0 = neatly folded beside pillows, 1 = warmly draped around the cat & across Geetha's crossed lap. */
  throwCoverMix: number;
  /** 0 = regular seated/standing legs, 1 = comfortable cross-legged posture on the window couch. */
  crossLeggedAmount: number;
}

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

function smootherstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

function lerpPoint(a: Point3, b: Point3, t: number): Point3 {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function lerpLegPose(a: IntroLegPose, b: IntroLegPose, t: number): IntroLegPose {
  return {
    hipPitch: lerp(a.hipPitch, b.hipPitch, t),
    kneeBend: lerp(a.kneeBend, b.kneeBend, t),
    anklePitch: lerp(a.anklePitch, b.anklePitch, t),
    hipYaw: lerp(a.hipYaw ?? 0, b.hipYaw ?? 0, t),
    hipSpin: lerp(a.hipSpin ?? 0, b.hipSpin ?? 0, t),
    ankleYaw: lerp(a.ankleYaw ?? 0, b.ankleYaw ?? 0, t),
    ankleRoll: lerp(a.ankleRoll ?? 0, b.ankleRoll ?? 0, t),
  };
}

function makeFingerPose(base: number, tipRatio = 0.72): FiveFingerPose {
  return [
    { proximal: base * 0.78, distal: base * 0.52 },
    { proximal: base * 0.94, distal: base * tipRatio },
    { proximal: base * 1.0, distal: base * (tipRatio + 0.06) },
    { proximal: base * 0.98, distal: base * (tipRatio + 0.04) },
    { proximal: base * 0.9, distal: base * tipRatio },
  ];
}

function lerpFingers(a: FiveFingerPose, b: FiveFingerPose, t: number): FiveFingerPose {
  return [
    { proximal: lerp(a[0].proximal, b[0].proximal, t), distal: lerp(a[0].distal, b[0].distal, t) },
    { proximal: lerp(a[1].proximal, b[1].proximal, t), distal: lerp(a[1].distal, b[1].distal, t) },
    { proximal: lerp(a[2].proximal, b[2].proximal, t), distal: lerp(a[2].distal, b[2].distal, t) },
    { proximal: lerp(a[3].proximal, b[3].proximal, t), distal: lerp(a[3].distal, b[3].distal, t) },
    { proximal: lerp(a[4].proximal, b[4].proximal, t), distal: lerp(a[4].distal, b[4].distal, t) },
  ];
}

function worldToLocalWithPose(world: Point3, origin: Point3, yaw: number): Point3 {
  const dx = (world.x - origin.x) / PERSON_BASE_SCALE;
  const dy = (world.y - origin.y) / PERSON_BASE_SCALE;
  const dz = (world.z - origin.z) / PERSON_BASE_SCALE;
  const c = Math.cos(-yaw);
  const s = Math.sin(-yaw);
  return {
    x: dx * c + dz * s,
    y: dy,
    z: -dx * s + dz * c,
  };
}

function computePolylineLen(pts: readonly { x: number; z: number }[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  }
  return len;
}

function samplePolyline(
  pts: readonly { x: number; z: number }[],
  dist: number
): { x: number; z: number; yaw: number } {
  if (pts.length === 0) return { x: 0, z: 0, yaw: 0 };
  if (pts.length === 1) return { x: pts[0].x, z: pts[0].z, yaw: 0 };
  let accum = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const seg = Math.hypot(b.x - a.x, b.z - a.z);
    if (dist <= accum + seg || i === pts.length - 1) {
      const t = seg > 1e-5 ? clamp((dist - accum) / seg, 0, 1) : 1;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const yaw = seg > 1e-5 ? Math.atan2(-dx, -dz) : 0;
      return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), yaw };
    }
    accum += seg;
  }
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  return { x: last.x, z: last.z, yaw: Math.atan2(-(last.x - prev.x), -(last.z - prev.z)) };
}

/**
 * Computes a collision-free XZ floor path from the gaming chair exit to stand comfortably
 * beside whichever room surface currently holds the white cat (never passes through desk,
 * chair base, or window bench).
 */
export function buildPathToCat(catSpot: CatSpotId, catWorldPos: Point3): { x: number; z: number }[] {
  switch (catSpot) {
    case 0: // Desk right corner
      return [CHAIR_EXIT_POINT, { x: -0.18, z: 0.14 }, { x: 0.08, z: -0.34 }];
    case 1: // Desk beside monitor (far left)
      return [
        CHAIR_EXIT_POINT,
        { x: -0.74, z: 0.44 },
        { x: -2.08, z: 0.40 },
        { x: -2.18, z: -0.34 },
      ];
    case 2: // Desk front-left
      return [
        CHAIR_EXIT_POINT,
        { x: -0.74, z: 0.44 },
        { x: -2.02, z: 0.36 },
        { x: -2.08, z: -0.32 },
      ];
    case 3: // Top of CPU tower
      return [CHAIR_EXIT_POINT, { x: -0.05, z: 0.16 }, { x: 0.28, z: -0.36 }];
    case 4: // Already near chair / lap
      return [CHAIR_EXIT_POINT];
    case 5: // Window seat cushion
      return [
        CHAIR_EXIT_POINT,
        { x: -0.22, z: 0.16 },
        { x: 0.48, z: 0.22 },
        { x: 1.04, z: clamp(catWorldPos.z, -0.35, 0.56) },
      ];
    case 6: // Cozy floor rug near Geetha
      return [
        CHAIR_EXIT_POINT,
        { x: clamp(catWorldPos.x + 0.32, -0.58, 0.92), z: clamp(catWorldPos.z, 0.18, 0.72) },
      ];
  }
}

/**
 * Computes a collision-free XZ floor path from wherever Geetha picked up the cat to the
 * window couch front, staying strictly outside desk, chair, and bench boundaries.
 */
export function buildPathFromCatToWindow(start: { x: number; z: number }): { x: number; z: number }[] {
  const pts: { x: number; z: number }[] = [start];
  if (start.x < -1.2) {
    // Route safely out from far-left desk along open foreground rug lane
    pts.push({ x: -1.92, z: 0.44 });
    pts.push({ x: -0.74, z: 0.48 });
    pts.push({ x: 0.46, z: 0.24 });
  } else if (start.z < -0.15) {
    pts.push({ x: Math.max(start.x, 0.12), z: 0.18 });
    pts.push({ x: 0.58, z: 0.16 });
  } else if (start.x < 0.45) {
    pts.push({ x: 0.48, z: 0.18 });
  }
  pts.push(WINDOW_BENCH_APPROACH);
  return pts;
}

function naturalBlinkAt(t: number, slowBias = 0): number {
  const period = 3.8;
  const phase = t % period;
  if (phase < 0.16) {
    return Math.sin((phase / 0.16) * Math.PI);
  }
  if (slowBias > 0.3 && phase > 2.0 && phase < 2.24) {
    return Math.sin(((phase - 2.0) / 0.24) * Math.PI) * 0.92;
  }
  return 0;
}

/** Position of the cat cradled safely against Geetha's chest/forearms while walking. */
function getCarriedCatWorldPose(personPos: Point3, personYaw: number): { pos: Point3; yaw: number } {
  const fwdX = -Math.sin(personYaw);
  const fwdZ = -Math.cos(personYaw);
  return {
    pos: {
      x: personPos.x + fwdX * 0.28,
      y: personPos.y - 0.18,
      z: personPos.z + fwdZ * 0.28,
    },
    yaw: personYaw + Math.PI / 2,
  };
}

export function createInitialDailyRoutineState(nowMs = 0, reducedMotion = false): DailyRoutineState {
  return {
    phase: reducedMotion ? 'WORKING' : 'ARRIVING',
    lastNowMs: nowMs,
    timerElapsedMs: 0,
    phaseElapsedSec: 0,
    cyclesCompleted: 0,
    windowOpensByGeetha: 0,
    curtainOpensByGeetha: 0,
    curtainClosesByGeetha: 0,
    windowClosesByGeetha: 0,
    lastCurtainDecision: null,
    curtainCloseHistory: [],
    actedOnCurtainsThisPhase: false,
    actedOnWindowCloseThisPhase: false,
    curtainPhaseStartOpen: true,
    needsBenchStepDown: false,
    stepDownOrigin: { ...WINDOW_BENCH_KNEEL_POS },
    pausedByUser: false,
    walkWaypoints: [],
    walkTotalDist: 0,
    walkDist: 0,
    catPickupOrigin: { ...INTRO_CAT_CUSHION_POS },
    catPickupYaw: INTRO_CAT_CUSHION_YAW,
    openedWindowThisCycle: false,
    wokeCatThisPickup: false,
    catOnLapThisRelax: false,
    routineAnimTime: 0,
  };
}

/**
 * Transitions cleanly out of ARRIVING right when the existing intro finishes seating Geetha
 * at the monitor, starting the exact first 3-minute work timer.
 */
export function notifyArrivalComplete(state: DailyRoutineState, nowMs: number): DailyRoutineState {
  if (state.phase !== 'ARRIVING') return state;
  return {
    ...state,
    phase: 'WORKING',
    lastNowMs: nowMs,
    timerElapsedMs: 0,
    phaseElapsedSec: 0,
  };
}

export function stepDailyRoutine(
  state: DailyRoutineState,
  input: DailyRoutineStepInput
): { state: DailyRoutineState; pose: DailyRoutinePose; events: DailyRoutineEvents } {
  const dt = clamp(input.dtSeconds, 0, 0.1);
  // Real wall-clock elapsed ms (resilient to background tab throttling & slow GPUs)
  const rawWallDelta = Math.max(0, input.nowMs - state.lastNowMs);
  const wallDeltaMs = Math.min(rawWallDelta, 10 * 60 * 1000);

  const curtainsAreOpen = input.curtainsAreOpen ?? true;

  const events: DailyRoutineEvents = {
    requestWakeCat: false,
    requestOpenWindow: false,
    requestCloseWindow: false,
    requestOpenCurtains: false,
    requestCloseCurtains: false,
    requestSettleCatOnWindow: false,
    requestResumeDeskWork: false,
  };

  let next: DailyRoutineState = {
    ...state,
    lastNowMs: input.nowMs,
    routineAnimTime: state.routineAnimTime + (input.reducedMotion ? 0 : dt),
    pausedByUser: input.userInteracting && state.phase !== 'ARRIVING',
  };

  const chairIK = solveSeatedFootIK({
    hipWorldY: INTRO_CHAIR_SEATED_POS.y,
    targetFloorY: getFloorHeightAtWorld(INTRO_CHAIR_SEATED_POS.x, INTRO_CHAIR_SEATED_POS.z),
    personScale: PERSON_BASE_SCALE,
    thighPitchRad: 1.54,
  });
  const chairLeg: IntroLegPose = {
    hipPitch: chairIK.hipPitch,
    kneeBend: chairIK.kneeBend,
    anklePitch: chairIK.anklePitch,
  };
  const sofaIKL = solveSeatedFootIK({
    hipWorldY: INTRO_WINDOW_SEAT_PERSON_POS.y,
    targetFloorY: HARDWOOD_FLOOR_Y,
    personScale: PERSON_BASE_SCALE,
    thighPitchRad: 1.54,
  });
  const sofaIKR = solveSeatedFootIK({
    hipWorldY: INTRO_WINDOW_SEAT_PERSON_POS.y,
    targetFloorY: HARDWOOD_FLOOR_Y,
    personScale: PERSON_BASE_SCALE,
    thighPitchRad: 1.52,
  });
  const sofaLegL: IntroLegPose = {
    hipPitch: sofaIKL.hipPitch,
    kneeBend: sofaIKL.kneeBend,
    anklePitch: sofaIKL.anklePitch,
  };
  const sofaLegR: IntroLegPose = {
    hipPitch: sofaIKR.hipPitch,
    kneeBend: sofaIKR.kneeBend,
    anklePitch: sofaIKR.anklePitch,
  };

  const fingersRelax = makeFingerPose(0.28);
  const fingersPet = makeFingerPose(0.18, 0.55);
  const fingersSupport = makeFingerPose(0.54, 0.78);
  const fingersWalk = makeFingerPose(0.38, 0.66);
  const fingersType = makeFingerPose(0.34, 0.72);
  const fingersReach = makeFingerPose(0.42, 0.68);

  const standArmL: Point3 = { x: -0.23, y: -0.21, z: -0.02 };
  const standArmR: Point3 = { x: 0.23, y: -0.21, z: -0.02 };
  const breathY = Math.sin(next.routineAnimTime * 1.7) * 0.008;

  // Baseline passive pose (used when overridePerson === false)
  const pose: DailyRoutinePose = {
    phase: next.phase,
    overridePerson: false,
    controllingCat: false,
    pauseAutonomousCat: false,
    pauseMonitorWork: false,
    fatigueAmount: 0,
    phaseProgress: 0,
    atWindowRelaxing: false,
    atDeskWorking: false,
    operatingWindowHandle: false,
    operatingCurtains: false,
    curtainTouchStrength: 0,
    personWorldPos: { ...INTRO_CHAIR_SEATED_POS },
    personYaw: 0,
    torsoPitch: 0,
    torsoYaw: 0,
    torsoRoll: 0,
    breathY,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    blinkAmount: naturalBlinkAt(next.routineAnimTime),
    smileBoost: 0.1,
    leftLeg: chairLeg,
    rightLeg: chairLeg,
    leftHandTarget: { ...KEYBOARD_HAND_LEFT_LOCAL },
    rightHandTarget: { ...KEYBOARD_HAND_RIGHT_LOCAL },
    leftElbowPole: { x: -0.82, y: -0.45, z: 0.28 },
    rightElbowPole: { x: 0.82, y: -0.45, z: 0.28 },
    leftWristPitch: -0.06,
    leftWristRoll: 0.06,
    rightWristPitch: -0.06,
    rightWristRoll: -0.06,
    leftFingers: fingersType,
    rightFingers: fingersType,
    catWorldPos: { ...input.catWorldPos },
    catYaw: input.catYaw,
    catPetAmount: 0,
    catSlowBlinkAmount: 0,
    catHeldAmount: 0,
    controlsLapThrow: false,
    throwPos: { ...THROW_FOLDED_POS },
    throwYaw: 0.24,
    throwCoverMix: 0,
    crossLeggedAmount: 0,
  };

  // Reduced motion keeps Geetha calmly seated at the desk with zero forced walking/timer transitions
  if (input.reducedMotion) {
    pose.phase = 'WORKING';
    pose.atDeskWorking = true;
    return { state: { ...next, phase: 'WORKING' }, pose, events };
  }

  // While ARRIVING, existing introSequenceLogic owns the entire opening scene unchanged
  if (next.phase === 'ARRIVING') {
    pose.pauseMonitorWork = true;
    pose.pauseAutonomousCat = true;
    return { state: next, pose, events };
  }

  // Safely freeze timer/transitions during explicit visitor petting/interaction on Geetha or the cat
  const shouldPauseClock = input.userInteracting;

  if (next.phase === 'WORKING') {
    if (!shouldPauseClock) {
      next.timerElapsedMs += wallDeltaMs;
    }
    pose.atDeskWorking = true;
    pose.phaseProgress = clamp(next.timerElapsedMs / ROUTINE_WORK_DURATION_MS, 0, 1);

    if (next.timerElapsedMs >= ROUTINE_WORK_DURATION_MS && !shouldPauseClock) {
      next.phase = 'GETTING_TIRED';
      next.phaseElapsedSec = 0;
      next.timerElapsedMs = 0;
      pose.pauseMonitorWork = true;
      pose.overridePerson = true;
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'GETTING_TIRED') {
    if (!shouldPauseClock) {
      next.phaseElapsedSec += dt;
    }
    const p = clamp(next.phaseElapsedSec / ROUTINE_TIRED_DURATION_SEC, 0, 1);
    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.overridePerson = true;
    pose.fatigueAmount = smoothstep(p / 0.6);

    // Natural fatigue body language: slow/stop typing, drop shoulders, lean back gently, glance toward window
    const slump = smoothstep(clamp(p / 0.5, 0, 1));
    const sigh = Math.sin(clamp((p - 0.35) / 0.55, 0, 1) * Math.PI);
    const lookWindow = smoothstep(clamp((p - 0.52) / 0.42, 0, 1));
    pose.personWorldPos = { ...INTRO_CHAIR_SEATED_POS };
    pose.personYaw = 0;
    pose.torsoPitch = lerp(0, 0.14, slump) - sigh * 0.05;
    pose.torsoYaw = lerp(0, -0.24, lookWindow);
    pose.torsoRoll = Math.sin(p * Math.PI * 1.4) * 0.03;
    pose.headPitch = lerp(0.02, 0.12, sigh * 0.85) - lerp(0, 0.08, lookWindow);
    pose.headYaw = lerp(0, -0.62, lookWindow);
    pose.headRoll = sigh * 0.07;
    pose.blinkAmount = Math.max(pose.blinkAmount, sigh * 0.88);
    pose.smileBoost = 0.02;

    // Hands slide gently off the keyboard to rest softly on her lap/armrests
    const restLeft: Point3 = { x: -0.18, y: 0.05, z: -0.22 };
    const restRight: Point3 = { x: 0.18, y: 0.05, z: -0.22 };
    pose.leftHandTarget = lerpPoint(KEYBOARD_HAND_LEFT_LOCAL, restLeft, slump);
    pose.rightHandTarget = lerpPoint(KEYBOARD_HAND_RIGHT_LOCAL, restRight, slump);
    pose.leftFingers = lerpFingers(fingersType, fingersRelax, slump);
    pose.rightFingers = lerpFingers(fingersType, fingersRelax, slump);
    pose.leftWristPitch = lerp(-0.06, -0.22, slump);
    pose.rightWristPitch = lerp(-0.06, -0.22, slump);

    if (next.phaseElapsedSec >= ROUTINE_TIRED_DURATION_SEC && !shouldPauseClock) {
      next.phase = 'SEARCHING_FOR_CAT';
      next.phaseElapsedSec = 0;
      next.catPickupOrigin = { ...input.catWorldPos };
      next.catPickupYaw = input.catYaw;
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'SEARCHING_FOR_CAT') {
    if (!shouldPauseClock) {
      next.phaseElapsedSec += dt;
    }
    const p = clamp(next.phaseElapsedSec / ROUTINE_SEARCH_DURATION_SEC, 0, 1);
    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.pauseAutonomousCat = true;
    pose.overridePerson = true;

    const rise = smootherstep(clamp(p / 0.58, 0, 1));
    pose.personWorldPos = {
      x: lerp(INTRO_CHAIR_SEATED_POS.x, CHAIR_EXIT_POINT.x, rise),
      y: lerp(
        INTRO_CHAIR_SEATED_POS.y,
        STANDING_HIP_BASE_Y + getFloorHeightAtWorld(CHAIR_EXIT_POINT.x, CHAIR_EXIT_POINT.z),
        rise
      ),
      z: lerp(INTRO_CHAIR_SEATED_POS.z, CHAIR_EXIT_POINT.z, rise),
    };
    const dirToCat = Math.atan2(
      -(input.catWorldPos.x - pose.personWorldPos.x),
      -(input.catWorldPos.z - pose.personWorldPos.z)
    );
    pose.personYaw = lerpAngle(0, dirToCat, rise);
    pose.torsoPitch = -Math.sin(clamp(p / 0.58, 0, 1) * Math.PI) * 0.22;
    // Gentle left-right glance before locking warmly onto the cat
    const scan = Math.sin(clamp((p - 0.35) / 0.55, 0, 1) * Math.PI * 2) * 0.26 * (1 - p * 0.7);
    pose.headYaw = scan;
    pose.headPitch = -0.10;
    pose.smileBoost = 0.22;

    pose.leftLeg = {
      hipPitch: lerp(chairLeg.hipPitch, 0.04, rise),
      kneeBend: lerp(chairLeg.kneeBend, 0.06, rise),
      anklePitch: lerp(chairLeg.anklePitch, -0.02, rise),
    };
    pose.rightLeg = { ...pose.leftLeg };
    pose.leftElbowPole = { x: -0.18, y: -0.62, z: 0.86 };
    pose.rightElbowPole = { x: 0.18, y: -0.62, z: 0.86 };
    pose.leftHandTarget = lerpPoint({ x: -0.18, y: 0.05, z: -0.22 }, standArmL, rise);
    pose.rightHandTarget = lerpPoint({ x: 0.18, y: 0.05, z: -0.22 }, standArmR, rise);
    pose.leftFingers = fingersRelax;
    pose.rightFingers = fingersRelax;

    if (next.phaseElapsedSec >= ROUTINE_SEARCH_DURATION_SEC && !shouldPauseClock) {
      const path = buildPathToCat(input.catSpot, input.catWorldPos);
      next.walkWaypoints = path;
      next.walkTotalDist = computePolylineLen(path);
      next.walkDist = 0;
      next.catPickupOrigin = { ...input.catWorldPos };
      next.catPickupYaw = input.catYaw;
      next.wokeCatThisPickup = false;
      next.phase = next.walkTotalDist < 0.08 ? 'PICKING_UP_CAT' : 'WALKING_TO_CAT';
      next.phaseElapsedSec = 0;
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'WALKING_TO_CAT') {
    if (!shouldPauseClock) {
      next.walkDist = Math.min(next.walkTotalDist, next.walkDist + dt * ROUTINE_WALK_SPEED_MPS);
      next.phaseElapsedSec += dt;
    }
    const p = next.walkTotalDist > 1e-4 ? clamp(next.walkDist / next.walkTotalDist, 0, 1) : 1;
    const wp = samplePolyline(next.walkWaypoints, next.walkDist);
    const gait = (next.walkDist / 0.62) * Math.PI * 2;
    const env = Math.min(1, Math.sin(p * Math.PI) * 2.4);
    const swingL = Math.sin(gait) * env;
    const swingR = -swingL;
    const floorY = getFloorHeightAtWorld(wp.x, wp.z);

    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.pauseAutonomousCat = true;
    pose.overridePerson = true;
    pose.personWorldPos = {
      x: wp.x,
      y: STANDING_HIP_BASE_Y + floorY + Math.abs(Math.sin(gait)) * 0.02 * env,
      z: wp.z,
    };
    pose.personYaw = wp.yaw;
    pose.leftLeg = { hipPitch: swingL * 0.40 + 0.04, kneeBend: Math.max(0, swingL) * 0.48 + 0.05, anklePitch: -swingL * 0.14 };
    pose.rightLeg = { hipPitch: swingR * 0.40 + 0.04, kneeBend: Math.max(0, swingR) * 0.48 + 0.05, anklePitch: -swingR * 0.14 };
    pose.torsoPitch = -0.05;
    pose.torsoYaw = -swingL * 0.11;
    pose.torsoRoll = swingL * 0.022;
    pose.headPitch = -0.08;
    pose.smileBoost = 0.25;
    pose.leftElbowPole = { x: -0.16, y: -0.64, z: 0.88 };
    pose.rightElbowPole = { x: 0.16, y: -0.64, z: 0.88 };
    pose.leftHandTarget = { x: -0.23, y: -0.205 + Math.abs(swingR) * 0.025, z: -0.02 - swingR * 0.16 };
    pose.rightHandTarget = { x: 0.23, y: -0.205 + Math.abs(swingL) * 0.025, z: -0.02 - swingL * 0.16 };
    pose.leftFingers = fingersWalk;
    pose.rightFingers = fingersWalk;
    pose.leftWristPitch = -1.2;
    pose.rightWristPitch = -1.2;

    if (p >= 0.999 && !shouldPauseClock) {
      next.phase = 'PICKING_UP_CAT';
      next.phaseElapsedSec = 0;
      next.catPickupOrigin = { ...input.catWorldPos };
      next.catPickupYaw = input.catYaw;
      next.wokeCatThisPickup = false;
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'PICKING_UP_CAT') {
    if (!shouldPauseClock) {
      next.phaseElapsedSec += dt;
    }
    const p = clamp(next.phaseElapsedSec / ROUTINE_PICKUP_DURATION_SEC, 0, 1);
    const standPt =
      next.walkWaypoints.length > 0
        ? next.walkWaypoints[next.walkWaypoints.length - 1]
        : CHAIR_EXIT_POINT;
    const faceCatYaw = Math.atan2(
      -(next.catPickupOrigin.x - standPt.x),
      -(next.catPickupOrigin.z - standPt.z)
    );
    const floorY = getFloorHeightAtWorld(standPt.x, standPt.z);

    // Beat 1 (0..0.32): gently wake sleeping cat & extend hands toward flanks
    // Beat 2 (0.32..0.78): softly lift cat into cradled chest hold
    // Beat 3 (0.78..1.0): stand upright securely holding cat
    if (p >= 0.08 && !next.wokeCatThisPickup && (input.catPhase === 'sleeping' || input.catPhase === 'sleeping_stretch')) {
      events.requestWakeCat = true;
      next.wokeCatThisPickup = true;
    }
    const bendMix = Math.sin(clamp(p / 0.85, 0, 1) * Math.PI);
    const liftMix = smootherstep(clamp((p - 0.30) / 0.50, 0, 1));
    const lowCatOffset = next.catPickupOrigin.y < 0.75 ? 0.24 : 0.04;

    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.pauseAutonomousCat = true;
    pose.overridePerson = true;
    pose.controllingCat = p >= 0.28;
    pose.personWorldPos = {
      x: standPt.x,
      y: STANDING_HIP_BASE_Y + floorY - bendMix * lowCatOffset,
      z: standPt.z,
    };
    pose.personYaw = faceCatYaw;
    pose.torsoPitch = -bendMix * (lowCatOffset > 0.1 ? 0.42 : 0.18);
    pose.headPitch = -bendMix * 0.24;
    pose.smileBoost = 0.52;
    pose.leftLeg = { hipPitch: bendMix * 0.48, kneeBend: bendMix * 0.62, anklePitch: -bendMix * 0.14 };
    pose.rightLeg = { ...pose.leftLeg };

    const carried = getCarriedCatWorldPose(pose.personWorldPos, pose.personYaw);
    const liftArc = Math.sin(liftMix * Math.PI) * 0.06;
    pose.catWorldPos = {
      x: lerp(next.catPickupOrigin.x, carried.pos.x, liftMix),
      y: lerp(next.catPickupOrigin.y, carried.pos.y, liftMix) + liftArc,
      z: lerp(next.catPickupOrigin.z, carried.pos.z, liftMix),
    };
    pose.catYaw = lerpAngle(next.catPickupYaw, carried.yaw, liftMix);
    pose.catHeldAmount = liftMix;
    pose.catPetAmount = p < 0.3 ? smoothstep(p / 0.25) * 0.6 : 0;

    // Hands track cat flanks smoothly in world space -> local arm IK
    const flankX = Math.cos(pose.catYaw) * 0.14;
    const flankZ = -Math.sin(pose.catYaw) * 0.14;
    const handY = pose.catWorldPos.y + 0.085;
    const sideA: Point3 = { x: pose.catWorldPos.x + flankX, y: handY, z: pose.catWorldPos.z + flankZ };
    const sideB: Point3 = { x: pose.catWorldPos.x - flankX, y: handY, z: pose.catWorldPos.z - flankZ };
    const leftW = worldToLocalWithPose(sideA, pose.personWorldPos, pose.personYaw);
    const rightW = worldToLocalWithPose(sideB, pose.personWorldPos, pose.personYaw);
    pose.leftHandTarget = leftW.x <= rightW.x ? leftW : rightW;
    pose.rightHandTarget = leftW.x <= rightW.x ? rightW : leftW;
    pose.leftElbowPole = { x: -0.45, y: -0.48, z: 0.54 };
    pose.rightElbowPole = { x: 0.45, y: -0.48, z: 0.54 };
    pose.leftFingers = lerpFingers(fingersPet, fingersSupport, liftMix);
    pose.rightFingers = lerpFingers(fingersRelax, fingersSupport, liftMix);
    pose.leftWristRoll = 0.28;
    pose.rightWristRoll = -0.28;

    if (next.phaseElapsedSec >= ROUTINE_PICKUP_DURATION_SEC && !shouldPauseClock) {
      const toWin = buildPathFromCatToWindow(standPt);
      next.walkWaypoints = toWin;
      next.walkTotalDist = computePolylineLen(toWin);
      next.walkDist = 0;
      next.openedWindowThisCycle = false;
      next.actedOnCurtainsThisPhase = false;
      if (next.walkTotalDist < 0.08) {
        if (!curtainsAreOpen) {
          next.phase = 'OPENING_CURTAINS';
          next.curtainPhaseStartOpen = false;
          next.lastCurtainDecision = 'opened';
        } else {
          next.lastCurtainDecision = 'skipped_already_open';
          next.phase = input.windowIsOpen ? 'RELAXING' : 'OPENING_WINDOW';
        }
      } else {
        next.phase = 'WALKING_TO_WINDOW';
      }
      next.phaseElapsedSec = 0;
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'WALKING_TO_WINDOW') {
    if (!shouldPauseClock) {
      next.walkDist = Math.min(next.walkTotalDist, next.walkDist + dt * (ROUTINE_WALK_SPEED_MPS * 0.92));
      next.phaseElapsedSec += dt;
    }
    const p = next.walkTotalDist > 1e-4 ? clamp(next.walkDist / next.walkTotalDist, 0, 1) : 1;
    const wp = samplePolyline(next.walkWaypoints, next.walkDist);
    const gait = (next.walkDist / 0.60) * Math.PI * 2;
    const env = Math.min(1, Math.sin(p * Math.PI) * 2.4);
    const swingL = Math.sin(gait) * env;
    const swingR = -swingL;
    const floorY = getFloorHeightAtWorld(wp.x, wp.z);

    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.pauseAutonomousCat = true;
    pose.overridePerson = true;
    pose.controllingCat = true;
    pose.personWorldPos = {
      x: wp.x,
      y: STANDING_HIP_BASE_Y + floorY + Math.abs(Math.sin(gait)) * 0.016 * env,
      z: wp.z,
    };
    pose.personYaw = wp.yaw;
    pose.leftLeg = { hipPitch: swingL * 0.36 + 0.04, kneeBend: Math.max(0, swingL) * 0.44 + 0.05, anklePitch: -swingL * 0.12 };
    pose.rightLeg = { hipPitch: swingR * 0.36 + 0.04, kneeBend: Math.max(0, swingR) * 0.44 + 0.05, anklePitch: -swingR * 0.12 };
    pose.torsoPitch = 0.04; // slight supportive lean holding the white cat
    pose.smileBoost = 0.42;

    const carried = getCarriedCatWorldPose(pose.personWorldPos, pose.personYaw);
    pose.catWorldPos = carried.pos;
    pose.catYaw = carried.yaw;
    pose.catHeldAmount = 1;
    pose.catSlowBlinkAmount = 0.35;

    pose.leftHandTarget = { x: -0.14, y: 0.02, z: -0.24 };
    pose.rightHandTarget = { x: 0.14, y: 0.02, z: -0.24 };
    pose.leftElbowPole = { x: -0.52, y: -0.45, z: 0.46 };
    pose.rightElbowPole = { x: 0.52, y: -0.45, z: 0.46 };
    pose.leftFingers = fingersSupport;
    pose.rightFingers = fingersSupport;
    pose.leftWristRoll = 0.34;
    pose.rightWristRoll = -0.34;

    if (p >= 0.999 && !shouldPauseClock) {
      next.phaseElapsedSec = 0;
      next.actedOnCurtainsThisPhase = false;
      if (!curtainsAreOpen) {
        // Curtains are CLOSED -> physically open them first (without touching the window!)
        next.phase = 'OPENING_CURTAINS';
        next.curtainPhaseStartOpen = false;
        next.lastCurtainDecision = 'opened';
      } else {
        // Curtains are already OPEN -> leave them untouched
        next.lastCurtainDecision = 'skipped_already_open';
        if (input.windowIsOpen) {
          next.phase = 'RELAXING';
          next.timerElapsedMs = 0;
          next.catOnLapThisRelax = true;
        } else {
          next.phase = 'OPENING_WINDOW';
          next.openedWindowThisCycle = false;
        }
      }
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'OPENING_CURTAINS') {
    if (!shouldPauseClock) {
      next.phaseElapsedSec += dt;
    }
    const p = clamp(next.phaseElapsedSec / ROUTINE_OPEN_CURTAINS_DURATION_SEC, 0, 1);
    const approachMix = smootherstep(clamp(p / 0.30, 0, 1));
    const sweepMix = smootherstep(clamp((p - 0.30) / 0.44, 0, 1));
    const releaseMix = smoothstep(clamp((p - 0.74) / 0.26, 0, 1));

    // Guard against duplicate triggers or manual visitor opening mid-animation
    if (!next.actedOnCurtainsThisPhase && curtainsAreOpen) {
      next.actedOnCurtainsThisPhase = true;
      next.lastCurtainDecision = 'skipped_already_open';
    } else if (p >= 0.32 && !next.actedOnCurtainsThisPhase && !curtainsAreOpen) {
      events.requestOpenCurtains = true;
      next.actedOnCurtainsThisPhase = true;
      next.curtainOpensByGeetha += 1;
      next.lastCurtainDecision = 'opened';
    }

    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.pauseAutonomousCat = true;
    pose.overridePerson = true;
    pose.controllingCat = true;
    pose.operatingCurtains = true;
    pose.curtainTouchStrength =
      !curtainsAreOpen || next.lastCurtainDecision === 'opened'
        ? Math.sin(clamp((p - 0.26) / 0.52, 0, 1) * Math.PI) * 0.45
        : 0;

    // Smoothly transition from floor onto the pink window cushion in a genuine kneeling pose (never standing on couch!)
    const kneelEnterMix = smootherstep(approachMix);
    pose.personWorldPos = {
      x: lerp(WINDOW_BENCH_APPROACH.x, WINDOW_BENCH_KNEEL_POS.x, kneelEnterMix),
      y: lerp(STANDING_HIP_BASE_Y, WINDOW_BENCH_KNEEL_POS.y, kneelEnterMix) - Math.sin(kneelEnterMix * Math.PI) * 0.24,
      z: lerp(WINDOW_BENCH_APPROACH.z, WINDOW_BENCH_KNEEL_POS.z, kneelEnterMix),
    };
    pose.personYaw = lerpAngle(
      INTRO_WINDOW_SEAT_YAW,
      WINDOW_CURTAIN_FACE_YAW,
      approachMix * (1 - releaseMix * 0.2)
    );
    pose.torsoPitch = lerp(0, -0.04, approachMix * (1 - releaseMix * 0.7));
    pose.torsoYaw = Math.sin(sweepMix * Math.PI) * 0.05;
    pose.headPitch = lerp(0, -0.03, approachMix * (1 - releaseMix * 0.6));
    pose.headYaw = 0;
    pose.leftLeg = lerpLegPose(sofaLegL, KNEEL_LEFT_LEG_POSE, kneelEnterMix);
    pose.rightLeg = lerpLegPose(sofaLegR, KNEEL_RIGHT_LEG_POSE, kneelEnterMix);
    pose.smileBoost = 0.42;

    // Safely set the white cat beside her on the open pink cushion so both hands are free
    pose.catWorldPos = lerpPoint(
      { x: pose.personWorldPos.x - 0.14, y: WINDOW_SILL_Y + 0.08, z: 0.24 },
      INTRO_CAT_CUSHION_POS,
      approachMix
    );
    pose.catYaw = INTRO_CAT_CUSHION_YAW;
    pose.catHeldAmount = Math.max(0, 1 - approachMix * 1.6);

    // Hands smoothly grip the closed center seam (z = -0.1) & sweep both curtain panels outward
    const frontHandWorld: Point3 = {
      x: CURTAIN_FRONT_X,
      y: CURTAIN_HAND_Y,
      z: lerp(CURTAIN_CENTER_Z + 0.12, 0.62, sweepMix),
    };
    const backHandWorld: Point3 = {
      x: CURTAIN_FRONT_X,
      y: CURTAIN_HAND_Y,
      z: lerp(CURTAIN_CENTER_Z - 0.12, -0.82, sweepMix),
    };
    const frontTarget = worldToLocalWithPose(frontHandWorld, pose.personWorldPos, pose.personYaw);
    const backTarget = worldToLocalWithPose(backHandWorld, pose.personWorldPos, pose.personYaw);
    const relaxL: Point3 = { x: -0.23, y: -0.18, z: -0.05 };
    const relaxR: Point3 = { x: 0.23, y: -0.18, z: -0.05 };

    // When facing +X (yaw ≈ -PI/2), local -X is -Z (back panel) and local +X is +Z (front panel)
    pose.leftHandTarget =
      releaseMix > 0
        ? lerpPoint(backTarget, relaxL, releaseMix)
        : lerpPoint(relaxL, backTarget, approachMix);
    pose.rightHandTarget =
      releaseMix > 0
        ? lerpPoint(frontTarget, relaxR, releaseMix)
        : lerpPoint(relaxR, frontTarget, approachMix);
    pose.leftElbowPole = { x: -0.22, y: -0.96, z: 0.08 };
    pose.rightElbowPole = { x: 0.22, y: -0.96, z: 0.08 };
    pose.leftFingers =
      releaseMix > 0
        ? lerpFingers(fingersReach, fingersRelax, releaseMix)
        : lerpFingers(fingersRelax, fingersReach, approachMix);
    pose.rightFingers = pose.leftFingers;
    pose.leftWristRoll = lerp(-0.06, -0.34, sweepMix) * (1 - releaseMix);
    pose.rightWristRoll = lerp(0.06, 0.34, sweepMix) * (1 - releaseMix);

    if (next.phaseElapsedSec >= ROUTINE_OPEN_CURTAINS_DURATION_SEC && !shouldPauseClock) {
      next.phaseElapsedSec = 0;
      next.actedOnCurtainsThisPhase = false;
      if (input.windowIsOpen) {
        next.phase = 'RELAXING';
        next.timerElapsedMs = 0;
        next.catOnLapThisRelax = true;
      } else {
        next.phase = 'OPENING_WINDOW';
        next.openedWindowThisCycle = false;
      }
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'OPENING_WINDOW') {
    if (!shouldPauseClock) {
      next.phaseElapsedSec += dt;
    }
    const p = clamp(next.phaseElapsedSec / ROUTINE_OPEN_WINDOW_DURATION_SEC, 0, 1);
    const reachMix = smoothstep(clamp(p / 0.38, 0, 1));
    const pullMix = smootherstep(clamp((p - 0.38) / 0.36, 0, 1));
    const settleMix = smoothstep(clamp((p - 0.74) / 0.26, 0, 1));

    // Fire the REAL shared window-open action exactly as Geetha's hand operates the brass handle!
    if (p >= 0.42 && !next.openedWindowThisCycle && !input.windowIsOpen) {
      events.requestOpenWindow = true;
      next.openedWindowThisCycle = true;
      next.windowOpensByGeetha += 1;
    }

    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.pauseAutonomousCat = true;
    pose.overridePerson = true;
    pose.controllingCat = true;
    pose.operatingWindowHandle = true;

    // Seated comfortably on the pink window bench while turning toward the window handle (+X)
    pose.personWorldPos = {
      x: lerp(WINDOW_BENCH_APPROACH.x, WINDOW_OPEN_REACH_PERSON_POS.x, Math.min(1, reachMix * 1.4)),
      y: lerp(STANDING_HIP_BASE_Y, WINDOW_OPEN_REACH_PERSON_POS.y, Math.min(1, reachMix * 1.4)),
      z: lerp(WINDOW_BENCH_APPROACH.z, WINDOW_OPEN_REACH_PERSON_POS.z, Math.min(1, reachMix * 1.4)),
    };
    pose.personYaw = lerpAngle(INTRO_WINDOW_SEAT_YAW, 2.38, reachMix * (1 - settleMix));
    pose.torsoPitch = lerp(0, -0.26, reachMix * (1 - settleMix * 0.8));
    pose.torsoYaw = lerp(0, -0.58, reachMix * (1 - settleMix * 0.85));
    pose.headPitch = -0.06;
    pose.headYaw = lerp(0, -0.34, reachMix * (1 - settleMix));
    pose.leftLeg = sofaLegL;
    pose.rightLeg = sofaLegR;
    pose.smileBoost = 0.45;

    // Gently place cat right beside her on the open pink cushion so her right arm is free for the handle
    pose.catWorldPos = lerpPoint(
      { x: pose.personWorldPos.x - 0.14, y: WINDOW_SILL_Y + 0.08, z: 0.24 },
      INTRO_CAT_CUSHION_POS,
      reachMix
    );
    pose.catYaw = INTRO_CAT_CUSHION_YAW;
    pose.catHeldAmount = Math.max(0, 1 - reachMix * 1.6);

    // Track the live sliding brass handle position along -Z as the sash opens
    const liveHandleWorld: Point3 = {
      x: WINDOW_HANDLE_WORLD_POS.x,
      y: WINDOW_HANDLE_WORLD_POS.y,
      z: WINDOW_HANDLE_WORLD_POS.z - pullMix * 0.72,
    };
    const handleLocal = worldToLocalWithPose(liveHandleWorld, pose.personWorldPos, pose.personYaw);
    const relaxHandR: Point3 = { x: 0.20, y: 0.12, z: -0.24 };
    pose.rightHandTarget = settleMix > 0
      ? lerpPoint(handleLocal, relaxHandR, settleMix)
      : lerpPoint({ x: 0.22, y: 0.16, z: -0.22 }, handleLocal, reachMix);
    pose.leftHandTarget = { x: -0.18, y: 0.10, z: -0.24 };
    pose.rightElbowPole = { x: 0.56, y: -0.32, z: 0.48 };
    pose.leftElbowPole = { x: -0.44, y: -0.50, z: 0.52 };
    pose.rightFingers = settleMix > 0 ? lerpFingers(fingersReach, fingersRelax, settleMix) : lerpFingers(fingersRelax, fingersReach, reachMix);
    pose.leftFingers = fingersRelax;
    pose.rightWristRoll = lerp(-0.08, -Math.PI * 0.35, pullMix) * (1 - settleMix);

    if (next.phaseElapsedSec >= ROUTINE_OPEN_WINDOW_DURATION_SEC && !shouldPauseClock) {
      next.phase = 'RELAXING';
      next.phaseElapsedSec = 0;
      next.timerElapsedMs = 0; // Exact 2-minute relax timer starts ONLY once comfortably seated!
      next.catOnLapThisRelax = true;
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'RELAXING') {
    if (!shouldPauseClock) {
      next.timerElapsedMs += wallDeltaMs;
      next.phaseElapsedSec += dt;
    }
    const p = clamp(next.timerElapsedMs / ROUTINE_RELAX_DURATION_MS, 0, 1);
    const t = next.routineAnimTime;
    const sec = next.phaseElapsedSec;

    // Gentle, unhurried opening choreography inside the 2-minute break:
    //   0.0..1.6s: settle cross-legged against the pillows & bring the white cat gently onto her lap
    //   1.6..3.4s: reach beside her for the existing folded pink lap throw & glide it toward her lap
    //   3.4..5.2s: softly drape the throw over her crossed legs & around the cat (head & paws visible!)
    //   5.2..120s: preserve this exact cozy arrangement peacefully while looking outside & petting
    const settleCrossMix = smootherstep(clamp(sec / 1.6, 0, 1));
    const reachThrowMix = smoothstep(clamp((sec - 1.55) / 0.65, 0, 1));
    const liftThrowMix = smootherstep(clamp((sec - 2.15) / 1.35, 0, 1));
    const drapeThrowMix = smootherstep(clamp((sec - 3.35) / 1.85, 0, 1));
    const isCozySettled = sec >= 5.2;

    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.pauseAutonomousCat = true;
    pose.overridePerson = true;
    pose.controllingCat = true;
    pose.atWindowRelaxing = true;
    pose.controlsLapThrow = true;
    pose.crossLeggedAmount = settleCrossMix;

    // Cross-legged seat deeper against the back pillows with warm 3/4 view toward visitor & open window
    pose.personWorldPos = lerpPoint(
      INTRO_WINDOW_SEAT_PERSON_POS,
      CROSS_LEG_PERSON_POS,
      settleCrossMix
    );
    pose.personYaw = lerpAngle(INTRO_WINDOW_SEAT_YAW, CROSS_LEG_PERSON_YAW, settleCrossMix);
    pose.leftLeg = lerpLegPose(sofaLegL, CROSS_LEG_LEFT_POSE, settleCrossMix);
    pose.rightLeg = lerpLegPose(sofaLegR, CROSS_LEG_RIGHT_POSE, settleCrossMix);

    // Cat settles smoothly from beside her onto the cozy nest of her crossed legs (zero clipping!)
    pose.catWorldPos = lerpPoint(INTRO_CAT_CUSHION_POS, CROSS_LEG_CAT_LAP_POS, settleCrossMix);
    pose.catYaw = lerpAngle(INTRO_CAT_CUSHION_YAW, CROSS_LEG_CAT_LAP_YAW, settleCrossMix);
    pose.catHeldAmount = Math.sin(settleCrossMix * Math.PI) * 0.45;
    pose.catSlowBlinkAmount = Math.max(0, Math.sin(t * 0.68)) * 0.72;

    // Existing blush-pink lap throw moves smoothly from folded bench corner -> draped around cat & knees
    if (sec < 2.15) {
      pose.throwPos = { ...THROW_FOLDED_POS };
      pose.throwYaw = 0.24;
      pose.throwCoverMix = 0;
    } else if (sec < 5.2) {
      const glideT = smootherstep(clamp((sec - 2.15) / 3.05, 0, 1));
      const arcLift = Math.sin(glideT * Math.PI) * 0.14;
      pose.throwPos = {
        x: lerp(THROW_FOLDED_POS.x, CROSS_LEG_THROW_DRAPE_POS.x, glideT),
        y: lerp(THROW_FOLDED_POS.y, CROSS_LEG_THROW_DRAPE_POS.y, glideT) + arcLift,
        z: lerp(THROW_FOLDED_POS.z, CROSS_LEG_THROW_DRAPE_POS.z, glideT),
      };
      pose.throwYaw = lerpAngle(0.24, CROSS_LEG_THROW_DRAPE_YAW, glideT);
      pose.throwCoverMix = lerp(0, 1, drapeThrowMix * 0.75 + liftThrowMix * 0.25);
    } else {
      pose.throwPos = { ...CROSS_LEG_THROW_DRAPE_POS };
      pose.throwYaw = CROSS_LEG_THROW_DRAPE_YAW;
      pose.throwCoverMix = 1;
    }

    // Peaceful posture leaning gently against the pillows, looking outside & warmly down at the cat
    const gazeCycle = Math.sin(t * 0.26);
    const lookOutside = isCozySettled ? Math.max(0, gazeCycle) : 0;
    const lookAtCat = isCozySettled ? Math.max(0, -gazeCycle) : 0.75;
    pose.torsoPitch = 0.115 + Math.sin(t * 0.42) * 0.012; // relaxed cozy recline against pillows
    pose.torsoYaw =
      sec >= 1.55 && sec < 3.4
        ? lerp(0.05, 0.26, reachThrowMix * (1 - liftThrowMix * 0.65))
        : lerp(0.08, -0.30, lookOutside * 0.72) + lookAtCat * 0.12;
    pose.torsoRoll = Math.sin(t * 0.34) * 0.018;
    pose.headPitch =
      sec >= 1.55 && sec < 5.2
        ? 0.06
        : -0.05 + Math.sin(t * 0.5) * 0.025 + lookAtCat * 0.14;
    pose.headYaw =
      sec >= 1.55 && sec < 3.4
        ? lerp(0.1, 0.48, reachThrowMix * (1 - liftThrowMix * 0.7))
        : 0.16 - lookOutside * 0.48 + lookAtCat * 0.22;
    pose.headRoll = Math.sin(t * 0.44) * 0.04;
    pose.blinkAmount = naturalBlinkAt(t, 0.85);
    pose.smileBoost = 0.46 + lookAtCat * 0.26;

    // Gentle hand choreography: hold cat -> reach & drape throw -> calm resting + affectionate petting
    if (sec < 1.6) {
      pose.rightHandTarget = worldToLocalWithPose(
        {
          x: pose.catWorldPos.x - 0.04,
          y: pose.catWorldPos.y + 0.135,
          z: pose.catWorldPos.z - 0.04,
        },
        pose.personWorldPos,
        pose.personYaw
      );
      pose.leftHandTarget = worldToLocalWithPose(
        {
          x: pose.catWorldPos.x + 0.02,
          y: pose.catWorldPos.y + 0.115,
          z: pose.catWorldPos.z + 0.14,
        },
        pose.personWorldPos,
        pose.personYaw
      );
      pose.rightFingers = fingersSupport;
      pose.leftFingers = fingersSupport;
      pose.catPetAmount = 0.35;
    } else if (sec < 5.2) {
      const throwHandWorld =
        sec < 2.15
          ? {
              x: THROW_FOLDED_POS.x,
              y: THROW_FOLDED_POS.y + 0.045,
              z: THROW_FOLDED_POS.z,
            }
          : {
              x: pose.throwPos.x - 0.08,
              y: pose.throwPos.y + 0.06,
              z: pose.throwPos.z + 0.12,
            };
      pose.leftHandTarget = worldToLocalWithPose(
        throwHandWorld,
        pose.personWorldPos,
        pose.personYaw
      );
      pose.rightHandTarget = worldToLocalWithPose(
        {
          x: pose.catWorldPos.x - 0.02,
          y: pose.catWorldPos.y + 0.165,
          z: pose.catWorldPos.z - 0.02,
        },
        pose.personWorldPos,
        pose.personYaw
      );
      pose.leftFingers = fingersReach;
      pose.rightFingers = fingersPet;
      pose.catPetAmount = 0.4;
    } else {
      // Calm alternating affectionate petting above the throw (head/ears/upper back) & cozy side rest
      const petWave = Math.max(0, Math.sin(t * 0.34 - 0.2));
      const stroke = Math.sin(t * 1.95) * petWave;
      const petHeadTarget: Point3 = {
        x: CROSS_LEG_CAT_LAP_POS.x - 0.03 + stroke * 0.028,
        y: CROSS_LEG_CAT_LAP_POS.y + 0.19 + Math.max(0, stroke) * 0.008,
        z: CROSS_LEG_CAT_LAP_POS.z - 0.04 + stroke * 0.032,
      };
      const restRight: Point3 = {
        x: CROSS_LEG_THROW_DRAPE_POS.x + 0.06,
        y: CROSS_LEG_THROW_DRAPE_POS.y + 0.088,
        z: CROSS_LEG_THROW_DRAPE_POS.z - 0.10,
      };
      pose.rightHandTarget = worldToLocalWithPose(
        petWave > 0.2 ? petHeadTarget : restRight,
        pose.personWorldPos,
        pose.personYaw
      );
      pose.leftHandTarget = worldToLocalWithPose(
        {
          x: CROSS_LEG_THROW_DRAPE_POS.x + 0.04,
          y: CROSS_LEG_THROW_DRAPE_POS.y + 0.078,
          z: CROSS_LEG_THROW_DRAPE_POS.z + 0.18,
        },
        pose.personWorldPos,
        pose.personYaw
      );
      pose.rightFingers = petWave > 0.2 ? fingersPet : fingersRelax;
      pose.leftFingers = fingersRelax;
      pose.catPetAmount = petWave * 0.78;
    }
    pose.leftElbowPole = { x: -0.46, y: -0.48, z: 0.50 };
    pose.rightElbowPole = { x: 0.46, y: -0.48, z: 0.50 };

    if (next.timerElapsedMs >= ROUTINE_RELAX_DURATION_MS && !shouldPauseClock) {
      next.phase = 'PLACING_CAT_DOWN';
      next.phaseElapsedSec = 0;
      next.timerElapsedMs = 0;
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'PLACING_CAT_DOWN') {
    if (!shouldPauseClock) {
      next.phaseElapsedSec += dt;
    }
    const p = clamp(next.phaseElapsedSec / ROUTINE_PLACE_CAT_DURATION_SEC, 0, 1);
    // Beat 1 (0.00..0.34): gently remove/fold the pink lap throw back onto the couch corner
    const foldMix = smootherstep(clamp(p / 0.34, 0, 1));
    // Beat 2 (0.30..0.72): gently lift the white cat off crossed lap onto empty pink cushion beside her
    const grabMix = smoothstep(clamp((p - 0.28) / 0.12, 0, 1));
    const carryMix = smootherstep(clamp((p - 0.34) / 0.36, 0, 1));
    const releaseMix = smoothstep(clamp((p - 0.68) / 0.12, 0, 1));
    // Beat 3 (0.68..1.00): uncross legs naturally onto hardwood floor & stand up toward desk
    const uncrossMix = smootherstep(clamp((p - 0.62) / 0.18, 0, 1));
    const riseMix = smootherstep(clamp((p - 0.76) / 0.24, 0, 1));

    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.pauseAutonomousCat = true;
    pose.overridePerson = true;
    pose.controllingCat = p < 0.88;
    pose.controlsLapThrow = true;
    pose.crossLeggedAmount = 1 - uncrossMix;

    // Smoothly fold & return the throw off the cat to its resting corner beside the pillows
    const throwArc = Math.sin(foldMix * Math.PI) * 0.11;
    pose.throwPos = {
      x: lerp(CROSS_LEG_THROW_DRAPE_POS.x, THROW_FOLDED_POS.x, foldMix),
      y: lerp(CROSS_LEG_THROW_DRAPE_POS.y, THROW_FOLDED_POS.y, foldMix) + throwArc,
      z: lerp(CROSS_LEG_THROW_DRAPE_POS.z, THROW_FOLDED_POS.z, foldMix),
    };
    pose.throwYaw = lerpAngle(CROSS_LEG_THROW_DRAPE_YAW, 0.24, foldMix);
    pose.throwCoverMix = 1 - foldMix;

    // Move cat cleanly from crossed lap nest onto empty pink cushion spot beside her (zero clipping!)
    if (p < 0.34) {
      pose.catWorldPos = { ...CROSS_LEG_CAT_LAP_POS };
      pose.catYaw = CROSS_LEG_CAT_LAP_YAW;
      pose.catHeldAmount = grabMix * 0.25;
    } else {
      const arcPt = sampleCatPlacementArc(carryMix);
      pose.catWorldPos = {
        x: lerp(CROSS_LEG_CAT_LAP_POS.x, arcPt.x, Math.min(1, carryMix * 1.4)),
        y: lerp(CROSS_LEG_CAT_LAP_POS.y, arcPt.y, Math.min(1, carryMix * 1.4)),
        z: lerp(CROSS_LEG_CAT_LAP_POS.z, arcPt.z, Math.min(1, carryMix * 1.4)),
      };
      pose.catYaw = lerpAngle(CROSS_LEG_CAT_LAP_YAW, INTRO_CAT_CUSHION_YAW, carryMix);
      pose.catHeldAmount = grabMix * (1 - releaseMix);
    }

    // Shift smoothly from cross-legged pillow seat -> uncross -> natural upright kneeling on cushion (NEVER standing on couch!)
    const seatMidPos = lerpPoint(CROSS_LEG_PERSON_POS, INTRO_WINDOW_SEAT_PERSON_POS, uncrossMix);
    pose.personWorldPos = {
      x: lerp(seatMidPos.x, WINDOW_BENCH_KNEEL_POS.x, riseMix),
      y: lerp(seatMidPos.y, WINDOW_BENCH_KNEEL_POS.y, riseMix),
      z: lerp(seatMidPos.z, WINDOW_BENCH_KNEEL_POS.z, riseMix),
    };
    pose.personYaw = lerpAngle(CROSS_LEG_PERSON_YAW, WINDOW_CURTAIN_FACE_YAW, riseMix);
    pose.torsoPitch =
      p < 0.34
        ? lerp(0.11, -0.06, Math.sin(foldMix * Math.PI))
        : -Math.sin(clamp((p - 0.32) / 0.55, 0, 1) * Math.PI) * 0.12;

    const legLUnfolded = lerpLegPose(CROSS_LEG_LEFT_POSE, sofaLegL, uncrossMix);
    const legRUnfolded = lerpLegPose(CROSS_LEG_RIGHT_POSE, sofaLegR, uncrossMix);
    pose.leftLeg = lerpLegPose(legLUnfolded, KNEEL_LEFT_LEG_POSE, riseMix);
    pose.rightLeg = lerpLegPose(legRUnfolded, KNEEL_RIGHT_LEG_POSE, riseMix);

    if (p < 0.34) {
      pose.leftHandTarget = worldToLocalWithPose(
        { x: pose.throwPos.x - 0.06, y: pose.throwPos.y + 0.055, z: pose.throwPos.z + 0.10 },
        pose.personWorldPos,
        pose.personYaw
      );
      pose.rightHandTarget = { x: 0.18, y: 0.10, z: -0.24 };
      pose.leftFingers = fingersReach;
      pose.rightFingers = fingersRelax;
    } else if (p < 0.76) {
      pose.leftHandTarget = worldToLocalWithPose(
        { x: pose.catWorldPos.x, y: pose.catWorldPos.y + 0.09, z: pose.catWorldPos.z + 0.14 },
        pose.personWorldPos,
        pose.personYaw
      );
      pose.rightHandTarget = worldToLocalWithPose(
        { x: pose.catWorldPos.x, y: pose.catWorldPos.y + 0.09, z: pose.catWorldPos.z - 0.14 },
        pose.personWorldPos,
        pose.personYaw
      );
      pose.leftFingers = fingersSupport;
      pose.rightFingers = fingersSupport;
    } else {
      const kneelRestL: Point3 = { x: -0.23, y: -0.18, z: -0.05 };
      const kneelRestR: Point3 = { x: 0.23, y: -0.18, z: -0.05 };
      pose.leftHandTarget = lerpPoint({ x: -0.20, y: 0.11, z: -0.22 }, kneelRestL, riseMix);
      pose.rightHandTarget = lerpPoint({ x: 0.18, y: 0.11, z: -0.22 }, kneelRestR, riseMix);
      pose.leftElbowPole = {
        x: lerp(-0.46, -0.26, riseMix),
        y: lerp(-0.48, -0.96, riseMix),
        z: lerp(0.50, 0.10, riseMix),
      };
      pose.rightElbowPole = {
        x: lerp(0.46, 0.26, riseMix),
        y: lerp(-0.48, -0.96, riseMix),
        z: lerp(0.50, 0.10, riseMix),
      };
      pose.leftFingers = fingersRelax;
      pose.rightFingers = fingersRelax;
    }
    pose.smileBoost = 0.35;

    if (next.phaseElapsedSec >= ROUTINE_PLACE_CAT_DURATION_SEC && !shouldPauseClock) {
      events.requestSettleCatOnWindow = true;
      next.phaseElapsedSec = 0;
      next.actedOnCurtainsThisPhase = false;
      next.actedOnWindowCloseThisPhase = false;
      next.stepDownOrigin = { ...WINDOW_BENCH_KNEEL_POS };
      next.needsBenchStepDown = true;

      if (input.windowIsOpen) {
        // Close the open window FIRST while curtains are still open (visible brass handle & breeze stops cleanly!)
        next.phase = 'CLOSING_WINDOW';
      } else {
        let shouldCloseCurtains = false;
        if (!curtainsAreOpen) {
          next.lastCurtainDecision = 'skipped_already_closed';
        } else {
          const roll = input.randomFn ? input.randomFn() : Math.random();
          shouldCloseCurtains = decideCloseCurtainsOnReturn(
            {
              lightingMode: input.lightingMode,
              season: input.season,
              windowIsOpen: false,
              recentDecisions: next.curtainCloseHistory,
              cyclesCompleted: next.cyclesCompleted,
            },
            roll
          );
          next.curtainCloseHistory = [...next.curtainCloseHistory, shouldCloseCurtains].slice(-4);
          next.lastCurtainDecision = shouldCloseCurtains ? 'closed' : 'left_open';
        }

        if (shouldCloseCurtains) {
          next.phase = 'CLOSING_CURTAINS';
          next.curtainPhaseStartOpen = true;
        } else {
          next.walkWaypoints = [...INTRO_WALK_WAYPOINTS];
          next.walkTotalDist = computePolylineLen(INTRO_WALK_WAYPOINTS);
          next.walkDist = 0;
          next.phase = 'RETURNING_TO_DESK';
        }
      }
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'CLOSING_CURTAINS') {
    if (!shouldPauseClock) {
      next.phaseElapsedSec += dt;
    }
    const p = clamp(next.phaseElapsedSec / ROUTINE_CLOSE_CURTAINS_DURATION_SEC, 0, 1);
    const turnMix = smootherstep(clamp(p / 0.24, 0, 1));
    const pullMix = smootherstep(clamp((p - 0.24) / 0.52, 0, 1));
    const relaxMix = smootherstep(clamp((p - 0.76) / 0.24, 0, 1));

    // Guard against duplicate triggers or manual visitor closing mid-animation
    if (!next.actedOnCurtainsThisPhase && !curtainsAreOpen) {
      next.actedOnCurtainsThisPhase = true;
      next.lastCurtainDecision = 'skipped_already_closed';
    } else if (p >= 0.28 && !next.actedOnCurtainsThisPhase && curtainsAreOpen) {
      events.requestCloseCurtains = true;
      next.actedOnCurtainsThisPhase = true;
      next.curtainClosesByGeetha += 1;
      next.lastCurtainDecision = 'closed';
    }

    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.overridePerson = true;
    pose.operatingCurtains = true;
    pose.curtainTouchStrength =
      curtainsAreOpen || next.lastCurtainDecision === 'closed'
        ? Math.sin(clamp((p - 0.22) / 0.56, 0, 1) * Math.PI) * 0.45
        : 0;

    // Remain VISIBLY KNEELING on the window-bench cushion (both knees resting flush, shins flat behind her!)
    const kneelArmL: Point3 = { x: -0.23, y: -0.18, z: -0.05 };
    const kneelArmR: Point3 = { x: 0.23, y: -0.18, z: -0.05 };
    pose.personWorldPos = {
      x: lerp(WINDOW_CLOSE_HANDLE_KNEEL_CLOSED_POS.x, WINDOW_BENCH_KNEEL_POS.x, turnMix),
      y: WINDOW_BENCH_KNEEL_POS.y,
      z: WINDOW_BENCH_KNEEL_POS.z,
    };
    pose.personYaw = WINDOW_CURTAIN_FACE_YAW;
    pose.torsoPitch = lerp(0, -0.04, turnMix * (1 - relaxMix));
    pose.torsoYaw = Math.sin(pullMix * Math.PI) * -0.05;
    pose.headPitch = lerp(0, -0.03, turnMix * (1 - relaxMix));
    pose.headYaw = 0;
    pose.smileBoost = 0.28;
    pose.leftLeg = KNEEL_LEFT_LEG_POSE;
    pose.rightLeg = KNEEL_RIGHT_LEG_POSE;

    // Both hands contact the curtain panels at x=2.46, y=2.08 from the ROOM SIDE and sweep inward to center seam
    const frontHandWorld: Point3 = {
      x: CURTAIN_FRONT_X,
      y: CURTAIN_HAND_Y,
      z: lerp(0.62, CURTAIN_CENTER_Z + 0.12, pullMix),
    };
    const backHandWorld: Point3 = {
      x: CURTAIN_FRONT_X,
      y: CURTAIN_HAND_Y,
      z: lerp(-0.82, CURTAIN_CENTER_Z - 0.12, pullMix),
    };
    const frontTarget = worldToLocalWithPose(frontHandWorld, pose.personWorldPos, pose.personYaw);
    const backTarget = worldToLocalWithPose(backHandWorld, pose.personWorldPos, pose.personYaw);

    // When facing +X (yaw ≈ -PI/2), local -X is -Z (back panel) and local +X is +Z (front panel)
    pose.leftHandTarget =
      relaxMix > 0
        ? lerpPoint(backTarget, kneelArmL, relaxMix)
        : lerpPoint(kneelArmL, backTarget, turnMix);
    pose.rightHandTarget =
      relaxMix > 0
        ? lerpPoint(frontTarget, kneelArmR, relaxMix)
        : lerpPoint(kneelArmR, frontTarget, turnMix);
    pose.leftElbowPole = {
      x: lerp(-0.26, -0.22, turnMix * (1 - relaxMix)),
      y: -0.96,
      z: lerp(0.10, 0.08, turnMix * (1 - relaxMix)),
    };
    pose.rightElbowPole = {
      x: lerp(0.26, 0.22, turnMix * (1 - relaxMix)),
      y: -0.96,
      z: lerp(0.10, 0.08, turnMix * (1 - relaxMix)),
    };
    pose.leftFingers =
      relaxMix > 0
        ? lerpFingers(fingersReach, fingersRelax, relaxMix)
        : lerpFingers(fingersRelax, fingersReach, turnMix);
    pose.rightFingers = pose.leftFingers;
    pose.leftWristRoll = lerp(-0.32, -0.06, pullMix) * turnMix * (1 - relaxMix);
    pose.rightWristRoll = lerp(0.32, 0.06, pullMix) * turnMix * (1 - relaxMix);

    if (next.phaseElapsedSec >= ROUTINE_CLOSE_CURTAINS_DURATION_SEC && !shouldPauseClock) {
      next.actedOnCurtainsThisPhase = false;
      next.stepDownOrigin = { ...WINDOW_BENCH_KNEEL_POS };
      next.needsBenchStepDown = true;
      next.phaseElapsedSec = 0;
      next.walkWaypoints = [...INTRO_WALK_WAYPOINTS];
      next.walkTotalDist = computePolylineLen(INTRO_WALK_WAYPOINTS);
      next.walkDist = 0;
      next.phase = 'RETURNING_TO_DESK';
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'CLOSING_WINDOW') {
    if (!shouldPauseClock) {
      next.phaseElapsedSec += dt;
    }
    const p = clamp(next.phaseElapsedSec / ROUTINE_CLOSE_WINDOW_DURATION_SEC, 0, 1);
    const approachMix = smootherstep(clamp(p / 0.28, 0, 1));
    const slideMix = smootherstep(clamp((p - 0.28) / 0.48, 0, 1));
    const releaseMix = smootherstep(clamp((p - 0.76) / 0.24, 0, 1));

    // Fire the REAL shared window-close action exactly ONCE as Geetha slides the brass handle shut
    if (!next.actedOnWindowCloseThisPhase && !input.windowIsOpen) {
      next.actedOnWindowCloseThisPhase = true;
    } else if (p >= 0.30 && !next.actedOnWindowCloseThisPhase && input.windowIsOpen) {
      events.requestCloseWindow = true;
      next.actedOnWindowCloseThisPhase = true;
      next.windowClosesByGeetha += 1;
    }

    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.overridePerson = true;
    pose.operatingWindowHandle = true;

    // Remain VISIBLY KNEELING while shifting gently across knees alongside the exposed brass handle
    const startOrigin = lerpPoint(
      WINDOW_BENCH_KNEEL_POS,
      WINDOW_CLOSE_HANDLE_KNEEL_OPEN_POS,
      approachMix
    );
    pose.personWorldPos = lerpPoint(
      startOrigin,
      WINDOW_CLOSE_HANDLE_KNEEL_CLOSED_POS,
      slideMix
    );
    pose.personYaw = lerpAngle(
      WINDOW_CURTAIN_FACE_YAW,
      -Math.PI / 2,
      approachMix * (1 - releaseMix * 0.2)
    );
    const kneelShift = Math.sin(slideMix * Math.PI * 2) * 0.018;
    pose.torsoPitch = lerp(0, -0.04, approachMix * (1 - releaseMix));
    pose.torsoYaw = lerp(0, 0.06, approachMix * (1 - releaseMix));
    pose.torsoRoll = kneelShift;
    pose.headPitch = -0.05;
    pose.headYaw = 0;
    pose.smileBoost = 0.24;

    pose.leftLeg = {
      ...KNEEL_LEFT_LEG_POSE,
      hipPitch: KNEEL_HIP_PITCH + kneelShift * 0.6,
      kneeBend: KNEEL_KNEE_BEND + kneelShift * 0.6,
    };
    pose.rightLeg = {
      ...KNEEL_RIGHT_LEG_POSE,
      hipPitch: KNEEL_HIP_PITCH - kneelShift * 0.6,
      kneeBend: KNEEL_KNEE_BEND - kneelShift * 0.6,
    };

    // Right hand tracks the exact live sliding brass handle position from open (-0.90) to closed (-0.04)
    const liveHandleWorld: Point3 = {
      x: WINDOW_HANDLE_WORLD_POS.x,
      y: WINDOW_HANDLE_WORLD_POS.y,
      z: lerp(
        WINDOW_HANDLE_WORLD_POS.z - WINDOW_SASH_SLIDE_Z,
        WINDOW_HANDLE_WORLD_POS.z,
        slideMix
      ),
    };
    const handleLocal = worldToLocalWithPose(liveHandleWorld, pose.personWorldPos, pose.personYaw);
    const kneelRestL: Point3 = { x: -0.23, y: -0.18, z: -0.05 };
    const kneelRestR: Point3 = { x: 0.23, y: -0.18, z: -0.05 };
    pose.rightHandTarget =
      releaseMix > 0
        ? lerpPoint(handleLocal, kneelRestR, releaseMix)
        : lerpPoint(kneelRestR, handleLocal, approachMix);
    pose.leftHandTarget = kneelRestL;
    pose.rightElbowPole = {
      x: lerp(0.26, 0.24, approachMix * (1 - releaseMix)),
      y: lerp(-0.96, -0.94, approachMix * (1 - releaseMix)),
      z: 0.10,
    };
    pose.leftElbowPole = { x: -0.26, y: -0.96, z: 0.10 };
    pose.rightFingers =
      releaseMix > 0
        ? lerpFingers(fingersReach, fingersRelax, releaseMix)
        : lerpFingers(fingersRelax, fingersReach, approachMix);
    pose.leftFingers = fingersRelax;
    pose.rightWristRoll = lerp(-Math.PI * 0.35, -0.08, slideMix) * (1 - releaseMix);

    // Wait briefly until windowIsOpen is confirmed false (with safety cap so routine can never stall)
    const windowDone = !input.windowIsOpen || next.phaseElapsedSec >= ROUTINE_CLOSE_WINDOW_DURATION_SEC + 3.0;
    if (next.phaseElapsedSec >= ROUTINE_CLOSE_WINDOW_DURATION_SEC && windowDone && !shouldPauseClock) {
      next.actedOnWindowCloseThisPhase = false;
      next.actedOnCurtainsThisPhase = false;
      next.stepDownOrigin = { ...WINDOW_CLOSE_HANDLE_KNEEL_CLOSED_POS };
      next.needsBenchStepDown = true;
      next.phaseElapsedSec = 0;

      // After the window is fully closed, make the mood-based curtain decision while still standing upright
      let shouldCloseCurtains = false;
      if (!curtainsAreOpen) {
        next.lastCurtainDecision = 'skipped_already_closed';
      } else {
        const roll = input.randomFn ? input.randomFn() : Math.random();
        shouldCloseCurtains = decideCloseCurtainsOnReturn(
          {
            lightingMode: input.lightingMode,
            season: input.season,
            windowIsOpen: false,
            recentDecisions: next.curtainCloseHistory,
            cyclesCompleted: next.cyclesCompleted,
          },
          roll
        );
        next.curtainCloseHistory = [...next.curtainCloseHistory, shouldCloseCurtains].slice(-4);
        next.lastCurtainDecision = shouldCloseCurtains ? 'closed' : 'left_open';
      }

      if (shouldCloseCurtains) {
        next.phase = 'CLOSING_CURTAINS';
        next.curtainPhaseStartOpen = true;
      } else {
        next.walkWaypoints = [...INTRO_WALK_WAYPOINTS];
        next.walkTotalDist = computePolylineLen(INTRO_WALK_WAYPOINTS);
        next.walkDist = 0;
        next.phase = 'RETURNING_TO_DESK';
      }
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  if (next.phase === 'RETURNING_TO_DESK') {
    if (!shouldPauseClock) {
      next.phaseElapsedSec += dt;
    }
    // Smooth two-beat bench dismount (NEVER stands on couch!):
    //   Beat 1 (0.00..0.46): turn warmly from kneeling -> low seated edge on the pink bench
    //   Beat 2 (0.46..1.00): plant both feet firmly on hardwood floor beside the bench & rise to standing
    if (next.needsBenchStepDown) {
      const sdP = clamp(next.phaseElapsedSec / ROUTINE_STEP_DOWN_DURATION_SEC, 0, 1);
      const seatBeat = smootherstep(clamp(sdP / 0.46, 0, 1));
      const floorBeat = smootherstep(clamp((sdP - 0.46) / 0.54, 0, 1));
      const floorY = getFloorHeightAtWorld(WINDOW_BENCH_APPROACH.x, WINDOW_BENCH_APPROACH.z);
      const walkYaw = samplePolyline(next.walkWaypoints, 0).yaw;
      const seatedEdgePos: Point3 = {
        x: 1.72,
        y: INTRO_WINDOW_SEAT_PERSON_POS.y,
        z: WINDOW_BENCH_APPROACH.z,
      };
      const standLeg: IntroLegPose = { hipPitch: 0.03, kneeBend: 0.04, anklePitch: -0.02 };

      pose.phaseProgress = 0;
      pose.pauseMonitorWork = true;
      pose.overridePerson = true;

      if (sdP < 0.46) {
        pose.personWorldPos = {
          x: lerp(next.stepDownOrigin.x, seatedEdgePos.x, seatBeat),
          y: lerp(next.stepDownOrigin.y, seatedEdgePos.y, seatBeat),
          z: lerp(next.stepDownOrigin.z, seatedEdgePos.z, seatBeat),
        };
        pose.personYaw = lerpAngle(WINDOW_CURTAIN_FACE_YAW, INTRO_WINDOW_SEAT_YAW, seatBeat);
        pose.leftLeg = lerpLegPose(KNEEL_LEFT_LEG_POSE, sofaLegL, seatBeat);
        pose.rightLeg = lerpLegPose(KNEEL_RIGHT_LEG_POSE, sofaLegR, seatBeat);
        pose.torsoPitch = -Math.sin(seatBeat * Math.PI) * 0.14;
      } else {
        pose.personWorldPos = {
          x: lerp(seatedEdgePos.x, WINDOW_BENCH_APPROACH.x, floorBeat),
          y: lerp(seatedEdgePos.y, STANDING_HIP_BASE_Y + floorY, floorBeat),
          z: WINDOW_BENCH_APPROACH.z,
        };
        pose.personYaw = lerpAngle(INTRO_WINDOW_SEAT_YAW, walkYaw, floorBeat);
        pose.leftLeg = lerpLegPose(sofaLegL, standLeg, floorBeat);
        pose.rightLeg = lerpLegPose(sofaLegR, standLeg, floorBeat);
        pose.torsoPitch = -Math.sin(floorBeat * Math.PI) * 0.18;
      }

      pose.smileBoost = 0.22;
      pose.leftElbowPole = {
        x: lerp(-0.26, -0.16, floorBeat),
        y: lerp(-0.96, -0.64, floorBeat),
        z: lerp(0.10, 0.88, floorBeat),
      };
      pose.rightElbowPole = {
        x: lerp(0.26, 0.16, floorBeat),
        y: lerp(-0.96, -0.64, floorBeat),
        z: lerp(0.10, 0.88, floorBeat),
      };
      pose.leftHandTarget = lerpPoint({ x: -0.23, y: -0.18, z: -0.05 }, standArmL, floorBeat);
      pose.rightHandTarget = lerpPoint({ x: 0.23, y: -0.18, z: -0.05 }, standArmR, floorBeat);
      pose.leftFingers = fingersWalk;
      pose.rightFingers = fingersWalk;
      pose.leftWristPitch = lerp(-0.2, -1.2, floorBeat);
      pose.rightWristPitch = lerp(-0.2, -1.2, floorBeat);

      if (sdP >= 0.999 && !shouldPauseClock) {
        next.needsBenchStepDown = false;
        next.phaseElapsedSec = 0;
      }
      pose.phase = next.phase;
      return { state: next, pose, events };
    }

    if (!shouldPauseClock) {
      next.walkDist = Math.min(next.walkTotalDist, next.walkDist + dt * ROUTINE_WALK_SPEED_MPS);
    }
    const p = next.walkTotalDist > 1e-4 ? clamp(next.walkDist / next.walkTotalDist, 0, 1) : 1;
    const wp = samplePolyline(next.walkWaypoints, next.walkDist);
    const gait = (next.walkDist / 0.62) * Math.PI * 2;
    const env = Math.min(1, Math.sin(p * Math.PI) * 2.4);
    const swingL = Math.sin(gait) * env;
    const swingR = -swingL;
    const floorY = getFloorHeightAtWorld(wp.x, wp.z);

    pose.phaseProgress = p;
    pose.pauseMonitorWork = true;
    pose.overridePerson = true;
    pose.personWorldPos = {
      x: wp.x,
      y: STANDING_HIP_BASE_Y + floorY + Math.abs(Math.sin(gait)) * 0.02 * env,
      z: wp.z,
    };
    pose.personYaw = wp.yaw;
    pose.leftLeg = { hipPitch: swingL * 0.40 + 0.04, kneeBend: Math.max(0, swingL) * 0.48 + 0.05, anklePitch: -swingL * 0.14 };
    pose.rightLeg = { hipPitch: swingR * 0.40 + 0.04, kneeBend: Math.max(0, swingR) * 0.48 + 0.05, anklePitch: -swingR * 0.14 };
    pose.torsoPitch = -0.05;
    pose.torsoYaw = -swingL * 0.11;
    pose.torsoRoll = swingL * 0.022;
    pose.smileBoost = 0.18;
    pose.leftElbowPole = { x: -0.16, y: -0.64, z: 0.88 };
    pose.rightElbowPole = { x: 0.16, y: -0.64, z: 0.88 };
    pose.leftHandTarget = { x: -0.23, y: -0.205 + Math.abs(swingR) * 0.025, z: -0.02 - swingR * 0.16 };
    pose.rightHandTarget = { x: 0.23, y: -0.205 + Math.abs(swingL) * 0.025, z: -0.02 - swingL * 0.16 };
    pose.leftFingers = fingersWalk;
    pose.rightFingers = fingersWalk;
    pose.leftWristPitch = -1.2;
    pose.rightWristPitch = -1.2;

    if (p >= 0.999 && !shouldPauseClock) {
      next.phase = 'SITTING_AT_DESK';
      next.phaseElapsedSec = 0;
    }
    pose.phase = next.phase;
    return { state: next, pose, events };
  }

  // SITTING_AT_DESK -> smoothly lowers into gaming chair and restarts exact 3-minute WORKING cycle!
  if (!shouldPauseClock) {
    next.phaseElapsedSec += dt;
  }
  const p = clamp(next.phaseElapsedSec / ROUTINE_SIT_DURATION_SEC, 0, 1);
  const sitEase = smootherstep(p);
  const turnEase = smootherstep(clamp(p / 0.52, 0, 1));
  const lowerEase = smootherstep(clamp((p - 0.22) / 0.58, 0, 1));
  const handsEase = smootherstep(clamp((p - 0.58) / 0.42, 0, 1));

  pose.phaseProgress = p;
  pose.pauseMonitorWork = true;
  pose.overridePerson = true;
  pose.personWorldPos = {
    x: lerp(CHAIR_EXIT_POINT.x, INTRO_CHAIR_SEATED_POS.x, sitEase),
    y: lerp(
      STANDING_HIP_BASE_Y + getFloorHeightAtWorld(CHAIR_EXIT_POINT.x, CHAIR_EXIT_POINT.z),
      INTRO_CHAIR_SEATED_POS.y,
      lowerEase
    ),
    z: lerp(CHAIR_EXIT_POINT.z, INTRO_CHAIR_SEATED_POS.z, sitEase),
  };
  pose.personYaw = lerpAngle(1.18, 0, turnEase);
  pose.torsoPitch = -Math.sin(lowerEase * Math.PI) * 0.20;
  pose.leftLeg = {
    hipPitch: lerp(0.04, chairLeg.hipPitch, lowerEase),
    kneeBend: lerp(0.06, chairLeg.kneeBend, lowerEase),
    anklePitch: lerp(-0.02, 0, lowerEase),
  };
  pose.rightLeg = { ...pose.leftLeg };
  pose.leftElbowPole = { x: lerp(-0.18, -0.82, handsEase), y: lerp(-0.62, -0.45, handsEase), z: lerp(0.86, 0.28, handsEase) };
  pose.rightElbowPole = { x: lerp(0.18, 0.82, handsEase), y: lerp(-0.62, -0.45, handsEase), z: lerp(0.86, 0.28, handsEase) };
  pose.leftHandTarget = lerpPoint(standArmL, KEYBOARD_HAND_LEFT_LOCAL, handsEase);
  pose.rightHandTarget = lerpPoint(standArmR, KEYBOARD_HAND_RIGHT_LOCAL, handsEase);
  pose.leftFingers = lerpFingers(fingersRelax, fingersType, handsEase);
  pose.rightFingers = lerpFingers(fingersRelax, fingersType, handsEase);
  pose.leftWristPitch = lerp(-1.2, -0.06, handsEase);
  pose.rightWristPitch = lerp(-1.2, -0.06, handsEase);
  pose.leftWristRoll = lerp(-0.2, 0.06, handsEase);
  pose.rightWristRoll = lerp(0.2, -0.06, handsEase);

  if (next.phaseElapsedSec >= ROUTINE_SIT_DURATION_SEC && !shouldPauseClock) {
    next.phase = 'WORKING';
    next.phaseElapsedSec = 0;
    next.timerElapsedMs = 0;
    next.cyclesCompleted += 1;
    events.requestResumeDeskWork = true;
  }
  pose.phase = next.phase;
  return { state: next, pose, events };
}
