/**
 * Pure decoupled coordinated activity state system synchronizing Geetha, the monitor display,
 * and the white cat inside the GIGI 3D room.
 *
 * Zero Three.js or DOM imports so every invariant is unit-testable via `node:test`.
 */

import type { IntroPhase } from './introSequenceLogic.ts';
import type { PersonPhase } from './personBehaviorLogic.ts';

export type ActivityState =
  | 'RELAXING_BY_WINDOW'
  | 'INTRO_TRANSITION'
  | 'WALKING_TO_CHAIR'
  | 'SITTING_DOWN'
  | 'WORKING'
  | 'THINKING'
  | 'PETTING_CAT'
  | 'ADJUSTING_HEADPHONES'
  | 'TAKING_BREAK'
  | 'CAT_MOVING'
  | 'CAT_SLEEPING';

export type MonitorMode = 'idle_desktop' | 'code_workspace';

export type TokenKind =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'number'
  | 'comment'
  | 'fn'
  | 'type'
  | 'op';

export interface EditorToken {
  text: string;
  kind: TokenKind;
}

export interface EditorTabSpec {
  id: string;
  fileName: string;
  language: 'python' | 'cpp';
  accentHex: string;
  projectLabel: string;
  /** Number of characters pre-populated so the workspace always looks lived-in on first sit. */
  initialChars: number;
  lines: readonly string[];
  terminalCommand: string;
  terminalOutputs: readonly string[];
}

/**
 * Curated, authentic, public-safe programming workspace tabs grounded directly in
 * Geetha's portfolio projects and interests (Quantum, AI/ML, IoT, Embedded C++, DSA).
 * Zero credentials, API keys, passwords, or private information.
 */
