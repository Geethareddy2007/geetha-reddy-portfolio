import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EDITOR_TABS,
  createInitialMonitorWorkspaceState,
  resolveCoordinatedActivityState,
  stepMonitorWorkspace,
  tokenizeCodeLine,
} from './activityCoordinatorLogic.ts';
import {
  createInitialCatState,
  petCat,
  stepCatBehavior,
} from './catBehaviorLogic.ts';

test('coordinated activity state maps intro, seated work, and cat lock cleanly', () => {
  const windowRelax = resolveCoordinatedActivityState({
    introPhase: 'window_relax',
    introActive: true,
    personPhase: 'idle',
    typingBurstActive: false,
    catPhase: 'sleeping',
    controllingCat: true,
    personPettingContact: true,
    personPettingAmount: 0.85,
    lookingAtCatAmount: 1,
    catInterruptActive: false,
  });
  assert.equal(windowRelax.activityState, 'RELAXING_BY_WINDOW');
  assert.equal(windowRelax.monitorMode, 'idle_desktop');
  assert.equal(windowRelax.catInteractionLocked, true);

  const walking = resolveCoordinatedActivityState({
    introPhase: 'walk_to_chair',
    introActive: true,
    personPhase: 'idle',
    typingBurstActive: false,
    catPhase: 'sleeping',
    controllingCat: false,
    personPettingContact: false,
    personPettingAmount: 0,
    lookingAtCatAmount: 0,
    catInterruptActive: false,
  });
  assert.equal(walking.activityState, 'WALKING_TO_CHAIR');
  assert.equal(walking.monitorMode, 'idle_desktop');
  assert.equal(walking.catInteractionLocked, false);

  const working = resolveCoordinatedActivityState({
    introPhase: 'completed',
    introActive: false,
    personPhase: 'typing',
    typingBurstActive: true,
    catPhase: 'walking',
    controllingCat: false,
    personPettingContact: false,
    personPettingAmount: 0,
    lookingAtCatAmount: 0,
    catInterruptActive: false,
  });
  assert.equal(working.activityState, 'WORKING');
  assert.equal(working.monitorMode, 'code_workspace');
  assert.equal(working.catState, 'CAT_MOVING');
  assert.equal(working.catInteractionLocked, false);

  const thinking = resolveCoordinatedActivityState({
    introPhase: 'completed',
    introActive: false,
    personPhase: 'typing',
    typingBurstActive: false,
    catPhase: 'sleeping',
    controllingCat: false,
    personPettingContact: false,
    personPettingAmount: 0,
    lookingAtCatAmount: 0,
    catInterruptActive: false,
  });
  assert.equal(thinking.activityState, 'THINKING');
  assert.equal(thinking.monitorMode, 'code_workspace');

  const headphones = resolveCoordinatedActivityState({
    introPhase: 'completed',
    introActive: false,
    personPhase: 'adjust_headphones',
    typingBurstActive: false,
    catPhase: 'sleeping',
    controllingCat: false,
    personPettingContact: false,
    personPettingAmount: 0,
    lookingAtCatAmount: 0,
    catInterruptActive: false,
  });
  assert.equal(headphones.activityState, 'ADJUSTING_HEADPHONES');
  assert.equal(headphones.monitorMode, 'code_workspace');

  const onBreak = resolveCoordinatedActivityState({
    introPhase: 'completed',
    introActive: false,
    personPhase: 'stretching',
    typingBurstActive: false,
    catPhase: 'sleeping',
    controllingCat: false,
    personPettingContact: false,
    personPettingAmount: 0,
    lookingAtCatAmount: 0,
    catInterruptActive: false,
  });
  assert.equal(onBreak.activityState, 'TAKING_BREAK');
  assert.equal(onBreak.monitorMode, 'code_workspace');
});

