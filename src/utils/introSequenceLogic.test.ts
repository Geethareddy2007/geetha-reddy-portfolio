import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INTRO_CAT_CUSHION_POS,
  INTRO_CAT_LAP_POS,
  INTRO_CHAIR_SEATED_POS,
  INTRO_STANDING_FLOOR_Y,
  INTRO_T_COMPLETE,
  INTRO_T_NOTICE_START,
  INTRO_T_PUT_CAT_START,
  INTRO_T_STAND_START,
  INTRO_T_WALK_START,
  INTRO_WINDOW_SEAT_PERSON_POS,
  createInitialIntroState,
  stepIntroSequence,
  type IntroPhase,
} from './introSequenceLogic.ts';
import { WINDOW_SILL_Y } from './catBehaviorLogic.ts';

test('cinematic intro starts seated by window with white cat in lap and plays smoothly to chair completion', () => {
  let state = createInitialIntroState(false);
  assert.equal(state.phase, 'window_relax');
  assert.equal(state.hasCompleted, false);

  const phasesSeen = new Set<IntroPhase>([state.phase]);
  let prevPos = { ...INTRO_WINDOW_SEAT_PERSON_POS };
  let prevCatPos = { ...INTRO_CAT_LAP_POS };
  let sawMusicEnjoyment = false;
  let sawCatPetting = false;
  let sawCatSupportHold = false;
  let sawAlternatingWalkLegs = false;
  let maxPersonStep = 0;
  let maxCatStep = 0;
  let noticeTime = -1;
  let catLandedBeforeRelease = false;

  const dt = 0.04;
  for (let i = 0; i < Math.ceil((INTRO_T_COMPLETE + 1.0) / dt); i++) {
    const res = stepIntroSequence(state, dt, false);
    state = res.state;
    const p = res.pose;
    phasesSeen.add(p.phase);

    if (p.phase === 'window_relax' && p.musicEnjoyment > 0.8) sawMusicEnjoyment = true;
    if (p.phase === 'window_relax' && p.catPetAmount > 0.6) sawCatPetting = true;
    if (p.phase === 'notice_visitor' && noticeTime < 0) noticeTime = state.elapsed;
    if (p.phase === 'put_cat_down' && p.catHeldAmount > 0.7) sawCatSupportHold = true;
    if (p.phase === 'put_cat_down' && p.phaseProgress > 0.74 && p.catWorldPos.y <= WINDOW_SILL_Y + 0.025) {
      catLandedBeforeRelease = true;
    }
    if (p.phase === 'walk_to_chair' && Math.abs(p.leftLeg.hipPitch - p.rightLeg.hipPitch) > 0.35) {
      sawAlternatingWalkLegs = true;
    }

    const personStep = Math.hypot(
      p.personWorldPos.x - prevPos.x,
      p.personWorldPos.y - prevPos.y,
      p.personWorldPos.z - prevPos.z
    );
    const catStep = Math.hypot(
      p.catWorldPos.x - prevCatPos.x,
      p.catWorldPos.y - prevCatPos.y,
      p.catWorldPos.z - prevCatPos.z
    );
    maxPersonStep = Math.max(maxPersonStep, personStep);
    maxCatStep = Math.max(maxCatStep, catStep);
    prevPos = p.personWorldPos;
    prevCatPos = p.catWorldPos;

    // Never allow cat below cushion surface
    assert.ok(p.catWorldPos.y >= WINDOW_SILL_Y - 1e-4, `cat sank below cushion at ${p.phase}`);
  }

  assert.equal(phasesSeen.has('window_relax'), true);
  assert.equal(phasesSeen.has('notice_visitor'), true);
  assert.equal(phasesSeen.has('put_cat_down'), true);
  assert.equal(phasesSeen.has('stand_up'), true);
  assert.equal(phasesSeen.has('walk_to_chair'), true);
  assert.equal(phasesSeen.has('turn_and_sit'), true);
  assert.equal(phasesSeen.has('completed'), true);
  assert.equal(sawMusicEnjoyment, true);
  assert.equal(sawCatPetting, true);
  assert.equal(sawCatSupportHold, true);
  assert.equal(catLandedBeforeRelease, true);
  assert.equal(sawAlternatingWalkLegs, true);
  assert.ok(noticeTime >= INTRO_T_NOTICE_START && noticeTime <= 2.1, 'notices visitor within ~2 seconds');
  assert.ok(maxPersonStep < 0.22, `no person teleport jump (max=${maxPersonStep})`);
  assert.ok(maxCatStep < 0.14, `no cat teleport jump (max=${maxCatStep})`);

  // Ends cleanly seated in gaming chair facing monitor (-Z, yaw = 0)
  const finalRes = stepIntroSequence(state, 0.1, false);
  assert.equal(finalRes.state.hasCompleted, true);
  assert.equal(finalRes.pose.active, false);
  assert.equal(finalRes.pose.controllingCat, false);
  assert.deepEqual(finalRes.pose.personWorldPos, INTRO_CHAIR_SEATED_POS);
  assert.equal(finalRes.pose.personYaw, 0);
  assert.deepEqual(finalRes.pose.catWorldPos, INTRO_CAT_CUSHION_POS);
  assert.ok(INTRO_STANDING_FLOOR_Y > INTRO_WINDOW_SEAT_PERSON_POS.y);
  assert.ok(INTRO_T_PUT_CAT_START < INTRO_T_STAND_START && INTRO_T_STAND_START < INTRO_T_WALK_START);
});