export const EDITOR_TABS: readonly EditorTabSpec[] = [
  {
    id: 'wiser-quantum',
    fileName: 'wiser_quantum.py',
    language: 'python',
    accentHex: '#B79CED',
    projectLabel: 'WISER Quantum',
    initialChars: 175,
    lines: [
      '# WISER: Distributed order assignment',
      'def build_cost_terms(orders, nodes):',
      '    terms = []',
      '    for i, order in enumerate(orders):',
      '        for j, node in enumerate(nodes):',
      '            w = order.dist(node) * 0.4',
      '            terms.append((i, j, w))',
      '    return terms',
      '',
      'def qaoa_step(terms, gamma, beta):',
      '    cost = sum(w for _, _, w in terms)',
      '    energy = cost * gamma - beta',
      '    return round(energy, 4)',
      '',
      'def allocate(orders, nodes):',
      '    terms = build_cost_terms(orders, nodes)',
      '    score = qaoa_step(terms, 0.72, 0.35)',
      '    return {"pairs": len(terms), "e": score}',
    ],
    terminalCommand: '$ python3 wiser_quantum.py',
    terminalOutputs: [
      '[qaoa] encoding 6 orders -> 3 nodes',
      '[qaoa] layer=1 gamma=0.72 beta=0.35',
      '[qaoa] feasible energy = 1.8420 (ok)',
      '[done] balanced allocation verified',
    ],
  },
  {
    id: 'redflag-ai',
    fileName: 'redflag_ai.py',
    language: 'python',
    accentHex: '#E8BFC5',
    projectLabel: 'RedFlag AI',
    initialChars: 185,
    lines: [
      '# RedFlag AI: scam risk classifier',
      'SCAM_CUES = ("urgent", "verify", "otp")',
      '',
      'def extract_signals(message: str):',
      '    text = message.lower()',
      '    hits = [w for w in SCAM_CUES if w in text]',
      '    has_url = "http" in text',
      '    return {"hits": hits, "url": has_url}',
      '',
      'def risk_score(signals) -> float:',
      '    base = len(signals["hits"]) * 0.28',
      '    bonus = 0.26 if signals["url"] else 0.0',
      '    return min(1.0, round(base + bonus, 2))',
      '',
      'def flag_message(message: str) -> str:',
      '    score = risk_score(extract_signals(message))',
      '    return "HIGH" if score >= 0.6 else "LOW"',
    ],
    terminalCommand: '$ pytest tests/test_redflag.py',
    terminalOutputs: [
      'collecting 3 items ...',
      'test_extract_signals PASSED',
      'test_risk_threshold  PASSED',
      '3 passed in 0.14s',
    ],
  },
  {
    id: 'spixa-iot',
    fileName: 'spixa_iot.py',
    language: 'python',
    accentHex: '#A3B18A',
    projectLabel: 'SPIXA / Mirchi Yard',
    initialChars: 165,
    lines: [
      '# SPIXA: yard telemetry & alert window',
      'class SensorWindow:',
      '    def __init__(self, limit: int = 8):',
      '        self.limit = limit',
      '        self.samples = []',
      '',
      '    def push(self, temp: float, hum: float):',
      '        self.samples.append((temp, hum))',
      '        if len(self.samples) > self.limit:',
      '            self.samples.pop(0)',
      '',
      '    def check_alert(self) -> str:',
      '        avg_h = sum(h for _, h in self.samples)',
      '        avg_h /= max(1, len(self.samples))',
      '        if avg_h > 72.0:',
      '            return "VENTILATE"',
      '        return "STABLE"',
    ],
    terminalCommand: '$ python3 spixa_iot.py --dry-run',
    terminalOutputs: [
      '[iot] node=yard-A2 temp=28.4C hum=61%',
      '[iot] node=yard-A2 temp=29.1C hum=74%',
      '[alert] humidity high -> VENTILATE',
      '[ml] batch risk index: 0.41 (watch)',
    ],
  },
  {
    id: 'novapass-band',
    fileName: 'novapass_band.ino',
    language: 'cpp',
    accentHex: '#F2D3A8',
    projectLabel: 'NovaPass',
    initialChars: 160,
    lines: [
      '// NovaPass wearable proximity loop',
      'const int LED_PIN = 4;',
      'const unsigned long DEBOUNCE_MS = 350;',
      'unsigned long lastTap = 0;',
      '',
      'bool checkReaderFrame(uint16_t frameId) {',
      '  unsigned long now = millis();',
      '  if (now - lastTap < DEBOUNCE_MS) {',
      '    return false;',
      '  }',
      '  lastTap = now;',
      '  return (frameId & 0x0F) == 0x0A;',
      '}',
      '',
      'void pulseConfirm() {',
      '  digitalWrite(LED_PIN, HIGH);',
      '  delay(120);',
      '  digitalWrite(LED_PIN, LOW);',
      '}',
    ],
    terminalCommand: '$ pio check --env band_proto',
    terminalOutputs: [
      'Checking band_proto (embedded C++)',
      'RAM:   [==        ]  21.4% used',
      'Flash: [===       ]  31.8% used',
      'Build OK — proximity frame verified',
    ],
  },
  {
    id: 'graph-router',
    fileName: 'graph_router.py',
    language: 'python',
    accentHex: '#9EC5E5',
    projectLabel: 'DSA Notes',
    initialChars: 155,
    lines: [
      '# Dijkstra shortest-path routing',
      'import heapq',
      '',
      'def shortest_path(graph, start):',
      '    dist = {start: 0}',
      '    pq = [(0, start)]',
      '    while pq:',
      '        cost, node = heapq.heappop(pq)',
      '        if cost > dist.get(node, 1e9):',
      '            continue',
      '        for nxt, w in graph[node]:',
      '            cand = cost + w',
      '            if cand < dist.get(nxt, 1e9):',
      '                dist[nxt] = cand',
      '                heapq.heappush(pq, (cand, nxt))',
      '    return dist',
    ],
    terminalCommand: '$ python3 graph_router.py',
    terminalOutputs: [
      'graph nodes: 5  edges: 7',
      'dist from A: {A: 0, B: 2, C: 4, D: 6}',
      'complexity: O((V + E) log V)',
      'all route assertions passed',
    ],
  },
];

