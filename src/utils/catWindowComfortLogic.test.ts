import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THROW_FOLDED_POS,
  THROW_HALF_THICKNESS,
  THROW_LAP_DRAPE_POS,
  THROW_NUDGED_POS,
  createInitialCatWindowComfortState,
  stepCatWindowComfort,
} from './catWindowComfortLogic.ts';
import { WINDOW_SILL_Y } from './catBehaviorLogic.ts';

test('closed window produces zero cool-breeze reactions and keeps pink lap throw neatly folded', () => {
  let state = createInitialCatWindowComfortState();
  for (let i = 0; i < 40; i++) {
    const res = stepCatWindowComfort(state, {
      dtSeconds: 0.1,
      windowOpenMix: 0,
      catSpot: 5,
      catPhase: 'idle',
      geethaAtWindow: true,
      geethaAtDesk: false,
      interactionLocked: false,
      reducedMotion: false,
    });
    state = res.state;
    assert.equal(res.frame.breezeEnjoyAmount, 0);
    assert.equal(res.frame.whiskerTwitchAmount, 0);
    assert.equal(res.frame.relaxBlinkAmount, 0);
    assert.equal(res.frame.throwPhase, 'folded');
    assert.deepEqual(res.frame.throwPos, THROW_FOLDED_POS);
    assert.equal(res.frame.throwCoverMix, 0);
  }
});

test('open window near Geetha on bench makes cat enjoy breeze, nudge throw flush on cushion, and Geetha drape it', () => {
  let state = createInitialCatWindowComfortState();
  const seenPhases = new Set<string>([state.throwPhase]);
  let maxCover = 0;

  for (let i = 0; i < 120; i++) {
    const res = stepCatWindowComfort(state, {
      dtSeconds: 0.1,
      windowOpenMix: 1,
      catSpot: 5,
      catPhase: 'idle',
      geethaAtWindow: true,
      geethaAtDesk: false,
      interactionLocked: false,
      reducedMotion: false,
    });
    state = res.state;
    seenPhases.add(res.frame.throwPhase);
    maxCover = Math.max(maxCover, res.frame.throwCoverMix);
    assert.ok(res.frame.breezeEnjoyAmount > 0.9);
    assert.ok(res.frame.whiskerTwitchAmount > 0.7);
    // Throw must stay flush on cushion while being nudged (zero floating or sinking)
    if (res.frame.throwPhase === 'cat_nudging') {
      assert.equal(res.frame.throwPos.y, WINDOW_SILL_Y + THROW_HALF_THICKNESS);
    }
    if (res.frame.throwPhase === 'cozy_covered') {
      assert.deepEqual(res.frame.throwPos, THROW_LAP_DRAPE_POS);
      assert.equal(res.frame.throwCoverMix, 1);
    }
  }

  assert.equal(seenPhases.has('cat_approaching'), true);
  assert.equal(seenPhases.has('cat_nudging'), true);
  assert.equal(seenPhases.has('geetha_noticing'), true);
  assert.equal(seenPhases.has('geetha_draping'), true);
  assert.equal(seenPhases.has('cozy_covered'), true);
  assert.equal(maxCover, 1);
  assert.ok(THROW_NUDGED_POS.z < THROW_FOLDED_POS.z);
});

test('open window while Geetha works at desk occasionally prompts cat to walk toward her chair', () => {
  let state = createInitialCatWindowComfortState();
  let triggered = 0;

  for (let i = 0; i < 200; i++) {
    const res = stepCatWindowComfort(state, {
      dtSeconds: 0.1,
      windowOpenMix: 1,
      catSpot: 5,
      catPhase: 'watching_window',
      geethaAtWindow: false,
      geethaAtDesk: true,
      interactionLocked: false,
      reducedMotion: false,
    });
    state = res.state;
    if (res.frame.shouldWalkToGeethaDesk) triggered += 1;
  }

  assert.ok(triggered >= 1, 'cat should occasionally walk from open window to Geetha at desk');
  assert.equal(state.throwPhase, 'folded');
});
