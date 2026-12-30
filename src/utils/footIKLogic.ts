/**
 * Pure decoupled two-bone seated Foot IK & ground-contact math for Geetha.
 * Zero Three.js or DOM imports so every seating & floor-contact invariant is
 * verified with millimeter accuracy via `node:test`.
 */

import type { IntroLegPose } from './introSequenceLogic.ts';

// Exact anatomical anime leg proportions in personGroup local units
// Matches buildGeethaLimbs.ts 1:1 (ratio leg:torso ≈ 1.56 for natural graceful anime posture)
export const LEG_THIGH_LEN = 0.375;
export const LEG_SHIN_LEN = 0.402;
export const LEG_SOLE_OFFSET_Y = 0.054;
export const LEG_TOTAL_LEN = LEG_THIGH_LEN + LEG_SHIN_LEN + LEG_SOLE_OFFSET_Y; // 0.831 local

// Exact world-space ground surfaces (verified directly from buildRoomScene.ts geometry)
export const HARDWOOD_FLOOR_Y = 0.0;
export const RUG_TOP_Y = 0.036; // rugMesh.position.y (0.028) + bevelThickness (0.008)
export const CHAIR_SEAT_TOP_Y = 0.6569; // 0.48656 * chairGroup.scale.y (1.35)
export const HIP_TO_CUSHION_RADIUS_LOCAL = 0.066; // upper thigh underside radius

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Exact floor elevation at any world (x, z) coordinate inside the GIGI room:
 * returns RUG_TOP_Y (0.036) on the tufted wavy pink carpet and 0.0 on hardwood.
 */
export function getFloorHeightAtWorld(x: number, z: number): number {
  const rx = (x + 1.28) / 1.63;
  const rz = (z + 0.24) / 1.24;
  const d = Math.hypot(rx, rz);
  return RUG_TOP_Y * (1 - smoothstep((d - 0.86) / 0.18));
}

export interface FootIKResult extends IntroLegPose {
  /** World-space knee height (meters) after applying hipPitch. */
  kneeWorldY: number;
  /** World-space ankle pivot height (meters). */
  ankleWorldY: number;
  /** World-space flat shoe sole bottom height (meters). */
  soleWorldY: number;
  /** Forward horizontal foot reach (meters along person local -Z). */
  footForwardWorld: number;
}

/**
 * Solves exact seated hipPitch, kneeBend, and level-preserving anklePitch so the
 * thigh rests naturally on the seat surface while the flat shoe sole sits flush
 * on `targetFloorY` with zero floating and zero floor clipping.
 *
 * Sign convention matches buildGeethaLimbs.ts (local forward = -Z, right-hand rule around +X):
 *   hipPitch  > 0 swings thigh forward (-Z) from straight down (-Y)
 *   kneeBend  > 0 bends shin backward (+Z) relative to thigh
 *   worldShinAngleFromDown = hipPitch - kneeBend (positive = shin leans forward, 0 = vertical)
 *   anklePitch = 0 keeps sole perfectly flat & horizontal on the floor!
 */
export function solveSeatedFootIK(params: {
  hipWorldY: number;
  targetFloorY: number;
  personScale: number;
  /** Slight natural thigh slope relative to horizontal (rad; positive = knee slightly lower). */
  thighPitchRad?: number;
  /** Slight toe elevation adjustment (rad; 0 = completely flat planted sole). */
  anklePitchRad?: number;
}): FootIKResult {
  const {
    hipWorldY,
    targetFloorY,
    personScale,
    thighPitchRad = 1.54,
    anklePitchRad = 0,
  } = params;

  const thighWorld = LEG_THIGH_LEN * personScale;
  const shinWorld = LEG_SHIN_LEN * personScale;
  const soleWorld = LEG_SOLE_OFFSET_Y * personScale;

  const hipPitch = clamp(thighPitchRad, 0.2, Math.PI * 0.56);
  const kneeWorldY = hipWorldY - thighWorld * Math.cos(hipPitch);
  const kneeForward = thighWorld * Math.sin(hipPitch);

  const ankleTargetWorldY = targetFloorY + soleWorld;
  const requiredVerticalDrop = kneeWorldY - ankleTargetWorldY;

  // Solve shin inclination from straight down so ankle hits targetFloorY + soleWorld exactly
  const cosShin = clamp(requiredVerticalDrop / shinWorld, -0.25, 1.0);
  const shinForwardFromDown = Math.acos(cosShin); // >= 0: shin angled gently forward toward toes

  // worldShinAngleFromDown = hipPitch - kneeBend  =>  kneeBend = hipPitch - shinForwardFromDown
  let kneeBend = hipPitch - shinForwardFromDown;
  let adjustedHipPitch = hipPitch;

  // If the seat is exceptionally high and shin alone cannot reach vertically, lower thigh gently
  if (requiredVerticalDrop > shinWorld) {
    const neededKneeDrop = requiredVerticalDrop - shinWorld;
    const targetCosHip = clamp(neededKneeDrop / thighWorld, 0, 1);
    adjustedHipPitch = Math.acos(targetCosHip);
    kneeBend = adjustedHipPitch;
  }

  const finalKneeY = hipWorldY - thighWorld * Math.cos(adjustedHipPitch);
  const finalKneeFwd = thighWorld * Math.sin(adjustedHipPitch);
  const worldShinFromDown = adjustedHipPitch - kneeBend;
  const ankleWorldY = finalKneeY - shinWorld * Math.cos(worldShinFromDown);
  const soleWorldY = ankleWorldY - soleWorld;
  const footForwardWorld = finalKneeFwd + shinWorld * Math.sin(worldShinFromDown);

  return {
    hipPitch: adjustedHipPitch,
    kneeBend,
    anklePitch: anklePitchRad,
    kneeWorldY: finalKneeY,
    ankleWorldY,
    soleWorldY,
    footForwardWorld,
  };
}

/**
 * Forward kinematics check returning exact world-space sole height for any leg pose.
 * Used by unit tests and runtime walk-cycle grounding validation.
 */
export function computeFootWorldPosFromPose(
  hipWorldY: number,
  pose: IntroLegPose,
  personScale: number
): { kneeWorldY: number; ankleWorldY: number; soleWorldY: number; footForwardWorld: number } {
  const thighWorld = LEG_THIGH_LEN * personScale;
  const shinWorld = LEG_SHIN_LEN * personScale;
  const soleWorld = LEG_SOLE_OFFSET_Y * personScale;

  const kneeWorldY = hipWorldY - thighWorld * Math.cos(pose.hipPitch);
  const kneeFwd = thighWorld * Math.sin(pose.hipPitch);
  const shinAngle = pose.hipPitch - pose.kneeBend;
  const ankleWorldY = kneeWorldY - shinWorld * Math.cos(shinAngle);
  const footForwardWorld = kneeFwd + shinWorld * Math.sin(shinAngle);
  return {
    kneeWorldY,
    ankleWorldY,
    soleWorldY: ankleWorldY - soleWorld,
    footForwardWorld,
  };
}