const PYTHON_KEYWORDS = new Set([
  'def', 'return', 'for', 'in', 'if', 'else', 'elif', 'while', 'class',
  'import', 'from', 'and', 'or', 'not', 'continue', 'break', 'True', 'False', 'None',
]);

const CPP_KEYWORDS = new Set([
  'const', 'int', 'unsigned', 'long', 'bool', 'void', 'if', 'return', 'false', 'true',
]);

const TYPE_WORDS = new Set([
  'str', 'float', 'int', 'uint16_t', 'sum', 'len', 'max', 'min', 'round', 'range', 'enumerate',
  'millis', 'digitalWrite', 'delay', 'HIGH', 'LOW', 'heapq', 'heappop', 'heappush',
]);

/**
 * Lightweight deterministic syntax tokenizer for canvas code rendering.
 */
export function tokenizeCodeLine(line: string, language: 'python' | 'cpp'): EditorToken[] {
  const tokens: EditorToken[] = [];
  const trimmed = line.trimStart();
  const commentPrefix = language === 'cpp' ? '//' : '#';
  if (trimmed.startsWith(commentPrefix)) {
    return [{ text: line, kind: 'comment' }];
  }

  const keywords = language === 'cpp' ? CPP_KEYWORDS : PYTHON_KEYWORDS;
  let i = 0;
  while (i < line.length) {
    const ch = line[i];

    // String literals
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < line.length && line[j] !== quote) {
        if (line[j] === '\\' && j + 1 < line.length) j += 2;
        else j += 1;
      }
      j = Math.min(line.length, j + 1);
      tokens.push({ text: line.slice(i, j), kind: 'string' });
      i = j;
      continue;
    }

    // Inline comment
    if (
      (language === 'python' && ch === '#') ||
      (language === 'cpp' && ch === '/' && line[i + 1] === '/')
    ) {
      tokens.push({ text: line.slice(i), kind: 'comment' });
      break;
    }

    // Numbers & hex literals
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < line.length && /[0-9a-fA-FxX._]/.test(line[j])) j += 1;
      tokens.push({ text: line.slice(i, j), kind: 'number' });
      i = j;
      continue;
    }

    // Identifiers / keywords / function calls
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j])) j += 1;
      const word = line.slice(i, j);
      if (keywords.has(word)) {
        tokens.push({ text: word, kind: 'keyword' });
      } else if (TYPE_WORDS.has(word)) {
        tokens.push({ text: word, kind: 'type' });
      } else if (line[j] === '(') {
        tokens.push({ text: word, kind: 'fn' });
      } else {
        tokens.push({ text: word, kind: 'plain' });
      }
      i = j;
      continue;
    }

    // Operators & punctuation
    if (/[=+\-*/<>!&|:;,.()[\]{}]/.test(ch)) {
      tokens.push({ text: ch, kind: 'op' });
      i += 1;
      continue;
    }

    // Whitespace
    let j = i;
    while (j < line.length && line[j] === ' ') j += 1;
    tokens.push({ text: line.slice(i, j || i + 1), kind: 'plain' });
    i = j || i + 1;
  }

  return tokens;
}

export interface ActivityResolutionInput {
  introPhase: IntroPhase;
  introActive: boolean;
  personPhase: PersonPhase;
  typingBurstActive: boolean;
  catPhase: string;
  controllingCat: boolean;
  personPettingContact: boolean;
  personPettingAmount: number;
  lookingAtCatAmount: number;
  catInterruptActive: boolean;
}

export interface CoordinatedActivitySnapshot {
  /** Single primary shared state matching the room's coordinated activity enum. */
  activityState: ActivityState;
  /** Geetha's dedicated activity channel (drives monitor synchronization strictly). */
  geethaState: ActivityState;
  /** Cat's dedicated activity channel (autonomous while respecting Geetha's priority). */
  catState: 'CAT_MOVING' | 'CAT_SLEEPING' | 'PETTING_CAT';
  /** Derived monitor mode: strictly idle_desktop until Geetha finishes sitting at the chair. */
  monitorMode: MonitorMode;
  /** True when the cat must NOT begin an autonomous walk/jump. */
  catInteractionLocked: boolean;
}

