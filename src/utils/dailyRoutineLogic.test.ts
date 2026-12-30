import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAT_SLEEPING_SPOTS,
  type CatSpotId,
} from './catBehaviorLogic.ts';
import {
  createInitialMonitorWorkspaceState,
  stepMonitorWorkspace,
} from './activityCoordinatorLogic.ts';
import {
  INTRO_CAT_CUSHION_POS,
  INTRO_WINDOW_SEAT_PERSON_POS,
  type IntroLegPose,
} from './introSequenceLogic.ts';
import { LEG_SHIN_LEN, LEG_THIGH_LEN } from './footIKLogic.ts';
import { PERSON_BASE_SCALE } from './personBehaviorLogic.ts';
import {
  CURTAIN_FRONT_X,
  CROSS_LEG_CAT_LAP_POS,
  CROSS_LEG_LEFT_POSE,
  CROSS_LEG_PERSON_POS,
  CROSS_LEG_PERSON_YAW,
  CROSS_LEG_RIGHT_POSE,
  CROSS_LEG_THROW_DRAPE_POS,
  KNEEL_HIP_WORLD_Y,
  KNEEL_KNEE_RADIUS_LOCAL,
  ROUTINE_CLOSE_CURTAINS_DURATION_SEC,
  ROUTINE_CLOSE_WINDOW_DURATION_SEC,
  ROUTINE_OPEN_CURTAINS_DURATION_SEC,
  ROUTINE_PLACE_CAT_DURATION_SEC,
  ROUTINE_RELAX_DURATION_MS,
  ROUTINE_STEP_DOWN_DURATION_SEC,
  ROUTINE_WORK_DURATION_MS,
  STANDING_HIP_BASE_Y,
  WINDOW_BENCH_APPROACH,
  WINDOW_BENCH_KNEEL_POS,
  WINDOW_CLOSE_HANDLE_KNEEL_CLOSED_POS,
  WINDOW_CLOSE_HANDLE_KNEEL_OPEN_POS,
  WINDOW_HANDLE_WORLD_POS,
  WINDOW_SASH_SLIDE_Z,
  buildPathFromCatToWindow,
  buildPathToCat,
  computeCloseCurtainsProbability,
  createInitialDailyRoutineState,
  decideCloseCurtainsOnReturn,
  notifyArrivalComplete,
  stepDailyRoutine,
  type DailyRoutinePhase,
} from './dailyRoutineLogic.ts';

function isInsideDeskFootprint(x: number, z: number): boolean {
  return x > -2.72 && x < 0.36 && z > -1.92 && z < -0.70;
}

function isInsideBenchFootprint(x: number, z: number): boolean {
  return x > 1.35 && x < 2.50 && z > -1.50 && z < 1.30;
}

function assertFinitePose(pose: ReturnType<typeof stepDailyRoutine>['pose']): void {
  const nums = [
    pose.personWorldPos.x,
    pose.personWorldPos.y,
    pose.personWorldPos.z,
    pose.personYaw,
    pose.torsoPitch,
    pose.torsoYaw,
    pose.headPitch,
    pose.headYaw,
    pose.catWorldPos.x,
    pose.catWorldPos.y,
    pose.catWorldPos.z,
    pose.catYaw,
    pose.leftHandTarget.x,
    pose.leftHandTarget.y,
    pose.leftHandTarget.z,
    pose.rightHandTarget.x,
    pose.rightHandTarget.y,
    pose.rightHandTarget.z,
  ];
  for (const n of nums) {
    assert.ok(Number.isFinite(n), `Expected finite pose value, got ${n} in phase ${pose.phase}`);
  }
}

test('ARRIVING keeps the 3-minute work timer frozen until arrival completes', () => {
  let state = createInitialDailyRoutineState(1000, false);
  let now = 1000;
  for (let i = 0; i < 60; i++) {
    now += 1000;
    const step = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase: 'sleeping',
      windowIsOpen: false,
      userInteracting: false,
      reducedMotion: false,
    });
    state = step.state;
    assert.equal(state.phase, 'ARRIVING');
    assert.equal(state.timerElapsedMs, 0);
    assert.equal(step.pose.overridePerson, false);
    assert.equal(step.pose.pauseMonitorWork, true);
  }

  state = notifyArrivalComplete(state, now);
  assert.equal(state.phase, 'WORKING');
  assert.equal(state.timerElapsedMs, 0);
});

test('WORKING runs exact 3 full minutes including background-tab blur wall-clock catch-up', () => {
  let state = notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0);
  let now = 0;

  // Normal 60s of work
  now += 60_000;
  state = stepDailyRoutine(state, {
    nowMs: now,
    dtSeconds: 0.05,
    catWorldPos: { ...INTRO_CAT_CUSHION_POS },
    catYaw: -0.82,
    catSpot: 5,
    catPhase: 'sleeping',
    windowIsOpen: false,
    userInteracting: false,
    reducedMotion: false,
  }).state;
  assert.equal(state.phase, 'WORKING');
  assert.equal(state.timerElapsedMs, 60_000);

  // Simulated 45s browser tab blur (dt clamped small, wall-clock jumps 45s)
  now += 45_000;
  state = stepDailyRoutine(state, {
    nowMs: now,
    dtSeconds: 0.05,
    catWorldPos: { ...INTRO_CAT_CUSHION_POS },
    catYaw: -0.82,
    catSpot: 5,
    catPhase: 'sleeping',
    windowIsOpen: false,
    userInteracting: false,
    reducedMotion: false,
  }).state;
  assert.equal(state.phase, 'WORKING');
  assert.equal(state.timerElapsedMs, 105_000);

  // 74.9s later: still WORKING (just shy of 3 full minutes)
  now += 74_900;
  state = stepDailyRoutine(state, {
    nowMs: now,
    dtSeconds: 0.05,
    catWorldPos: { ...INTRO_CAT_CUSHION_POS },
    catYaw: -0.82,
    catSpot: 5,
    catPhase: 'sleeping',
    windowIsOpen: false,
    userInteracting: false,
    reducedMotion: false,
  }).state;
  assert.equal(state.phase, 'WORKING');

  // Final 100ms hits 180,000 ms -> GETTING_TIRED
  now += 100;
  const tired = stepDailyRoutine(state, {
    nowMs: now,
    dtSeconds: 0.05,
    catWorldPos: { ...INTRO_CAT_CUSHION_POS },
    catYaw: -0.82,
    catSpot: 5,
    catPhase: 'sleeping',
    windowIsOpen: false,
    userInteracting: false,
    reducedMotion: false,
  });
  assert.equal(tired.state.phase, 'GETTING_TIRED');
  assert.equal(tired.pose.pauseMonitorWork, true);
  assert.equal(tired.pose.overridePerson, true);
});

