/**
 * Pure state machine and whole-room navigation/petting logic for the roaming room cat.
 * All resting spots are invisible (natural surfaces across the room):
 *   0: Desk right side (open surface)
 *   1: Desk near the monitor
 *   2: Desk front-left corner
 *   3: Top of the CPU / PC tower
 *   4: Lap of the sitting person
 *   5: Window seat sofa cushion (default starting spot)
 *   6: Cozy pink-and-cream rug / floor
 */

export type CatSpotId = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type CatPhase =
  | 'sleeping'
  | 'sleeping_stretch'
  | 'waking'
  | 'walking'
  | 'jumping'
  | 'idle'
  | 'watching_window'
  | 'settling'
  | 'happy';

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export interface CatSpotDef {
  id: CatSpotId;
  label: string;
  pos: Point3;
  restYaw: number;
  surface: 'desk' | 'cpu' | 'lap' | 'window' | 'floor';
}

export const ROOM_DESK_SHIFT_X = -1.10;
export const DESK_SURFACE_Y = 1.108;
export const CPU_TOP_Y = 1.941;
export const LAP_SURFACE_Y = 1.005;
export const WINDOW_SILL_Y = 0.445;
export const RUG_SURFACE_Y = 0.048;

export const CAT_SLEEPING_SPOTS: readonly CatSpotDef[] = [
  {
    id: 0,
    label: 'Desk right corner',
    pos: { x: 0.72 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -0.84 },
    restYaw: -0.42,
    surface: 'desk',
  },
  {
    id: 1,
    label: 'Desk beside the monitor',
    pos: { x: -1.38 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.72 },
    restYaw: 1.32,
    surface: 'desk',
  },
  {
    id: 2,
    label: 'Desk front-left',
    pos: { x: -1.52 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -0.9 },
    restYaw: 0.72,
    surface: 'desk',
  },
  {
    id: 3,
    label: 'Top of the CPU',
    pos: { x: 1.2 + ROOM_DESK_SHIFT_X, y: CPU_TOP_Y, z: -1.42 },
    restYaw: -0.22,
    surface: 'cpu',
  },
  {
    id: 4,
    label: 'Lap of the sitting person',
    pos: { x: -0.18 + ROOM_DESK_SHIFT_X, y: LAP_SURFACE_Y, z: -0.43 },
    restYaw: 1.38,
    surface: 'lap',
  },
  {
    id: 5,
    label: 'Window seat cushion',
    pos: { x: 1.66, y: WINDOW_SILL_Y, z: 0.52 },
    restYaw: -0.82,
    surface: 'window',
  },
  {
    id: 6,
    label: 'Cozy rug on the floor',
    pos: { x: -0.05, y: RUG_SURFACE_Y, z: 0.56 },
    restYaw: -0.78,
    surface: 'floor',
  },
];

// Natural routing hubs connecting different elevation levels smoothly with zero wall clipping
const DESK_RIGHT_EDGE: Point3 = { x: 0.94 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -0.88 };
const DESK_CENTER_BACK: Point3 = { x: 0.08 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.8 };
const DESK_FRONT_LEFT: Point3 = { x: -1.36 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.08 };
const DESK_JUMP_FLOOR_RIGHT: Point3 = { x: 1.56 + ROOM_DESK_SHIFT_X, y: RUG_SURFACE_Y, z: -0.42 };
const FLOOR_CENTER: Point3 = { x: -0.35, y: RUG_SURFACE_Y, z: 0.28 };
const FLOOR_FRONT_RIGHT: Point3 = { x: 1.52, y: RUG_SURFACE_Y, z: 0.28 };
const FLOOR_CHAIR_SIDE: Point3 = { x: 0.48 + ROOM_DESK_SHIFT_X, y: RUG_SURFACE_Y, z: -0.36 };

function arcJump(a: Point3, b: Point3, arcLift = 0.24): Point3[] {
  const mid: Point3 = {
    x: (a.x + b.x) * 0.5,
    y: Math.max(a.y, b.y) + arcLift,
    z: (a.z + b.z) * 0.5,
  };
  return [a, mid, b];
}

function dedupePoints(pts: Point3[]): Point3[] {
  const out: Point3[] = [];
  for (const p of pts) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z) > 0.02) {
      out.push({ ...p });
    }
  }
  return out;
}

function pathToDeskRight(spotId: CatSpotId): Point3[] {
  const sp = CAT_SLEEPING_SPOTS[spotId].pos;
  switch (spotId) {
    case 0:
      return [sp];
    case 1:
      return [
        sp,
        { x: -0.78 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.8 },
        DESK_CENTER_BACK,
        { x: 0.78 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.72 },
        { x: 0.82 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.14 },
        DESK_RIGHT_EDGE,
      ];
    case 2:
      return [
        sp,
        DESK_FRONT_LEFT,
        { x: -0.94 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.34 },
        { x: -0.78 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.8 },
        DESK_CENTER_BACK,
        { x: 0.78 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.72 },
        { x: 0.82 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.14 },
        DESK_RIGHT_EDGE,
      ];
    case 3:
      return [
        ...arcJump(sp, { x: 0.84 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.18 }, 0.2),
        DESK_RIGHT_EDGE,
      ];
    case 4:
      return [...arcJump(sp, FLOOR_CHAIR_SIDE, 0.16), FLOOR_CENTER, DESK_JUMP_FLOOR_RIGHT, ...arcJump(DESK_JUMP_FLOOR_RIGHT, DESK_RIGHT_EDGE, 0.28)];
    case 5:
      return [...arcJump(sp, FLOOR_FRONT_RIGHT, 0.2), FLOOR_CENTER, DESK_JUMP_FLOOR_RIGHT, ...arcJump(DESK_JUMP_FLOOR_RIGHT, DESK_RIGHT_EDGE, 0.28)];
    case 6:
      return [sp, DESK_JUMP_FLOOR_RIGHT, ...arcJump(DESK_JUMP_FLOOR_RIGHT, DESK_RIGHT_EDGE, 0.28)];
  }
}

function pathFromDeskRight(spotId: CatSpotId): Point3[] {
  return [...pathToDeskRight(spotId)].reverse().map((p) => ({ ...p }));
}

export function isJumpTransition(from: CatSpotId, to: CatSpotId): boolean {
  if (from === to) return false;
  const a = CAT_SLEEPING_SPOTS[from].surface;
  const b = CAT_SLEEPING_SPOTS[to].surface;
  return a !== b || a === 'cpu' || b === 'cpu' || a === 'floor' || b === 'floor';
}