/**
 * Resolves the single authoritative coordinated activity state for Geetha, the monitor,
 * and the white cat so incompatible actions never overlap.
 */
export function resolveCoordinatedActivityState(
  input: ActivityResolutionInput
): CoordinatedActivitySnapshot {
  let geethaState: ActivityState;

  if (input.introActive && input.introPhase !== 'completed') {
    if (input.introPhase === 'window_relax' || input.introPhase === 'notice_visitor') {
      geethaState = 'RELAXING_BY_WINDOW';
    } else if (input.introPhase === 'put_cat_down' || input.introPhase === 'stand_up') {
      geethaState = 'INTRO_TRANSITION';
    } else if (input.introPhase === 'walk_to_chair') {
      geethaState = 'WALKING_TO_CHAIR';
    } else {
      geethaState = 'SITTING_DOWN';
    }
  } else {
    switch (input.personPhase) {
      case 'typing':
        geethaState = input.typingBurstActive ? 'WORKING' : 'THINKING';
        break;
      case 'focus_lean':
        geethaState = 'WORKING';
        break;
      case 'idle':
      case 'head_tilt_read':
      case 'chin_rest':
        geethaState = 'THINKING';
        break;
      case 'petting':
      case 'cat_interrupt':
      case 'looking_at_cat':
      case 'cat_curious_mouse':
        geethaState = 'PETTING_CAT';
        break;
      case 'adjust_headphones':
        geethaState = 'ADJUSTING_HEADPHONES';
        break;
      case 'break':
      case 'stretching':
        geethaState = 'TAKING_BREAK';
        break;
    }
  }

  const catInteractionLocked =
    input.controllingCat ||
    input.personPettingContact ||
    input.personPettingAmount > 0.06 ||
    input.lookingAtCatAmount > 0.08 ||
    input.catInterruptActive ||
    input.catPhase === 'happy' ||
    geethaState === 'PETTING_CAT';

  const catMoving =
    !catInteractionLocked &&
    (input.catPhase === 'walking' || input.catPhase === 'jumping' || input.catPhase === 'waking');

  const catState: CoordinatedActivitySnapshot['catState'] = catInteractionLocked
    ? 'PETTING_CAT'
    : catMoving
      ? 'CAT_MOVING'
      : 'CAT_SLEEPING';

  const monitorMode: MonitorMode =
    geethaState === 'RELAXING_BY_WINDOW' ||
    geethaState === 'INTRO_TRANSITION' ||
    geethaState === 'WALKING_TO_CHAIR' ||
    geethaState === 'SITTING_DOWN'
      ? 'idle_desktop'
      : 'code_workspace';

  // Primary shared state prioritizes Geetha's active posture/routine; exposes CAT_MOVING only during calm background desk idle if desired
  const activityState: ActivityState = geethaState;

  return {
    activityState,
    geethaState,
    catState,
    monitorMode,
    catInteractionLocked,
  };
}

export interface MonitorWorkspaceState {
  mode: MonitorMode;
  /** Smooth crossfade [0 = exact original LOCKED IN image, 1 = full code workspace]. */
  workspaceBlend: number;
  activeTabIndex: number;
  /** Progressively typed character count inside each tab. */
  typedChars: number[];
  /** Fractional typing accumulator so typing speed is realistic & framerate-independent. */
  typingCarry: number;
  /** Terminal lines revealed per tab (0..tab.terminalOutputs.length). */
  terminalRevealed: number[];
  terminalTimer: number;
  /** Vertical scroll offset in lines per tab. */
  scrollOffsets: number[];
  /** Seconds remaining before an occasional tab switch (only ticks during WORKING). */
  nextTabSwitchIn: number;
  /** Blink state of the editor caret. */
  cursorVisible: boolean;
  cursorTimer: number;
  /** True when the workspace is shown but coding/tab-switching is paused. */
  isPaused: boolean;
  /** Monotonic counters for tests & dirty-canvas detection. */
  totalCharsTyped: number;
  totalTabSwitches: number;
  totalTerminalUpdates: number;
  revision: number;
  rngSeed: number;
}