test('cinematic intro skips cleanly under reduced motion and never restarts after completion', () => {
  const rm = createInitialIntroState(true);
  assert.equal(rm.phase, 'completed');
  assert.equal(rm.hasCompleted, true);
  const res = stepIntroSequence(rm, 0.5, false);
  assert.equal(res.state.hasCompleted, true);
  assert.equal(res.pose.active, false);
  assert.deepEqual(res.pose.personWorldPos, INTRO_CHAIR_SEATED_POS);
});

test('Geetha faces visitor camera on window couch and places cat along collision-free side arc', async () => {
  const { sampleCatPlacementArc } = await import('./introSequenceLogic.ts');
  const { CAT_SLEEPING_SPOTS } = await import('./catBehaviorLogic.ts');

  // Exact handoff match: zero jump when intro ends and autonomous cat takes over
  assert.deepEqual(CAT_SLEEPING_SPOTS[5].pos, INTRO_CAT_CUSHION_POS);

  // Camera sits at (-4.12, 3.08, 6.28); exact angle from Geetha (1.60, -0.04) -> camera
  const camYaw = Math.atan2(-( -4.12 - INTRO_WINDOW_SEAT_PERSON_POS.x), -(6.28 - INTRO_WINDOW_SEAT_PERSON_POS.z));
  let state = createInitialIntroState(false);
  let checkedNoticeFacing = false;
  for (let i = 0; i < 60; i++) {
    const res = stepIntroSequence(state, 0.05, false);
    state = res.state;
    const p = res.pose;
    if (p.phase === 'notice_visitor' && p.phaseProgress > 0.7) {
      const totalHeadYaw = p.personYaw + p.torsoYaw + p.headYaw;
      let diff = ((totalHeadYaw - camYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      assert.ok(Math.abs(diff) < 0.3, `Geetha should face visitor camera (diff=${diff.toFixed(3)})`);
      checkedNoticeFacing = true;
    }
  }
  assert.equal(checkedNoticeFacing, true);

  // Validate every sample along the cat placement arc stays clear of Geetha's torso cylinder & cushion interior
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const pt = sampleCatPlacementArc(t);
    assert.ok(pt.y >= WINDOW_SILL_Y - 1e-4, `cat stays on/above cushion at t=${t}`);
    // Never pass backward through Geetha's chest/hip (x > 1.60 while near her z = -0.04)
    if (pt.z < 0.25) {
      assert.ok(pt.x < INTRO_WINDOW_SEAT_PERSON_POS.x - 0.14, `cat clips torso at t=${t}: x=${pt.x}`);
    }
    // Always maintain clear distance from Geetha's torso core
    const torsoDist = Math.hypot(pt.x - INTRO_WINDOW_SEAT_PERSON_POS.x, pt.z - INTRO_WINDOW_SEAT_PERSON_POS.z);
    assert.ok(torsoDist > 0.20, `cat too close to Geetha torso at t=${t}: dist=${torsoDist.toFixed(3)}`);
  }

  // Final cushion placement sits clearly beside Geetha on the empty pink couch (well clear of pillows)
  assert.ok(INTRO_CAT_CUSHION_POS.z - INTRO_WINDOW_SEAT_PERSON_POS.z >= 0.5);
  assert.ok(INTRO_CAT_CUSHION_POS.x >= 1.325 + 0.25 && INTRO_CAT_CUSHION_POS.x <= 2.35);
});
