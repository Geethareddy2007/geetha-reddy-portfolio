/**
 * Pure decoupled state machine, irregular natural timing, blinking, typing bursts,
 * stretching, cat-petting reach/stroke kinematics, and analytic 2-bone arm IK solver
 * for the seated character (Geetha) in the GIGI 3D room.
 *
 * Zero Three.js or DOM imports so every invariant is unit-testable via `node:test`.
 */

import type { CatSpotId, Point3 } from './catBehaviorLogic.ts';

export type PersonPhase =
  | 'idle'
  | 'typing'
  | 'break'
  | 'focus_lean'
  | 'head_tilt_read'
  | 'chin_rest'
  | 'adjust_headphones'
  | 'stretching'
  | 'looking_at_cat'
  | 'petting'
  | 'cat_interrupt'
  | 'cat_curious_mouse';

export const PERSON_BASE_SCALE = 1.61;
export const PERSON_WORLD_POS: Point3 = { x: -1.28, y: 0.762, z: -0.14 };
export const PERSON_HEAD_WORLD_APPROX: Point3 = { x: -1.28, y: 1.857, z: -0.188 };

// Safe keyboard-edge offset from Desk Spot 0 (-0.38, 1.108, -0.84) toward Geetha's right hand
// Keeps cat center at x = -0.68 and nose tip well clear of keyboard edge (x = -1.06) and monitor (z = -1.46)
export const CAT_INTERRUPT_OFFSET_X = -0.30;
export const CAT_INTERRUPT_OFFSET_Z = -0.10;
export const CAT_INTERRUPT_YAW_OFFSET = -1.13; // turns restYaw (-0.42) -> -1.55 facing Geetha's right hand

// Desk Spot 0 -> Mouse-curiosity Bezier curve safely curving around the coffee mug (-0.42, -0.94)
export const CAT_SPOT0_WORLD = { x: -0.38, z: -0.84, restYaw: -0.42 };
export const MOUSE_WORLD_POS = { x: -0.72, y: 1.12, z: -1.04 };
export const MOUSE_CURIOSITY_CTRL = { x: -0.06, z: -0.98 };
export const MOUSE_CURIOSITY_END = { x: -0.46, z: -1.34 };
export const MOUSE_CURIOSITY_TARGET_YAW = Math.atan2(
  MOUSE_WORLD_POS.x - MOUSE_CURIOSITY_END.x,
  MOUSE_WORLD_POS.z - MOUSE_CURIOSITY_END.z
); // ~ -0.714 rad facing straight toward the pink wireless mouse

// Outer ear-cup rim touch targets inside headGroup local space (headGroup sits at (0, 0.63, -0.03) in torsoPivot)
// cupShell outer anodized face sits at x = side * 0.214; palm inner surface sits at local y = -0.020 -> center at side * 0.236
export const HEAD_PIVOT_TORSO_LOCAL: Point3 = { x: 0, y: 0.63, z: -0.03 };
export const RIGHT_EAR_CUP_HEAD_LOCAL: Point3 = { x: 0.236, y: -0.022, z: 0.008 };
export const LEFT_EAR_CUP_HEAD_LOCAL: Point3 = { x: -0.236, y: -0.022, z: 0.008 };

// Upright personGroup-local convenience constants for reachability checks and tests
export const RIGHT_EAR_CUP_LOCAL: Point3 = { x: 0.236, y: 0.658, z: -0.022 };
export const LEFT_EAR_CUP_LOCAL: Point3 = { x: -0.236, y: 0.658, z: -0.022 };

// Soft chin/right-cheek rest target (personGroup local space)
export const CHIN_REST_RIGHT_LOCAL: Point3 = { x: 0.125, y: 0.514, z: -0.162 };

// Shoulder pivots inside personGroup local space (anchored relative to torsoPivot at y=0.05)
export const TORSO_PIVOT_LOCAL_Y = 0.05;
export const SHOULDER_LEFT_TORSO: Point3 = { x: -0.205, y: 0.32, z: -0.01 };
export const SHOULDER_RIGHT_TORSO: Point3 = { x: 0.205, y: 0.32, z: -0.01 };

// Anatomical arm lengths in personGroup local space (matching existing sleeve + forearm geometry)
export const UPPER_ARM_LEN = 0.22;
export const FOREARM_LEN = 0.39;
export const MAX_ARM_REACH_LOCAL = UPPER_ARM_LEN + FOREARM_LEN - 0.02; // 0.59 safe non-hyperextended reach

// Default resting/typing hand targets in personGroup local space (aligned right over the pink keyboard)
export const KEYBOARD_HAND_LEFT_LOCAL: Point3 = { x: -0.128, y: 0.253, z: -0.562 };
export const KEYBOARD_HAND_RIGHT_LOCAL: Point3 = { x: 0.128, y: 0.253, z: -0.562 };

// Natural hand pole directions (outward & slightly downward elbow hang)
export const ELBOW_POLE_LEFT: Point3 = { x: -0.82, y: -0.45, z: 0.28 };
export const ELBOW_POLE_RIGHT: Point3 = { x: 0.82, y: -0.45, z: 0.28 };