test('Collision-free pickup and return routes work cleanly for ALL 7 cat resting spots', () => {
  for (const spot of CAT_SLEEPING_SPOTS) {
    const toCat = buildPathToCat(spot.id as CatSpotId, spot.pos);
    assert.ok(toCat.length >= 1);
    for (const pt of toCat) {
      assert.ok(
        !isInsideDeskFootprint(pt.x, pt.z),
        `Path to cat spot ${spot.id} clips desk at (${pt.x}, ${pt.z})`
      );
      assert.ok(
        !isInsideBenchFootprint(pt.x, pt.z),
        `Path to cat spot ${spot.id} clips window bench at (${pt.x}, ${pt.z})`
      );
    }

    const last = toCat[toCat.length - 1];
    const toWin = buildPathFromCatToWindow(last);
    assert.ok(toWin.length >= 1);
    for (const pt of toWin) {
      assert.ok(
        !isInsideDeskFootprint(pt.x, pt.z),
        `Path from cat spot ${spot.id} to window clips desk at (${pt.x}, ${pt.z})`
      );
      assert.ok(
        !isInsideBenchFootprint(pt.x, pt.z),
        `Path from cat spot ${spot.id} to window clips window bench at (${pt.x}, ${pt.z})`
      );
    }
  }
});

test('Wakes sleeping cat gently, opens closed window via handle, and skips opening when already open', () => {
  for (const windowStartsOpen of [false, true]) {
    let state = notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0);
    let now = 0;
    let wakeEvents = 0;
    let openWindowEvents = 0;
    let catPhase = 'sleeping';
    let windowOpen = windowStartsOpen;
    let maxRightHandReachDistToHandle = Infinity;

    // Jump straight to end of 3-minute work session
    now += ROUTINE_WORK_DURATION_MS;
    state = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...CAT_SLEEPING_SPOTS[5].pos },
      catYaw: CAT_SLEEPING_SPOTS[5].restYaw,
      catSpot: 5,
      catPhase,
      windowIsOpen: windowOpen,
      userInteracting: false,
      reducedMotion: false,
    }).state;

    for (let i = 0; i < 600 && state.phase !== 'RELAXING'; i++) {
      now += 50;
      const res = stepDailyRoutine(state, {
        nowMs: now,
        dtSeconds: 0.05,
        catWorldPos: { ...CAT_SLEEPING_SPOTS[5].pos },
        catYaw: CAT_SLEEPING_SPOTS[5].restYaw,
        catSpot: 5,
        catPhase,
        windowIsOpen: windowOpen,
        userInteracting: false,
        reducedMotion: false,
      });
      state = res.state;
      assertFinitePose(res.pose);
      if (res.events.requestWakeCat) {
        wakeEvents += 1;
        catPhase = 'waking';
      }
      if (res.events.requestOpenWindow) {
        openWindowEvents += 1;
        windowOpen = true;
      }
      if (res.pose.operatingWindowHandle) {
        // Confirm physical right arm reaches toward the real brass window handle (Z slides -0.72 max)
        const c = Math.cos(res.pose.personYaw);
        const s = Math.sin(res.pose.personYaw);
        const r = res.pose.rightHandTarget;
        const wx = res.pose.personWorldPos.x + (r.x * c + r.z * s) * PERSON_BASE_SCALE;
        const wy = res.pose.personWorldPos.y + r.y * PERSON_BASE_SCALE;
        const wz = res.pose.personWorldPos.z + (-r.x * s + r.z * c) * PERSON_BASE_SCALE;
        const d = Math.hypot(
          wx - WINDOW_HANDLE_WORLD_POS.x,
          wy - WINDOW_HANDLE_WORLD_POS.y,
          wz - WINDOW_HANDLE_WORLD_POS.z
        );
        maxRightHandReachDistToHandle = Math.min(maxRightHandReachDistToHandle, d);
      }
    }

    assert.equal(state.phase, 'RELAXING');
    assert.equal(wakeEvents, 1, 'Sleeping cat must be gently woken once before lifting');
    if (windowStartsOpen) {
      assert.equal(openWindowEvents, 0, 'Must skip opening window when already open');
      assert.equal(state.windowOpensByGeetha, 0);
    } else {
      assert.equal(openWindowEvents, 1, 'Must physically trigger window open once when closed');
      assert.equal(state.windowOpensByGeetha, 1);
      assert.ok(
        maxRightHandReachDistToHandle < 0.72,
        `Expected hand to reach toward brass handle, got closest dist ${maxRightHandReachDistToHandle}`
      );
    }
    assert.equal(state.timerElapsedMs, 0, 'Exact 2-min relax timer starts only once seated');
  }
});