test('monitor stays on idle_desktop during intro, types in WORKING, pauses in THINKING/PETTING/HEADPHONES/BREAK, and resumes seamlessly', () => {
  let mon = createInitialMonitorWorkspaceState(false);
  assert.equal(mon.mode, 'idle_desktop');
  assert.equal(mon.workspaceBlend, 0);

  // Relaxing, transitioning, walking, and sitting down never alter the original desktop screen
  for (const state of [
    'RELAXING_BY_WINDOW',
    'INTRO_TRANSITION',
    'WALKING_TO_CHAIR',
    'SITTING_DOWN',
  ] as const) {
    for (let i = 0; i < 20; i++) {
      mon = stepMonitorWorkspace(mon, 0.08, state, false);
    }
    assert.equal(mon.mode, 'idle_desktop');
    assert.equal(mon.workspaceBlend, 0);
    assert.equal(mon.totalCharsTyped, 0);
    assert.equal(mon.totalTabSwitches, 0);
  }

  // Once WORKING begins, screen transitions to code_workspace and progresses code, terminal, and tabs
  for (let i = 0; i < 120; i++) {
    mon = stepMonitorWorkspace(mon, 0.1, 'WORKING', false);
  }
  assert.equal(mon.mode, 'code_workspace');
  assert.ok(mon.workspaceBlend > 0.99);
  assert.ok(mon.totalCharsTyped > 40, `expected progressive typing, got ${mon.totalCharsTyped}`);
  assert.ok(mon.totalTerminalUpdates >= 1, 'expected terminal output update');
  assert.equal(mon.isPaused, false);

  // Snapshot exact state before pausing
  const savedTab = mon.activeTabIndex;
  const savedChars = mon.totalCharsTyped;
  const savedTypedByTab = [...mon.typedChars];
  const savedSwitches = mon.totalTabSwitches;
  const savedTerminal = [...mon.terminalRevealed];

  // THINKING keeps code frozen while allowing natural cursor blinking
  let sawCursorBlink = false;
  const initialCursor = mon.cursorVisible;
  for (let i = 0; i < 30; i++) {
    mon = stepMonitorWorkspace(mon, 0.08, 'THINKING', false);
    if (mon.cursorVisible !== initialCursor) sawCursorBlink = true;
  }
  assert.equal(sawCursorBlink, true, 'cursor should blink naturally while thinking');
  assert.equal(mon.totalCharsTyped, savedChars);
  assert.equal(mon.activeTabIndex, savedTab);
  assert.equal(mon.totalTabSwitches, savedSwitches);
  assert.equal(mon.isPaused, true);

  // PETTING_CAT, ADJUSTING_HEADPHONES, and TAKING_BREAK preserve exact editor state without reset
  for (const pausedState of ['PETTING_CAT', 'ADJUSTING_HEADPHONES', 'TAKING_BREAK'] as const) {
    for (let i = 0; i < 40; i++) {
      mon = stepMonitorWorkspace(mon, 0.1, pausedState, false);
    }
    assert.equal(mon.totalCharsTyped, savedChars);
    assert.equal(mon.activeTabIndex, savedTab);
    assert.equal(mon.totalTabSwitches, savedSwitches);
    assert.deepEqual(mon.typedChars, savedTypedByTab);
    assert.deepEqual(mon.terminalRevealed, savedTerminal);
    assert.equal(mon.isPaused, true);
  }

  // Resuming WORKING continues seamlessly from exact saved count
  for (let i = 0; i < 30; i++) {
    mon = stepMonitorWorkspace(mon, 0.1, 'WORKING', false);
  }
  assert.ok(mon.totalCharsTyped > savedChars, 'typing must resume from where it stopped');

  // Continue long enough to confirm occasional tab switching works during active work
  for (let i = 0; i < 200; i++) {
    mon = stepMonitorWorkspace(mon, 0.1, 'WORKING', false);
  }
  assert.ok(mon.totalTabSwitches >= 1, 'expected occasional tab switch during extended WORKING');
});

test('editor tabs contain authentic safe code snippets and tokenizer produces highlighted tokens', () => {
  assert.ok(EDITOR_TABS.length >= 4);
  const forbidden = /(api[_-]?key|secret|password|bearer\s+[a-z0-9]|sk-[a-z0-9]{8,})/i;
  for (const tab of EDITOR_TABS) {
    const joined = `${tab.lines.join('\n')}\n${tab.terminalCommand}\n${tab.terminalOutputs.join('\n')}`;
    assert.equal(forbidden.test(joined), false, `unsafe credential pattern in ${tab.fileName}`);
    const tokens = tab.lines.flatMap((line) => tokenizeCodeLine(line, tab.language));
    assert.ok(tokens.some((t) => t.kind === 'keyword'), `expected keyword tokens in ${tab.fileName}`);
    assert.ok(tokens.some((t) => t.kind === 'comment'), `expected comment tokens in ${tab.fileName}`);
  }
});

test('cat autonomous roaming never interrupts Geetha interaction and honors post-interaction settle cooldown', () => {
  let cat = {
    ...createInitialCatState(),
    energy: 1,
    phaseElapsed: 99,
  };

  // While Geetha is actively interacting (locked), cat must remain settled instead of waking/walking
  for (let i = 0; i < 50; i++) {
    const step = stepCatBehavior(cat, 0.1, i * 0.1, 0, true);
    cat = step.state;
    assert.notEqual(cat.phase, 'waking');
    assert.notEqual(cat.phase, 'walking');
    assert.notEqual(cat.phase, 'jumping');
  }
  assert.ok((cat.postInteractionCooldown ?? 0) > 5);

  // Immediately after interaction ends, cat stays settled during cooldown
  for (let i = 0; i < 20; i++) {
    cat = stepCatBehavior(cat, 0.1, 5 + i * 0.1, 0, false).state;
    assert.notEqual(cat.phase, 'walking');
    assert.notEqual(cat.phase, 'jumping');
  }

  // Once cooldown elapses and room is undisturbed, cat wakes autonomously to explore
  let wokeAutonomously = false;
  for (let i = 0; i < 180; i++) {
    cat = stepCatBehavior(cat, 0.1, 10 + i * 0.1, 0, false).state;
    if (cat.phase === 'waking' || cat.phase === 'walking' || cat.phase === 'jumping') {
      wokeAutonomously = true;
      break;
    }
  }
  assert.equal(wokeAutonomously, true, 'cat should eventually wake and roam once undisturbed');

  // Petting also resets the settle cooldown
  const petted = petCat(createInitialCatState());
  assert.ok((petted.postInteractionCooldown ?? 0) >= 10);
});