// Deterministic PRNG so intervals vary organically without Math.random unpredictability in tests
function nextRand(seed: number): { value: number; seed: number } {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { value: next / 4294967296, seed: next };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function worldToPersonLocal(world: Point3): Point3 {
  return {
    x: (world.x - PERSON_WORLD_POS.x) / PERSON_BASE_SCALE,
    y: (world.y - PERSON_WORLD_POS.y) / PERSON_BASE_SCALE,
    z: (world.z - PERSON_WORLD_POS.z) / PERSON_BASE_SCALE,
  };
}

export function distance3(a: Point3, b: Point3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export interface ArmIKResult {
  elbow: Point3;
  hand: Point3;
  clamped: boolean;
}

/**
 * Analytic 2-bone Inverse Kinematics solver in 3D.
 * Computes anatomically valid elbow position given shoulder, target, pole hint, and segment lengths.
 */
export function solveTwoBoneArmIK(
  shoulder: Point3,
  target: Point3,
  poleHint: Point3,
  len1 = UPPER_ARM_LEN,
  len2 = FOREARM_LEN
): ArmIKResult {
  const dx = target.x - shoulder.x;
  const dy = target.y - shoulder.y;
  const dz = target.z - shoulder.z;
  const rawDist = Math.hypot(dx, dy, dz);
  const minDist = Math.abs(len1 - len2) + 0.04;
  const maxDist = len1 + len2 - 0.015;

  const dist = clamp(rawDist, minDist, maxDist);
  const clamped = rawDist > maxDist + 1e-4 || rawDist < minDist - 1e-4;

  // Unit vector from shoulder toward target
  const invRaw = rawDist > 1e-6 ? 1 / rawDist : 1;
  const dirX = rawDist > 1e-6 ? dx * invRaw : 0;
  const dirY = rawDist > 1e-6 ? dy * invRaw : -1;
  const dirZ = rawDist > 1e-6 ? dz * invRaw : 0;

  // Law of cosines: distance along shoulder->target to elbow projection
  const cosAngle = clamp((len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist), -1, 1);
  const along = len1 * cosAngle;
  const bendRadius = Math.sqrt(Math.max(0, len1 * len1 - along * along));

  // Project poleHint perpendicular to dir
  const dot = poleHint.x * dirX + poleHint.y * dirY + poleHint.z * dirZ;
  let px = poleHint.x - dot * dirX;
  let py = poleHint.y - dot * dirY;
  let pz = poleHint.z - dot * dirZ;
  const pLen = Math.hypot(px, py, pz);
  if (pLen > 1e-5) {
    px /= pLen;
    py /= pLen;
    pz /= pLen;
  } else {
    px = 0;
    py = -1;
    pz = 0;
  }

  return {
    elbow: {
      x: shoulder.x + dirX * along + px * bendRadius,
      y: shoulder.y + dirY * along + py * bendRadius,
      z: shoulder.z + dirZ * along + pz * bendRadius,
    },
    hand: {
      x: shoulder.x + dirX * dist,
      y: shoulder.y + dirY * dist,
      z: shoulder.z + dirZ * dist,
    },
    clamped,
  };
}

export interface CatContextForPerson {
  spot: CatSpotId;
  phase: string;
  /** World-space point resting directly on top of the cat's head */
  headWorldPos: Point3;
  /** World-space point resting directly on top of the cat's upper back */
  backWorldPos: Point3;
}

/**
 * Returns whether the cat is calmly resting and anatomically within Geetha's comfortable right-arm reach.
 */
export function evaluateCatPetReach(cat: CatContextForPerson): {
  reachable: boolean;
  shoulderLocal: Point3;
  distLocal: number;
  targetHeadLocal: Point3;
  targetBackLocal: Point3;
} {
  const shoulderLocal: Point3 = {
    x: SHOULDER_RIGHT_TORSO.x,
    y: SHOULDER_RIGHT_TORSO.y + TORSO_PIVOT_LOCAL_Y,
    z: SHOULDER_RIGHT_TORSO.z,
  };
  const targetHeadLocal = worldToPersonLocal(cat.headWorldPos);
  const targetBackLocal = worldToPersonLocal(cat.backWorldPos);
  const distHead = distance3(shoulderLocal, targetHeadLocal);
  const distBack = distance3(shoulderLocal, targetBackLocal);
  const distLocal = Math.min(distHead, distBack);

  const calmPhase =
    cat.phase === 'sleeping' ||
    cat.phase === 'sleeping_stretch' ||
    cat.phase === 'idle' ||
    cat.phase === 'happy';

  // Only allow natural petting on genuinely reachable spots (lap #4 or desk-right #0)
  const reachableSpot = cat.spot === 4 || cat.spot === 0;
  const reachable = calmPhase && reachableSpot && distLocal <= MAX_ARM_REACH_LOCAL;

  return { reachable, shoulderLocal, distLocal, targetHeadLocal, targetBackLocal };
}

export interface CatInterruptOffset {
  x: number;
  y: number;
  z: number;
  yawOffset: number;
  walkAmount: number;
  nudgeAmount: number;
  // Mouse curiosity fields (zero during normal keyboard interrupt)
  sniffAmount: number;
  headTiltAmount: number;
  pawTapAmount: number;
  watchAmount: number;
  mode: 'none' | 'keyboard_interrupt' | 'mouse_curiosity';
  active: boolean;
}

export function shortestAngleDelta(from: number, to: number): number {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Evaluates a point and heading along the mug-avoiding quadratic Bezier path from
 * Desk Spot 0 to the mouse-investigation stance overlooking the wireless mouse.
 */
export function evaluateMouseCuriosityPath(t: number): {
  x: number;
  z: number;
  yawOffset: number;
} {
  const s = clamp(t, 0, 1);
  const omt = 1 - s;
  const x =
    omt * omt * CAT_SPOT0_WORLD.x +
    2 * omt * s * MOUSE_CURIOSITY_CTRL.x +
    s * s * MOUSE_CURIOSITY_END.x;
  const z =
    omt * omt * CAT_SPOT0_WORLD.z +
    2 * omt * s * MOUSE_CURIOSITY_CTRL.z +
    s * s * MOUSE_CURIOSITY_END.z;

  // Tangent vector along curve so cat faces the direction it walks, blending smoothly to aim at the mouse at s -> 1
  const tx =
    2 * omt * (MOUSE_CURIOSITY_CTRL.x - CAT_SPOT0_WORLD.x) +
    2 * s * (MOUSE_CURIOSITY_END.x - MOUSE_CURIOSITY_CTRL.x);
  const tz =
    2 * omt * (MOUSE_CURIOSITY_CTRL.z - CAT_SPOT0_WORLD.z) +
    2 * s * (MOUSE_CURIOSITY_END.z - MOUSE_CURIOSITY_CTRL.z);
  const pathYaw = Math.atan2(tx, tz);
  const blendToTarget = smoothstep(0.62, 1.0, s);
  const desiredYaw = pathYaw + shortestAngleDelta(pathYaw, MOUSE_CURIOSITY_TARGET_YAW) * blendToTarget;
  const yawOffset =
    shortestAngleDelta(CAT_SPOT0_WORLD.restYaw, desiredYaw) * smoothstep(0.0, 0.22, s);

  return {
    x: x - CAT_SPOT0_WORLD.x,
    z: z - CAT_SPOT0_WORLD.z,
    yawOffset,
  };
}

export interface PersonState {
  phase: PersonPhase;
  phaseElapsed: number;
  phaseDuration: number;
  rngSeed: number;
  workSecondsSinceStretch: number;
  secondsSinceLastPet: number;
  secondsSinceLastBreak: number;
  secondsSinceLastLook: number;
  secondsSinceLastInterrupt: number;
  secondsSinceLastMouseCuriosity: number;
  secondsSinceLastHeadphoneAdjust: number;
  secondsSinceLastChinRest: number;
  secondsSinceLastFocusLean: number;
  secondsSinceLastHeadTilt: number;
  lastPersonalityAction: PersonPhase | null;
  headTiltSign: -1 | 1;
  headphoneAdjustSide: -1 | 1; // 1 = right ear cup (more frequent), -1 = left ear cup (occasional)
  nextHeadphoneAdjustCooldown: number; // randomized irregular cooldown between adjustments
  // Staggered synchronized stretch trigger (fires once when delay reaches <= 0)
  pendingCatStretchDelay: number | null;
  // Irregular natural blinking
  nextBlinkIn: number;
  blinkElapsed: number;
  isBlinking: boolean;
  // Typing micro-burst rhythm
  typingBurstActive: boolean;
  typingBurstTimer: number;
  // Smoothed current pose outputs for seamless phase transitions
  smoothTorsoPitch: number;
  smoothTorsoRoll: number;
  smoothTorsoYaw: number;
  smoothShoulderLift: number;
  smoothShoulderRollL: number;
  smoothShoulderRollR: number;
  smoothHeadPitch: number;
  smoothHeadYaw: number;
  smoothHeadRoll: number;
  smoothSmileBoost: number;
  smoothHeadphoneAdjust: number;
  smoothLeftHand: Point3;
  smoothRightHand: Point3;
  smoothLeftWristPitch: number;
  smoothRightWristPitch: number;
  smoothLeftWristRoll: number;
  smoothRightWristRoll: number;
  smoothPetContact: number;
  smoothLookAtCat: number;
  smoothCatSlowBlink: number;
  smoothInterruptProgress: number; // 0 = at Spot 0, 1 = beside right edge of keyboard
  smoothInterruptWalk: number;
  smoothInterruptNudge: number;
  smoothMouseProgress: number; // 0 = at Spot 0, 1 = overlooking mouse
  smoothMouseWalk: number;
  smoothMouseSniff: number;
  smoothMouseTilt: number;
  smoothMousePawTap: number;
  smoothMouseWatch: number;
  petStrokesDone: number;
  totalPetsInitiated: number;
  totalStretches: number;
  totalBreaks: number;
  totalMutualLooks: number;
  totalInterrupts: number;
  totalMouseCuriosities: number;
  totalHeadphoneAdjusts: number;
  totalHeadphoneAdjustsLeft: number;
  totalHeadphoneAdjustsRight: number;
  totalChinRests: number;
  totalFocusLeans: number;
  totalHeadTilts: number;
}

export interface PersonPose {
  phase: PersonPhase;
  // Torso (hips pivot)
  torsoPitch: number;
  torsoRoll: number;
  torsoYaw: number;
  breathY: number;
  shoulderLift: number;
  shoulderRollL: number;
  shoulderRollR: number;
  // Head & Face
  headPitch: number;
  headYaw: number;
  headRoll: number;
  blinkAmount: number; // 0 = open, 1 = closed
  eyeOffsetX: number; // subtle horizontal saccade
  eyeOffsetY: number; // subtle vertical saccade
  browLift: number; // tiny positive lift when happy/petting/stretching
  smileBoost: number; // subtle warm smile intensification (0..1)
  headphoneAdjustAmount: number; // 0..1 gentle AirPods Max ear-cup settle
  headphoneAdjustSide: -1 | 1; // active ear cup being gently adjusted (1 = right, -1 = left)
  // Arms & Hands in personGroup local space
  leftHandTarget: Point3;
  rightHandTarget: Point3;
  leftElbowPole: Point3;
  rightElbowPole: Point3;
  leftWristPitch: number;
  rightWristPitch: number;
  leftWristRoll: number;
  rightWristRoll: number;
  // Individual finger flexion [thumb, index, middle, ring, pinky] in radians (0 = relaxed straight, + = curled down)
  leftFingers: [number, number, number, number, number];
  rightFingers: [number, number, number, number, number];
  // Synchronized cat-petting feedback (0..1)
  pettingContact: boolean;
  pettingAmount: number;
  // Coordinated roommate behaviors
  lookingAtCatAmount: number; // 0..1 mutual gaze intensity
  catSlowBlinkAmount: number; // 0..1 gentle slow affectionate cat blink
  requestCatStretch: boolean; // one-shot trigger for loosely synchronized stretching
  interruptOffset: CatInterruptOffset;
}

const NEUTRAL_INTERRUPT_OFFSET: CatInterruptOffset = {
  x: 0,
  y: 0,
  z: 0,
  yawOffset: 0,
  walkAmount: 0,
  nudgeAmount: 0,
  sniffAmount: 0,
  headTiltAmount: 0,
  pawTapAmount: 0,
  watchAmount: 0,
  mode: 'none',
  active: false,
};

function isCalmCatPhase(phase: string): boolean {
  return (
    phase === 'sleeping' ||
    phase === 'sleeping_stretch' ||
    phase === 'idle' ||
    phase === 'happy'
  );
}

function isLookableCatSpot(spot: CatSpotId): boolean {
  // All desk, CPU, lap, and window spots lie in Geetha's comfortable natural field of view
  return spot === 0 || spot === 1 || spot === 3 || spot === 4 || spot === 5;
}

export function createInitialPersonState(seed = 202607): PersonState {
  return {
    phase: 'idle',
    phaseElapsed: 0,
    phaseDuration: 4.5,
    rngSeed: seed,
    workSecondsSinceStretch: 0,
    secondsSinceLastPet: 14, // allow gentle discovery soon if cat happens to be in lap/desk-right
    secondsSinceLastBreak: 14,
    secondsSinceLastLook: 10,
    secondsSinceLastInterrupt: 24,
    secondsSinceLastMouseCuriosity: 28,
    secondsSinceLastHeadphoneAdjust: 18,
    secondsSinceLastChinRest: 20,
    secondsSinceLastFocusLean: 12,
    secondsSinceLastHeadTilt: 12,
    lastPersonalityAction: null,
    headTiltSign: 1,
    headphoneAdjustSide: 1,
    nextHeadphoneAdjustCooldown: 30,
    pendingCatStretchDelay: null,
    nextBlinkIn: 2.8,
    blinkElapsed: 0,
    isBlinking: false,
    typingBurstActive: false,
    typingBurstTimer: 1.4,
    smoothTorsoPitch: 0,
    smoothTorsoRoll: 0,
    smoothTorsoYaw: 0,
    smoothShoulderLift: 0,
    smoothShoulderRollL: 0,
    smoothShoulderRollR: 0,
    smoothHeadPitch: 0.03,
    smoothHeadYaw: 0,
    smoothHeadRoll: 0,
    smoothSmileBoost: 0,
    smoothHeadphoneAdjust: 0,
    smoothLeftHand: { ...KEYBOARD_HAND_LEFT_LOCAL },
    smoothRightHand: { ...KEYBOARD_HAND_RIGHT_LOCAL },
    smoothLeftWristPitch: 0,
    smoothRightWristPitch: 0,
    smoothLeftWristRoll: 0,
    smoothRightWristRoll: 0,
    smoothPetContact: 0,
    smoothLookAtCat: 0,
    smoothCatSlowBlink: 0,
    smoothInterruptProgress: 0,
    smoothInterruptWalk: 0,
    smoothInterruptNudge: 0,
    smoothMouseProgress: 0,
    smoothMouseWalk: 0,
    smoothMouseSniff: 0,
    smoothMouseTilt: 0,
    smoothMousePawTap: 0,
    smoothMouseWatch: 0,
    petStrokesDone: 0,
    totalPetsInitiated: 0,
    totalStretches: 0,
    totalBreaks: 0,
    totalMutualLooks: 0,
    totalInterrupts: 0,
    totalMouseCuriosities: 0,
    totalHeadphoneAdjusts: 0,
    totalHeadphoneAdjustsLeft: 0,
    totalHeadphoneAdjustsRight: 0,
    totalChinRests: 0,
    totalFocusLeans: 0,
    totalHeadTilts: 0,
  };
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function dampPoint(current: Point3, target: Point3, lambda: number, dt: number): Point3 {
  const k = 1 - Math.exp(-lambda * dt);
  return {
    x: current.x + (target.x - current.x) * k,
    y: current.y + (target.y - current.y) * k,
    z: current.z + (target.z - current.z) * k,
  };
}

function computeLookAnglesToCat(catHeadWorld: Point3): { yaw: number; pitch: number } {
  const dx = catHeadWorld.x - PERSON_HEAD_WORLD_APPROX.x;
  const dy = catHeadWorld.y - PERSON_HEAD_WORLD_APPROX.y;
  const dz = catHeadWorld.z - PERSON_HEAD_WORLD_APPROX.z;
  const horizDist = Math.max(0.18, Math.hypot(dx, dz));
  // Person faces -Z; rotating (0,0,-1) by +yaw gives (-sin(yaw), 0, -cos(yaw))
  const rawYaw = Math.atan2(-dx, -dz);
  // Positive headPitch tilts face downward (-Y)
  const rawPitch = Math.atan2(-dy, horizDist);
  return {
    yaw: clamp(rawYaw, -0.68, 0.68),
    pitch: clamp(rawPitch, -0.22, 0.34),
  };
}

/**
 * Rotates a point by Three.js default Euler XYZ order: Rx(pitch) * Ry(yaw) * Rz(roll).
 * Matches `headGroup.rotation.set(headPitch, headYaw, headRoll)` so the adjusting hand
 * tracks the actual rotated AirPods Max ear cup smoothly with zero clipping or gap.
 */
export function computeEarCupHandTarget(
  side: -1 | 1,
  headPitch: number,
  headYaw: number,
  headRoll: number,
  torsoY = TORSO_PIVOT_LOCAL_Y,
  nudgeY = 0,
  nudgeInward = 0
): Point3 {
  const base = side > 0 ? RIGHT_EAR_CUP_HEAD_LOCAL : LEFT_EAR_CUP_HEAD_LOCAL;
  const lx = base.x - side * nudgeInward;
  const ly = base.y + nudgeY;
  const lz = base.z;

  // Step 1: Rz(headRoll)
  const cz = Math.cos(headRoll);
  const sz = Math.sin(headRoll);
  const x1 = lx * cz - ly * sz;
  const y1 = lx * sz + ly * cz;
  const z1 = lz;

  // Step 2: Ry(headYaw)
  const cy = Math.cos(headYaw);
  const sy = Math.sin(headYaw);
  const x2 = x1 * cy + z1 * sy;
  const y2 = y1;
  const z2 = -x1 * sy + z1 * cy;

  // Step 3: Rx(headPitch)
  const cx = Math.cos(headPitch);
  const sx = Math.sin(headPitch);
  const x3 = x2;
  const y3 = y2 * cx - z2 * sx;
  const z3 = y2 * sx + z2 * cx;

  return {
    x: HEAD_PIVOT_TORSO_LOCAL.x + x3,
    y: torsoY + HEAD_PIVOT_TORSO_LOCAL.y + y3,
    z: HEAD_PIVOT_TORSO_LOCAL.z + z3,
  };
}

export function stepPersonBehavior(
  prev: PersonState,
  rawDt: number,
  worldElapsed: number,
  cat: CatContextForPerson,
  reducedMotion = false
): { state: PersonState; pose: PersonPose } {
  const dt = Math.max(0, Math.min(0.1, rawDt));
  const state: PersonState = {
    ...prev,
    smoothLeftHand: { ...prev.smoothLeftHand },
    smoothRightHand: { ...prev.smoothRightHand },
  };

  if (reducedMotion) {
    return {
      state: { ...state, phase: 'idle', pendingCatStretchDelay: null },
      pose: {
        phase: 'idle',
        torsoPitch: 0,
        torsoRoll: 0,
        torsoYaw: 0,
        breathY: 0,
        shoulderLift: 0,
        shoulderRollL: 0,
        shoulderRollR: 0,
        headPitch: 0.03,
        headYaw: 0,
        headRoll: 0,
        blinkAmount: 0,
        eyeOffsetX: 0,
        eyeOffsetY: 0,
        browLift: 0,
        smileBoost: 0,
        headphoneAdjustAmount: 0,
        headphoneAdjustSide: 1,
        leftHandTarget: { ...KEYBOARD_HAND_LEFT_LOCAL },
        rightHandTarget: { ...KEYBOARD_HAND_RIGHT_LOCAL },
        leftElbowPole: { ...ELBOW_POLE_LEFT },
        rightElbowPole: { ...ELBOW_POLE_RIGHT },
        leftWristPitch: 0,
        rightWristPitch: 0,
        leftWristRoll: 0,
        rightWristRoll: 0,
        leftFingers: [0.18, 0.25, 0.28, 0.25, 0.2],
        rightFingers: [0.18, 0.25, 0.28, 0.25, 0.2],
        pettingContact: false,
        pettingAmount: 0,
        lookingAtCatAmount: 0,
        catSlowBlinkAmount: 0,
        requestCatStretch: false,
        interruptOffset: { ...NEUTRAL_INTERRUPT_OFFSET },
      },
    };
  }

  const rand = (): number => {
    const r = nextRand(state.rngSeed);
    state.rngSeed = r.seed;
    return r.value;
  };

  // --- Irregular natural blinking (2.2s–6.4s intervals, rare double blink) ---
  let blinkAmount = 0;
  if (state.isBlinking) {
    state.blinkElapsed += dt;
    const blinkDur = 0.16;
    if (state.blinkElapsed >= blinkDur) {
      state.isBlinking = false;
      state.blinkElapsed = 0;
      const doubleRoll = rand();
      state.nextBlinkIn = doubleRoll < 0.16 ? 0.22 + rand() * 0.1 : 2.3 + rand() * 4.1;
    } else {
      const t = state.blinkElapsed / blinkDur;
      blinkAmount = Math.sin(t * Math.PI);
    }
  } else {
    state.nextBlinkIn -= dt;
    if (state.nextBlinkIn <= 0) {
      state.isBlinking = true;
      state.blinkElapsed = 0;
    }
  }

  state.phaseElapsed += dt;
  state.secondsSinceLastPet += dt;
  state.secondsSinceLastBreak += dt;
  state.secondsSinceLastLook += dt;
  state.secondsSinceLastInterrupt += dt;
  state.secondsSinceLastMouseCuriosity += dt;
  state.secondsSinceLastHeadphoneAdjust += dt;
  state.secondsSinceLastChinRest += dt;
  state.secondsSinceLastFocusLean += dt;
  state.secondsSinceLastHeadTilt += dt;
  if (
    state.phase === 'idle' ||
    state.phase === 'typing' ||
    state.phase === 'focus_lean' ||
    state.phase === 'head_tilt_read'
  ) {
    state.workSecondsSinceStretch += dt;
  }

  // One-shot loosely staggered synchronized cat stretch trigger
  let requestCatStretch = false;
  if (state.pendingCatStretchDelay !== null) {
    state.pendingCatStretchDelay -= dt;
    if (state.pendingCatStretchDelay <= 0) {
      state.pendingCatStretchDelay = null;
      if (state.phase === 'stretching' && (cat.phase === 'sleeping' || cat.phase === 'idle')) {
        requestCatStretch = true;
      }
    }
  }

  const reach = evaluateCatPetReach(cat);
  const catCalm = isCalmCatPhase(cat.phase);
  const canLookAtCat = catCalm && isLookableCatSpot(cat.spot);
  const canCatInterrupt =
    state.phase === 'typing' &&
    cat.spot === 0 &&
    catCalm &&
    state.secondsSinceLastInterrupt >= 48;
  const canMouseCuriosity =
    (state.phase === 'typing' || state.phase === 'idle') &&
    cat.spot === 0 &&
    catCalm &&
    state.secondsSinceLastMouseCuriosity >= 52;

  // --- Spontaneous, smooth, mutually exclusive phase transitions ---
  if (state.phase === 'petting') {
    if (!reach.reachable || state.phaseElapsed >= state.phaseDuration) {
      state.phase = 'idle';
      state.phaseElapsed = 0;
      state.phaseDuration = 3.2 + rand() * 3.8;
      state.secondsSinceLastPet = 0;
    }
  } else if (state.phase === 'cat_interrupt') {
    if (cat.spot !== 0 || !catCalm || state.phaseElapsed >= state.phaseDuration) {
      state.phase = state.phaseElapsed >= state.phaseDuration ? 'typing' : 'idle';
      state.phaseElapsed = 0;
      state.phaseDuration = 4.6 + rand() * 4.4;
      state.secondsSinceLastInterrupt = 0;
      state.secondsSinceLastPet = 0;
      state.typingBurstActive = state.phase === 'typing';
      state.typingBurstTimer = 1.4 + rand() * 2.0;
    }
  } else if (state.phase === 'cat_curious_mouse') {
    if (cat.spot !== 0 || !catCalm || state.phaseElapsed >= state.phaseDuration) {
      state.phase = state.phaseElapsed >= state.phaseDuration ? 'typing' : 'idle';
      state.phaseElapsed = 0;
      state.phaseDuration = 4.8 + rand() * 4.2;
      state.secondsSinceLastMouseCuriosity = 0;
      state.typingBurstActive = state.phase === 'typing';
      state.typingBurstTimer = 1.5 + rand() * 2.0;
    }
  } else if (state.phase === 'looking_at_cat') {
    if (!canLookAtCat || state.phaseElapsed >= state.phaseDuration) {
      state.phase = 'idle';
      state.phaseElapsed = 0;
      state.phaseDuration = 3.0 + rand() * 3.6;
      state.secondsSinceLastLook = 0;
    }
  } else if (state.phase === 'break') {
    if (state.phaseElapsed >= state.phaseDuration) {
      const resumeTyping = rand() < 0.65;
      state.phase = resumeTyping ? 'typing' : 'idle';
      state.phaseElapsed = 0;
      state.phaseDuration = resumeTyping ? 7.0 + rand() * 7.5 : 3.2 + rand() * 4.0;
      state.secondsSinceLastBreak = 0;
      state.typingBurstActive = resumeTyping;
      state.typingBurstTimer = 1.5 + rand() * 2.0;
    }
  } else if (state.phase === 'focus_lean') {
    if (state.phaseElapsed >= state.phaseDuration) {
      state.phase = 'typing';
      state.phaseElapsed = 0;
      state.phaseDuration = 5.5 + rand() * 6.0;
      state.secondsSinceLastFocusLean = 0;
      state.typingBurstActive = true;
      state.typingBurstTimer = 1.4 + rand() * 2.2;
    }
  } else if (state.phase === 'head_tilt_read') {
    if (state.phaseElapsed >= state.phaseDuration) {
      state.phase = rand() < 0.55 ? 'typing' : 'idle';
      state.phaseElapsed = 0;
      state.phaseDuration = 4.2 + rand() * 4.8;
      state.secondsSinceLastHeadTilt = 0;
      state.typingBurstActive = state.phase === 'typing';
      state.typingBurstTimer = 1.2 + rand() * 1.8;
    }
  } else if (state.phase === 'chin_rest') {
    if (state.phaseElapsed >= state.phaseDuration) {
      state.phase = rand() < 0.6 ? 'typing' : 'idle';
      state.phaseElapsed = 0;
      state.phaseDuration = 4.5 + rand() * 5.0;
      state.secondsSinceLastChinRest = 0;
      state.typingBurstActive = state.phase === 'typing';
      state.typingBurstTimer = 1.6 + rand() * 2.0;
    }
  } else if (state.phase === 'adjust_headphones') {
    if (state.phaseElapsed >= state.phaseDuration) {
      const resumeTyping = rand() < 0.68;
      state.phase = resumeTyping ? 'typing' : 'idle';
      state.phaseElapsed = 0;
      state.phaseDuration = 5.4 + rand() * 5.6;
      state.secondsSinceLastHeadphoneAdjust = 0;
      // Irregular human interval (30s..62s) so it never interrupts typing predictably or too often
      state.nextHeadphoneAdjustCooldown = 30 + rand() * 32;
      state.typingBurstActive = resumeTyping;
      state.typingBurstTimer = 1.4 + rand() * 2.2;
    }
  } else if (state.phaseElapsed >= state.phaseDuration) {
    if (state.phase === 'stretching') {
      state.phase = 'idle';
      state.phaseElapsed = 0;
      state.phaseDuration = 3.0 + rand() * 3.6;
      state.workSecondsSinceStretch = 0;
      state.pendingCatStretchDelay = null;
    } else {
      // Weighted, non-repeating spontaneous pool so Geetha feels naturally alive
      const candidates: Array<{ phase: PersonPhase; weight: number }> = [];
      const notLast = (p: PersonPhase) => (state.lastPersonalityAction === p ? 0.15 : 1);

      if (canMouseCuriosity) {
        candidates.push({ phase: 'cat_curious_mouse', weight: 1.45 * notLast('cat_curious_mouse') });
      }
      if (canCatInterrupt) {
        candidates.push({ phase: 'cat_interrupt', weight: 1.15 * notLast('cat_interrupt') });
      }
      if (reach.reachable && state.secondsSinceLastPet >= 22) {
        candidates.push({
          phase: 'petting',
          weight: (cat.spot === 4 ? 4.5 : 1.0) * notLast('petting'),
        });
      }
      if (state.workSecondsSinceStretch >= 36) {
        candidates.push({
          phase: 'stretching',
          weight: (state.workSecondsSinceStretch >= 52 ? 3.8 : 2.2) * notLast('stretching'),
        });
      }
      if (canLookAtCat && state.secondsSinceLastLook >= 22) {
        candidates.push({ phase: 'looking_at_cat', weight: 1.05 * notLast('looking_at_cat') });
      }
      if (state.phase === 'typing' && state.secondsSinceLastBreak >= 26) {
        candidates.push({ phase: 'break', weight: 1.0 * notLast('break') });
      }
      if (state.secondsSinceLastHeadphoneAdjust >= state.nextHeadphoneAdjustCooldown) {
        candidates.push({ phase: 'adjust_headphones', weight: 0.92 * notLast('adjust_headphones') });
      }
      if (state.secondsSinceLastChinRest >= 30) {
        candidates.push({ phase: 'chin_rest', weight: 0.95 * notLast('chin_rest') });
      }
      if (state.secondsSinceLastFocusLean >= 22) {
        candidates.push({ phase: 'focus_lean', weight: 1.0 * notLast('focus_lean') });
      }
      if (state.secondsSinceLastHeadTilt >= 20) {
        candidates.push({ phase: 'head_tilt_read', weight: 1.0 * notLast('head_tilt_read') });
      }

      // Always keep calm work/reading rhythm in the pool
      candidates.push({
        phase: state.phase === 'idle' ? 'typing' : 'idle',
        weight: 1.5,
      });

      const totalWeight = candidates.reduce((acc, c) => acc + c.weight, 0);
      let pick = rand() * totalWeight;
      let chosen: PersonPhase = candidates[candidates.length - 1].phase;
      for (const c of candidates) {
        pick -= c.weight;
        if (pick <= 0) {
          chosen = c.phase;
          break;
        }
      }

      state.phase = chosen;
      state.phaseElapsed = 0;
      if (chosen !== 'idle' && chosen !== 'typing') {
        state.lastPersonalityAction = chosen;
      }

      if (chosen === 'cat_curious_mouse') {
        state.phaseDuration = 9.0 + rand() * 2.0;
        state.totalMouseCuriosities += 1;
      } else if (chosen === 'cat_interrupt') {
        state.phaseDuration = 8.4 + rand() * 2.0;
        state.petStrokesDone = 0;
        state.totalInterrupts += 1;
      } else if (chosen === 'petting') {
        state.phaseDuration = 6.4 + rand() * 3.2;
        state.petStrokesDone = 0;
        state.totalPetsInitiated += 1;
      } else if (chosen === 'stretching') {
        state.phaseDuration = 5.4 + rand() * 1.4;
        state.totalStretches += 1;
        state.pendingCatStretchDelay =
          (cat.phase === 'sleeping' || cat.phase === 'idle') && rand() < 0.72
            ? 0.35 + rand() * 0.75
            : null;
      } else if (chosen === 'looking_at_cat') {
        state.phaseDuration = 3.4 + rand() * 1.4;
        state.totalMutualLooks += 1;
      } else if (chosen === 'break') {
        state.phaseDuration = 4.4 + rand() * 1.8;
        state.totalBreaks += 1;
      } else if (chosen === 'adjust_headphones') {
        // Right ear cup (~72%) adjusted naturally more often; left ear cup (~28%) adjusted occasionally
        const side: -1 | 1 = rand() < 0.28 ? -1 : 1;
        state.headphoneAdjustSide = side;
        state.phaseDuration = 3.7 + rand() * 1.2;
        state.totalHeadphoneAdjusts += 1;
        if (side > 0) state.totalHeadphoneAdjustsRight += 1;
        else state.totalHeadphoneAdjustsLeft += 1;
      } else if (chosen === 'chin_rest') {
        state.phaseDuration = 5.0 + rand() * 3.0;
        state.totalChinRests += 1;
      } else if (chosen === 'focus_lean') {
        state.phaseDuration = 4.5 + rand() * 2.8;
        state.totalFocusLeans += 1;
      } else if (chosen === 'head_tilt_read') {
        state.phaseDuration = 3.2 + rand() * 2.0;
        state.headTiltSign = rand() < 0.5 ? -1 : 1;
        state.totalHeadTilts += 1;
      } else if (chosen === 'typing') {
        state.phaseDuration = 6.5 + rand() * 7.5;
        state.typingBurstActive = true;
        state.typingBurstTimer = 1.6 + rand() * 2.2;
      } else {
        state.phaseDuration = 3.8 + rand() * 5.2;
      }
    }
  }

  // Natural typing micro-burst pauses (never continuous robotic hammering)
  if (state.phase === 'typing') {
    state.typingBurstTimer -= dt;
    if (state.typingBurstTimer <= 0) {
      state.typingBurstActive = !state.typingBurstActive;
      state.typingBurstTimer = state.typingBurstActive
        ? 1.2 + rand() * 2.6
        : 0.7 + rand() * 1.8;
    }
  } else {
    state.typingBurstActive = false;
  }

  // --- Organic breathing & subtle idle micro-motion ---
  const breathCycle = Math.sin(worldElapsed * 1.38);
  const breathY = breathCycle * 0.0055;
  const breathShoulder = (breathCycle * 0.5 + 0.5) * 0.006;

  // Target values before exponential damping
  let targetTorsoPitch = breathCycle * 0.008;
  let targetTorsoRoll = Math.sin(worldElapsed * 0.27) * 0.012;
  let targetTorsoYaw = Math.sin(worldElapsed * 0.19) * 0.018;
  let targetShoulderLift = breathShoulder;
  let targetShoulderRollL = 0;
  let targetShoulderRollR = 0;

  // Focused reading gaze gently toward monitor (-Z)
  let targetHeadPitch = 0.03 + Math.sin(worldElapsed * 0.42) * 0.018;
  let targetHeadYaw = Math.sin(worldElapsed * 0.31) * 0.055 + Math.sin(worldElapsed * 0.71) * 0.014;
  let targetHeadRoll = Math.sin(worldElapsed * 0.23) * 0.028;
  let browLift = 0;
  let targetSmileBoost = 0;
  let targetHeadphoneAdjust = 0;

  let eyeOffsetX = Math.sin(worldElapsed * 1.05) * 0.0022;
  let eyeOffsetY = Math.sin(worldElapsed * 0.68) * 0.0012;

  let targetLeftHand: Point3 = {
    x: KEYBOARD_HAND_LEFT_LOCAL.x,
    y: KEYBOARD_HAND_LEFT_LOCAL.y + breathY * 0.4,
    z: KEYBOARD_HAND_LEFT_LOCAL.z,
  };
  let targetRightHand: Point3 = {
    x: KEYBOARD_HAND_RIGHT_LOCAL.x,
    y: KEYBOARD_HAND_RIGHT_LOCAL.y + breathY * 0.4,
    z: KEYBOARD_HAND_RIGHT_LOCAL.z,
  };
  let leftElbowPole: Point3 = { ...ELBOW_POLE_LEFT };
  let rightElbowPole: Point3 = { ...ELBOW_POLE_RIGHT };

  let targetLeftWristPitch = -0.06;
  let targetRightWristPitch = -0.06;
  let targetLeftWristRoll = 0.06;
  let targetRightWristRoll = -0.06;

  // Gentle default resting curve on fingers
  let leftFingers: [number, number, number, number, number] = [0.22, 0.28, 0.32, 0.3, 0.26];
  let rightFingers: [number, number, number, number, number] = [0.22, 0.28, 0.32, 0.3, 0.26];

  let targetPetContact = 0;
  let targetLookAtCat = 0;
  let targetCatSlowBlink = 0;
  let targetInterruptProgress = 0;
  let targetInterruptWalk = 0;
  let targetInterruptNudge = 0;
  let targetMouseProgress = 0;
  let targetMouseWalk = 0;
  let targetMouseSniff = 0;
  let targetMouseTilt = 0;
  let targetMousePawTap = 0;
  let targetMouseWatch = 0;

  if (state.phase === 'idle') {
    // Tiny occasional posture shift & subtle relaxed finger taps
    const fidget = Math.sin(worldElapsed * 0.85) * 0.003;
    targetLeftHand.x += Math.sin(worldElapsed * 0.33) * 0.008;
    targetRightHand.x += Math.cos(worldElapsed * 0.29) * 0.008;
    targetRightHand.z += fidget;
    leftFingers = [
      0.2 + Math.sin(worldElapsed * 1.1) * 0.03,
      0.28 + Math.sin(worldElapsed * 0.9 + 0.5) * 0.04,
      0.32 + Math.sin(worldElapsed * 0.8 + 1.1) * 0.03,
      0.3 + Math.sin(worldElapsed * 0.7 + 1.8) * 0.03,
      0.25,
    ];
    rightFingers = [
      0.2 + Math.cos(worldElapsed * 1.0) * 0.03,
      0.29 + Math.cos(worldElapsed * 0.85 + 0.7) * 0.04,
      0.32 + Math.cos(worldElapsed * 0.75 + 1.3) * 0.03,
      0.3 + Math.cos(worldElapsed * 0.65 + 2.0) * 0.03,
      0.25,
    ];
  } else if (state.phase === 'typing') {
    // Slightly leaned into work, focused on monitor
    targetTorsoPitch = 0.045 + breathCycle * 0.006;
    targetHeadPitch = 0.055 + Math.sin(worldElapsed * 0.65) * 0.015;
    targetHeadYaw = Math.sin(worldElapsed * 0.52) * 0.038;

    if (state.typingBurstActive) {
      // Natural irregular keystroke rhythm across home/top rows
      const t = worldElapsed;
      const lWave = Math.sin(t * 7.8) * 0.5 + 0.5;
      const rWave = Math.sin(t * 8.4 + 1.9) * 0.5 + 0.5;
      targetLeftHand = {
        x: KEYBOARD_HAND_LEFT_LOCAL.x + Math.sin(t * 2.1) * 0.019,
        y: KEYBOARD_HAND_LEFT_LOCAL.y + 0.004 + lWave * 0.009,
        z: KEYBOARD_HAND_LEFT_LOCAL.z + Math.cos(t * 1.7) * 0.014,
      };
      targetRightHand = {
        x: KEYBOARD_HAND_RIGHT_LOCAL.x + Math.cos(t * 2.4) * 0.022,
        y: KEYBOARD_HAND_RIGHT_LOCAL.y + 0.004 + rWave * 0.009,
        z: KEYBOARD_HAND_RIGHT_LOCAL.z + Math.sin(t * 1.9) * 0.015,
      };
      targetLeftWristPitch = -0.14 + lWave * 0.09;
      targetRightWristPitch = -0.14 + rWave * 0.09;

      const tap = (phaseOffset: number, speed: number) =>
        0.24 + Math.pow(Math.max(0, Math.sin(t * speed + phaseOffset)), 3) * 0.34;
      leftFingers = [
        0.26 + Math.max(0, Math.sin(t * 5.3 + 0.8)) * 0.16,
        tap(0.0, 9.2),
        tap(1.4, 8.7),
        tap(2.7, 7.6),
        tap(4.1, 6.8),
      ];
      rightFingers = [
        0.26 + Math.max(0, Math.sin(t * 4.9 + 2.1)) * 0.16,
        tap(0.6, 9.5),
        tap(2.0, 8.9),
        tap(3.3, 7.9),
        tap(4.5, 6.6),
      ];
      eyeOffsetX = Math.sin(t * 2.4) * 0.003;
    } else {
      // Short pause between typing bursts — hands hover lightly over home row
      targetLeftHand.y = KEYBOARD_HAND_LEFT_LOCAL.y + 0.002;
      targetRightHand.y = KEYBOARD_HAND_RIGHT_LOCAL.y + 0.002;
      leftFingers = [0.24, 0.32, 0.34, 0.31, 0.27];
      rightFingers = [0.24, 0.32, 0.34, 0.31, 0.27];
    }
  } else if (state.phase === 'break') {
    // Little work break: relax hands off keys, gentle shoulder rolls, wrist loosening, slight lean back
    const u = clamp(state.phaseElapsed / state.phaseDuration, 0, 1);
    const env = smoothstep(0.0, 0.2, u) * (1 - smoothstep(0.8, 1.0, u));
    const rollAngle = u * Math.PI * 4; // two slow, easy shoulder rolls

    targetTorsoPitch = lerp(0.0, -0.068, env) + breathCycle * 0.008;
    targetTorsoRoll = Math.sin(u * Math.PI * 2) * 0.024 * env;
    targetTorsoYaw = Math.sin(u * Math.PI) * 0.03 * env;
    targetShoulderLift = breathShoulder + (Math.sin(rollAngle) * 0.5 + 0.5) * 0.018 * env;
    targetShoulderRollL = Math.cos(rollAngle) * 0.12 * env;
    targetShoulderRollR = -Math.cos(rollAngle) * 0.12 * env;

    targetHeadPitch = lerp(0.03, -0.035, env);
    targetHeadYaw = Math.sin(u * Math.PI * 1.5) * 0.095 * env;
    targetHeadRoll = Math.sin(u * Math.PI * 2) * 0.045 * env;

    // Hands draw softly back/up into a relaxed hovering rest while wrists gently loosen
    const wristWaveL = Math.sin(u * Math.PI * 5);
    const wristWaveR = Math.cos(u * Math.PI * 5);
    targetLeftHand = {
      x: KEYBOARD_HAND_LEFT_LOCAL.x + 0.022 * env + wristWaveL * 0.008 * env,
      y: KEYBOARD_HAND_LEFT_LOCAL.y + 0.024 * env + Math.abs(wristWaveL) * 0.006 * env,
      z: KEYBOARD_HAND_LEFT_LOCAL.z + 0.065 * env,
    };
    targetRightHand = {
      x: KEYBOARD_HAND_RIGHT_LOCAL.x - 0.022 * env + wristWaveR * 0.008 * env,
      y: KEYBOARD_HAND_RIGHT_LOCAL.y + 0.024 * env + Math.abs(wristWaveR) * 0.006 * env,
      z: KEYBOARD_HAND_RIGHT_LOCAL.z + 0.065 * env,
    };
    targetLeftWristPitch = lerp(-0.06, 0.09 + wristWaveL * 0.14, env);
    targetRightWristPitch = lerp(-0.06, 0.09 + wristWaveR * 0.14, env);
    targetLeftWristRoll = lerp(0.06, wristWaveL * 0.18, env);
    targetRightWristRoll = lerp(-0.06, wristWaveR * 0.18, env);

    leftFingers = [
      lerp(0.22, 0.14, env),
      lerp(0.28, 0.16 + Math.sin(rollAngle) * 0.06, env),
      lerp(0.32, 0.18 + Math.sin(rollAngle + 0.5) * 0.06, env),
      lerp(0.3, 0.18 + Math.sin(rollAngle + 1.0) * 0.06, env),
      lerp(0.26, 0.16, env),
    ];
    rightFingers = [
      lerp(0.22, 0.14, env),
      lerp(0.28, 0.16 + Math.cos(rollAngle) * 0.06, env),
      lerp(0.32, 0.18 + Math.cos(rollAngle + 0.5) * 0.06, env),
      lerp(0.3, 0.18 + Math.cos(rollAngle + 1.0) * 0.06, env),
      lerp(0.26, 0.16, env),
    ];
  } else if (state.phase === 'looking_at_cat') {
    // Sweet brief mutual gaze: Geetha turns warmly toward the cat and smiles; cat looks back & slow-blinks
    const u = clamp(state.phaseElapsed / state.phaseDuration, 0, 1);
    const gazeEnv = smoothstep(0.0, 0.24, u) * (1 - smoothstep(0.76, 1.0, u));
    const lookAngles = computeLookAnglesToCat(cat.headWorldPos);

    targetTorsoYaw = lerp(0, lookAngles.yaw * 0.22, gazeEnv);
    targetTorsoRoll = lerp(0, lookAngles.yaw * -0.04, gazeEnv);
    targetHeadYaw = lerp(0, lookAngles.yaw, gazeEnv);
    targetHeadPitch = lerp(0.03, lookAngles.pitch, gazeEnv);
    targetHeadRoll = lerp(0, lookAngles.yaw * -0.11, gazeEnv);
    targetSmileBoost = gazeEnv;
    browLift = gazeEnv * 0.0032;
    eyeOffsetX = lerp(0, clamp(-lookAngles.yaw * 0.0045, -0.0035, 0.0035), gazeEnv);
    eyeOffsetY = lerp(0, clamp(-lookAngles.pitch * 0.004, -0.0025, 0.0025), gazeEnv);

    // Gentle affectionate slow blink from the cat right in the heart of the shared gaze
    const blinkClose = smoothstep(0.28, 0.44, u);
    const blinkOpen = 1 - smoothstep(0.62, 0.80, u);
    targetCatSlowBlink = blinkClose * blinkOpen;
    targetLookAtCat = gazeEnv;

    // Hands rest gently and quietly on the keyboard during the glance
    leftFingers = [0.22, 0.28, 0.3, 0.28, 0.24];
    rightFingers = [0.22, 0.28, 0.3, 0.28, 0.24];
  } else if (state.phase === 'stretching') {
    const u = clamp(state.phaseElapsed / state.phaseDuration, 0, 1);
    // Smooth ease-in, hold, ease-out bell curve
    const rise = smoothstep(0.0, 0.28, u);
    const fall = 1 - smoothstep(0.68, 1.0, u);
    const s = rise * fall;
    const rollPulse = Math.sin(u * Math.PI * 2) * 0.015 * s;

    // Gentle backward lean within the gaming chair backrest, lifted chest & relaxed shoulders
    targetTorsoPitch = lerp(0.0, -0.145, s);
    targetTorsoRoll = rollPulse;
    targetShoulderLift = breathShoulder + s * 0.022;
    targetHeadPitch = lerp(0.03, -0.14, s);
    targetHeadYaw = Math.sin(u * Math.PI * 1.5) * 0.08 * s;
    targetHeadRoll = Math.sin(u * Math.PI) * 0.06 * s;
    browLift = s * 0.004;
    if (s > 0.65) {
      blinkAmount = Math.max(blinkAmount, (s - 0.65) * 2.1); // soft relaxed eyes-closed moment
    }

    // Arms naturally lift away from keyboard and open gracefully upward & slightly outward
    const stretchLeft: Point3 = { x: -0.28, y: 0.56, z: -0.24 };
    const stretchRight: Point3 = { x: 0.28, y: 0.56, z: -0.24 };
    targetLeftHand = {
      x: lerp(KEYBOARD_HAND_LEFT_LOCAL.x, stretchLeft.x, s),
      y: lerp(KEYBOARD_HAND_LEFT_LOCAL.y, stretchLeft.y, s),
      z: lerp(KEYBOARD_HAND_LEFT_LOCAL.z, stretchLeft.z, s),
    };
    targetRightHand = {
      x: lerp(KEYBOARD_HAND_RIGHT_LOCAL.x, stretchRight.x, s),
      y: lerp(KEYBOARD_HAND_RIGHT_LOCAL.y, stretchRight.y, s),
      z: lerp(KEYBOARD_HAND_RIGHT_LOCAL.z, stretchRight.z, s),
    };
    leftElbowPole = { x: -0.92, y: -0.22, z: -0.1 };
    rightElbowPole = { x: 0.92, y: -0.22, z: -0.1 };
    targetLeftWristPitch = lerp(-0.06, 0.35, s);
    targetRightWristPitch = lerp(-0.06, 0.35, s);
    targetLeftWristRoll = lerp(0.06, -0.22, s);
    targetRightWristRoll = lerp(-0.06, 0.22, s);

    // Relaxed open fingers during stretch
    const spread = 0.06;
    leftFingers = [
      lerp(0.22, spread, s),
      lerp(0.28, 0.04, s),
      lerp(0.32, 0.04, s),
      lerp(0.3, 0.06, s),
      lerp(0.26, 0.08, s),
    ];
    rightFingers = [...leftFingers] as [number, number, number, number, number];
  } else if (state.phase === 'petting') {
    const u = clamp(state.phaseElapsed / state.phaseDuration, 0, 1);
    const reachIn = smoothstep(0.0, 0.18, u);
    const reachOut = 1 - smoothstep(0.84, 1.0, u);
    const petEnvelope = reachIn * reachOut;

    // Gentle forward-to-back curved strokes along head -> upper back
    const strokeSpeed = 3.2;
    const strokePhase = Math.max(0, state.phaseElapsed - 0.8) * strokeSpeed;
    const strokeWave = Math.sin(strokePhase) * 0.5 + 0.5; // 0 = head, 1 = back
    const strokeLift =
      Math.max(0, Math.cos(strokePhase)) * 0.012 * (1 - Math.abs(0.5 - strokeWave) * 2);

    const isLap = cat.spot === 4;
    const activeTouchTarget: Point3 = {
      x: lerp(reach.targetHeadLocal.x, reach.targetBackLocal.x, strokeWave),
      // Add slight palm clearance (0.012) so skin rests delicately on fur without clipping
      y: lerp(reach.targetHeadLocal.y, reach.targetBackLocal.y, strokeWave) + 0.012 + strokeLift,
      z: lerp(reach.targetHeadLocal.z, reach.targetBackLocal.z, strokeWave),
    };

    targetRightHand = {
      x: lerp(KEYBOARD_HAND_RIGHT_LOCAL.x, activeTouchTarget.x, petEnvelope),
      y: lerp(KEYBOARD_HAND_RIGHT_LOCAL.y, activeTouchTarget.y, petEnvelope),
      z: lerp(KEYBOARD_HAND_RIGHT_LOCAL.z, activeTouchTarget.z, petEnvelope),
    };
    rightElbowPole = isLap
      ? { x: 0.78, y: -0.3, z: 0.35 }
      : { x: 0.88, y: -0.18, z: 0.18 };

    // Left hand rests quietly near the keyboard / edge
    targetLeftHand = {
      x: KEYBOARD_HAND_LEFT_LOCAL.x - 0.01 * petEnvelope,
      y: KEYBOARD_HAND_LEFT_LOCAL.y - 0.004 * petEnvelope,
      z: KEYBOARD_HAND_LEFT_LOCAL.z + 0.02 * petEnvelope,
    };

    // Slight affectionate turn & tilt of torso + gaze toward the cat
    targetTorsoYaw = lerp(0, isLap ? -0.02 : -0.14, petEnvelope);
    targetTorsoPitch = lerp(0, isLap ? 0.075 : 0.095, petEnvelope);
    targetTorsoRoll = lerp(0, isLap ? 0.015 : 0.045, petEnvelope);
    targetHeadPitch = lerp(0.03, isLap ? 0.24 : 0.16, petEnvelope);
    targetHeadYaw = lerp(0, isLap ? 0.04 : -0.36, petEnvelope);
    targetHeadRoll = lerp(0, isLap ? 0.08 : 0.1, petEnvelope);
    browLift = petEnvelope * 0.003;
    targetSmileBoost = petEnvelope * 0.8;
    eyeOffsetX = lerp(0, isLap ? 0.0 : -0.004, petEnvelope);
    eyeOffsetY = lerp(0, isLap ? -0.003 : -0.002, petEnvelope);

    // Gentle palm-down cupping fingers stroking over the fur
    targetRightWristPitch = lerp(-0.06, -0.22 - strokeWave * 0.12, petEnvelope);
    targetRightWristRoll = lerp(-0.06, isLap ? -0.08 : 0.14, petEnvelope);
    const curl = 0.26 + Math.sin(strokePhase) * 0.08;
    rightFingers = [
      lerp(0.22, 0.18, petEnvelope),
      lerp(0.28, curl, petEnvelope),
      lerp(0.32, curl + 0.04, petEnvelope),
      lerp(0.3, curl + 0.02, petEnvelope),
      lerp(0.26, curl - 0.02, petEnvelope),
    ];

    targetPetContact = petEnvelope > 0.55 ? petEnvelope : 0;
    state.petStrokesDone = Math.floor(strokePhase / (Math.PI * 2));
  } else if (state.phase === 'cat_interrupt') {
    // 1. Cat walks gently from Spot 0 toward right edge of keyboard (0..0.24)
    // 2. Cat playfully nudges near Geetha's right hand (0.24..0.38)
    // 3. Geetha pauses typing, smiles, gives cat a sweet pet (0.36..0.72)
    // 4. Cat lingers briefly then steps smoothly back to Spot 0 (0.80..1.0)
    const u = clamp(state.phaseElapsed / state.phaseDuration, 0, 1);
    const walkIn = smoothstep(0.0, 0.24, u);
    const walkOut = 1 - smoothstep(0.80, 1.0, u);
    targetInterruptProgress = walkIn * walkOut;

    const walkingInActive = u > 0.01 && u < 0.24 ? Math.sin(((u - 0.01) / 0.23) * Math.PI) : 0;
    const walkingOutActive = u > 0.80 && u < 0.99 ? Math.sin(((u - 0.80) / 0.19) * Math.PI) : 0;
    targetInterruptWalk = Math.max(walkingInActive, walkingOutActive);

    const nudgeEnv = smoothstep(0.22, 0.28, u) * (1 - smoothstep(0.38, 0.44, u));
    targetInterruptNudge = nudgeEnv * (0.5 + 0.5 * Math.sin(u * Math.PI * 16));

    const lookEnv = smoothstep(0.08, 0.22, u) * (1 - smoothstep(0.84, 0.98, u));
    targetLookAtCat = lookEnv;
    targetSmileBoost = lookEnv;
    const lookAngles = computeLookAnglesToCat(cat.headWorldPos);
    targetTorsoYaw = lerp(0, lookAngles.yaw * 0.24, lookEnv);
    targetTorsoPitch = lerp(0.04, 0.06, lookEnv);
    targetTorsoRoll = lerp(0, 0.035, lookEnv);
    targetHeadYaw = lerp(0, lookAngles.yaw, lookEnv);
    targetHeadPitch = lerp(0.04, lookAngles.pitch, lookEnv);
    targetHeadRoll = lerp(0, 0.09, lookEnv);
    browLift = lookEnv * 0.0032;

    // Gentle pet envelope right after the cat nudges
    const petEnv = smoothstep(0.34, 0.46, u) * (1 - smoothstep(0.68, 0.78, u));
    const strokePhase = Math.max(0, state.phaseElapsed - state.phaseDuration * 0.36) * 3.4;
    const strokeWave = Math.sin(strokePhase) * 0.5 + 0.5;
    const activeTouchTarget: Point3 = {
      x: lerp(reach.targetHeadLocal.x, reach.targetBackLocal.x, strokeWave),
      y: lerp(reach.targetHeadLocal.y, reach.targetBackLocal.y, strokeWave) + 0.014,
      z: lerp(reach.targetHeadLocal.z, reach.targetBackLocal.z, strokeWave),
    };

    targetRightHand = {
      x: lerp(KEYBOARD_HAND_RIGHT_LOCAL.x, activeTouchTarget.x, petEnv),
      y: lerp(KEYBOARD_HAND_RIGHT_LOCAL.y + 0.012 * lookEnv, activeTouchTarget.y, petEnv),
      z: lerp(KEYBOARD_HAND_RIGHT_LOCAL.z + 0.018 * lookEnv, activeTouchTarget.z, petEnv),
    };
    rightElbowPole = { x: 0.88, y: -0.18, z: 0.18 };
    targetRightWristPitch = lerp(-0.06, -0.22 - strokeWave * 0.1, petEnv);
    targetRightWristRoll = lerp(-0.06, 0.12, petEnv);

    // Left hand relaxes slightly off typing keys while smiling at the cat
    targetLeftHand = {
      x: KEYBOARD_HAND_LEFT_LOCAL.x - 0.008 * lookEnv,
      y: KEYBOARD_HAND_LEFT_LOCAL.y + 0.004 * lookEnv,
      z: KEYBOARD_HAND_LEFT_LOCAL.z + 0.025 * lookEnv,
    };

    const curl = 0.25 + Math.sin(strokePhase) * 0.08;
    rightFingers = [
      lerp(0.22, 0.18, petEnv),
      lerp(0.28, curl, petEnv),
      lerp(0.32, curl + 0.04, petEnv),
      lerp(0.3, curl + 0.02, petEnv),
      lerp(0.26, curl - 0.02, petEnv),
    ];

    targetPetContact = petEnv > 0.48 ? petEnv : 0;
    state.petStrokesDone = Math.floor(strokePhase / (Math.PI * 2));
  } else if (state.phase === 'focus_lean') {
    // Leaning closer to the monitor in quiet concentration
    const u = clamp(state.phaseElapsed / state.phaseDuration, 0, 1);
    const env = smoothstep(0.0, 0.22, u) * (1 - smoothstep(0.78, 1.0, u));
    targetTorsoPitch = lerp(0.02, 0.105, env) + breathCycle * 0.005;
    targetTorsoRoll = Math.sin(u * Math.PI) * 0.015 * env;
    targetHeadPitch = lerp(0.03, 0.088, env) + Math.sin(worldElapsed * 0.7) * 0.01;
    targetHeadYaw = Math.sin(worldElapsed * 0.55) * 0.025;
    targetShoulderLift = breathShoulder + 0.006 * env;
    eyeOffsetX = Math.sin(worldElapsed * 2.1) * 0.0032;
    eyeOffsetY = -0.0012 * env;
    targetLeftHand.z = KEYBOARD_HAND_LEFT_LOCAL.z - 0.008 * env;
    targetRightHand.z = KEYBOARD_HAND_RIGHT_LOCAL.z - 0.008 * env;
    leftFingers = [0.24, 0.3, 0.34, 0.32, 0.27];
    rightFingers = [0.24, 0.3, 0.34, 0.32, 0.27];
  } else if (state.phase === 'head_tilt_read') {
    // Subtle curious tilt while reading something interesting on the screen
    const u = clamp(state.phaseElapsed / state.phaseDuration, 0, 1);
    const env = smoothstep(0.0, 0.24, u) * (1 - smoothstep(0.76, 1.0, u));
    targetHeadRoll = state.headTiltSign * 0.13 * env;
    targetHeadPitch = lerp(0.03, 0.048, env);
    targetHeadYaw = state.headTiltSign * -0.045 * env;
    targetTorsoRoll = state.headTiltSign * 0.022 * env;
    browLift = env * 0.0028;
    eyeOffsetX = Math.sin(u * Math.PI * 2.4) * 0.003 * env;
  } else if (state.phase === 'chin_rest') {
    // Pause typing and rest chin/right cheek softly on the right hand
    const u = clamp(state.phaseElapsed / state.phaseDuration, 0, 1);
    const env = smoothstep(0.0, 0.2, u) * (1 - smoothstep(0.8, 1.0, u));

    targetTorsoPitch = lerp(0.0, 0.085, env) + breathCycle * 0.006;
    targetTorsoRoll = lerp(0.0, -0.025, env);
    targetTorsoYaw = lerp(0.0, -0.03, env);
    targetHeadPitch = lerp(0.03, 0.068, env);
    targetHeadRoll = lerp(0.0, -0.105, env);
    targetHeadYaw = lerp(0.0, 0.035, env);
    eyeOffsetX = Math.sin(worldElapsed * 0.9) * 0.0028;
    targetSmileBoost = env * 0.22;

    targetRightHand = {
      x: lerp(KEYBOARD_HAND_RIGHT_LOCAL.x, CHIN_REST_RIGHT_LOCAL.x, env),
      y: lerp(KEYBOARD_HAND_RIGHT_LOCAL.y, CHIN_REST_RIGHT_LOCAL.y, env),
      z: lerp(KEYBOARD_HAND_RIGHT_LOCAL.z, CHIN_REST_RIGHT_LOCAL.z, env),
    };
    rightElbowPole = { x: 0.34, y: -0.58, z: -0.74 };
    targetRightWristPitch = lerp(-0.06, 0.42, env);
    targetRightWristRoll = lerp(-0.06, -0.24, env);
    rightFingers = [
      lerp(0.22, 0.14, env),
      lerp(0.28, 0.18, env),
      lerp(0.32, 0.2, env),
      lerp(0.3, 0.22, env),
      lerp(0.26, 0.24, env),
    ];

    targetLeftHand = {
      x: KEYBOARD_HAND_LEFT_LOCAL.x + 0.015 * env,
      y: KEYBOARD_HAND_LEFT_LOCAL.y + 0.004 * env,
      z: KEYBOARD_HAND_LEFT_LOCAL.z + 0.02 * env,
    };
  } else if (state.phase === 'adjust_headphones') {
    // Natural 3-stage unilateral AirPods Max comfort adjustment (supports right frequently & left occasionally):
    // 1. Raise hand along an outward clearance arc while tilting head subtly toward the ear (0.00..0.28)
    // 2. Gently cup & hold outer ear cup with a soft two-beat settle nudge (0.28..0.70)
    // 3. Smoothly lower hand back out & down to the keyboard resting pose (0.70..1.00)
    const side: -1 | 1 = state.headphoneAdjustSide;
    const u = clamp(state.phaseElapsed / state.phaseDuration, 0, 1);
    const raiseEnv = smoothstep(0.0, 0.28, u) * (1 - smoothstep(0.7, 1.0, u));
    const contactEnv = smoothstep(0.24, 0.34, u) * (1 - smoothstep(0.64, 0.74, u));
    const transitArc = Math.sin(raiseEnv * Math.PI); // peaks mid-raise/lower for natural desk & cheek clearance

    // Gentle two-beat tactile comfort settle while touching the ear cup
    const settlePhase = clamp((u - 0.32) / 0.34, 0, 1);
    const settleWave = Math.sin(settlePhase * Math.PI * 2) * contactEnv;
    const nudgeY = (0.004 * contactEnv) + settleWave * 0.005;
    const nudgeInward = contactEnv * 0.003;

    targetHeadphoneAdjust = contactEnv * (0.65 + 0.35 * (0.5 + 0.5 * Math.sin(settlePhase * Math.PI * 2)));
    // Soft head tilt toward the adjusting hand (-side roll tilts top of head toward that side in Three.js)
    targetHeadRoll = lerp(0.0, -side * 0.082, raiseEnv);
    targetHeadYaw = lerp(0.0, -side * 0.068, raiseEnv);
    targetHeadPitch = lerp(0.03, 0.016 + Math.sin(u * Math.PI * 1.8) * 0.02 * contactEnv, raiseEnv);
    targetTorsoRoll = lerp(0.0, -side * 0.018, raiseEnv);
    targetShoulderLift = breathShoulder + 0.009 * raiseEnv;
    if (side > 0) {
      targetShoulderRollR = -0.06 * raiseEnv;
    } else {
      targetShoulderRollL = -0.06 * raiseEnv;
    }
    // Slight natural pause in gaze as she focuses on settling the cushion seal
    eyeOffsetX = -side * 0.0018 * raiseEnv;
    eyeOffsetY = 0.001 * contactEnv;

    const restHand = side > 0 ? KEYBOARD_HAND_RIGHT_LOCAL : KEYBOARD_HAND_LEFT_LOCAL;
    const earTarget = computeEarCupHandTarget(
      side,
      state.smoothHeadPitch,
      state.smoothHeadYaw,
      state.smoothHeadRoll,
      TORSO_PIVOT_LOCAL_Y + breathY,
      nudgeY,
      nudgeInward
    );

    // Outward clearance arc keeps forearm completely clear of desk surface, mug, hair & cheek
    const movingHand: Point3 = {
      x: lerp(restHand.x, earTarget.x, raiseEnv) + side * 0.055 * transitArc,
      y: lerp(restHand.y, earTarget.y, raiseEnv) + 0.026 * transitArc,
      z: lerp(restHand.z, earTarget.z, raiseEnv) - 0.018 * transitArc,
    };

    // Wrist pitch ~+1.32 rad points fingers upward along the vertical oval cup;
    // Wrist roll ~-side*1.42 rad faces the palm flush inward against the anodized shell
    const wristPitch = lerp(-0.06, 1.32, raiseEnv);
    const wristRoll = lerp(side > 0 ? -0.06 : 0.06, -side * 1.42, raiseEnv);
    const earFingers: [number, number, number, number, number] = [
      lerp(0.22, 0.14 + contactEnv * 0.04, raiseEnv),
      lerp(0.28, 0.12 + contactEnv * 0.06, raiseEnv),
      lerp(0.32, 0.14 + contactEnv * 0.07, raiseEnv),
      lerp(0.3, 0.14 + contactEnv * 0.06, raiseEnv),
      lerp(0.26, 0.12 + contactEnv * 0.05, raiseEnv),
    ];

    if (side > 0) {
      targetRightHand = movingHand;
      rightElbowPole = { x: 0.92, y: -0.22, z: -0.22 };
      targetRightWristPitch = wristPitch;
      targetRightWristRoll = wristRoll;
      rightFingers = earFingers;
      targetLeftHand = {
        x: KEYBOARD_HAND_LEFT_LOCAL.x,
        y: KEYBOARD_HAND_LEFT_LOCAL.y + 0.002,
        z: KEYBOARD_HAND_LEFT_LOCAL.z + 0.008 * raiseEnv,
      };
    } else {
      targetLeftHand = movingHand;
      leftElbowPole = { x: -0.92, y: -0.22, z: -0.22 };
      targetLeftWristPitch = wristPitch;
      targetLeftWristRoll = wristRoll;
      leftFingers = earFingers;
      targetRightHand = {
        x: KEYBOARD_HAND_RIGHT_LOCAL.x,
        y: KEYBOARD_HAND_RIGHT_LOCAL.y + 0.002,
        z: KEYBOARD_HAND_RIGHT_LOCAL.z + 0.008 * raiseEnv,
      };
    }
  } else if (state.phase === 'cat_curious_mouse') {
    // 1. Cat walks smoothly from Spot 0 around coffee mug toward pink mouse (0..0.24)
    // 2. Lowers head to sniff mouse curiously (0.24..0.42)
    // 3. Tilts head curiously side to side watching mouse (0.42..0.58)
    // 4. Gently taps right front paw near mouse (0.58..0.70) — mouse stays untouched!
    // 5. Watches mouse quietly while Geetha notices & smiles warmly (0.64..0.84)
    // 6. Walks smoothly back around mug to Spot 0 (0.80..1.00)
    const u = clamp(state.phaseElapsed / state.phaseDuration, 0, 1);
    const walkIn = smoothstep(0.0, 0.24, u);
    const walkOut = 1 - smoothstep(0.80, 1.0, u);
    targetMouseProgress = walkIn * walkOut;

    const walkingInActive = u > 0.01 && u < 0.24 ? Math.sin(((u - 0.01) / 0.23) * Math.PI) : 0;
    const walkingOutActive = u > 0.80 && u < 0.99 ? Math.sin(((u - 0.80) / 0.19) * Math.PI) : 0;
    targetMouseWalk = Math.max(walkingInActive, walkingOutActive);

    const sniffEnv = smoothstep(0.22, 0.28, u) * (1 - smoothstep(0.40, 0.46, u));
    targetMouseSniff = sniffEnv * (0.7 + 0.3 * Math.sin(u * Math.PI * 22));

    const tiltEnv = smoothstep(0.40, 0.46, u) * (1 - smoothstep(0.56, 0.62, u));
    targetMouseTilt = tiltEnv * Math.sin(((u - 0.40) / 0.22) * Math.PI * 2);

    const tapEnv = smoothstep(0.57, 0.61, u) * (1 - smoothstep(0.68, 0.72, u));
    targetMousePawTap = tapEnv * Math.max(0, Math.sin(((u - 0.57) / 0.15) * Math.PI * 3));

    const watchEnv = smoothstep(0.24, 0.30, u) * (1 - smoothstep(0.78, 0.84, u));
    targetMouseWatch = watchEnv;

    // Geetha notices the curious cat investigating her mouse & pauses with a fond smile
    const geethaNoticeEnv = smoothstep(0.30, 0.42, u) * (1 - smoothstep(0.78, 0.92, u));
    targetSmileBoost = geethaNoticeEnv * 0.9;
    browLift = geethaNoticeEnv * 0.0034;
    const lookAngles = computeLookAnglesToCat(cat.headWorldPos);
    targetTorsoYaw = lerp(0, lookAngles.yaw * 0.2, geethaNoticeEnv);
    targetTorsoPitch = lerp(0.02, 0.04, geethaNoticeEnv);
    targetHeadYaw = lerp(0, lookAngles.yaw, geethaNoticeEnv);
    targetHeadPitch = lerp(0.03, lookAngles.pitch, geethaNoticeEnv);
    targetHeadRoll = lerp(0, 0.075, geethaNoticeEnv);
    leftFingers = [0.22, 0.28, 0.3, 0.28, 0.24];
    rightFingers = [0.22, 0.28, 0.3, 0.28, 0.24];
  }

  // Smooth exponential damping across all joints for natural physical weight
  const bodyLambda = state.phase === 'stretching' ? 4.8 : 5.5;
  const handLambda =
    state.phase === 'typing'
      ? 14.0
      : state.phase === 'petting' ||
          state.phase === 'cat_interrupt' ||
          state.phase === 'chin_rest' ||
          state.phase === 'adjust_headphones'
        ? 7.2
        : 6.0;

  state.smoothTorsoPitch = damp(state.smoothTorsoPitch, targetTorsoPitch, bodyLambda, dt);
  state.smoothTorsoRoll = damp(state.smoothTorsoRoll, targetTorsoRoll, bodyLambda, dt);
  state.smoothTorsoYaw = damp(state.smoothTorsoYaw, targetTorsoYaw, bodyLambda, dt);
  state.smoothShoulderLift = damp(state.smoothShoulderLift, targetShoulderLift, 5.5, dt);
  state.smoothShoulderRollL = damp(state.smoothShoulderRollL, targetShoulderRollL, 5.8, dt);
  state.smoothShoulderRollR = damp(state.smoothShoulderRollR, targetShoulderRollR, 5.8, dt);

  state.smoothHeadPitch = damp(state.smoothHeadPitch, targetHeadPitch, 5.2, dt);
  state.smoothHeadYaw = damp(state.smoothHeadYaw, targetHeadYaw, 5.2, dt);
  state.smoothHeadRoll = damp(state.smoothHeadRoll, targetHeadRoll, 5.2, dt);
  state.smoothSmileBoost = damp(state.smoothSmileBoost, targetSmileBoost, 5.0, dt);
  state.smoothHeadphoneAdjust = damp(state.smoothHeadphoneAdjust, targetHeadphoneAdjust, 7.0, dt);

  state.smoothLeftHand = dampPoint(state.smoothLeftHand, targetLeftHand, handLambda, dt);
  state.smoothRightHand = dampPoint(state.smoothRightHand, targetRightHand, handLambda, dt);
  state.smoothLeftWristPitch = damp(state.smoothLeftWristPitch, targetLeftWristPitch, handLambda, dt);
  state.smoothRightWristPitch = damp(state.smoothRightWristPitch, targetRightWristPitch, handLambda, dt);
  state.smoothLeftWristRoll = damp(state.smoothLeftWristRoll, targetLeftWristRoll, handLambda, dt);
  state.smoothRightWristRoll = damp(state.smoothRightWristRoll, targetRightWristRoll, handLambda, dt);
  state.smoothPetContact = damp(state.smoothPetContact, targetPetContact, 6.0, dt);
  state.smoothLookAtCat = damp(state.smoothLookAtCat, targetLookAtCat, 5.0, dt);
  state.smoothCatSlowBlink = damp(state.smoothCatSlowBlink, targetCatSlowBlink, 6.5, dt);
  state.smoothInterruptProgress = damp(
    state.smoothInterruptProgress,
    targetInterruptProgress,
    5.4,
    dt
  );
  state.smoothInterruptWalk = damp(state.smoothInterruptWalk, targetInterruptWalk, 8.0, dt);
  state.smoothInterruptNudge = damp(state.smoothInterruptNudge, targetInterruptNudge, 9.0, dt);
  state.smoothMouseProgress = damp(state.smoothMouseProgress, targetMouseProgress, 5.0, dt);
  state.smoothMouseWalk = damp(state.smoothMouseWalk, targetMouseWalk, 8.0, dt);
  state.smoothMouseSniff = damp(state.smoothMouseSniff, targetMouseSniff, 10.0, dt);
  state.smoothMouseTilt = damp(state.smoothMouseTilt, targetMouseTilt, 7.5, dt);
  state.smoothMousePawTap = damp(state.smoothMousePawTap, targetMousePawTap, 12.0, dt);
  state.smoothMouseWatch = damp(state.smoothMouseWatch, targetMouseWatch, 6.0, dt);

  const mouseActive = state.smoothMouseProgress > 0.008;
  const interruptActive = state.smoothInterruptProgress > 0.008;
  let interruptOffset: CatInterruptOffset;
  if (mouseActive) {
    const mp = evaluateMouseCuriosityPath(state.smoothMouseProgress);
    interruptOffset = {
      x: mp.x,
      y: 0,
      z: mp.z,
      yawOffset: mp.yawOffset,
      walkAmount: state.smoothMouseWalk,
      nudgeAmount: 0,
      sniffAmount: state.smoothMouseSniff,
      headTiltAmount: state.smoothMouseTilt,
      pawTapAmount: state.smoothMousePawTap,
      watchAmount: state.smoothMouseWatch,
      mode: 'mouse_curiosity',
      active: true,
    };
  } else if (interruptActive) {
    interruptOffset = {
      x: CAT_INTERRUPT_OFFSET_X * state.smoothInterruptProgress,
      y: 0,
      z: CAT_INTERRUPT_OFFSET_Z * state.smoothInterruptProgress,
      yawOffset: CAT_INTERRUPT_YAW_OFFSET * state.smoothInterruptProgress,
      walkAmount: state.smoothInterruptWalk,
      nudgeAmount: state.smoothInterruptNudge,
      sniffAmount: 0,
      headTiltAmount: 0,
      pawTapAmount: 0,
      watchAmount: 0,
      mode: 'keyboard_interrupt',
      active: true,
    };
  } else {
    interruptOffset = { ...NEUTRAL_INTERRUPT_OFFSET };
  }

  return {
    state,
    pose: {
      phase: state.phase,
      torsoPitch: state.smoothTorsoPitch,
      torsoRoll: state.smoothTorsoRoll,
      torsoYaw: state.smoothTorsoYaw,
      breathY,
      shoulderLift: state.smoothShoulderLift,
      shoulderRollL: state.smoothShoulderRollL,
      shoulderRollR: state.smoothShoulderRollR,
      headPitch: state.smoothHeadPitch,
      headYaw: state.smoothHeadYaw,
      headRoll: state.smoothHeadRoll,
      blinkAmount,
      eyeOffsetX,
      eyeOffsetY,
      browLift,
      smileBoost: state.smoothSmileBoost,
      headphoneAdjustAmount: state.smoothHeadphoneAdjust,
      headphoneAdjustSide: state.headphoneAdjustSide,
      leftHandTarget: { ...state.smoothLeftHand },
      rightHandTarget: { ...state.smoothRightHand },
      leftElbowPole,
      rightElbowPole,
      leftWristPitch: state.smoothLeftWristPitch,
      rightWristPitch: state.smoothRightWristPitch,
      leftWristRoll: state.smoothLeftWristRoll,
      rightWristRoll: state.smoothRightWristRoll,
      leftFingers,
      rightFingers,
      pettingContact: state.smoothPetContact > 0.45,
      pettingAmount: state.smoothPetContact,
      lookingAtCatAmount: state.smoothLookAtCat,
      catSlowBlinkAmount: state.smoothCatSlowBlink,
      requestCatStretch,
      interruptOffset,
    },
  };
}