test('16+ continuous simulated minutes: 3+ full repeating cycles preserve paused monitor code session', () => {
  let state = notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0);
  let monitor = createInitialMonitorWorkspaceState(false);

  // Warm up live programming session on the monitor during first work block
  for (let i = 0; i < 120; i++) {
    monitor = stepMonitorWorkspace(monitor, 0.1, 'WORKING', false);
  }
  assert.equal(monitor.mode, 'code_workspace');
  assert.ok(monitor.totalCharsTyped > 20, 'Monitor should have real typed code before break');

  let now = 0;
  let windowOpen = false;
  let catSpot: CatSpotId = 5;
  let catPhase = 'sleeping';
  let savedCharsAtBreak = monitor.totalCharsTyped;
  let savedTabAtBreak = monitor.activeTabIndex;
  let relaxTimerVerified = false;
  const seenPhases = new Set<DailyRoutinePhase>();

  const targetTotalMs = 18 * 60 * 1000;
  const dtSec = 0.1;
  const dtMs = 100;

  while (now < targetTotalMs) {
    now += dtMs;
    const catPos = CAT_SLEEPING_SPOTS[catSpot].pos;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: dtSec,
      catWorldPos: { ...catPos },
      catYaw: CAT_SLEEPING_SPOTS[catSpot].restYaw,
      catSpot,
      catPhase,
      windowIsOpen: windowOpen,
      userInteracting: false,
      reducedMotion: false,
    });
    state = res.state;
    seenPhases.add(state.phase);
    assertFinitePose(res.pose);

    if (res.events.requestWakeCat) catPhase = 'waking';
    if (res.events.requestOpenWindow) windowOpen = true;
    if (res.events.requestCloseWindow) windowOpen = false;
    if (res.events.requestSettleCatOnWindow) {
      catSpot = 5;
      catPhase = 'sleeping';
    }

    if (res.pose.pauseMonitorWork) {
      // Snapshot code progress right as Geetha pauses work
      if (state.phase === 'GETTING_TIRED' && state.phaseElapsedSec <= dtSec * 1.1) {
        savedCharsAtBreak = monitor.totalCharsTyped;
        savedTabAtBreak = monitor.activeTabIndex;
      }
      monitor = stepMonitorWorkspace(monitor, dtSec, 'TAKING_BREAK', false);
      assert.equal(monitor.mode, 'code_workspace', 'Monitor must never clear back to idle desktop');
      assert.equal(monitor.isPaused, true, 'Monitor must stay paused while Geetha is resting');
      assert.equal(monitor.totalCharsTyped, savedCharsAtBreak, 'Code chars must not advance or reset during break');
      assert.equal(monitor.activeTabIndex, savedTabAtBreak, 'Active code tab must stay preserved during break');
    } else {
      monitor = stepMonitorWorkspace(monitor, dtSec, 'WORKING', false);
      assert.equal(monitor.isPaused, false);
    }

    if (res.pose.atWindowRelaxing) {
      assert.equal(res.pose.controlsLapThrow, true, 'Routine must drive existing pink lap throw while relaxing');
      if (state.phaseElapsedSec < 5.3) {
        // Opening 5.2s smoothly transitions from window edge seat into cross-legged pillow posture
        assert.ok(
          isInsideBenchFootprint(res.pose.personWorldPos.x, res.pose.personWorldPos.z),
          'Geetha must stay safely on the pink window couch while settling cross-legged'
        );
      } else {
        assert.ok(
          Math.hypot(
            res.pose.personWorldPos.x - CROSS_LEG_PERSON_POS.x,
            res.pose.personWorldPos.z - CROSS_LEG_PERSON_POS.z
          ) < 0.01,
          'Geetha must stay stably seated cross-legged on the pink window couch while relaxing'
        );
        assert.equal(res.pose.crossLeggedAmount, 1, 'Cross-legged pose must stay held throughout rest of 2-min break');
        assert.ok(
          Math.hypot(
            res.pose.catWorldPos.x - CROSS_LEG_CAT_LAP_POS.x,
            res.pose.catWorldPos.z - CROSS_LEG_CAT_LAP_POS.z
          ) < 0.01,
          'White cat must stay cozy on Geetha\'s crossed lap throughout break'
        );
        assert.equal(res.pose.throwCoverMix, 1, 'Pink lap throw must stay warmly draped throughout break');
      }
      if (state.timerElapsedMs >= ROUTINE_RELAX_DURATION_MS - dtMs) {
        relaxTimerVerified = true;
      }
    }

    if (res.events.requestResumeDeskWork) {
      // Simulate window being closed by visitor on cycle 1 so cycle 2 physically reopens it!
      if (state.cyclesCompleted === 1) {
        windowOpen = false;
      }
    }
  }

  assert.ok(state.cyclesCompleted >= 3, `Expected >= 3 full cycles in 16 min, got ${state.cyclesCompleted}`);
  assert.ok(relaxTimerVerified, 'Expected exact 2-minute relax timer to run to completion');
  assert.ok(state.windowOpensByGeetha >= 2, `Expected Geetha to open window across closed cycles, got ${state.windowOpensByGeetha}`);
  assert.ok(monitor.totalCharsTyped > savedCharsAtBreak, 'Monitor must resume typing new code after returning to desk');
  for (const required of [
    'WORKING',
    'GETTING_TIRED',
    'SEARCHING_FOR_CAT',
    'PICKING_UP_CAT',
    'OPENING_WINDOW',
    'RELAXING',
    'PLACING_CAT_DOWN',
    'CLOSING_WINDOW',
    'RETURNING_TO_DESK',
    'SITTING_AT_DESK',
  ] as DailyRoutinePhase[]) {
    assert.ok(seenPhases.has(required), `Missing expected routine phase: ${required}`);
  }
});

test('Visitor interaction pauses routine timers cleanly without resetting, and reducedMotion stays calm', () => {
  let state = notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0);
  state = stepDailyRoutine(state, {
    nowMs: 50_000,
    dtSeconds: 0.05,
    catWorldPos: { ...INTRO_CAT_CUSHION_POS },
    catYaw: -0.82,
    catSpot: 5,
    catPhase: 'sleeping',
    windowIsOpen: false,
    userInteracting: false,
    reducedMotion: false,
  }).state;
  assert.equal(state.timerElapsedMs, 50_000);

  // Visitor pets cat / interacts for 20s -> timer stays strictly frozen at 50_000 ms
  const paused = stepDailyRoutine(state, {
    nowMs: 70_000,
    dtSeconds: 0.05,
    catWorldPos: { ...INTRO_CAT_CUSHION_POS },
    catYaw: -0.82,
    catSpot: 5,
    catPhase: 'happy',
    windowIsOpen: false,
    userInteracting: true,
    reducedMotion: false,
  });
  assert.equal(paused.state.pausedByUser, true);
  assert.equal(paused.state.timerElapsedMs, 50_000);

  // Reduced motion stays calmly at desk WORKING
  const rm = stepDailyRoutine(createInitialDailyRoutineState(0, true), {
    nowMs: 999_000,
    dtSeconds: 0.05,
    catWorldPos: { ...INTRO_CAT_CUSHION_POS },
    catYaw: -0.82,
    catSpot: 5,
    catPhase: 'sleeping',
    windowIsOpen: false,
    userInteracting: false,
    reducedMotion: true,
  });
  assert.equal(rm.state.phase, 'WORKING');
  assert.equal(rm.pose.overridePerson, false);
});

function rotateY(v: [number, number, number], a: number): [number, number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}

function rotateX(v: [number, number, number], a: number): [number, number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}

