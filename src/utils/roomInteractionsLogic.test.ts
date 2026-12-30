import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOKMARK_FALL_COOLDOWN_SEC,
  createCalendarFlipState,
  createInitialFallingBookmarkState,
  formatVisitorLocalCalendarDate,
  getWindowOpenTargetMix,
  computeIndoorBreeze,
  pickupFallingBookmark,
  stepCalendarFlip,
  stepFallingBookmark,
  stepWindowSashMix,
  toggleWindowOpenState,
  triggerBookmarkBookInteraction,
} from './roomInteractionsLogic';
import { selectInteractiveHit } from './easterEggLogic';
import {
  CAT_SLEEPING_SPOTS,
  createInitialCatState,
  stepCatBehavior,
} from './catBehaviorLogic';

test('shared window state toggles cleanly, animates smoothly, and strictly gates indoor breeze', () => {
  assert.equal(toggleWindowOpenState('closed'), 'open');
  assert.equal(toggleWindowOpenState('open'), 'closed');
  assert.equal(getWindowOpenTargetMix('closed'), 0);
  assert.equal(getWindowOpenTargetMix('open'), 1);

  // Strictly zero indoor breeze & zero audio when window is closed across all seasons
  for (const season of ['winter', 'spring', 'summer', 'autumn'] as const) {
    const closed = computeIndoorBreeze(0, season, 4.2);
    assert.equal(closed.strength, 0);
    assert.equal(closed.sway, 0);
    assert.equal(closed.paperFlutter, 0);
    assert.equal(closed.audioLevel, 0);
  }

  // Gentle non-stormy breeze when window is open
  const openSummer = computeIndoorBreeze(1, 'summer', 2.4);
  const openWinter = computeIndoorBreeze(1, 'winter', 2.4);
  assert.ok(openSummer.strength > 0.15 && openSummer.strength <= 0.95);
  assert.ok(openWinter.strength > 0.1 && openWinter.strength <= openSummer.strength);
  assert.ok(openSummer.audioLevel > 0 && openSummer.audioLevel <= 1);

  // Sash smoothly interpolates and settles cleanly
  let mix = 0;
  let settled = false;
  for (let i = 0; i < 60; i++) {
    const res = stepWindowSashMix(mix, 1, 0.05);
    mix = res.mix;
    settled = res.settled;
  }
  assert.equal(mix, 1);
  assert.equal(settled, true);
});

test('flip desk calendar formats visitor local date and performs page-flip animation on day rollover', () => {
  const dec24 = formatVisitorLocalCalendarDate(new Date('2026-12-24T12:00:00Z'), 'UTC', 'en-US');
  const dec25 = formatVisitorLocalCalendarDate(new Date('2026-12-25T12:00:00Z'), 'UTC', 'en-US');
  assert.equal(dec24.dateKey, '2026-12-24');
  assert.equal(dec24.monthShort, 'DEC');
  assert.equal(dec24.dayNumber, '24');
  assert.equal(dec24.weekdayShort, 'THU');
  assert.equal(dec25.dateKey, '2026-12-25');

  let state = createCalendarFlipState(dec24);
  assert.equal(state.flippingFrom, null);

  // Trigger rollover flip
  state = stepCalendarFlip(state, dec25, 0.05);
  assert.equal(state.flippingFrom?.dateKey, '2026-12-24');
  assert.equal(state.displayed.dateKey, '2026-12-25');
  assert.ok(state.flipProgress >= 0 && state.flipProgress < 1);

  // Finish flip animation cleanly
  for (let i = 0; i < 20; i++) {
    state = stepCalendarFlip(state, dec25, 0.06);
  }
  assert.equal(state.flippingFrom, null);
  assert.equal(state.flipsCompleted, 1);
});

test('falling bookshelf bookmark falls under gravity, lands without sinking, respects cooldown, and returns on pickup', () => {
  const start = { x: 1.39, y: 1.448, z: 1.5 };
  const rest = { x: 1.66, y: 0.451, z: 0.71 };
  let state = createInitialFallingBookmarkState(start, rest);
  assert.equal(state.phase, 'in_book');

  const dropRes = triggerBookmarkBookInteraction(state);
  assert.equal(dropRes.didDrop, true);
  state = dropRes.state;
  assert.equal(state.phase, 'falling');

  // Step through gravity fall until settled cleanly on window seat cushion
  for (let i = 0; i < 160; i++) {
    state = stepFallingBookmark(state, 0.04, 0.45);
    assert.ok(state.pos.y >= rest.y - 1e-6, 'bookmark must never pass through cushion surface');
  }
  assert.equal(state.phase, 'resting');
  assert.equal(state.pos.y, rest.y);

  // Pick up bookmark -> smoothly arcs back into the book
  const pick = pickupFallingBookmark(state);
  assert.equal(pick.didReturn, true);
  state = pick.state;
  for (let i = 0; i < 40; i++) {
    state = stepFallingBookmark(state, 0.04, 0);
  }
  assert.equal(state.phase, 'in_book');
  assert.equal(state.pos.y, start.y);

  // Cooldown prevents repeated immediate dropping
  const spam = triggerBookmarkBookInteraction(state);
  assert.equal(spam.didDrop, false);
  assert.ok(state.cooldownTimer > 0 && state.cooldownTimer <= BOOKMARK_FALL_COOLDOWN_SEC);
});

test('cat watches outside facing +X at the window seat and reacts to breeze only when window is open', () => {
  let state = {
    ...createInitialCatState(),
    phase: 'watching_window' as const,
    currentSpot: 5 as const,
    targetSpot: 5 as const,
    phaseElapsed: 0.2,
    energy: 0.8,
    path: [{ ...CAT_SLEEPING_SPOTS[5].pos }],
    pathLength: 0,
  };

  const closedStep = stepCatBehavior(state, 0.05, 5.0, 0);
  assert.equal(closedStep.pose.breezeReactAmount, 0);
  assert.ok(closedStep.pose.yaw > 1.2 && closedStep.pose.yaw < 2.0, 'cat should face outside window (+X)');

  const openStep = stepCatBehavior(state, 0.05, 5.0, 1);
  assert.ok((openStep.pose.breezeReactAmount ?? 0) > 0.9);
  assert.ok(Math.abs(openStep.pose.yaw - Math.PI / 2) < 0.2);
});

test('selectInteractiveHit prioritizes window handle over curtains/sash and falling bookmark over shelf book', () => {
  assert.equal(selectInteractiveHit(['curtains', 'window-handle']), 'window-handle');
  assert.equal(selectInteractiveHit(['window-sash', 'window-handle']), 'window-handle');
  assert.equal(selectInteractiveHit(['shelf-book', 'falling-bookmark']), 'falling-bookmark');
  assert.equal(selectInteractiveHit(['curtains']), 'curtains');
});
