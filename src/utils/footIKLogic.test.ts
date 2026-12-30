import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHAIR_SEAT_TOP_Y,
  computeFootWorldPosFromPose,
  getFloorHeightAtWorld,
  HARDWOOD_FLOOR_Y,
  HIP_TO_CUSHION_RADIUS_LOCAL,
  LEG_SHIN_LEN,
  LEG_SOLE_OFFSET_Y,
  LEG_THIGH_LEN,
  LEG_TOTAL_LEN,
  RUG_TOP_Y,
  solveSeatedFootIK,
} from './footIKLogic.ts';
import { PERSON_BASE_SCALE, PERSON_WORLD_POS } from './personBehaviorLogic.ts';
import { WINDOW_SILL_Y } from './catBehaviorLogic.ts';

test('seated Foot IK grounds both feet flush on rug in gaming chair and hardwood floor on window seat', () => {
  // 1. Gaming chair: thighs rest flush on cushion (0.6569), soles rest flush on rug (0.036)
  const chairFloorY = getFloorHeightAtWorld(PERSON_WORLD_POS.x, PERSON_WORLD_POS.z);
  assert.ok(Math.abs(chairFloorY - RUG_TOP_Y) < 0.002, `Expected rug height ${RUG_TOP_Y}, got ${chairFloorY}`);

  const chairThighBottom = PERSON_WORLD_POS.y - HIP_TO_CUSHION_RADIUS_LOCAL * PERSON_BASE_SCALE;
  assert.ok(
    Math.abs(chairThighBottom - CHAIR_SEAT_TOP_Y) < 0.01,
    `Thigh bottom ${chairThighBottom.toFixed(4)} must rest on chair seat ${CHAIR_SEAT_TOP_Y}`
  );

  const chairIK = solveSeatedFootIK({
    hipWorldY: PERSON_WORLD_POS.y,
    targetFloorY: chairFloorY,
    personScale: PERSON_BASE_SCALE,
    thighPitchRad: 1.54,
  });
  assert.ok(
    Math.abs(chairIK.soleWorldY - RUG_TOP_Y) < 0.002,
    `Chair sole ${chairIK.soleWorldY.toFixed(4)} must contact rug top ${RUG_TOP_Y}`
  );
  assert.ok(chairIK.kneeBend > 1.2 && chairIK.kneeBend < 1.65, `Natural ergonomic knee bend expected, got ${chairIK.kneeBend}`);
  assert.equal(chairIK.anklePitch, 0);

  // 2. Window seat: thighs rest on pink cushion (0.445), soles touch hardwood floor (0.000) without clipping
  const windowHipY = WINDOW_SILL_Y + HIP_TO_CUSHION_RADIUS_LOCAL * PERSON_BASE_SCALE;
  const windowFloorY = getFloorHeightAtWorld(1.62, 0.04);
  assert.ok(Math.abs(windowFloorY - HARDWOOD_FLOOR_Y) < 0.002, `Expected hardwood floor ${HARDWOOD_FLOOR_Y}, got ${windowFloorY}`);

  const windowIK = solveSeatedFootIK({
    hipWorldY: windowHipY,
    targetFloorY: windowFloorY,
    personScale: PERSON_BASE_SCALE,
    thighPitchRad: 1.54,
  });
  assert.ok(
    Math.abs(windowIK.soleWorldY - HARDWOOD_FLOOR_Y) < 0.002,
    `Window sole ${windowIK.soleWorldY.toFixed(4)} must touch hardwood floor ${HARDWOOD_FLOOR_Y}`
  );
  assert.ok(windowIK.kneeBend > 0.5 && windowIK.kneeBend < 1.2, `Relaxed angled window-seat knee bend expected, got ${windowIK.kneeBend}`);

  // 3. Standing forward kinematics check matches total leg length identically
  const standingHipY = LEG_TOTAL_LEN * PERSON_BASE_SCALE;
  const standFK = computeFootWorldPosFromPose(
    standingHipY,
    { hipPitch: 0, kneeBend: 0, anklePitch: 0 },
    PERSON_BASE_SCALE
  );
  assert.ok(Math.abs(standFK.soleWorldY) < 1e-4, `Standing sole should sit at 0.0, got ${standFK.soleWorldY}`);
  assert.ok(LEG_SHIN_LEN > LEG_THIGH_LEN && LEG_SOLE_OFFSET_Y > 0.04, 'Leg proportions follow natural anime ratios');
});