function computeLegJointsWorld(side: -1 | 1, leg: IntroLegPose) {
  const toWorld = (local: [number, number, number]) => {
    const r = rotateY(
      [local[0] * PERSON_BASE_SCALE, local[1] * PERSON_BASE_SCALE, local[2] * PERSON_BASE_SCALE],
      CROSS_LEG_PERSON_YAW
    );
    return {
      x: CROSS_LEG_PERSON_POS.x + r[0],
      y: CROSS_LEG_PERSON_POS.y + r[1],
      z: CROSS_LEG_PERSON_POS.z + r[2],
    };
  };
  const hipLocal: [number, number, number] = [side * 0.104, 0, 0];
  const kneeFromHip = rotateY(
    rotateX(rotateY([0, -LEG_THIGH_LEN, 0], leg.hipSpin ?? 0), leg.hipPitch),
    leg.hipYaw ?? 0
  );
  const ankleFromKnee = rotateY(
    rotateX(rotateY(rotateX([0, -LEG_SHIN_LEN, 0], -leg.kneeBend), leg.hipSpin ?? 0), leg.hipPitch),
    leg.hipYaw ?? 0
  );
  return {
    knee: toWorld([
      hipLocal[0] + kneeFromHip[0],
      hipLocal[1] + kneeFromHip[1],
      hipLocal[2] + kneeFromHip[2],
    ]),
    ankle: toWorld([
      hipLocal[0] + kneeFromHip[0] + ankleFromKnee[0],
      hipLocal[1] + kneeFromHip[1] + ankleFromKnee[1],
      hipLocal[2] + kneeFromHip[2] + ankleFromKnee[2],
    ]),
  };
}

test('Cross-legged relaxation pose keeps knees & ankles safely above pink bench and folds throw before standing', () => {
  const seatTopY = 0.445;
  const benchMinX = 1.325;
  const benchMaxX = 2.525;
  const benchMinZ = -1.53;
  const benchMaxZ = 1.33;

  for (const [label, side, leg] of [
    ['left', -1 as const, CROSS_LEG_LEFT_POSE],
    ['right', 1 as const, CROSS_LEG_RIGHT_POSE],
  ] as const) {
    const { knee, ankle } = computeLegJointsWorld(side, leg);
    assert.ok(
      knee.y > seatTopY + 0.04,
      `${label} knee (${knee.y.toFixed(3)}) must clear window couch top (${seatTopY})`
    );
    assert.ok(
      ankle.y > seatTopY + 0.03,
      `${label} ankle (${ankle.y.toFixed(3)}) must clear window couch top (${seatTopY})`
    );
    assert.ok(
      knee.x > benchMinX && knee.x < benchMaxX && knee.z > benchMinZ && knee.z < benchMaxZ,
      `${label} knee (${knee.x.toFixed(3)}, ${knee.z.toFixed(3)}) must stay inside window couch bounds`
    );
    assert.ok(
      ankle.x > benchMinX && ankle.x < benchMaxX && ankle.z > benchMinZ && ankle.z < benchMaxZ,
      `${label} ankle (${ankle.x.toFixed(3)}, ${ankle.z.toFixed(3)}) must stay inside window couch bounds`
    );
  }

  // Walk cleanly into RELAXING and verify smooth throw unfold -> full cozy hold -> fold before stand-up
  let state = notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0);
  let now = ROUTINE_WORK_DURATION_MS;
  let catPhase = 'sleeping';
  let windowOpen = true;
  state = stepDailyRoutine(state, {
    nowMs: now,
    dtSeconds: 0.05,
    catWorldPos: { ...INTRO_CAT_CUSHION_POS },
    catYaw: -0.82,
    catSpot: 5,
    catPhase,
    windowIsOpen: windowOpen,
    userInteracting: false,
    reducedMotion: false,
  }).state;

  for (let i = 0; i < 600 && state.phase !== 'RELAXING'; i++) {
    now += 50;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase,
      windowIsOpen: windowOpen,
      userInteracting: false,
      reducedMotion: false,
    });
    state = res.state;
    if (res.events.requestWakeCat) catPhase = 'waking';
    if (res.events.requestOpenWindow) windowOpen = true;
  }
  assert.equal(state.phase, 'RELAXING');

  // Verify initial unfold (0 -> 1) over the first ~5.2s
  let maxCoverSeen = 0;
  let sawStartFolded = false;
  for (let i = 0; i < 120; i++) {
    now += 50;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase: 'sleeping',
      windowIsOpen: true,
      userInteracting: false,
      reducedMotion: false,
    });
    state = res.state;
    if (i === 0 && res.pose.throwCoverMix === 0) sawStartFolded = true;
    maxCoverSeen = Math.max(maxCoverSeen, res.pose.throwCoverMix);
  }
  assert.equal(sawStartFolded, true, 'Pink lap throw must start folded beside pillows (no pop-in)');
  assert.equal(maxCoverSeen, 1, 'Pink lap throw must finish draped over crossed lap & cat');
  assert.ok(
    Math.hypot(
      CROSS_LEG_THROW_DRAPE_POS.x - CROSS_LEG_CAT_LAP_POS.x,
      CROSS_LEG_THROW_DRAPE_POS.z - CROSS_LEG_CAT_LAP_POS.z
    ) < 0.08,
    'Draped throw center must stay aligned with the cat on Geetha\'s crossed lap'
  );

  // Jump to end of 2-min break -> enter PLACING_CAT_DOWN and verify throw folds away before standing
  now += ROUTINE_RELAX_DURATION_MS;
  const startExit = stepDailyRoutine(state, {
    nowMs: now,
    dtSeconds: 0.05,
    catWorldPos: { ...CROSS_LEG_CAT_LAP_POS },
    catYaw: 1.56,
    catSpot: 5,
    catPhase: 'sleeping',
    windowIsOpen: true,
    userInteracting: false,
    reducedMotion: false,
  });
  state = startExit.state;
  assert.equal(state.phase, 'PLACING_CAT_DOWN');

  let throwFoldedBeforeRise = false;
  const steps = Math.ceil(ROUTINE_PLACE_CAT_DURATION_SEC / 0.05) + 4;
  for (let i = 0; i < steps && state.phase === 'PLACING_CAT_DOWN'; i++) {
    now += 50;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...CROSS_LEG_CAT_LAP_POS },
      catYaw: 1.56,
      catSpot: 5,
      catPhase: 'sleeping',
      windowIsOpen: true,
      randomFn: () => 0.99,
      userInteracting: false,
      reducedMotion: false,
    });
    state = res.state;
    if (res.pose.throwCoverMix === 0 && res.pose.personWorldPos.y < CROSS_LEG_PERSON_POS.y + 0.08) {
      throwFoldedBeforeRise = true;
    }
  }
  assert.equal(throwFoldedBeforeRise, true, 'Pink lap throw must be folded away before Geetha stands up');
  assert.equal(state.phase, 'CLOSING_WINDOW', 'Open window must trigger CLOSING_WINDOW before desk return');
});