export function getCatPathWaypoints(from: CatSpotId, to: CatSpotId): Point3[] {
  const start = CAT_SLEEPING_SPOTS[from].pos;
  const end = CAT_SLEEPING_SPOTS[to].pos;
  if (from === to) return [{ ...start }];

  // Direct jump arc for elevation/surface changes (CPU, floor, window, lap)
  if (isJumpTransition(from, to)) {
    return [{ ...start }, { ...end }];
  }

  // Fast direct desk links
  if ((from === 1 && to === 2) || (from === 2 && to === 1)) {
    const pts = [
      CAT_SLEEPING_SPOTS[1].pos,
      { x: -1.04 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.16 },
      DESK_FRONT_LEFT,
      CAT_SLEEPING_SPOTS[2].pos,
    ];
    return from === 1 ? pts.map((p) => ({ ...p })) : pts.reverse().map((p) => ({ ...p }));
  }

  // Fast floor <-> window <-> lap links (no detour over the desk!)
  if ((from === 6 && to === 5) || (from === 5 && to === 6)) {
    const pts = [FLOOR_CENTER, FLOOR_FRONT_RIGHT, ...arcJump(FLOOR_FRONT_RIGHT, CAT_SLEEPING_SPOTS[5].pos, 0.18)];
    return from === 6 ? dedupePoints(pts) : dedupePoints(pts).reverse();
  }
  if ((from === 6 && to === 4) || (from === 4 && to === 6)) {
    const pts = [FLOOR_CENTER, FLOOR_CHAIR_SIDE, ...arcJump(FLOOR_CHAIR_SIDE, CAT_SLEEPING_SPOTS[4].pos, 0.18)];
    return from === 6 ? dedupePoints(pts) : dedupePoints(pts).reverse();
  }
  if ((from === 5 && to === 4) || (from === 4 && to === 5)) {
    const pts = [
      CAT_SLEEPING_SPOTS[5].pos,
      ...arcJump(CAT_SLEEPING_SPOTS[5].pos, FLOOR_FRONT_RIGHT, 0.18),
      FLOOR_CENTER,
      FLOOR_CHAIR_SIDE,
      ...arcJump(FLOOR_CHAIR_SIDE, CAT_SLEEPING_SPOTS[4].pos, 0.18),
    ];
    return from === 5 ? dedupePoints(pts) : dedupePoints(pts).reverse();
  }

  // Desk right <-> CPU top direct hop
  if ((from === 0 && to === 3) || (from === 3 && to === 0)) {
    const pts = [
      DESK_RIGHT_EDGE,
      ...arcJump({ x: 0.92 + ROOM_DESK_SHIFT_X, y: DESK_SURFACE_Y, z: -1.12 }, CAT_SLEEPING_SPOTS[3].pos, 0.2),
    ];
    return from === 0 ? dedupePoints(pts) : dedupePoints(pts).reverse();
  }

  // Desk mid left -> desk right -> anywhere
  if (from === 1 && to === 0) {
    return dedupePoints(pathToDeskRight(1));
  }
  if (from === 0 && to === 1) {
    return dedupePoints(pathFromDeskRight(1));
  }

  // General whole-room route through desk right / floor hub
  return dedupePoints([...pathToDeskRight(from), ...pathFromDeskRight(to)]);
}

const ROAM_ORDER: CatSpotId[] = [1, 0, 3, 6, 5, 4, 2];

export function pickNextCatSpot(current: CatSpotId, stepCount: number): CatSpotId {
  const idx = ROAM_ORDER.indexOf(current);
  const safeIdx = idx === -1 ? 0 : idx;
  // Deterministic wide roaming cycle hitting desk, CPU top, floor rug, window sill, and lap
  const step = stepCount < 0 ? 1 : 1;
  return ROAM_ORDER[(safeIdx + step) % ROAM_ORDER.length];
}

export interface CatState {
  phase: CatPhase;
  currentSpot: CatSpotId;
  targetSpot: CatSpotId;
  phaseElapsed: number;
  visitCount: number;
  petCount: number;
  happyTimer: number;
  wantsPetTimer: number;
  callingTimer: number;
  wantsPetCalls: number;
  sleepDuration: number; // variable per-visit nap length so roaming never looks scripted
  nextSleepStretchAt: number; // irregular interval for cozy asleep stretch
  energy: number; // 0 (tired, wants to sleep) -> 1 (rested, ready to roam)
  sleepPosture: 0 | 1;
  prevPhaseBeforeHappy: CatPhase;
  /** Seconds remaining before the cat considers another autonomous wake/walk after an interaction ends. */
  postInteractionCooldown?: number;
  path: Point3[];
  pathLength: number;
}

export interface CatPose {
  pos: Point3;
  yaw: number;
  curlFactor: number; // 1 = tightly curled asleep, 0 = standing upright
  stretchFactor: number; // 0..1 bow stretch while waking or stretching asleep
  yawnAmount: number; // 0..1 gentle mouth open while waking/stretching
  walkCycle: number; // phase in radians for 4-leg articulated gait
  walkAmount: number; // 0..1 stride amplitude
  jumpAmount: number; // 0..1 active feline leap pose (suppresses mid-air walking gait)
  jumpPhase: number; // 0..1 normalized crouch -> parabolic flight -> landing progress
  happyAmount: number; // 0..1 happy purr wiggle / joy bounce while petted
  callingAmount: number; // 0..1 asking for pets trill cue
  breathScale: number; // organic dual-harmonic ribcage breathing
  bodyRoll: number; // subtle weight shift roll while sleeping
  headPitch: number;
  headYaw: number;
  earTwitch: number;
  earTwitchR: number; // independent right ear twitch
  pawTwitchL: number; // subtle dreaming front-left paw movement
  pawTwitchR: number; // subtle dreaming front-right paw movement
  tailWag: number;
  tailLift: number;
  eyesClosed: boolean;
  happyEyes: boolean;
  breezeReactAmount?: number;
}

const WAKING_DURATION = 1.45;
const SLEEP_STRETCH_DURATION = 2.4;
const IDLE_DURATION = 2.6;
const WINDOW_WATCH_DURATION = 14.0;
const SETTLING_DURATION = 1.2;
const HAPPY_DURATION = 2.4;
const CALLING_DURATION = 1.7;
const FIRST_PET_CALL_SECONDS = 14.0;
const REPEAT_PET_CALL_SECONDS = 24.0;
const WALK_SPEED = 0.68;