const TYPING_CHARS_PER_SEC = 14.5;
const CURSOR_BLINK_SEC = 0.56;
const TAB_SWITCH_MIN_SEC = 11.5;
const TAB_SWITCH_MAX_SEC = 19.0;
const VISIBLE_EDITOR_LINES = 11;

function nextRand(seed: number): { value: number; seed: number } {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { value: next / 4294967296, seed: next };
}

export function getTabFullLength(tab: EditorTabSpec): number {
  return tab.lines.join('\n').length;
}

export function createInitialMonitorWorkspaceState(
  reducedMotion = false,
  seed = 20261225
): MonitorWorkspaceState {
  return {
    mode: reducedMotion ? 'code_workspace' : 'idle_desktop',
    workspaceBlend: reducedMotion ? 1 : 0,
    activeTabIndex: 0,
    typedChars: EDITOR_TABS.map((t) => t.initialChars),
    typingCarry: 0,
    terminalRevealed: EDITOR_TABS.map((_, i) => (i === 0 ? 2 : 1)),
    terminalTimer: 2.2,
    scrollOffsets: EDITOR_TABS.map(() => 0),
    nextTabSwitchIn: 12.0,
    cursorVisible: true,
    cursorTimer: 0,
    isPaused: reducedMotion,
    totalCharsTyped: 0,
    totalTabSwitches: 0,
    totalTerminalUpdates: 0,
    revision: 0,
    rngSeed: seed,
  };
}

export function getVisibleEditorSnapshot(state: MonitorWorkspaceState): {
  tab: EditorTabSpec;
  lines: string[];
  cursorLine: number;
  cursorCol: number;
  scrollOffset: number;
  terminalLines: string[];
} {
  const tab = EDITOR_TABS[state.activeTabIndex];
  const fullText = tab.lines.join('\n');
  const shown = fullText.slice(0, Math.min(fullText.length, state.typedChars[state.activeTabIndex]));
  const split = shown.split('\n');
  const cursorLine = Math.max(0, split.length - 1);
  const cursorCol = split[cursorLine]?.length ?? 0;
  const scrollOffset = state.scrollOffsets[state.activeTabIndex] ?? 0;
  const revealCount = Math.min(
    tab.terminalOutputs.length,
    state.terminalRevealed[state.activeTabIndex] ?? 0
  );
  return {
    tab,
    lines: split,
    cursorLine,
    cursorCol,
    scrollOffset,
    terminalLines: tab.terminalOutputs.slice(0, revealCount),
  };
}

/**
 * Advances the monitor workspace state strictly synchronized with Geetha's activity state.
 * - `RELAXING_BY_WINDOW` / `INTRO_TRANSITION` / `WALKING_TO_CHAIR` / `SITTING_DOWN`:
 *   keeps `mode = 'idle_desktop'` and `workspaceBlend = 0` (exact original screen unchanged).
 * - `WORKING`: crossfades into `code_workspace`, types code progressively, scrolls gently,
 *   occasionally updates terminal output, and occasionally switches editor tabs.
 * - `THINKING`: keeps current code visible, cursor blinks naturally, NO typing / NO tab switch.
 * - `PETTING_CAT` / `ADJUSTING_HEADPHONES` / `TAKING_BREAK`: pauses typing, terminal, and tab
 *   switches completely, preserving the exact editor state until she resumes `WORKING`.
 */