test('Curtain routine: closed curtains are physically opened once before rest without touching window state', () => {
  let state = notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0);
  let now = ROUTINE_WORK_DURATION_MS;
  let curtainsOpen = false;
  let windowOpen = true;
  let catPhase = 'sleeping';
  let curtainOpenEvents = 0;
  let windowOpenEventsDuringCurtains = 0;
  let sawOpeningCurtains = false;
  let maxCurtainTouch = 0;
  let closestHandToCurtainX = Infinity;

  state = stepDailyRoutine(state, {
    nowMs: now,
    dtSeconds: 0.05,
    catWorldPos: { ...INTRO_CAT_CUSHION_POS },
    catYaw: -0.82,
    catSpot: 5,
    catPhase,
    windowIsOpen: windowOpen,
    curtainsAreOpen: curtainsOpen,
    userInteracting: false,
    reducedMotion: false,
  }).state;

  for (let i = 0; i < 650 && state.phase !== 'RELAXING'; i++) {
    now += 50;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase,
      windowIsOpen: windowOpen,
      curtainsAreOpen: curtainsOpen,
      userInteracting: false,
      reducedMotion: false,
    });
    state = res.state;
    assertFinitePose(res.pose);
    if (res.events.requestWakeCat) catPhase = 'waking';
    if (res.pose.operatingCurtains) {
      sawOpeningCurtains = true;
      maxCurtainTouch = Math.max(maxCurtainTouch, res.pose.curtainTouchStrength);
      if (res.events.requestOpenWindow) windowOpenEventsDuringCurtains += 1;
      const c = Math.cos(res.pose.personYaw);
      const s = Math.sin(res.pose.personYaw);
      const l = res.pose.leftHandTarget;
      const wx = res.pose.personWorldPos.x + (l.x * c + l.z * s) * PERSON_BASE_SCALE;
      closestHandToCurtainX = Math.min(closestHandToCurtainX, Math.abs(wx - CURTAIN_FRONT_X));
    }
    if (res.events.requestOpenCurtains) {
      curtainOpenEvents += 1;
      curtainsOpen = true;
    }
  }

  assert.equal(sawOpeningCurtains, true, 'Must enter OPENING_CURTAINS when curtains start closed');
  assert.equal(curtainOpenEvents, 1, 'Must emit requestOpenCurtains exactly once');
  assert.equal(curtainsOpen, true);
  assert.equal(windowOpenEventsDuringCurtains, 0, 'Curtain routine must never emit requestOpenWindow');
  assert.equal(state.curtainOpensByGeetha, 1);
  assert.equal(state.phase, 'RELAXING');
  assert.ok(maxCurtainTouch > 0.2, 'Curtain fabric touch ripple must respond to Geetha\'s hands');
  assert.ok(
    closestHandToCurtainX < 0.05,
    `Expected hand to reach curtain plane x=${CURTAIN_FRONT_X}, got offset ${closestHandToCurtainX}`
  );
});

test('Curtain routine: already-open curtains are left untouched before resting', () => {
  let state = notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0);
  let now = ROUTINE_WORK_DURATION_MS;
  let catPhase = 'sleeping';
  let sawOpeningCurtains = false;
  let curtainOpenEvents = 0;

  state = stepDailyRoutine(state, {
    nowMs: now,
    dtSeconds: 0.05,
    catWorldPos: { ...INTRO_CAT_CUSHION_POS },
    catYaw: -0.82,
    catSpot: 5,
    catPhase,
    windowIsOpen: true,
    curtainsAreOpen: true,
    userInteracting: false,
    reducedMotion: false,
  }).state;

  for (let i = 0; i < 650 && state.phase !== 'RELAXING'; i++) {
    now += 50;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase,
      windowIsOpen: true,
      curtainsAreOpen: true,
      userInteracting: false,
      reducedMotion: false,
    });
    state = res.state;
    if (res.events.requestWakeCat) catPhase = 'waking';
    if (res.state.phase === 'OPENING_CURTAINS' || res.pose.operatingCurtains) sawOpeningCurtains = true;
    if (res.events.requestOpenCurtains) curtainOpenEvents += 1;
  }

  assert.equal(state.phase, 'RELAXING');
  assert.equal(sawOpeningCurtains, false, 'Must skip OPENING_CURTAINS when already open');
  assert.equal(curtainOpenEvents, 0);
  assert.equal(state.curtainOpensByGeetha, 0);
  assert.equal(state.lastCurtainDecision, 'skipped_already_open');
});

