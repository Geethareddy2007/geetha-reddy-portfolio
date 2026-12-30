/**
 * Pure decoupled cinematic opening sequence state machine & procedural humanoid kinematics.
 * Coordinates Geetha relaxing by the window facing the visitor camera with the white cat in her lap,
 * noticing the visitor, placing the cat along a collision-free front-and-side arc onto the empty
 * pink window-seat cushion beside her, standing up, walking along a collision-free path to the
 * gaming chair, sitting down, and handing off seamlessly to work/idle.
 *
 * Zero Three.js or DOM imports so every invariant is unit-testable via `node:test`.
 */

import { WINDOW_SILL_Y, type Point3 } from './catBehaviorLogic.ts';
import {
  getFloorHeightAtWorld,
  HARDWOOD_FLOOR_Y,
  HIP_TO_CUSHION_RADIUS_LOCAL,
  LEG_TOTAL_LEN,
  solveSeatedFootIK,
} from './footIKLogic.ts';
import {
  KEYBOARD_HAND_LEFT_LOCAL,
  KEYBOARD_HAND_RIGHT_LOCAL,
  PERSON_BASE_SCALE,
  PERSON_WORLD_POS,
} from './personBehaviorLogic.ts';

export type IntroPhase =
  | 'window_relax'
  | 'notice_visitor'
  | 'put_cat_down'
  | 'stand_up'
  | 'walk_to_chair'
  | 'turn_and_sit'
  | 'completed';

export interface FingerPose {
  /** Base knuckle flexion (radians, positive = curls palmward). */
  proximal: number;
  /** Middle/tip joint flexion (radians, positive = curls inward). */
  distal: number;
}

export type FiveFingerPose = readonly [
  FingerPose,
  FingerPose,
  FingerPose,
  FingerPose,
  FingerPose,
];

export interface IntroLegPose {
  hipPitch: number;  // positive = lifts thigh forward (-Z in local space)
  kneeBend: number;  // positive = bends shin backward (+Z)
  anklePitch: number;
  /** Optional horizontal thigh splay (rad) around world Y after hip flexion (YXZ order). */
  hipYaw?: number;
  /** Optional anatomical external/internal thigh rotation (rad) around thigh long axis before flexion. */
  hipSpin?: number;
  /** Optional relaxed ankle yaw (rad) for cross-legged feet. */
  ankleYaw?: number;
  /** Optional relaxed ankle roll (rad) for cross-legged feet. */
  ankleRoll?: number;
}

export interface IntroSequenceState {
  phase: IntroPhase;
  elapsed: number;
  totalWalkDist: number;
  hasCompleted: boolean;
}

export interface IntroSequenceFramePose {
  phase: IntroPhase;
  /** True while the intro controls Geetha's world root, legs, and arms. */
  active: boolean;
  /** True while the intro directly controls the white cat's world position (lap -> cushion settle). */
  controllingCat: boolean;
  /** Progress inside the current phase [0..1]. */
  phaseProgress: number;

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

  /** Hand targets in personGroup local space (for existing 2-bone arm IK solver). */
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

  /** World transform for the white cat while held/placed by Geetha. */
  catWorldPos: Point3;
  catYaw: number;
  catPetAmount: number;
  catSlowBlinkAmount: number;
  catHeldAmount: number;
  /** Slight peaceful music head-bob energy during Scene A. */
  musicEnjoyment: number;
}

// Phase timing boundaries (seconds from fresh page load)
export const INTRO_T_NOTICE_START = 1.25;
export const INTRO_T_PUT_CAT_START = 2.25;
export const INTRO_T_STAND_START = 4.95;
export const INTRO_T_WALK_START = 5.85;
export const INTRO_T_SIT_START = 8.85;
export const INTRO_T_COMPLETE = 10.25;

// Exact room anchor coordinates (shared with buildRoomScene, footIKLogic & catBehaviorLogic)
// Window bench spans x ∈ [1.325, 2.525], z ∈ [-1.53, +1.33], cushion top y = 0.445.
// Default opening camera sits at (-4.12, 3.08, +6.28); from (1.60, -0.04) the exact camera yaw is +2.40 rad.
export const INTRO_WINDOW_SEAT_PERSON_POS: Point3 = {
  x: 1.60,
  y: WINDOW_SILL_Y + HIP_TO_CUSHION_RADIUS_LOCAL * PERSON_BASE_SCALE, // 0.551m (thighs flush on pink cushion)
  z: -0.04,
};
// Legs extend along (-sin 1.98, 0, -cos 1.98) = (-0.917, 0, +0.398), cleanly off the bench front
// while torsoYaw + headYaw gently turn her face straight toward the opening visitor camera (+2.40 rad).
export const INTRO_WINDOW_SEAT_YAW = 1.98;
export const INTRO_STANDING_FLOOR_Y = LEG_TOTAL_LEN * PERSON_BASE_SCALE; // 1.338m (floor 0.0 + exact leg length)
export const INTRO_CHAIR_SEATED_POS: Point3 = {
  x: PERSON_WORLD_POS.x,
  y: PERSON_WORLD_POS.y,
  z: PERSON_WORLD_POS.z,
};