export function stepMonitorWorkspace(
  prev: MonitorWorkspaceState,
  dtSeconds: number,
  geethaState: ActivityState,
  reducedMotion = false
): MonitorWorkspaceState {
  const dt = Math.max(0, Math.min(0.1, dtSeconds));
  const shouldShowWorkspace =
    geethaState === 'WORKING' ||
    geethaState === 'THINKING' ||
    geethaState === 'PETTING_CAT' ||
    geethaState === 'ADJUSTING_HEADPHONES' ||
    geethaState === 'TAKING_BREAK';

  const targetMode: MonitorMode = shouldShowWorkspace ? 'code_workspace' : 'idle_desktop';
  const targetBlend = shouldShowWorkspace ? 1 : 0;

  // Under reduced motion, show a calm static screen with zero flashing or typing
  if (reducedMotion) {
    if (prev.mode === targetMode && prev.workspaceBlend === targetBlend && prev.isPaused) {
      return prev;
    }
    return {
      ...prev,
      mode: targetMode,
      workspaceBlend: targetBlend,
      isPaused: true,
      cursorVisible: true,
      revision: prev.revision + 1,
    };
  }

  let changed = false;
  let workspaceBlend = prev.workspaceBlend;
  if (Math.abs(targetBlend - workspaceBlend) > 0.002) {
    const speed = targetBlend > workspaceBlend ? 2.4 : 3.2;
    workspaceBlend += (targetBlend - workspaceBlend) * (1 - Math.exp(-speed * dt));
    if (Math.abs(targetBlend - workspaceBlend) <= 0.004) {
      workspaceBlend = targetBlend;
    }
    changed = true;
  } else if (workspaceBlend !== targetBlend) {
    workspaceBlend = targetBlend;
    changed = true;
  }

  // Strictly hold initial desktop screen with zero code mutation while Geetha is not seated at the desk
  if (!shouldShowWorkspace) {
    if (!changed && prev.mode === 'idle_desktop' && prev.isPaused) return prev;
    return {
      ...prev,
      mode: 'idle_desktop',
      workspaceBlend,
      isPaused: true,
      revision: prev.revision + (changed ? 1 : 0),
    };
  }

  const isWorking = geethaState === 'WORKING';
  const isThinking = geethaState === 'THINKING';
  const isPaused = !isWorking;

  // Clone mutable arrays only when needed
  let typedChars = prev.typedChars;
  let terminalRevealed = prev.terminalRevealed;
  let scrollOffsets = prev.scrollOffsets;
  let activeTabIndex = prev.activeTabIndex;
  let typingCarry = prev.typingCarry;
  let terminalTimer = prev.terminalTimer;
  let nextTabSwitchIn = prev.nextTabSwitchIn;
  let cursorTimer = prev.cursorTimer;
  let cursorVisible = prev.cursorVisible;
  let totalCharsTyped = prev.totalCharsTyped;
  let totalTabSwitches = prev.totalTabSwitches;
  let totalTerminalUpdates = prev.totalTerminalUpdates;
  let rngSeed = prev.rngSeed;

  // Blink caret naturally during WORKING (solid while typing) and THINKING (gentle blink);
  // hold steady quietly during breaks/petting/headphones so screen feels truly paused.
  if (isWorking) {
    if (!cursorVisible) {
      cursorVisible = true;
      changed = true;
    }
    cursorTimer = 0;
  } else if (isThinking) {
    cursorTimer += dt;
    if (cursorTimer >= CURSOR_BLINK_SEC) {
      cursorTimer -= CURSOR_BLINK_SEC;
      cursorVisible = !cursorVisible;
      changed = true;
    }
  } else if (!cursorVisible) {
    cursorVisible = true;
    changed = true;
  }

  if (isWorking && workspaceBlend >= 0.45) {
    const tab = EDITOR_TABS[activeTabIndex];
    const fullLen = getTabFullLength(tab);

    // Progressive realistic typing speed (gentle organic jitter)
    const speedJitter = 0.8 + 0.4 * Math.sin((prev.totalCharsTyped + 1) * 0.37);
    typingCarry += dt * TYPING_CHARS_PER_SEC * speedJitter;
    const addCount = Math.floor(typingCarry);
    if (addCount > 0) {
      typingCarry -= addCount;
      const current = typedChars[activeTabIndex];
      if (current < fullLen) {
        const nextCount = Math.min(fullLen, current + addCount);
        typedChars = [...typedChars];
        typedChars[activeTabIndex] = nextCount;
        totalCharsTyped += nextCount - current;

        // Gentle auto-scroll to keep the active typing line comfortably visible
        const lineCount = tab.lines.join('\n').slice(0, nextCount).split('\n').length;
        const desiredScroll = Math.max(0, lineCount - VISIBLE_EDITOR_LINES + 1);
        if (desiredScroll !== scrollOffsets[activeTabIndex]) {
          scrollOffsets = [...scrollOffsets];
          scrollOffsets[activeTabIndex] = desiredScroll;
        }
        changed = true;
      } else {
        // Loop cleanly back to a lived-in midpoint after finishing a file, keeping the editor authentic
        const r = nextRand(rngSeed);
        rngSeed = r.seed;
        activeTabIndex = (activeTabIndex + 1) % EDITOR_TABS.length;
        if (typedChars[activeTabIndex] >= getTabFullLength(EDITOR_TABS[activeTabIndex])) {
          typedChars = [...typedChars];
          typedChars[activeTabIndex] = EDITOR_TABS[activeTabIndex].initialChars;
          scrollOffsets = [...scrollOffsets];
          scrollOffsets[activeTabIndex] = 0;
        }
        nextTabSwitchIn = TAB_SWITCH_MIN_SEC + r.value * (TAB_SWITCH_MAX_SEC - TAB_SWITCH_MIN_SEC);
        totalTabSwitches += 1;
        changed = true;
      }
    }

    // Occasional terminal output update while working
    terminalTimer -= dt;
    if (terminalTimer <= 0) {
      const r = nextRand(rngSeed);
      rngSeed = r.seed;
      const maxLines = tab.terminalOutputs.length;
      const currentRev = terminalRevealed[activeTabIndex];
      const nextRev = currentRev < maxLines ? currentRev + 1 : 1;
      terminalRevealed = [...terminalRevealed];
      terminalRevealed[activeTabIndex] = nextRev;
      terminalTimer = 3.2 + r.value * 3.8;
      totalTerminalUpdates += 1;
      changed = true;
    }

    // Occasional natural editor tab switch ONLY while actively working
    nextTabSwitchIn -= dt;
    if (nextTabSwitchIn <= 0) {
      const r = nextRand(rngSeed);
      rngSeed = r.seed;
      const step = 1 + Math.floor(r.value * (EDITOR_TABS.length - 1));
      activeTabIndex = (activeTabIndex + step) % EDITOR_TABS.length;
      if (typedChars[activeTabIndex] >= getTabFullLength(EDITOR_TABS[activeTabIndex])) {
        typedChars = [...typedChars];
        typedChars[activeTabIndex] = EDITOR_TABS[activeTabIndex].initialChars;
        scrollOffsets = [...scrollOffsets];
        scrollOffsets[activeTabIndex] = 0;
      }
      const r2 = nextRand(rngSeed);
      rngSeed = r2.seed;
      nextTabSwitchIn = TAB_SWITCH_MIN_SEC + r2.value * (TAB_SWITCH_MAX_SEC - TAB_SWITCH_MIN_SEC);
      totalTabSwitches += 1;
      changed = true;
    }
  }

  if (prev.mode !== targetMode || prev.isPaused !== isPaused) {
    changed = true;
  }

  if (!changed && cursorTimer === prev.cursorTimer && typingCarry === prev.typingCarry && terminalTimer === prev.terminalTimer && nextTabSwitchIn === prev.nextTabSwitchIn) {
    return prev;
  }

  return {
    mode: targetMode,
    workspaceBlend,
    activeTabIndex,
    typedChars,
    typingCarry,
    terminalRevealed,
    terminalTimer,
    scrollOffsets,
    nextTabSwitchIn,
    cursorVisible,
    cursorTimer,
    isPaused,
    totalCharsTyped,
    totalTabSwitches,
    totalTerminalUpdates,
    revision: changed ? prev.revision + 1 : prev.revision,
    rngSeed,
  };
}