test('Curtain routine: mood-based return-to-work decision varies naturally and avoids rigid alternation', () => {
  const nightClosedWinWinter = computeCloseCurtainsProbability({
    lightingMode: 'night',
    season: 'winter',
    windowIsOpen: false,
    recentDecisions: [],
  });
  const dayOpenWinSummer = computeCloseCurtainsProbability({
    lightingMode: 'day',
    season: 'summer',
    windowIsOpen: true,
    recentDecisions: [],
  });
  assert.ok(nightClosedWinWinter > dayOpenWinSummer, 'Night/winter/closed window should raise close probability vs day/summer/open');
  assert.ok(nightClosedWinWinter <= 0.85 && dayOpenWinSummer >= 0.15, 'Probabilities must stay genuinely stochastic');

  const afterTwoCloses = computeCloseCurtainsProbability({
    lightingMode: 'night',
    season: 'winter',
    windowIsOpen: false,
    recentDecisions: [true, true],
  });
  assert.ok(afterTwoCloses < nightClosedWinWinter, 'Soft anti-repetition bias must nudge probability after repeated identical choices');
  assert.equal(decideCloseCurtainsOnReturn({ lightingMode: 'night', windowIsOpen: false }, 0.05), true);
  assert.equal(decideCloseCurtainsOnReturn({ lightingMode: 'day', windowIsOpen: true }, 0.95), false);

  // Verify both return outcomes through the full state machine:
  // (a) roll 0.01 -> closes curtains before returning to desk
  // (b) roll 0.99 -> leaves curtains open & skips straight to RETURNING_TO_DESK
  for (const [label, roll, expectClose] of [
    ['closes', 0.01, true],
    ['leaves_open', 0.99, false],
  ] as const) {
    let state = notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0);
    let now = ROUTINE_WORK_DURATION_MS;
    let curtainsOpen = true;
    let windowOpen = true;
    let catPhase = 'sleeping';
    let closeEvents = 0;
    let windowEventsDuringClose = 0;
    let sawClosingCurtains = false;

    state = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase,
      windowIsOpen: windowOpen,
      curtainsAreOpen: curtainsOpen,
      lightingMode: 'evening',
      season: 'autumn',
      randomFn: () => roll,
      userInteracting: false,
      reducedMotion: false,
    }).state;

    for (let i = 0; i < 650 && state.phase !== 'RELAXING'; i++) {
      now += 50;
      const res = stepDailyRoutine(state, {
        nowMs: now,
        dtSeconds: 0.05,
        catWorldPos: { ...INTRO_CAT_CUSHION_POS },
        catYaw: -0.82,
        catSpot: 5,
        catPhase,
        windowIsOpen: windowOpen,
        curtainsAreOpen: curtainsOpen,
        lightingMode: 'evening',
        season: 'autumn',
        randomFn: () => roll,
        userInteracting: false,
        reducedMotion: false,
      });
      state = res.state;
      if (res.events.requestWakeCat) catPhase = 'waking';
    }
    assert.equal(state.phase, 'RELAXING');

    // End 2-min relaxation and step through PLACING_CAT_DOWN -> optional CLOSING_CURTAINS -> CLOSING_WINDOW -> RETURNING_TO_DESK
    now += ROUTINE_RELAX_DURATION_MS;
    for (let i = 0; i < 320 && state.phase !== 'RETURNING_TO_DESK'; i++) {
      now += 50;
      const res = stepDailyRoutine(state, {
        nowMs: now,
        dtSeconds: 0.05,
        catWorldPos: { ...CROSS_LEG_CAT_LAP_POS },
        catYaw: 1.56,
        catSpot: 5,
        catPhase: 'sleeping',
        windowIsOpen: windowOpen,
        curtainsAreOpen: curtainsOpen,
        lightingMode: 'evening',
        season: 'autumn',
        randomFn: () => roll,
        userInteracting: false,
        reducedMotion: false,
      });
      state = res.state;
      assertFinitePose(res.pose);
      if (res.state.phase === 'CLOSING_CURTAINS' || res.pose.operatingCurtains) {
        sawClosingCurtains = true;
        if (res.events.requestOpenWindow || res.events.requestCloseWindow) windowEventsDuringClose += 1;
      }
      if (res.events.requestCloseCurtains) {
        closeEvents += 1;
        curtainsOpen = false;
      }
      if (res.events.requestCloseWindow) {
        windowOpen = false;
      }
    }

    assert.equal(state.phase, 'RETURNING_TO_DESK', `Case ${label} must finish at RETURNING_TO_DESK`);
    assert.equal(sawClosingCurtains, expectClose, `Case ${label} CLOSING_CURTAINS mismatch`);
    assert.equal(closeEvents, expectClose ? 1 : 0, `Case ${label} close event count mismatch`);
    assert.equal(windowEventsDuringClose, 0, 'Closing curtains phase itself must never change window state');
    assert.equal(windowOpen, false, 'Open window must be closed in CLOSING_WINDOW before returning to desk');
    assert.equal(curtainsOpen, !expectClose);
  }
});

test('Curtain routine: interruptions and manual visitor toggles never trigger duplicate or broken curtain events', () => {
  // Build state right at start of OPENING_CURTAINS
  let state = notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0);
  state = {
    ...state,
    phase: 'OPENING_CURTAINS',
    phaseElapsedSec: 0,
    actedOnCurtainsThisPhase: false,
    curtainOpensByGeetha: 0,
  };

  let openEvents = 0;
  let now = 0;
  let curtainsOpen = false;

  // Step 0.5s into OPENING_CURTAINS -> pauses due to visitor interaction
  for (let i = 0; i < 10; i++) {
    now += 50;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase: 'sleeping',
      windowIsOpen: false,
      curtainsAreOpen: curtainsOpen,
      userInteracting: false,
      reducedMotion: false,
    });
    state = res.state;
    if (res.events.requestOpenCurtains) {
      openEvents += 1;
      curtainsOpen = true;
    }
  }

  const savedElapsed = state.phaseElapsedSec;
  // Interrupt with visitor interaction for several ticks -> frozen, zero duplicate events
  for (let i = 0; i < 10; i++) {
    now += 50;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase: 'happy',
      windowIsOpen: false,
      curtainsAreOpen: curtainsOpen,
      userInteracting: true,
      reducedMotion: false,
    });
    state = res.state;
    assert.equal(res.events.requestOpenCurtains, false);
    assert.equal(state.phaseElapsedSec, savedElapsed);
  }

  // Resume through completion -> event fires at most once total!
  const remainingSteps = Math.ceil(ROUTINE_OPEN_CURTAINS_DURATION_SEC / 0.05) + 5;
  for (let i = 0; i < remainingSteps && state.phase === 'OPENING_CURTAINS'; i++) {
    now += 50;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase: 'sleeping',
      windowIsOpen: false,
      curtainsAreOpen: curtainsOpen,
      userInteracting: false,
      reducedMotion: false,
    });
    state = res.state;
    if (res.events.requestOpenCurtains) {
      openEvents += 1;
      curtainsOpen = true;
    }
  }
  assert.equal(openEvents, 1, 'Paused/resumed OPENING_CURTAINS must fire requestOpenCurtains exactly once');
  assert.equal(state.curtainOpensByGeetha, 1);

  // Manual visitor closes curtains DURING CLOSING_CURTAINS before Geetha reaches the pull beat
  let closeState = {
    ...state,
    phase: 'CLOSING_CURTAINS' as DailyRoutinePhase,
    phaseElapsedSec: 0,
    actedOnCurtainsThisPhase: false,
    curtainClosesByGeetha: 0,
  };
  let closeEvents = 0;
  for (let i = 0; i < Math.ceil(ROUTINE_CLOSE_CURTAINS_DURATION_SEC / 0.05) + 5 && closeState.phase === 'CLOSING_CURTAINS'; i++) {
    now += 50;
    const visitorClosedIt = i >= 3; // visitor clicks curtains shut at 0.15s
    const res = stepDailyRoutine(closeState, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase: 'sleeping',
      windowIsOpen: false,
      curtainsAreOpen: !visitorClosedIt,
      userInteracting: false,
      reducedMotion: false,
    });
    closeState = res.state;
    if (res.events.requestCloseCurtains) closeEvents += 1;
  }
  assert.equal(closeEvents, 0, 'Must not fire duplicate close event after visitor manually closed curtains');
  assert.equal(closeState.phase, 'RETURNING_TO_DESK');
  assert.equal(closeState.lastCurtainDecision, 'skipped_already_closed');
});