// Cat lap start, collision-free front-and-side Bézier arc control point, and open pink cushion beside Geetha (+Z)
export const INTRO_CAT_LAP_POS: Point3 = { x: 1.40, y: 0.668, z: 0.05 };
export const INTRO_CAT_LAP_YAW = 0.62;
export const INTRO_CAT_ARC_CTRL: Point3 = { x: 1.24, y: 0.895, z: 0.44 };
export const INTRO_CAT_CUSHION_POS: Point3 = { x: 1.66, y: WINDOW_SILL_Y, z: 0.52 };
export const INTRO_CAT_CUSHION_YAW = -0.82;

// Collision-free walk path from window seat front to open right side of gaming chair
export const INTRO_WALK_WAYPOINTS: readonly { x: number; z: number }[] = [
  { x: 1.04, z: 0.04 },
  { x: 0.46, z: 0.14 },
  { x: -0.26, z: 0.12 },
  { x: -0.74, z: -0.14 },
];

const WALK_SEG_LENS: number[] = [];
let WALK_TOTAL_LEN = 0;
for (let i = 1; i < INTRO_WALK_WAYPOINTS.length; i++) {
  const a = INTRO_WALK_WAYPOINTS[i - 1];
  const b = INTRO_WALK_WAYPOINTS[i];
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  WALK_SEG_LENS.push(d);
  WALK_TOTAL_LEN += d;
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

/**
 * Samples the collision-free quadratic Bézier curve carrying the cat around the FRONT (-X)
 * and SIDE (+Z) of Geetha from her lap onto the open pink cushion beside her.
 * Strictly keeps the cat clear of Geetha's torso, thighs, and cushion interior.
 */
export function sampleCatPlacementArc(t01: number): Point3 {
  const t = clamp(t01, 0, 1);
  const inv = 1 - t;
  return {
    x:
      inv * inv * INTRO_CAT_LAP_POS.x +
      2 * inv * t * INTRO_CAT_ARC_CTRL.x +
      t * t * INTRO_CAT_CUSHION_POS.x,
    y: Math.max(
      WINDOW_SILL_Y,
      inv * inv * INTRO_CAT_LAP_POS.y +
        2 * inv * t * INTRO_CAT_ARC_CTRL.y +
        t * t * INTRO_CAT_CUSHION_POS.y
    ),
    z:
      inv * inv * INTRO_CAT_LAP_POS.z +
      2 * inv * t * INTRO_CAT_ARC_CTRL.z +
      t * t * INTRO_CAT_CUSHION_POS.z,
  };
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

function sampleWalkPath(t01: number): { x: number; z: number; yaw: number; dist: number } {
  const clamped = clamp(t01, 0, 1);
  const targetDist = clamped * WALK_TOTAL_LEN;
  let accum = 0;
  for (let i = 0; i < WALK_SEG_LENS.length; i++) {
    const segLen = WALK_SEG_LENS[i];
    if (targetDist <= accum + segLen || i === WALK_SEG_LENS.length - 1) {
      const localT = segLen > 1e-5 ? clamp((targetDist - accum) / segLen, 0, 1) : 1;
      const a = INTRO_WALK_WAYPOINTS[i];
      const b = INTRO_WALK_WAYPOINTS[i + 1];
      const x = lerp(a.x, b.x, localT);
      const z = lerp(a.z, b.z, localT);
      // Forward axis of Geetha is local -Z -> Ry(yaw)*(0,0,-1) = (-sin yaw, 0, -cos yaw)
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const yaw = Math.atan2(-dx, -dz);
      return { x, z, yaw, dist: targetDist };
    }
    accum += segLen;
  }
  const last = INTRO_WALK_WAYPOINTS[INTRO_WALK_WAYPOINTS.length - 1];
  return { x: last.x, z: last.z, yaw: 1.32, dist: WALK_TOTAL_LEN };
}

function floorElevationAt(x: number, z: number): number {
  return getFloorHeightAtWorld(x, z);
}

function naturalBlinkAt(t: number): number {
  // Gentle periodic blinks plus a soft welcoming double-blink right after noticing visitor
  const windows: Array<[number, number]> = [
    [0.58, 0.16],
    [1.62, 0.15],
    [1.92, 0.15],
    [3.88, 0.16],
    [6.55, 0.15],
    [9.45, 0.16],
  ];
  let b = 0;
  for (const [start, dur] of windows) {
    if (t >= start && t <= start + dur) {
      b = Math.max(b, Math.sin(((t - start) / dur) * Math.PI));
    }
  }
  return b;
}

export function createInitialIntroState(reducedMotion = false): IntroSequenceState {
  if (reducedMotion) {
    return {
      phase: 'completed',
      elapsed: INTRO_T_COMPLETE,
      totalWalkDist: WALK_TOTAL_LEN,
      hasCompleted: true,
    };
  }
  return {
    phase: 'window_relax',
    elapsed: 0,
    totalWalkDist: 0,
    hasCompleted: false,
  };
}

function resolveIntroPhase(elapsed: number): IntroPhase {
  if (elapsed < INTRO_T_NOTICE_START) return 'window_relax';
  if (elapsed < INTRO_T_PUT_CAT_START) return 'notice_visitor';
  if (elapsed < INTRO_T_STAND_START) return 'put_cat_down';
  if (elapsed < INTRO_T_WALK_START) return 'stand_up';
  if (elapsed < INTRO_T_SIT_START) return 'walk_to_chair';
  if (elapsed < INTRO_T_COMPLETE) return 'turn_and_sit';
  return 'completed';
}

export function stepIntroSequence(
  state: IntroSequenceState,
  dtSeconds: number,
  reducedMotion = false
): { state: IntroSequenceState; pose: IntroSequenceFramePose } {
  const dt = clamp(dtSeconds, 0, 0.1);

  if (reducedMotion || state.hasCompleted) {
    const completedState: IntroSequenceState = {
      phase: 'completed',
      elapsed: INTRO_T_COMPLETE,
      totalWalkDist: WALK_TOTAL_LEN,
      hasCompleted: true,
    };
    return {
      state: completedState,
      pose: {
        phase: 'completed',
        active: false,
        controllingCat: false,
        phaseProgress: 1,
        personWorldPos: { ...INTRO_CHAIR_SEATED_POS },
        personYaw: 0,
        torsoPitch: 0,
        torsoYaw: 0,
        torsoRoll: 0,
        breathY: 0,
        headPitch: 0,
        headYaw: 0,
        headRoll: 0,
        blinkAmount: 0,
        smileBoost: 0,
        leftLeg: (() => {
          const ik = solveSeatedFootIK({
            hipWorldY: INTRO_CHAIR_SEATED_POS.y,
            targetFloorY: getFloorHeightAtWorld(INTRO_CHAIR_SEATED_POS.x, INTRO_CHAIR_SEATED_POS.z),
            personScale: PERSON_BASE_SCALE,
            thighPitchRad: 1.54,
          });
          return { hipPitch: ik.hipPitch, kneeBend: ik.kneeBend, anklePitch: ik.anklePitch };
        })(),
        rightLeg: (() => {
          const ik = solveSeatedFootIK({
            hipWorldY: INTRO_CHAIR_SEATED_POS.y,
            targetFloorY: getFloorHeightAtWorld(INTRO_CHAIR_SEATED_POS.x, INTRO_CHAIR_SEATED_POS.z),
            personScale: PERSON_BASE_SCALE,
            thighPitchRad: 1.54,
          });
          return { hipPitch: ik.hipPitch, kneeBend: ik.kneeBend, anklePitch: ik.anklePitch };
        })(),
        leftHandTarget: { ...KEYBOARD_HAND_LEFT_LOCAL },
        rightHandTarget: { ...KEYBOARD_HAND_RIGHT_LOCAL },
        leftElbowPole: { x: -0.82, y: -0.45, z: 0.28 },
        rightElbowPole: { x: 0.82, y: -0.45, z: 0.28 },
        leftWristPitch: -0.06,
        leftWristRoll: 0.06,
        rightWristPitch: -0.06,
        rightWristRoll: -0.06,
        leftFingers: makeFingerPose(0.32),
        rightFingers: makeFingerPose(0.32),
        catWorldPos: { ...INTRO_CAT_CUSHION_POS },
        catYaw: INTRO_CAT_CUSHION_YAW,
        catPetAmount: 0,
        catSlowBlinkAmount: 0,
        catHeldAmount: 0,
        musicEnjoyment: 0,
      },
    };
  }

  const nextElapsed = Math.min(INTRO_T_COMPLETE, state.elapsed + dt);
  const phase = resolveIntroPhase(nextElapsed);
  const hasCompleted = phase === 'completed';

  const breathY = Math.sin(nextElapsed * 1.85) * 0.008;
  const blinkAmount = naturalBlinkAt(nextElapsed);

  // Relaxed / petting / cradling / typing hand finger profiles
  const fingersRelax = makeFingerPose(0.28);
  const fingersPet = makeFingerPose(0.18, 0.55);
  const fingersSupport = makeFingerPose(0.54, 0.78);
  const fingersWalk = makeFingerPose(0.38, 0.66);
  const fingersType = makeFingerPose(0.34, 0.72);

  // Exact IK-solved seated leg postures keeping soles flat on hardwood (window) and rug (gaming chair)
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
  const chairIK = solveSeatedFootIK({
    hipWorldY: INTRO_CHAIR_SEATED_POS.y,
    targetFloorY: getFloorHeightAtWorld(INTRO_CHAIR_SEATED_POS.x, INTRO_CHAIR_SEATED_POS.z),
    personScale: PERSON_BASE_SCALE,
    thighPitchRad: 1.54,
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
  const chairLeg: IntroLegPose = {
    hipPitch: chairIK.hipPitch,
    kneeBend: chairIK.kneeBend,
    anklePitch: chairIK.anklePitch,
  };

  let poleL: Point3 = { x: -0.44, y: -0.52, z: 0.58 };
  let poleR: Point3 = { x: 0.44, y: -0.52, z: 0.58 };

  let personWorldPos = { ...INTRO_WINDOW_SEAT_PERSON_POS };
  let personYaw = INTRO_WINDOW_SEAT_YAW;
  let torsoPitch = 0.02;
  let torsoYaw = 0.16;
  let torsoRoll = 0;
  let headPitch = -0.14;
  let headYaw = 0.20;
  let headRoll = 0;
  let smileBoost = 0.28;
  let leftLeg = sofaLegL;
  let rightLeg = sofaLegR;
  let leftHandTarget: Point3 = { x: -0.14, y: 0.15, z: -0.25 };
  let rightHandTarget: Point3 = { x: 0.14, y: 0.11, z: -0.22 };
  let leftWristPitch = -0.22;
  let leftWristRoll = 0.12;
  let rightWristPitch = -0.18;
  let rightWristRoll = -0.14;
  let leftFingers = fingersPet;
  let rightFingers = fingersRelax;
  let catWorldPos = { ...INTRO_CAT_LAP_POS };
  let catYaw = INTRO_CAT_LAP_YAW;
  let catPetAmount = 0.82;
  let catSlowBlinkAmount = 0.3;
  let catHeldAmount = 0;
  let musicEnjoyment = 1;
  let controllingCat = true;
  let phaseProgress = 0;
  let nextWalkDist = state.totalWalkDist;

  if (phase === 'window_relax') {
    phaseProgress = clamp(nextElapsed / INTRO_T_NOTICE_START, 0, 1);
    // Peaceful relaxed posture angled warmly toward the visitor camera while gently petting the white cat
    const groove = Math.sin(nextElapsed * 2.45);
    const sway = Math.sin(nextElapsed * 1.15);
    torsoRoll = sway * 0.026;
    torsoPitch = -0.028 + Math.sin(nextElapsed * 1.6) * 0.014;
    // Total facing = INTRO_WINDOW_SEAT_YAW(1.98) + torsoYaw(0.16) + headYaw(0.20) = 2.34 rad (faces visitor camera!)
    torsoYaw = 0.16 + sway * 0.02;
    headPitch = -0.14 + groove * 0.032;
    headRoll = sway * 0.048;
    headYaw = 0.20 + Math.sin(nextElapsed * 0.85) * 0.045;

    // Gentle right-hand petting stroke over cat's back/head; left hand supports lightly beside cat
    const stroke = Math.sin(nextElapsed * 2.35);
    const petWorld: Point3 = {
      x: INTRO_CAT_LAP_POS.x + 0.02 + stroke * 0.035,
      y: INTRO_CAT_LAP_POS.y + 0.175 + Math.max(0, stroke) * 0.014,
      z: INTRO_CAT_LAP_POS.z - 0.02 + stroke * 0.045,
    };
    const restWorld: Point3 = {
      x: INTRO_CAT_LAP_POS.x - 0.02,
      y: INTRO_CAT_LAP_POS.y + 0.105,
      z: INTRO_CAT_LAP_POS.z + 0.17,
    };
    rightHandTarget = worldToLocalWithPose(petWorld, personWorldPos, personYaw);
    leftHandTarget = worldToLocalWithPose(restWorld, personWorldPos, personYaw);
    rightFingers = fingersPet;
    leftFingers = fingersRelax;
    catPetAmount = 0.85;
    catSlowBlinkAmount = Math.max(0, Math.sin(nextElapsed * 1.4)) * 0.55;
    musicEnjoyment = 1;
  } else if (phase === 'notice_visitor') {
    phaseProgress = clamp(
      (nextElapsed - INTRO_T_NOTICE_START) / (INTRO_T_PUT_CAT_START - INTRO_T_NOTICE_START),
      0,
      1
    );
    const noticeEase = smootherstep(phaseProgress);
    // Warm eye contact straight toward the opening camera (-4.12, 3.08, 6.28 -> exact yaw +2.40 rad)
    torsoRoll = lerp(0.015, -0.01, noticeEase);
    torsoPitch = lerp(-0.028, 0.01, noticeEase);
    torsoYaw = lerp(0.16, 0.22, noticeEase);
    headPitch = lerp(-0.14, 0.01, noticeEase);
    headYaw = lerp(0.20, 0.24, noticeEase); // 1.98 + 0.22 + 0.24 = 2.44 rad -> warm direct visitor smile!
    headRoll = lerp(0.02, 0.055, noticeEase);
    smileBoost = lerp(0.28, 0.85, noticeEase);

    // Petting slows softly and stops gently before lifting the cat
    const stroke = Math.sin(nextElapsed * 2.0) * (1 - noticeEase);
    const petWorld: Point3 = {
      x: INTRO_CAT_LAP_POS.x + 0.02 + stroke * 0.03,
      y: INTRO_CAT_LAP_POS.y + 0.17,
      z: INTRO_CAT_LAP_POS.z - 0.02 + stroke * 0.035,
    };
    const restWorld: Point3 = {
      x: INTRO_CAT_LAP_POS.x - 0.02,
      y: INTRO_CAT_LAP_POS.y + 0.105,
      z: INTRO_CAT_LAP_POS.z + 0.17,
    };
    rightHandTarget = worldToLocalWithPose(petWorld, personWorldPos, personYaw);
    leftHandTarget = worldToLocalWithPose(restWorld, personWorldPos, personYaw);
    rightFingers = lerpFingers(fingersPet, fingersRelax, noticeEase * 0.85);
    leftFingers = fingersRelax;
    catPetAmount = lerp(0.82, 0.08, noticeEase);
    catSlowBlinkAmount = 0.25;
    musicEnjoyment = 1 - noticeEase * 0.7;
  } else if (phase === 'put_cat_down') {
    phaseProgress = clamp(
      (nextElapsed - INTRO_T_PUT_CAT_START) / (INTRO_T_STAND_START - INTRO_T_PUT_CAT_START),
      0,
      1
    );
    // 4-step physical choreography:
    //  0.00..0.18: both hands slide gently around & support the cat's sides
    //  0.18..0.72: lift cat out in FRONT (-X) and around to EMPTY cushion beside her (+Z) via Bézier arc
    //  0.72..0.80: cat's paws & body settle softly onto the cushion (y = 0.445)
    //  0.80..1.00: only AFTER cushion support does Geetha release and return hands to relaxed rest
    const grabMix = smoothstep(phaseProgress / 0.18);
    const carryMix = smootherstep((phaseProgress - 0.18) / 0.54);
    const releaseMix = smoothstep((phaseProgress - 0.80) / 0.20);

    catWorldPos = sampleCatPlacementArc(carryMix);
    catYaw = lerpAngle(INTRO_CAT_LAP_YAW, INTRO_CAT_CUSHION_YAW, carryMix);
    catHeldAmount = grabMix * (1 - releaseMix);
    catPetAmount = 0;

    // Gentle forward torso turn toward the empty pink cushion beside her left side (+Z)
    const leanWave = Math.sin(clamp((phaseProgress - 0.12) / 0.68, 0, 1) * Math.PI);
    torsoPitch = lerp(0.01, -0.18, leanWave) * (1 - releaseMix * 0.7);
    torsoYaw = lerp(0.22, 0.62, carryMix) * (1 - releaseMix * 0.35);
    headPitch = lerp(0.01, -0.22, leanWave) * (1 - releaseMix * 0.6);
    headYaw = lerp(0.24, 0.32, carryMix) * (1 - releaseMix * 0.35);
    smileBoost = lerp(0.85, 0.52, carryMix);

    // Orient both hands around the cat's actual flanks along its forward axis so hands never clip through cat or torso
    const flankX = Math.cos(catYaw);
    const flankZ = -Math.sin(catYaw);
    const handSpread = 0.145 + releaseMix * 0.09;
    const handLiftY = 0.085 + releaseMix * 0.14;
    const forwardBias = 0.03 * (1 - releaseMix);

    // Left hand cups the cat's outer (+Z/side) flank; right hand cups inner (-Z/front) flank safely in front of Geetha
    const sideA: Point3 = {
      x: catWorldPos.x + flankX * handSpread - Math.sin(catYaw) * forwardBias,
      y: catWorldPos.y + handLiftY,
      z: catWorldPos.z + flankZ * handSpread - Math.cos(catYaw) * forwardBias,
    };
    const sideB: Point3 = {
      x: catWorldPos.x - flankX * handSpread - Math.sin(catYaw) * forwardBias,
      y: catWorldPos.y + handLiftY,
      z: catWorldPos.z - flankZ * handSpread - Math.cos(catYaw) * forwardBias,
    };

    // Assign outer (+Z) target to Geetha's left hand and inner (-Z) target to right hand so arms NEVER cross
    const leftWorld = sideA.z >= sideB.z ? sideA : sideB;
    const rightWorld = sideA.z >= sideB.z ? sideB : sideA;

    const relaxLeftLocal: Point3 = { x: -0.20, y: 0.12, z: -0.22 };
    const relaxRightLocal: Point3 = { x: 0.18, y: 0.12, z: -0.24 };

    poleL = { x: -0.52, y: -0.42, z: 0.56 };
    poleR = { x: 0.48, y: -0.42, z: 0.52 };

    const cupLeftLocal = worldToLocalWithPose(leftWorld, personWorldPos, personYaw);
    const cupRightLocal = worldToLocalWithPose(rightWorld, personWorldPos, personYaw);
    leftHandTarget = lerpPoint(cupLeftLocal, relaxLeftLocal, releaseMix * 0.72);
    rightHandTarget = lerpPoint(cupRightLocal, relaxRightLocal, releaseMix * 0.72);

    leftFingers = releaseMix > 0 ? lerpFingers(fingersSupport, fingersRelax, releaseMix) : lerpFingers(fingersRelax, fingersSupport, grabMix);
    rightFingers = releaseMix > 0 ? lerpFingers(fingersSupport, fingersRelax, releaseMix) : lerpFingers(fingersRelax, fingersSupport, grabMix);
    leftWristPitch = lerp(-0.24, -0.08, releaseMix);
    rightWristPitch = lerp(-0.24, -0.08, releaseMix);
    leftWristRoll = lerp(0.32, 0.08, releaseMix);
    rightWristRoll = lerp(-0.32, -0.08, releaseMix);
    musicEnjoyment = 0.2;
  } else if (phase === 'stand_up') {
    phaseProgress = clamp(
      (nextElapsed - INTRO_T_STAND_START) / (INTRO_T_WALK_START - INTRO_T_STAND_START),
      0,
      1
    );
    controllingCat = false;
    catWorldPos = { ...INTRO_CAT_CUSHION_POS };
    catYaw = INTRO_CAT_CUSHION_YAW;
    catPetAmount = 0;

    const rise = smootherstep(phaseProgress);
    const leanForward = -Math.sin(phaseProgress * Math.PI) * 0.28;
    const firstPt = INTRO_WALK_WAYPOINTS[0];
    personWorldPos = {
      x: lerp(INTRO_WINDOW_SEAT_PERSON_POS.x, firstPt.x, rise),
      y: lerp(INTRO_WINDOW_SEAT_PERSON_POS.y, INTRO_STANDING_FLOOR_Y + floorElevationAt(firstPt.x, firstPt.z), rise),
      z: lerp(INTRO_WINDOW_SEAT_PERSON_POS.z, firstPt.z, rise),
    };
    personYaw = lerpAngle(INTRO_WINDOW_SEAT_YAW, 1.48, rise);
    torsoPitch = leanForward;
    torsoYaw = lerp(0.38, 0, rise);
    headPitch = lerp(-0.08, 0.0, rise);
    headYaw = lerp(0.20, 0, rise);
    smileBoost = 0.25;

    leftLeg = {
      hipPitch: lerp(sofaLegL.hipPitch, 0.05, rise),
      kneeBend: lerp(sofaLegL.kneeBend, 0.08, rise),
      anklePitch: lerp(sofaLegL.anklePitch, -0.03, rise),
    };
    rightLeg = {
      hipPitch: lerp(sofaLegR.hipPitch, 0.05, rise),
      kneeBend: lerp(sofaLegR.kneeBend, 0.08, rise),
      anklePitch: lerp(sofaLegR.anklePitch, -0.03, rise),
    };

    const standArmL: Point3 = { x: -0.23, y: -0.21, z: -0.02 };
    const standArmR: Point3 = { x: 0.23, y: -0.21, z: -0.02 };
    poleL = { x: -0.18, y: -0.62, z: 0.86 };
    poleR = { x: 0.18, y: -0.62, z: 0.86 };
    leftHandTarget = lerpPoint({ x: -0.20, y: 0.12, z: -0.22 }, standArmL, rise);
    rightHandTarget = lerpPoint({ x: 0.18, y: 0.12, z: -0.24 }, standArmR, rise);
    leftFingers = fingersRelax;
    rightFingers = fingersRelax;
    leftWristPitch = -0.05;
    rightWristPitch = -0.05;
    musicEnjoyment = 0.15;
  } else if (phase === 'walk_to_chair') {
    phaseProgress = clamp(
      (nextElapsed - INTRO_T_WALK_START) / (INTRO_T_SIT_START - INTRO_T_WALK_START),
      0,
      1
    );
    controllingCat = false;
    catWorldPos = { ...INTRO_CAT_CUSHION_POS };
    catYaw = INTRO_CAT_CUSHION_YAW;
    catPetAmount = 0;

    const pathT = smootherstep(phaseProgress);
    const wp = sampleWalkPath(pathT);
    nextWalkDist = wp.dist;

    const strideLen = 0.62;
    const strideEnv = Math.sin(phaseProgress * Math.PI);
    const envSmooth = Math.min(1, strideEnv * 2.2);
    const gait = (wp.dist / strideLen) * Math.PI * 2;
    const bob = Math.abs(Math.sin(gait)) * 0.022 * envSmooth;
    const baseFloor = floorElevationAt(wp.x, wp.z);

    personWorldPos = {
      x: wp.x,
      y: INTRO_STANDING_FLOOR_Y + baseFloor + bob,
      z: wp.z,
    };
    personYaw = wp.yaw;

    const swingL = Math.sin(gait) * envSmooth;
    const swingR = -swingL;

    leftLeg = {
      hipPitch: swingL * 0.42 + 0.04,
      kneeBend: Math.max(0, swingL) * 0.52 + 0.05,
      anklePitch: -swingL * 0.14,
    };
    rightLeg = {
      hipPitch: swingR * 0.42 + 0.04,
      kneeBend: Math.max(0, swingR) * 0.52 + 0.05,
      anklePitch: -swingR * 0.14,
    };

    torsoPitch = -0.055;
    torsoYaw = -swingL * 0.12;
    torsoRoll = swingL * 0.024;
    headPitch = -0.02;
    headYaw = -torsoYaw * 0.5;
    smileBoost = 0.22;

    poleL = { x: -0.16, y: -0.64, z: 0.88 };
    poleR = { x: 0.16, y: -0.64, z: 0.88 };
    leftHandTarget = {
      x: -0.23,
      y: -0.205 + Math.abs(swingR) * 0.025,
      z: -0.02 - swingR * 0.18,
    };
    rightHandTarget = {
      x: 0.23,
      y: -0.205 + Math.abs(swingL) * 0.025,
      z: -0.02 - swingL * 0.18,
    };
    leftFingers = fingersWalk;
    rightFingers = fingersWalk;
    leftWristPitch = -1.25;
    rightWristPitch = -1.25;
    leftWristRoll = -0.2;
    rightWristRoll = 0.2;
    musicEnjoyment = 0.1;
  } else if (phase === 'turn_and_sit') {
    phaseProgress = clamp(
      (nextElapsed - INTRO_T_SIT_START) / (INTRO_T_COMPLETE - INTRO_T_SIT_START),
      0,
      1
    );
    controllingCat = false;
    catWorldPos = { ...INTRO_CAT_CUSHION_POS };
    catYaw = INTRO_CAT_CUSHION_YAW;
    catPetAmount = 0;

    const sitEase = smootherstep(phaseProgress);
    const turnEase = smootherstep(clamp(phaseProgress / 0.52, 0, 1));
    const lowerEase = smootherstep(clamp((phaseProgress - 0.22) / 0.58, 0, 1));
    const handsEase = smootherstep(clamp((phaseProgress - 0.58) / 0.42, 0, 1));
    const endWalk = INTRO_WALK_WAYPOINTS[INTRO_WALK_WAYPOINTS.length - 1];

    personWorldPos = {
      x: lerp(endWalk.x, INTRO_CHAIR_SEATED_POS.x, sitEase),
      y: lerp(INTRO_STANDING_FLOOR_Y + floorElevationAt(endWalk.x, endWalk.z), INTRO_CHAIR_SEATED_POS.y, lowerEase),
      z: lerp(endWalk.z, INTRO_CHAIR_SEATED_POS.z, sitEase),
    };
    personYaw = lerpAngle(1.18, 0, turnEase);

    torsoPitch = -Math.sin(lowerEase * Math.PI) * 0.22;
    torsoYaw = 0;
    torsoRoll = 0;
    headPitch = lerp(-0.02, -0.03, handsEase);
    headYaw = 0;
    smileBoost = lerp(0.22, 0.08, sitEase);

    leftLeg = {
      hipPitch: lerp(0.04, chairLeg.hipPitch, lowerEase),
      kneeBend: lerp(0.08, chairLeg.kneeBend, lowerEase),
      anklePitch: lerp(-0.02, 0, lowerEase),
    };
    rightLeg = {
      hipPitch: lerp(0.04, chairLeg.hipPitch, lowerEase),
      kneeBend: lerp(0.08, chairLeg.kneeBend, lowerEase),
      anklePitch: lerp(-0.02, 0, lowerEase),
    };

    const standArmL: Point3 = { x: -0.23, y: -0.21, z: -0.03 };
    const standArmR: Point3 = { x: 0.23, y: -0.21, z: -0.03 };
    poleL = {
      x: lerp(-0.18, -0.82, handsEase),
      y: lerp(-0.62, -0.45, handsEase),
      z: lerp(0.86, 0.28, handsEase),
    };
    poleR = {
      x: lerp(0.18, 0.82, handsEase),
      y: lerp(-0.62, -0.45, handsEase),
      z: lerp(0.86, 0.28, handsEase),
    };
    leftHandTarget = lerpPoint(standArmL, KEYBOARD_HAND_LEFT_LOCAL, handsEase);
    rightHandTarget = lerpPoint(standArmR, KEYBOARD_HAND_RIGHT_LOCAL, handsEase);
    leftFingers = lerpFingers(fingersRelax, fingersType, handsEase);
    rightFingers = lerpFingers(fingersRelax, fingersType, handsEase);
    leftWristPitch = lerp(-1.25, -0.06, handsEase);
    rightWristPitch = lerp(-1.25, -0.06, handsEase);
    leftWristRoll = lerp(-0.2, 0.06, handsEase);
    rightWristRoll = lerp(0.2, -0.06, handsEase);
    musicEnjoyment = 0;
  } else {
    phaseProgress = 1;
    controllingCat = false;
    personWorldPos = { ...INTRO_CHAIR_SEATED_POS };
    personYaw = 0;
    torsoPitch = 0;
    torsoYaw = 0;
    torsoRoll = 0;
    headPitch = 0.03;
    headYaw = 0;
    smileBoost = 0.08;
    leftLeg = chairLeg;
    rightLeg = chairLeg;
    leftHandTarget = { ...KEYBOARD_HAND_LEFT_LOCAL };
    rightHandTarget = { ...KEYBOARD_HAND_RIGHT_LOCAL };
    leftFingers = fingersType;
    rightFingers = fingersType;
    leftWristPitch = -0.06;
    rightWristPitch = -0.06;
    leftWristRoll = 0.06;
    rightWristRoll = -0.06;
    catWorldPos = { ...INTRO_CAT_CUSHION_POS };
    catYaw = INTRO_CAT_CUSHION_YAW;
    catPetAmount = 0;
    musicEnjoyment = 0;
  }

  return {
    state: {
      phase,
      elapsed: nextElapsed,
      totalWalkDist: nextWalkDist,
      hasCompleted,
    },
    pose: {
      phase,
      active: !hasCompleted,
      controllingCat,
      phaseProgress,
      personWorldPos,
      personYaw,
      torsoPitch,
      torsoYaw,
      torsoRoll,
      breathY,
      headPitch,
      headYaw,
      headRoll,
      blinkAmount,
      smileBoost,
      leftLeg,
      rightLeg,
      leftHandTarget,
      rightHandTarget,
      leftElbowPole: poleL,
      rightElbowPole: poleR,
      leftWristPitch,
      leftWristRoll,
      rightWristPitch,
      rightWristRoll,
      leftFingers,
      rightFingers,
      catWorldPos,
      catYaw,
      catPetAmount,
      catSlowBlinkAmount,
      catHeldAmount,
      musicEnjoyment,
    },
  };
}