function pickSleepDuration(visitCount: number): number {
  // Deterministic-yet-varied nap durations between 15s and 31s (no fixed robotic timer)
  const slots = [19, 27, 16, 31, 22, 25, 18];
  return slots[visitCount % slots.length];
}

function pickNextStretchTime(visitCount: number): number {
  const slots = [6.5, 9.2, 5.8, 10.4, 7.6];
  return slots[visitCount % slots.length];
}

export function computePolylineLength(pts: readonly Point3[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(
      pts[i].x - pts[i - 1].x,
      pts[i].y - pts[i - 1].y,
      pts[i].z - pts[i - 1].z
    );
  }
  return len;
}

function samplePolyline(
  pts: readonly Point3[],
  u: number
): { pos: Point3; tangentYaw: number } {
  if (pts.length === 0) {
    return { pos: { x: 0, y: DESK_SURFACE_Y, z: 0 }, tangentYaw: 0 };
  }
  if (pts.length === 1) {
    return { pos: { ...pts[0] }, tangentYaw: 0 };
  }

  const clampedU = Math.max(0, Math.min(1, u));
  const segLens: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(
      pts[i].x - pts[i - 1].x,
      pts[i].y - pts[i - 1].y,
      pts[i].z - pts[i - 1].z
    );
    segLens.push(l);
    total += l;
  }
  if (total < 1e-5) {
    return { pos: { ...pts[0] }, tangentYaw: 0 };
  }

  const targetDist = clampedU * total;
  let accum = 0;
  for (let i = 0; i < segLens.length; i++) {
    const l = segLens[i];
    if (accum + l >= targetDist || i === segLens.length - 1) {
      const localT = l > 1e-5 ? (targetDist - accum) / l : 1;
      const a = pts[i];
      const b = pts[i + 1];
      return {
        pos: {
          x: a.x + (b.x - a.x) * localT,
          y: a.y + (b.y - a.y) * localT,
          z: a.z + (b.z - a.z) * localT,
        },
        tangentYaw: Math.atan2(b.x - a.x, b.z - a.z),
      };
    }
    accum += l;
  }
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  return {
    pos: { ...last },
    tangentYaw: Math.atan2(last.x - prev.x, last.z - prev.z),
  };
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function createInitialCatState(): CatState {
  return {
    phase: 'sleeping',
    currentSpot: 5,
    targetSpot: 5,
    phaseElapsed: 0,
    visitCount: 0,
    petCount: 0,
    happyTimer: 0,
    wantsPetTimer: FIRST_PET_CALL_SECONDS,
    callingTimer: 0,
    wantsPetCalls: 0,
    sleepDuration: pickSleepDuration(0),
    nextSleepStretchAt: pickNextStretchTime(0),
    energy: 0.4,
    sleepPosture: 0,
    prevPhaseBeforeHappy: 'sleeping',
    postInteractionCooldown: 0,
    path: [{ ...CAT_SLEEPING_SPOTS[5].pos }],
    pathLength: 0,
  };
}

export function disturbCat(state: CatState): CatState {
  if (state.phase === 'walking' || state.phase === 'jumping' || state.phase === 'waking') {
    return state;
  }
  const nextSpot = pickNextCatSpot(state.currentSpot, state.visitCount);
  const path = getCatPathWaypoints(state.currentSpot, nextSpot);
  const pathLength = computePolylineLength(path);
  return {
    ...state,
    phase: 'waking',
    targetSpot: nextSpot,
    phaseElapsed: 0,
    visitCount: state.visitCount + 1,
    callingTimer: 0,
    energy: 0.85,
    path,
    pathLength,
  };
}

export function petCat(state: CatState): CatState {
  const resumePhase = state.phase === 'happy' ? state.prevPhaseBeforeHappy : state.phase;
  return {
    ...state,
    phase: 'happy',
    prevPhaseBeforeHappy: resumePhase,
    happyTimer: HAPPY_DURATION,
    callingTimer: 0,
    wantsPetTimer: REPEAT_PET_CALL_SECONDS,
    petCount: state.petCount + 1,
    postInteractionCooldown: 12.0,
    phaseElapsed: 0,
  };
}

/**
 * Triggers a natural in-place feline stretch + yawn when the cat is resting calmly.
 * Never interrupts walking, jumping, waking, or active happy petting.
 */
export function triggerCatStretch(state: CatState): CatState {
  if (state.phase !== 'sleeping' && state.phase !== 'idle') {
    return state;
  }
  return {
    ...state,
    phase: 'sleeping_stretch',
    phaseElapsed: 0,
    callingTimer: 0,
  };
}