function handLocalToWorld(
  hand: { x: number; y: number; z: number },
  origin: { x: number; y: number; z: number },
  yaw: number
) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return {
    x: origin.x + (hand.x * c + hand.z * s) * PERSON_BASE_SCALE,
    y: origin.y + hand.y * PERSON_BASE_SCALE,
    z: origin.z + (-hand.x * s + hand.z * c) * PERSON_BASE_SCALE,
  };
}

test('Return-to-work kneeling curtain close keeps knees flush on cushion, shins flat behind, uncrossed hands, and fabric contact', () => {
  const seatTopY = 0.445;
  let state = {
    ...notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0),
    phase: 'CLOSING_CURTAINS' as DailyRoutinePhase,
    phaseElapsedSec: 0,
    actedOnCurtainsThisPhase: false,
    curtainPhaseStartOpen: true,
  };
  let now = 0;
  let curtainsOpen = true;
  let windowOpen = false;
  let minRightDistToCurtainX = Infinity;
  let minLeftDistToCurtainX = Infinity;
  let maxBodyX = -Infinity;
  let minKneeBend = Infinity;
  let crossedArmsDetected = false;

  for (let i = 0; i < Math.ceil(ROUTINE_CLOSE_CURTAINS_DURATION_SEC / 0.05) + 5 && state.phase === 'CLOSING_CURTAINS'; i++) {
    now += 50;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase: 'sleeping',
      windowIsOpen: windowOpen,
      curtainsAreOpen: curtainsOpen,
      userInteracting: false,
      reducedMotion: false,
    });
    state = res.state;
    assertFinitePose(res.pose);
    assert.ok(
      Math.abs(res.pose.personWorldPos.y - KNEEL_HIP_WORLD_Y) < 0.005,
      `Must stay at genuine kneeling hip height ${KNEEL_HIP_WORLD_Y.toFixed(3)}, got ${res.pose.personWorldPos.y.toFixed(3)}`
    );
    // Verify exact knee cap bottom rests flush on pink cushion surface (WINDOW_SILL_Y = 0.445)
    const kneeBotY =
      res.pose.personWorldPos.y -
      (LEG_THIGH_LEN * Math.cos(res.pose.leftLeg.hipPitch) + KNEEL_KNEE_RADIUS_LOCAL) * PERSON_BASE_SCALE;
    assert.ok(
      Math.abs(kneeBotY - seatTopY) < 0.01,
      `Knee must visibly rest on cushion (${seatTopY}), got ${kneeBotY.toFixed(3)}`
    );
    // Shins must point horizontally backward behind her (hipPitch - kneeBend ≈ -PI/2)
    const shinAngle = res.pose.leftLeg.hipPitch - res.pose.leftLeg.kneeBend;
    assert.ok(
      Math.abs(shinAngle - -Math.PI / 2) < 0.08,
      `Shin must rest flat horizontally behind her (~-1.57 rad), got ${shinAngle.toFixed(3)}`
    );
    assert.ok(
      res.pose.leftLeg.anklePitch < -2.4,
      `Feet must extend naturally behind her (plantarflexed), got anklePitch=${res.pose.leftLeg.anklePitch}`
    );

    minKneeBend = Math.min(minKneeBend, res.pose.leftLeg.kneeBend, res.pose.rightLeg.kneeBend);
    maxBodyX = Math.max(maxBodyX, res.pose.personWorldPos.x);

    const rightW = handLocalToWorld(res.pose.rightHandTarget, res.pose.personWorldPos, res.pose.personYaw);
    const leftW = handLocalToWorld(res.pose.leftHandTarget, res.pose.personWorldPos, res.pose.personYaw);
    minRightDistToCurtainX = Math.min(minRightDistToCurtainX, Math.abs(rightW.x - CURTAIN_FRONT_X));
    minLeftDistToCurtainX = Math.min(minLeftDistToCurtainX, Math.abs(leftW.x - CURTAIN_FRONT_X));

    // Uncrossed check: while facing +X, right arm (+X local) stays on +Z side of left arm (-X local)
    if (res.pose.phaseProgress > 0.25 && res.pose.phaseProgress < 0.78) {
      if (rightW.z <= leftW.z) crossedArmsDetected = true;
    }

    assert.equal(res.events.requestCloseWindow, false, 'CLOSING_CURTAINS must never emit requestCloseWindow');
    assert.equal(res.events.requestOpenWindow, false, 'CLOSING_CURTAINS must never emit requestOpenWindow');
    if (res.events.requestCloseCurtains) curtainsOpen = false;
  }

  assert.ok(minKneeBend > 1.55, `Geetha must remain genuinely kneeling (>1.55 rad bend), got min kneeBend=${minKneeBend}`);
  assert.ok(maxBodyX <= 2.12, `Geetha body must stay strictly outside right wall (2.525), max x=${maxBodyX}`);
  assert.equal(crossedArmsDetected, false, 'Left and right arms must never cross across chest while closing curtains');
  assert.ok(minRightDistToCurtainX < 0.04, `Right hand must contact curtain plane x=${CURTAIN_FRONT_X}, got ${minRightDistToCurtainX}`);
  assert.ok(minLeftDistToCurtainX < 0.04, `Left hand must contact curtain plane x=${CURTAIN_FRONT_X}, got ${minLeftDistToCurtainX}`);
  assert.equal(curtainsOpen, false);
  assert.equal(state.phase, 'RETURNING_TO_DESK');
});