export function stepCatBehavior(
  state: CatState,
  dtSeconds: number,
  worldElapsed: number,
  windowOpenMix = 0,
  interactionLocked = false
): { state: CatState; pose: CatPose } {
  const dt = Math.max(0, Math.min(0.1, dtSeconds));
  const nextElapsed = state.phaseElapsed + dt;
  // Natural post-interaction settling cooldown (refreshes while Geetha holds/pets/gazes at the cat)
  const prevCooldown = state.postInteractionCooldown ?? 0;
  const nextInteractionCooldown = interactionLocked
    ? Math.max(prevCooldown, 11.0 + (state.visitCount % 3) * 2.5)
    : Math.max(0, prevCooldown - dt);
  // Slightly irregular dual-harmonic feline breathing rhythm
  const breath =
    1 +
    Math.sin(worldElapsed * 1.95) * 0.036 +
    Math.sin(worldElapsed * 0.43 + 1.1) * 0.012;

  // Independent irregular ear flicks, dreamy paw twitches, body rolls & tail swishes
  const earWaveL = Math.pow(Math.max(0, Math.sin(worldElapsed * 0.61 + 0.4)), 18);
  const earTwitch = earWaveL * Math.sin(worldElapsed * 38) * 0.28;
  const earWaveR = Math.pow(Math.max(0, Math.sin(worldElapsed * 0.47 + 2.3)), 20);
  const earTwitchR = earWaveR * Math.sin(worldElapsed * 34) * 0.25;

  const pawWaveL = Math.pow(Math.max(0, Math.sin(worldElapsed * 0.31 + 1.5)), 24);
  const pawTwitchL = pawWaveL * Math.sin(worldElapsed * 18) * 0.24;
  const pawWaveR = Math.pow(Math.max(0, Math.sin(worldElapsed * 0.27 + 4.1)), 26);
  const pawTwitchR = pawWaveR * Math.sin(worldElapsed * 15) * 0.22;

  const bodyRoll = Math.sin(worldElapsed * 0.24) * 0.045;
  const tailSleepWave = Math.pow(Math.max(0, Math.sin(worldElapsed * 0.34)), 7);
  const tailSleepWag = tailSleepWave * Math.sin(worldElapsed * 5.8) * 0.28;

  // Periodic gentle attention-seeking call when cat wants to be petted
  let nextWantsPetTimer = state.wantsPetTimer;
  let nextCallingTimer = Math.max(0, state.callingTimer - dt);
  let nextWantsPetCalls = state.wantsPetCalls;

  if (
    state.phase !== 'happy' &&
    state.phase !== 'walking' &&
    state.phase !== 'jumping' &&
    state.phase !== 'waking' &&
    state.phase !== 'sleeping_stretch'
  ) {
    nextWantsPetTimer -= dt;
    if (nextWantsPetTimer <= 0 && nextCallingTimer <= 0) {
      nextCallingTimer = CALLING_DURATION;
      nextWantsPetTimer = REPEAT_PET_CALL_SECONDS;
      nextWantsPetCalls += 1;
    }
  }
  const callingAmount =
    nextCallingTimer > 0
      ? Math.sin(Math.min(1, 1 - nextCallingTimer / CALLING_DURATION) * Math.PI)
      : 0;
  const callMeta = {
    wantsPetTimer: nextWantsPetTimer,
    callingTimer: nextCallingTimer,
    wantsPetCalls: nextWantsPetCalls,
    postInteractionCooldown: nextInteractionCooldown,
  };

  const zeroMicro = {
    bodyRoll: 0,
    earTwitchR: 0,
    pawTwitchL: 0,
    pawTwitchR: 0,
    jumpAmount: 0,
    jumpPhase: 0,
  };

  if (state.phase === 'happy') {
    const remaining = Math.max(0, state.happyTimer - dt);
    const spot = CAT_SLEEPING_SPOTS[state.currentSpot];
    const u = Math.min(1, nextElapsed / HAPPY_DURATION);
    const bounce = Math.abs(Math.sin(nextElapsed * 7.8)) * (1 - u * 0.55) * 0.65;
    const sway = Math.sin(nextElapsed * 6.5) * 0.14;

    if (remaining <= 0) {
      return {
        state: {
          ...state,
          ...callMeta,
          phase:
            state.prevPhaseBeforeHappy === 'walking' ||
            state.prevPhaseBeforeHappy === 'jumping' ||
            state.prevPhaseBeforeHappy === 'sleeping_stretch'
              ? 'idle'
              : state.prevPhaseBeforeHappy,
          happyTimer: 0,
          phaseElapsed: 0,
        },
        pose: {
          pos: { ...spot.pos },
          yaw: spot.restYaw,
          curlFactor: state.prevPhaseBeforeHappy === 'sleeping' ? 0.65 : 0,
          stretchFactor: 0,
          yawnAmount: 0,
          walkCycle: 0,
          walkAmount: 0,
          happyAmount: 0,
          callingAmount: 0,
          breathScale: breath,
          ...zeroMicro,
          headPitch: 0,
          headYaw: 0,
          earTwitch: 0,
          tailWag: 0,
          tailLift: 0.65,
          eyesClosed: false,
          happyEyes: false,
        },
      };
    }

    // Content, relaxed purring: eyes gently narrow/close, subtle head nuzzle & slow happy tail wave
    return {
      state: {
        ...state,
        ...callMeta,
        phaseElapsed: nextElapsed,
        happyTimer: remaining,
      },
      pose: {
        pos: { x: spot.pos.x, y: spot.pos.y + bounce * 0.012, z: spot.pos.z },
        yaw: spot.restYaw + sway * 0.22,
        curlFactor: 0.24 + u * 0.14,
        stretchFactor: 0,
        yawnAmount: 0,
        walkCycle: 0,
        walkAmount: 0,
        jumpAmount: 0,
        jumpPhase: 0,
        happyAmount: Math.max(0.22, 1 - u * 0.55),
        callingAmount: 0,
        breathScale: 1 + Math.sin(nextElapsed * 11.5) * 0.042,
        bodyRoll: Math.sin(nextElapsed * 3.8) * 0.055,
        headPitch: -0.1 + Math.sin(nextElapsed * 4.2) * 0.07,
        headYaw: Math.sin(nextElapsed * 3.4) * 0.24,
        earTwitch: Math.sin(nextElapsed * 10) * 0.1,
        earTwitchR: Math.sin(nextElapsed * 8.5 + 1.2) * 0.08,
        pawTwitchL: Math.sin(nextElapsed * 5.2) * 0.08,
        pawTwitchR: Math.cos(nextElapsed * 4.8) * 0.08,
        tailWag: Math.sin(nextElapsed * 8.2) * 0.42,
        tailLift: 0.85,
        eyesClosed: false,
        happyEyes: true,
      },
    };
  }

  if (state.phase === 'sleeping_stretch') {
    const spot = CAT_SLEEPING_SPOTS[state.currentSpot];
    const u = Math.min(1, nextElapsed / SLEEP_STRETCH_DURATION);
    const stretchArc = Math.sin(u * Math.PI);
    const curlFactor = Math.max(0.18, 1 - stretchArc * 0.72);
    const yawnAmount = Math.max(0, Math.sin(Math.max(0, (u - 0.2) / 0.5) * Math.PI)) * 0.8;

    if (nextElapsed >= SLEEP_STRETCH_DURATION) {
      return {
        state: {
          ...state,
          ...callMeta,
          phase: 'sleeping',
          phaseElapsed: 0,
          nextSleepStretchAt: pickNextStretchTime(state.visitCount + 1) + 4,
        },
        pose: {
          pos: { ...spot.pos },
          yaw: spot.restYaw,
          curlFactor: 1,
          stretchFactor: 0,
          yawnAmount: 0,
          walkCycle: 0,
          walkAmount: 0,
          jumpAmount: 0,
          jumpPhase: 0,
          happyAmount: 0,
          callingAmount: 0,
          breathScale: breath,
          bodyRoll,
          headPitch: 0.22,
          headYaw: state.sleepPosture === 0 ? 0.36 : -0.28,
          earTwitch,
          earTwitchR,
          pawTwitchL,
          pawTwitchR,
          tailWag: tailSleepWag,
          tailLift: 0.06,
          eyesClosed: true,
          happyEyes: false,
        },
      };
    }

    return {
      state: { ...state, ...callMeta, phaseElapsed: nextElapsed },
      pose: {
        pos: { ...spot.pos },
        yaw: spot.restYaw,
        curlFactor,
        stretchFactor: stretchArc * 0.88,
        yawnAmount,
        walkCycle: 0,
        walkAmount: 0,
        jumpAmount: 0,
        jumpPhase: 0,
        happyAmount: 0,
        callingAmount: 0,
        breathScale: 1 + stretchArc * 0.06,
        bodyRoll: 0,
        headPitch: -0.14 * yawnAmount + 0.14 * stretchArc,
        headYaw: Math.sin(u * Math.PI * 2) * 0.14,
        earTwitch: stretchArc * 0.1,
        earTwitchR: -stretchArc * 0.08,
        pawTwitchL: 0,
        pawTwitchR: 0,
        tailWag: Math.sin(u * Math.PI * 2) * 0.24,
        tailLift: stretchArc * 0.48,
        eyesClosed: true,
        happyEyes: false,
      },
    };
  }

  if (state.phase === 'sleeping') {
    const spot = CAT_SLEEPING_SPOTS[state.currentSpot];
    const nextEnergy = Math.min(1, state.energy + dt * 0.042);

    // Periodic natural cozy stretch while staying asleep
    if (
      nextElapsed >= state.nextSleepStretchAt &&
      nextElapsed < state.sleepDuration - 3.5 &&
      callingAmount <= 0.05
    ) {
      return {
        state: {
          ...state,
          ...callMeta,
          phase: 'sleeping_stretch',
          phaseElapsed: 0,
          energy: nextEnergy,
        },
        pose: {
          pos: { ...spot.pos },
          yaw: spot.restYaw,
          curlFactor: 0.92,
          stretchFactor: 0.08,
          yawnAmount: 0,
          walkCycle: 0,
          walkAmount: 0,
          jumpAmount: 0,
          jumpPhase: 0,
          happyAmount: 0,
          callingAmount: 0,
          breathScale: breath,
          bodyRoll,
          headPitch: 0.16,
          headYaw: 0,
          earTwitch: 0,
          earTwitchR: 0,
          pawTwitchL: 0,
          pawTwitchR: 0,
          tailWag: 0,
          tailLift: 0.08,
          eyesClosed: true,
          happyEyes: false,
        },
      };
    }

    // Autonomous living behavior: after variable nap time AND only when Geetha is not interacting
    // (plus natural post-interaction settling cooldown), wake, stretch, and roam to a new spot
    if (
      !interactionLocked &&
      nextInteractionCooldown <= 0 &&
      nextElapsed >= state.sleepDuration &&
      nextEnergy >= 0.78
    ) {
      const nextSpot = pickNextCatSpot(state.currentSpot, state.visitCount);
      const path = getCatPathWaypoints(state.currentSpot, nextSpot);
      const pathLength = computePolylineLength(path);
      return {
        state: {
          ...state,
          ...callMeta,
          phase: 'waking',
          targetSpot: nextSpot,
          phaseElapsed: 0,
          visitCount: state.visitCount + 1,
          energy: 1,
          path,
          pathLength,
        },
        pose: {
          pos: { ...spot.pos },
          yaw: spot.restYaw,
          curlFactor: 0.95,
          stretchFactor: 0.1,
          yawnAmount: 0,
          walkCycle: 0,
          walkAmount: 0,
          happyAmount: 0,
          callingAmount: 0,
          breathScale: breath,
          ...zeroMicro,
          headPitch: 0.18,
          headYaw: 0,
          earTwitch: 0,
          tailWag: 0,
          tailLift: 0.1,
          eyesClosed: true,
          happyEyes: false,
        },
      };
    }

    const postureShift = state.sleepPosture === 0 ? 0 : 0.24;
    const nextPosture: 0 | 1 = Math.floor(worldElapsed / 19) % 2 === 0 ? 0 : 1;
    const askingWhileResting = callingAmount > 0.08;
    const headDrift = Math.sin(worldElapsed * 0.38) * 0.14;
    return {
      state: {
        ...state,
        ...callMeta,
        phaseElapsed: nextElapsed,
        energy: nextEnergy,
        sleepPosture: nextPosture,
      },
      pose: {
        pos: { ...spot.pos },
        yaw: spot.restYaw + postureShift * (state.currentSpot === 0 ? -1 : 1),
        curlFactor: askingWhileResting ? 1 - callingAmount * 0.62 : 1,
        stretchFactor: 0,
        yawnAmount: callingAmount * 0.32,
        walkCycle: 0,
        walkAmount: 0,
        jumpAmount: 0,
        jumpPhase: 0,
        happyAmount: 0,
        callingAmount,
        breathScale: breath,
        bodyRoll: askingWhileResting ? 0 : bodyRoll,
        headPitch: askingWhileResting ? -0.18 * callingAmount : 0.22 + headDrift * 0.25,
        headYaw: askingWhileResting
          ? Math.sin(worldElapsed * 4.2) * 0.18
          : (state.sleepPosture === 0 ? 0.38 : -0.3) + headDrift,
        earTwitch: askingWhileResting ? Math.sin(worldElapsed * 12) * 0.16 : earTwitch,
        earTwitchR: askingWhileResting ? -Math.sin(worldElapsed * 11) * 0.14 : earTwitchR,
        pawTwitchL: askingWhileResting ? 0 : pawTwitchL,
        pawTwitchR: askingWhileResting ? 0 : pawTwitchR,
        tailWag: askingWhileResting ? Math.sin(worldElapsed * 7.2) * 0.32 : tailSleepWag,
        tailLift: askingWhileResting ? callingAmount * 0.72 : 0.05,
        eyesClosed: !askingWhileResting,
        happyEyes: false,
      },
    };
  }

  if (state.phase === 'waking') {
    const spot = CAT_SLEEPING_SPOTS[state.currentSpot];
    const u = Math.min(1, nextElapsed / WAKING_DURATION);
    const stretchFactor = Math.sin(Math.min(1, u / 0.72) * Math.PI);
    const yawnAmount = Math.max(0, Math.sin(Math.max(0, (u - 0.18) / 0.48) * Math.PI));
    const curlFactor = Math.max(0, 1 - Math.pow(u, 0.85));
    const firstLeg = samplePolyline(state.path, 0.02);
    const yaw = lerpAngle(spot.restYaw, firstLeg.tangentYaw, u * 0.75);

    if (nextElapsed >= WAKING_DURATION) {
      if (isJumpTransition(state.currentSpot, state.targetSpot)) {
        const dest = CAT_SLEEPING_SPOTS[state.targetSpot].pos;
        const jumpYaw = Math.atan2(dest.x - spot.pos.x, dest.z - spot.pos.z);
        return {
          state: { ...state, ...callMeta, phase: 'jumping', phaseElapsed: 0 },
          pose: {
            pos: { ...spot.pos },
            yaw: jumpYaw,
            curlFactor: 0.16,
            stretchFactor: 0,
            yawnAmount: 0,
            walkCycle: 0,
            walkAmount: 0,
            happyAmount: 0,
            callingAmount: 0,
            breathScale: 1,
            ...zeroMicro,
            jumpAmount: 1,
            jumpPhase: 0,
            headPitch: -0.18,
            headYaw: 0,
            earTwitch: 0,
            tailWag: 0,
            tailLift: 0.38,
            eyesClosed: false,
            happyEyes: false,
          },
        };
      }
      return {
        state: { ...state, ...callMeta, phase: 'walking', phaseElapsed: 0 },
        pose: {
          pos: { ...spot.pos },
          yaw: firstLeg.tangentYaw,
          curlFactor: 0,
          stretchFactor: 0,
          yawnAmount: 0,
          walkCycle: 0,
          walkAmount: 0.35,
          happyAmount: 0,
          callingAmount: 0,
          breathScale: 1,
          ...zeroMicro,
          headPitch: 0,
          headYaw: 0,
          earTwitch: 0,
          tailWag: 0,
          tailLift: 0.55,
          eyesClosed: false,
          happyEyes: false,
        },
      };
    }

    return {
      state: { ...state, ...callMeta, phaseElapsed: nextElapsed },
      pose: {
        pos: { ...spot.pos },
        yaw,
        curlFactor,
        stretchFactor,
        yawnAmount,
        walkCycle: 0,
        walkAmount: 0,
        happyAmount: 0,
        callingAmount: 0,
        breathScale: 1 + stretchFactor * 0.05,
        ...zeroMicro,
        headPitch: -0.18 * yawnAmount + 0.16 * stretchFactor,
        headYaw: 0,
        earTwitch: 0.12 * Math.sin(u * Math.PI * 3),
        tailWag: Math.sin(u * Math.PI * 2) * 0.25,
        tailLift: u * 0.55,
        eyesClosed: u < 0.25 || yawnAmount > 0.55,
        happyEyes: false,
      },
    };
  }

  if (state.phase === 'jumping') {
    const start = CAT_SLEEPING_SPOTS[state.currentSpot].pos;
    const end = CAT_SLEEPING_SPOTS[state.targetSpot].pos;
    const dist = Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z);
    const jumpDuration = Math.max(1.05, Math.min(1.5, 0.86 + dist * 0.14));
    const u = Math.min(1, nextElapsed / jumpDuration);
    const jumpYaw = Math.atan2(end.x - start.x, end.z - start.z);
    const apexLift = Math.max(0.42, Math.min(0.68, 0.3 + Math.abs(end.y - start.y) * 0.42));
    const nextEnergy = Math.max(0.05, state.energy - dt * 0.1);

    if (nextElapsed >= jumpDuration) {
      return {
        state: {
          ...state,
          ...callMeta,
          phase: nextEnergy > 0.3 ? 'idle' : 'settling',
          currentSpot: state.targetSpot,
          phaseElapsed: 0,
          energy: nextEnergy,
        },
        pose: {
          pos: { ...end },
          yaw: jumpYaw,
          curlFactor: 0.06,
          stretchFactor: 0,
          yawnAmount: 0,
          walkCycle: 0,
          walkAmount: 0,
          happyAmount: 0,
          callingAmount: 0,
          breathScale: 1,
          ...zeroMicro,
          headPitch: 0,
          headYaw: 0,
          earTwitch: 0,
          tailWag: 0,
          tailLift: 0.62,
          eyesClosed: false,
          happyEyes: false,
        },
      };
    }

    // Crouch takeoff anticipation (0..0.20)
    if (u < 0.2) {
      const ct = u / 0.2;
      return {
        state: { ...state, ...callMeta, phaseElapsed: nextElapsed, energy: nextEnergy },
        pose: {
          pos: { ...start },
          yaw: jumpYaw,
          curlFactor: 0.16 + Math.sin(ct * Math.PI * 0.5) * 0.2,
          stretchFactor: 0,
          yawnAmount: 0,
          walkCycle: 0,
          walkAmount: 0,
          happyAmount: 0,
          callingAmount: 0,
          breathScale: 1.02,
          ...zeroMicro,
          jumpAmount: 1,
          jumpPhase: u,
          headPitch: -0.24 * ct,
          headYaw: 0,
          earTwitch: 0.08 * ct,
          tailWag: Math.sin(ct * Math.PI * 2) * 0.14,
          tailLift: 0.32,
          eyesClosed: false,
          happyEyes: false,
        },
      };
    }

    // Parabolic airborne leap (0.20..0.82) — stretched feline silhouette, zero walking gait
    if (u <= 0.82) {
      const ft = (u - 0.2) / 0.62;
      const arc = 4 * ft * (1 - ft);
      return {
        state: { ...state, ...callMeta, phaseElapsed: nextElapsed, energy: nextEnergy },
        pose: {
          pos: {
            x: start.x + (end.x - start.x) * ft,
            y: start.y + (end.y - start.y) * ft + arc * apexLift,
            z: start.z + (end.z - start.z) * ft,
          },
          yaw: jumpYaw,
          curlFactor: 0,
          stretchFactor: 0.55 * (0.45 + 0.55 * arc),
          yawnAmount: 0,
          walkCycle: 0,
          walkAmount: 0,
          happyAmount: 0,
          callingAmount: 0,
          breathScale: 1.02,
          ...zeroMicro,
          jumpAmount: 1,
          jumpPhase: u,
          headPitch: -0.2 + ft * 0.36,
          headYaw: 0,
          earTwitch: -0.06,
          tailWag: 0,
          tailLift: 0.18,
          eyesClosed: false,
          happyEyes: false,
        },
      };
    }

    // Cushioned landing compression (0.82..1.0)
    const lt = (u - 0.82) / 0.18;
    const squash = Math.sin(lt * Math.PI);
    return {
      state: { ...state, ...callMeta, phaseElapsed: nextElapsed, energy: nextEnergy },
      pose: {
        pos: { ...end },
        yaw: jumpYaw,
        curlFactor: squash * 0.24,
        stretchFactor: 0,
        yawnAmount: 0,
        walkCycle: 0,
        walkAmount: 0,
        happyAmount: 0,
        callingAmount: 0,
        breathScale: 1.01,
        ...zeroMicro,
        jumpAmount: Math.max(0, 1 - lt * 0.72),
        jumpPhase: u,
        headPitch: 0.14 * squash,
        headYaw: 0,
        earTwitch: 0,
        tailWag: 0,
        tailLift: 0.42 + lt * 0.2,
        eyesClosed: false,
        happyEyes: false,
      },
    };
  }

  if (state.phase === 'walking') {
    const walkDuration = Math.max(0.85, state.pathLength / WALK_SPEED);
    const u = Math.min(1, nextElapsed / walkDuration);
    const easedU = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const sample = samplePolyline(state.path, easedU);
    const speedBlend = Math.sin(u * Math.PI);
    const walkCycle = nextElapsed * 9.0;
    const bob = Math.abs(Math.sin(walkCycle)) * 0.011 * (0.4 + 0.6 * speedBlend);
    const nextEnergy = Math.max(0.05, state.energy - dt * 0.085);

    if (nextElapsed >= walkDuration) {
      const dest = CAT_SLEEPING_SPOTS[state.targetSpot];
      return {
        state: {
          ...state,
          ...callMeta,
          phase: nextEnergy > 0.3 ? 'idle' : 'settling',
          currentSpot: state.targetSpot,
          phaseElapsed: 0,
          energy: nextEnergy,
        },
        pose: {
          pos: { ...dest.pos },
          yaw: sample.tangentYaw,
          curlFactor: 0.06,
          stretchFactor: 0,
          yawnAmount: 0,
          walkCycle: 0,
          walkAmount: 0,
          happyAmount: 0,
          callingAmount: 0,
          breathScale: 1,
          ...zeroMicro,
          headPitch: 0,
          headYaw: 0,
          earTwitch: 0,
          tailWag: 0,
          tailLift: 0.62,
          eyesClosed: false,
          happyEyes: false,
        },
      };
    }

    return {
      state: { ...state, ...callMeta, phaseElapsed: nextElapsed, energy: nextEnergy },
      pose: {
        pos: { x: sample.pos.x, y: sample.pos.y + bob, z: sample.pos.z },
        yaw: sample.tangentYaw,
        curlFactor: 0,
        stretchFactor: 0,
        yawnAmount: 0,
        walkCycle,
        walkAmount: 0.35 + 0.65 * speedBlend,
        jumpAmount: 0,
        jumpPhase: 0,
        happyAmount: 0,
        callingAmount: 0,
        breathScale: 1.015,
        bodyRoll: Math.sin(walkCycle) * 0.032,
        earTwitchR: 0,
        pawTwitchL: 0,
        pawTwitchR: 0,
        headPitch: -0.05 + Math.sin(walkCycle) * 0.035,
        headYaw: Math.sin(walkCycle * 0.5) * 0.06,
        earTwitch: 0,
        tailWag: Math.sin(walkCycle * 0.65) * 0.34,
        tailLift: 0.68,
        eyesClosed: false,
        happyEyes: false,
      },
    };
  }

  if (state.phase === 'watching_window') {
    const spot = CAT_SLEEPING_SPOTS[5];
    const nextEnergy = Math.max(0.15, state.energy - dt * 0.025);
    const watchYaw = Math.PI / 2; // +X faces cleanly out the panoramic window
    const breezeOpen = Math.max(0, Math.min(1, windowOpenMix));
    const breezeReact = breezeOpen > 0.25 ? (breezeOpen - 0.25) / 0.75 : 0;

    if (nextElapsed >= WINDOW_WATCH_DURATION) {
      return {
        state: {
          ...state,
          ...callMeta,
          phase: 'settling',
          phaseElapsed: 0,
          energy: nextEnergy,
        },
        pose: {
          pos: { ...spot.pos },
          yaw: watchYaw,
          curlFactor: 0.28,
          stretchFactor: 0,
          yawnAmount: 0,
          walkCycle: 0,
          walkAmount: 0,
          happyAmount: 0,
          callingAmount,
          breathScale: breath,
          ...zeroMicro,
          headPitch: 0.04,
          headYaw: 0,
          earTwitch: 0,
          tailWag: 0,
          tailLift: 0.42,
          eyesClosed: false,
          happyEyes: false,
          breezeReactAmount: 0,
        },
      };
    }

    // Curious scenery tracking: slow panning head gaze + irregular blinks + attentive ear flicks
    const scanYaw = Math.sin(nextElapsed * 0.62) * 0.44 + Math.sin(nextElapsed * 1.37 + 0.9) * 0.14;
    const scanPitch = -0.06 + Math.sin(nextElapsed * 0.48 + 0.4) * 0.12 - breezeReact * 0.06;
    const blinkWindow = (worldElapsed * 0.27) % 1;
    const periodicBlink = blinkWindow > 0.92 && blinkWindow < 0.965;
    const breezeSquint = breezeReact > 0.35 && Math.sin(worldElapsed * 0.9) > 0.78;
    const breezeEarPerk = breezeReact * (0.08 + Math.sin(worldElapsed * 6.5) * 0.09);

    return {
      state: { ...state, ...callMeta, phaseElapsed: nextElapsed, energy: nextEnergy },
      pose: {
        pos: { ...spot.pos },
        yaw: watchYaw + Math.sin(nextElapsed * 0.25) * 0.08,
        curlFactor: 0.34,
        stretchFactor: 0,
        yawnAmount: 0,
        walkCycle: 0,
        walkAmount: 0,
        jumpAmount: 0,
        jumpPhase: 0,
        happyAmount: 0,
        callingAmount,
        breathScale: breath,
        bodyRoll: breezeReact * Math.sin(worldElapsed * 2.1) * 0.025,
        headPitch: scanPitch,
        headYaw: scanYaw,
        earTwitch: earTwitch * (1 + breezeReact * 0.65) + breezeEarPerk,
        earTwitchR: earTwitchR * (1 + breezeReact * 0.65) + breezeEarPerk * 0.8,
        pawTwitchL: 0,
        pawTwitchR: 0,
        tailWag: Math.sin(nextElapsed * (1.8 + breezeReact * 1.6)) * (0.26 + breezeReact * 0.14),
        tailLift: 0.56 + breezeReact * 0.12,
        eyesClosed: periodicBlink || breezeSquint,
        happyEyes: false,
        breezeReactAmount: breezeReact,
      },
    };
  }

  if (state.phase === 'idle') {
    const spot = CAT_SLEEPING_SPOTS[state.currentSpot];
    const nextEnergy = Math.max(0.1, state.energy - dt * 0.11);
    if (nextElapsed >= IDLE_DURATION) {
      // Whenever settled at the window seat cushion, pause to watch the outside world!
      const nextPhase: CatPhase = state.currentSpot === 5 ? 'watching_window' : 'settling';
      return {
        state: {
          ...state,
          ...callMeta,
          phase: nextPhase,
          phaseElapsed: 0,
          energy: nextEnergy,
        },
        pose: {
          pos: { ...spot.pos },
          yaw: state.currentSpot === 5 ? Math.PI / 2 : spot.restYaw,
          curlFactor: state.currentSpot === 5 ? 0.34 : 0.12,
          stretchFactor: 0,
          yawnAmount: 0,
          walkCycle: 0,
          walkAmount: 0,
          happyAmount: 0,
          callingAmount,
          breathScale: breath,
          ...zeroMicro,
          headPitch: state.currentSpot === 5 ? -0.04 : 0.08,
          headYaw: 0,
          earTwitch: 0,
          tailWag: 0,
          tailLift: 0.45,
          eyesClosed: false,
          happyEyes: false,
        },
      };
    }

    const idleWindowBreeze =
      state.currentSpot === 5 && windowOpenMix > 0.2 ? (windowOpenMix - 0.2) / 0.8 : 0;
    const idleEarPerk = idleWindowBreeze * (0.06 + Math.sin(worldElapsed * 5.8) * 0.08);
    return {
      state: { ...state, ...callMeta, phaseElapsed: nextElapsed, energy: nextEnergy },
      pose: {
        pos: { ...spot.pos },
        yaw: spot.restYaw,
        curlFactor: 0.08,
        stretchFactor: 0,
        yawnAmount: callingAmount * 0.35,
        walkCycle: 0,
        walkAmount: 0,
        jumpAmount: 0,
        jumpPhase: 0,
        happyAmount: 0,
        callingAmount,
        breathScale: breath,
        bodyRoll: idleWindowBreeze * Math.sin(worldElapsed * 2.0) * 0.022,
        earTwitchR: earTwitchR * 0.7 + idleEarPerk * 0.85,
        pawTwitchL: 0,
        pawTwitchR: 0,
        headPitch: -0.08 + Math.sin(nextElapsed * 1.4) * 0.06 - callingAmount * 0.14 - idleWindowBreeze * 0.04,
        headYaw: Math.sin(nextElapsed * 1.8) * 0.42,
        earTwitch: earTwitch * 0.7 + idleEarPerk,
        tailWag: Math.sin(nextElapsed * (2.9 + idleWindowBreeze * 1.2)) * (0.3 + idleWindowBreeze * 0.1),
        tailLift: 0.64 + callingAmount * 0.25 + idleWindowBreeze * 0.08,
        eyesClosed: false,
        happyEyes: false,
        breezeReactAmount: idleWindowBreeze,
      },
    };
  }

  // Settling phase: turns into resting yaw, tucks paws, curls up, closes eyes
  const dest = CAT_SLEEPING_SPOTS[state.currentSpot];
  const u = Math.min(1, nextElapsed / SETTLING_DURATION);
  const easedU = 1 - Math.pow(1 - u, 2.2);
  const prevSample = samplePolyline(state.path, 0.98);
  const yaw = lerpAngle(prevSample.tangentYaw, dest.restYaw, easedU);

  if (nextElapsed >= SETTLING_DURATION) {
    return {
      state: {
        ...state,
        ...callMeta,
        phase: 'sleeping',
        phaseElapsed: 0,
        sleepDuration: pickSleepDuration(state.visitCount),
        nextSleepStretchAt: pickNextStretchTime(state.visitCount),
        energy: 0.2,
      },
      pose: {
        pos: { ...dest.pos },
        yaw: dest.restYaw,
        curlFactor: 1,
        stretchFactor: 0,
        yawnAmount: 0,
        walkCycle: 0,
        walkAmount: 0,
        jumpAmount: 0,
        jumpPhase: 0,
        happyAmount: 0,
        callingAmount: 0,
        breathScale: breath,
        bodyRoll: 0,
        earTwitchR: 0,
        pawTwitchL: 0,
        pawTwitchR: 0,
        headPitch: 0.22,
        headYaw: 0.38,
        earTwitch: 0,
        tailWag: 0,
        tailLift: 0.05,
        eyesClosed: true,
        happyEyes: false,
      },
    };
  }

  return {
    state: { ...state, ...callMeta, phaseElapsed: nextElapsed },
    pose: {
      pos: { ...dest.pos },
      yaw,
      curlFactor: easedU,
      stretchFactor: 0,
      yawnAmount: 0,
      walkCycle: 0,
      walkAmount: 0,
      jumpAmount: 0,
      jumpPhase: 0,
      happyAmount: 0,
      callingAmount: 0,
      breathScale: breath,
      bodyRoll: 0,
      earTwitchR: 0,
      pawTwitchL: 0,
      pawTwitchR: 0,
      headPitch: easedU * 0.22,
      headYaw: easedU * 0.38,
      earTwitch: 0,
      tailWag: (1 - easedU) * Math.sin(u * Math.PI * 3) * 0.2,
      tailLift: (1 - easedU) * 0.45,
      eyesClosed: u > 0.6,
      happyEyes: false,
    },
  };
}