test('Return-to-work closes open window while kneeling, waits until fully closed, then dismounts low before walking', () => {
  let state = {
    ...notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0),
    phase: 'CLOSING_WINDOW' as DailyRoutinePhase,
    phaseElapsedSec: 0,
    actedOnWindowCloseThisPhase: false,
    windowClosesByGeetha: 0,
  };
  let now = 0;
  let windowOpen = true;
  let closeWindowEvents = 0;
  let minHandleDist = Infinity;
  let minKneeBend = Infinity;

  // Keep window artificially open for 0.8s past duration to verify Geetha waits for !windowIsOpen
  for (let i = 0; i < Math.ceil((ROUTINE_CLOSE_WINDOW_DURATION_SEC + 1.0) / 0.05); i++) {
    now += 50;
    const elapsedSec = (i + 1) * 0.05;
    if (elapsedSec > ROUTINE_CLOSE_WINDOW_DURATION_SEC + 0.8) {
      windowOpen = false;
    }
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase: 'sleeping',
      windowIsOpen: windowOpen,
      curtainsAreOpen: false,
      userInteracting: false,
      reducedMotion: false,
    });
    state = res.state;
    assertFinitePose(res.pose);

    if (elapsedSec <= ROUTINE_CLOSE_WINDOW_DURATION_SEC + 0.6) {
      assert.equal(
        state.phase,
        'CLOSING_WINDOW',
        'Must not enter RETURNING_TO_DESK while windowIsOpen is still true'
      );
      assert.ok(
        Math.abs(res.pose.personWorldPos.y - KNEEL_HIP_WORLD_Y) < 0.005,
        'Must stay kneeling throughout CLOSING_WINDOW'
      );
      assert.ok(
        res.pose.personWorldPos.z >= WINDOW_CLOSE_HANDLE_KNEEL_OPEN_POS.z - 0.02 &&
          res.pose.personWorldPos.z <= WINDOW_CLOSE_HANDLE_KNEEL_CLOSED_POS.z + 0.02,
        `Kneeling Z must track sash smoothly, got ${res.pose.personWorldPos.z}`
      );
      minKneeBend = Math.min(minKneeBend, res.pose.leftLeg.kneeBend, res.pose.rightLeg.kneeBend);

      const p = Math.min(1, elapsedSec / ROUTINE_CLOSE_WINDOW_DURATION_SEC);
      const slideT = Math.max(0, Math.min(1, (p - 0.28) / 0.48));
      const slideSmooth = slideT * slideT * slideT * (slideT * (slideT * 6 - 15) + 10);
      const liveHandle = {
        x: WINDOW_HANDLE_WORLD_POS.x,
        y: WINDOW_HANDLE_WORLD_POS.y,
        z: WINDOW_HANDLE_WORLD_POS.z - WINDOW_SASH_SLIDE_Z * (1 - slideSmooth),
      };
      const rw = handLocalToWorld(res.pose.rightHandTarget, res.pose.personWorldPos, res.pose.personYaw);
      const d = Math.hypot(rw.x - liveHandle.x, rw.y - liveHandle.y, rw.z - liveHandle.z);
      minHandleDist = Math.min(minHandleDist, d);
    }

    if (res.events.requestCloseWindow) {
      closeWindowEvents += 1;
    }
    if (state.phase === 'RETURNING_TO_DESK') break;
  }

  assert.equal(closeWindowEvents, 1, 'requestCloseWindow must fire exactly once');
  assert.equal(state.windowClosesByGeetha, 1);
  assert.ok(minKneeBend > 1.55, `Must remain genuinely kneeling while closing window, min kneeBend=${minKneeBend}`);
  assert.ok(minHandleDist < 0.04, `Right hand must track live brass handle, closest dist=${minHandleDist}`);
  assert.equal(state.phase, 'RETURNING_TO_DESK');
  assert.equal(state.needsBenchStepDown, true);

  // Verify two-beat dismount: NEVER stands on cushion (stays <= kneeling hip height while x >= 1.325)
  const ys: number[] = [];
  for (let i = 0; i < Math.ceil(ROUTINE_STEP_DOWN_DURATION_SEC / 0.05) + 4; i++) {
    now += 50;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase: 'sleeping',
      windowIsOpen: false,
      curtainsAreOpen: false,
      userInteracting: false,
      reducedMotion: false,
    });
    state = res.state;
    ys.push(res.pose.personWorldPos.y);
    if (res.pose.personWorldPos.x > 1.36) {
      assert.ok(
        res.pose.personWorldPos.y <= KNEEL_HIP_WORLD_Y + 0.01,
        `Never stand on cushion while dismounting (x=${res.pose.personWorldPos.x.toFixed(2)}, y=${res.pose.personWorldPos.y.toFixed(2)})`
      );
    }
    if (!state.needsBenchStepDown) break;
  }
  assert.equal(state.needsBenchStepDown, false, 'Bench dismount must finish cleanly before desk walk starts');
  assert.ok(
    Math.abs(ys[0] - WINDOW_BENCH_KNEEL_POS.y) < 0.05,
    `Dismount must start at kneeling height (${WINDOW_BENCH_KNEEL_POS.y.toFixed(3)}), got ${ys[0].toFixed(3)}`
  );
  assert.ok(
    Math.abs(ys[ys.length - 1] - STANDING_HIP_BASE_Y) < 0.05,
    `Dismount must land cleanly standing on hardwood floor (${STANDING_HIP_BASE_Y}), got ${ys[ys.length - 1]}`
  );
  assert.ok(
    WINDOW_BENCH_APPROACH.x < 1.325,
    'Dismount landing X must clear the window bench edge onto hardwood floor'
  );
});

test('Interruption / manual visitor close during CLOSING_WINDOW prevents duplicate events', () => {
  let state = {
    ...notifyArrivalComplete(createInitialDailyRoutineState(0, false), 0),
    phase: 'CLOSING_WINDOW' as DailyRoutinePhase,
    phaseElapsedSec: 0,
    actedOnWindowCloseThisPhase: false,
    windowClosesByGeetha: 0,
  };
  let now = 0;
  let closeEvents = 0;

  // Visitor manually closes the window 0.15s after Geetha starts stepping toward it
  for (let i = 0; i < Math.ceil(ROUTINE_CLOSE_WINDOW_DURATION_SEC / 0.05) + 15 && state.phase === 'CLOSING_WINDOW'; i++) {
    now += 50;
    const visitorClosed = i >= 3;
    const res = stepDailyRoutine(state, {
      nowMs: now,
      dtSeconds: 0.05,
      catWorldPos: { ...INTRO_CAT_CUSHION_POS },
      catYaw: -0.82,
      catSpot: 5,
      catPhase: 'sleeping',
      windowIsOpen: !visitorClosed,
      curtainsAreOpen: false,
      userInteracting: i >= 6 && i < 12,
      reducedMotion: false,
    });
    state = res.state;
    if (res.events.requestCloseWindow) closeEvents += 1;
  }

  assert.equal(closeEvents, 0, 'Must never fire duplicate window close event when visitor already closed it');
  assert.equal(state.windowClosesByGeetha, 0);
  assert.equal(state.phase, 'RETURNING_TO_DESK');
});

