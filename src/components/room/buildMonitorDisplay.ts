import * as THREE from 'three';
import {
  createInitialMonitorWorkspaceState,
  getVisibleEditorSnapshot,
  stepMonitorWorkspace,
  tokenizeCodeLine,
  type ActivityState,
  type MonitorWorkspaceState,
  type TokenKind,
} from '../../utils/activityCoordinatorLogic';

export interface MonitorDisplayBundle {
  texture: THREE.CanvasTexture;
  getState: () => MonitorWorkspaceState;
  update: (
    dt: number,
    geethaState: ActivityState,
    reducedMotion: boolean
  ) => void;
  dispose: () => void;
}

const TOKEN_COLORS: Record<TokenKind, string> = {
  plain: '#F5EFE8',
  keyword: '#D5A6E6',
  string: '#F2D3A8',
  number: '#E8BFC5',
  comment: '#7E788B',
  fn: '#9EC5E5',
  type: '#A3B18A',
  op: '#C6BAC8',
};

/**
 * Dual-state synchronized monitor display (1024×576 CanvasTexture):
 * - STATE A (`idle_desktop`): renders the exact original `LOCKED IN` desktop image + app bar
 *   unchanged with zero per-frame redraws.
 * - STATE B (`code_workspace`): smoothly crossfades into a cozy dark-espresso/slate IDE
 *   featuring syntax-highlighted Python/C++ snippets from Geetha's portfolio projects,
 *   editor tabs, progressive typing, cursor blink, subtle scrolling, and terminal output.
 */
export function buildMonitorDisplay(
  maxAnisotropy: number,
  onLoad?: () => void
): MonitorDisplayBundle {
  const width = 1024;
  const height = 576;

  // Offscreen cache of the exact original idle desktop screen so State A stays pixel-identical
  const idleCanvas = document.createElement('canvas');
  idleCanvas.width = width;
  idleCanvas.height = height;
  const idleCtx = idleCanvas.getContext('2d')!;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const drawAppBar = (targetCtx: CanvasRenderingContext2D) => {
    targetCtx.fillStyle = 'rgba(73, 55, 45, 0.78)';
    targetCtx.beginPath();
    targetCtx.roundRect(300, 514, 424, 40, 12);
    targetCtx.fill();
    for (let i = 0; i < 9; i++) {
      targetCtx.fillStyle = i % 3 === 0 ? '#E8BFC5' : i % 3 === 1 ? '#D4E8D0' : '#FFFDF9';
      targetCtx.beginPath();
      targetCtx.roundRect(322 + i * 44, 523, 24, 22, 5);
      targetCtx.fill();
    }
  };

  // Warm neutral placeholder matching the original whiteboard photo while loading
  idleCtx.fillStyle = '#9F9789';
  idleCtx.fillRect(0, 0, width, height);
  drawAppBar(idleCtx);

  ctx.drawImage(idleCanvas, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  let workspaceState = createInitialMonitorWorkspaceState(false);
  let lastRenderedRevision = -1;
  let idleImageLoaded = false;

  const drawCodeWorkspace = (state: MonitorWorkspaceState) => {
    const snap = getVisibleEditorSnapshot(state);
    const { tab, lines, cursorLine, cursorCol, scrollOffset, terminalLines } = snap;

    // 1. Cozy espresso-plum IDE background
    ctx.fillStyle = '#1B1821';
    ctx.fillRect(0, 0, width, height);

    // 2. Top window bar (clean, uncluttered macOS/editor chrome)
    ctx.fillStyle = '#25202E';
    ctx.fillRect(0, 0, width, 46);
    const dots = ['#E8BFC5', '#F2D3A8', '#A3B18A'];
    dots.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(28 + i * 24, 23, 7, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#C9BFC8';
    ctx.font = '600 17px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(`geetha-workspace  —  ${tab.projectLabel}`, 118, 23);

    // Subtle paused/active indicator dot in right header (minimal, authentic IDE status)
    ctx.fillStyle = state.isPaused ? '#C8B29A' : '#A3B18A';
    ctx.beginPath();
    ctx.arc(width - 118, 23, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = state.isPaused ? '#C8B29A' : '#D4E8D0';
    ctx.font = '600 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(state.isPaused ? 'PAUSED' : 'ACTIVE', width - 104, 23);

    // 3. Left compact file explorer bar (keeps editor spacious & crisp to the left of Geetha)
    const sidebarW = 166;
    ctx.fillStyle = '#211C29';
    ctx.fillRect(0, 46, sidebarW, height - 46);
    ctx.strokeStyle = 'rgba(232, 191, 197, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sidebarW, 46);
    ctx.lineTo(sidebarW, height);
    ctx.stroke();

    ctx.fillStyle = '#9D93A8';
    ctx.font = '700 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('PROJECTS', 16, 74);

    // Vertical file list synced to activeTabIndex
    const fileItems = [
      'wiser_quantum.py',
      'redflag_ai.py',
      'spixa_iot.py',
      'novapass_band.ino',
      'graph_router.py',
    ];
    const fileAccents = ['#B79CED', '#E8BFC5', '#A3B18A', '#F2D3A8', '#9EC5E5'];
    fileItems.forEach((name, idx) => {
      const y = 104 + idx * 42;
      const active = idx === state.activeTabIndex;
      if (active) {
        ctx.fillStyle = 'rgba(232, 191, 197, 0.18)';
        ctx.beginPath();
        ctx.roundRect(8, y - 16, sidebarW - 16, 32, 7);
        ctx.fill();
        ctx.fillStyle = fileAccents[idx];
        ctx.fillRect(8, y - 10, 4, 20);
      }
      ctx.fillStyle = active ? '#FFFDF9' : '#B2A8BC';
      ctx.font = `${active ? '700' : '500'} 13px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(name.slice(0, 15), 20, y);
    });

    // 4. Horizontal editor tab strip (shows 3 crisp readable tabs centered around active tab)
    const tabBarX = sidebarW;
    const tabBarY = 46;
    const tabBarH = 44;
    ctx.fillStyle = '#201B28';
    ctx.fillRect(tabBarX, tabBarY, width - tabBarX, tabBarH);

    const visibleTabIndices = [0, 1, 2, 3];
    if (state.activeTabIndex >= 4) {
      visibleTabIndices[3] = state.activeTabIndex;
    }
    const tabW = (width - tabBarX) / visibleTabIndices.length;
    visibleTabIndices.forEach((tIdx, slot) => {
      const x = tabBarX + slot * tabW;
      const active = tIdx === state.activeTabIndex;
      ctx.fillStyle = active ? '#1B1821' : '#241F2D';
      ctx.fillRect(x, tabBarY, tabW, tabBarH);
      if (active) {
        ctx.fillStyle = fileAccents[tIdx];
        ctx.fillRect(x, tabBarY + tabBarH - 3.5, tabW, 3.5);
      }
      ctx.strokeStyle = 'rgba(255, 253, 249, 0.08)';
      ctx.beginPath();
      ctx.moveTo(x + tabW, tabBarY);
      ctx.lineTo(x + tabW, tabBarY + tabBarH);
      ctx.stroke();

      ctx.fillStyle = active ? '#FFFDF9' : '#9B92A6';
      ctx.font = `${active ? '700' : '500'} 14.5px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const label = fileItems[tIdx];
      ctx.fillText(label, x + 16, tabBarY + 23);
    });

    // 5. Primary syntax-highlighted code editor area (large crisp font readable from room camera)
    const editorX = sidebarW + 14;
    const editorY = tabBarY + tabBarH + 16;
    const lineH = 28;
    const visibleLines = 11;
    const gutterW = 42;

    ctx.font = '700 19.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'top';

    const startLine = Math.max(0, Math.min(scrollOffset, Math.max(0, lines.length - 1)));
    const endLine = Math.min(lines.length, startLine + visibleLines);

    for (let li = startLine; li < endLine; li++) {
      const row = li - startLine;
      const y = editorY + row * lineH;

      // Active line highlight bar
      if (li === cursorLine) {
        ctx.fillStyle = 'rgba(232, 191, 197, 0.11)';
        ctx.fillRect(sidebarW, y - 3, width - sidebarW, lineH);
      }

      // Line number
      ctx.fillStyle = li === cursorLine ? '#E8BFC5' : '#655D72';
      const numStr = String(li + 1).padStart(2, ' ');
      ctx.fillText(numStr, editorX, y);

      // Syntax-highlighted tokens
      let cx = editorX + gutterW;
      const tokens = tokenizeCodeLine(lines[li], tab.language);
      for (const tok of tokens) {
        ctx.fillStyle = TOKEN_COLORS[tok.kind];
        ctx.fillText(tok.text, cx, y);
        cx += ctx.measureText(tok.text).width;
      }

      // Crisp blinking caret right at Geetha's live typing position
      if (li === cursorLine && state.cursorVisible) {
        const prefixWidth = ctx.measureText(lines[li].slice(0, cursorCol)).width;
        ctx.fillStyle = '#E8BFC5';
        ctx.fillRect(editorX + gutterW + prefixWidth + 2, y - 1, 3.2, 22);
      }
    }

    // Subtle right scrollbar thumb showing scroll progression
    const totalLineCount = Math.max(visibleLines, tab.lines.length);
    const trackX = width - 10;
    const trackY = tabBarY + tabBarH + 8;
    const trackH = 312;
    ctx.fillStyle = 'rgba(255, 253, 249, 0.06)';
    ctx.fillRect(trackX, trackY, 5, trackH);
    const thumbH = Math.max(42, (visibleLines / totalLineCount) * trackH);
    const thumbY =
      trackY +
      (startLine / Math.max(1, totalLineCount - visibleLines)) * (trackH - thumbH);
    ctx.fillStyle = 'rgba(232, 191, 197, 0.42)';
    ctx.fillRect(trackX, thumbY, 5, thumbH);

    // 6. Bottom Terminal / Output Panel
    const termY = 420;
    ctx.fillStyle = '#15121B';
    ctx.fillRect(sidebarW, termY, width - sidebarW, height - termY);
    ctx.strokeStyle = 'rgba(232, 191, 197, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sidebarW, termY);
    ctx.lineTo(width, termY);
    ctx.stroke();

    ctx.fillStyle = '#A3B18A';
    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('TERMINAL', sidebarW + 20, termY + 14);
    ctx.fillStyle = '#8F869D';
    ctx.fillText('OUTPUT', sidebarW + 114, termY + 14);

    ctx.font = '600 15.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#F2D3A8';
    ctx.fillText(tab.terminalCommand, sidebarW + 20, termY + 42);

    terminalLines.forEach((line, idx) => {
      const ly = termY + 68 + idx * 22;
      if (ly > height - 16) return;
      ctx.fillStyle = line.includes('PASSED') || line.includes('OK') || line.includes('passed') || line.includes('verified')
        ? '#A3B18A'
        : line.includes('alert') || line.includes('HIGH')
          ? '#E8BFC5'
          : '#DCD4E2';
      ctx.fillText(line, sidebarW + 20, ly);
    });
  };

  const renderCanvas = (state: MonitorWorkspaceState) => {
    const b = Math.max(0, Math.min(1, state.workspaceBlend));
    ctx.globalAlpha = 1;
    if (b <= 0.002) {
      // Exact pixel-identical original desktop screen during State A
      ctx.drawImage(idleCanvas, 0, 0);
    } else if (b >= 0.998) {
      drawCodeWorkspace(state);
    } else {
      ctx.drawImage(idleCanvas, 0, 0);
      ctx.save();
      ctx.globalAlpha = b;
      drawCodeWorkspace(state);
      ctx.restore();
    }
    texture.needsUpdate = true;
    lastRenderedRevision = state.revision;
  };

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const canvasAspect = width / height;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;

      if (imgAspect > canvasAspect) {
        sw = img.naturalHeight * canvasAspect;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / canvasAspect;
        sy = (img.naturalHeight - sh) / 2;
      }

      idleCtx.clearRect(0, 0, width, height);
      idleCtx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
      drawAppBar(idleCtx);
      idleImageLoaded = true;
      renderCanvas(workspaceState);
      onLoad?.();
    };
    img.src = '/assets/aistudio/image_0f5a6ef2.jpg';
  }

  let initializedReducedMotion: boolean | null = null;

  const update = (dt: number, geethaState: ActivityState, reducedMotion: boolean) => {
    if (initializedReducedMotion === null && reducedMotion) {
      initializedReducedMotion = true;
      workspaceState = createInitialMonitorWorkspaceState(true);
      renderCanvas(workspaceState);
      return;
    }
    initializedReducedMotion = reducedMotion;

    const next = stepMonitorWorkspace(workspaceState, dt, geethaState, reducedMotion);
    workspaceState = next;

    // Only redraw the canvas texture when state actually changed (zero GPU waste while idle!)
    if (next.revision !== lastRenderedRevision || (idleImageLoaded && lastRenderedRevision === -1)) {
      renderCanvas(next);
    }
  };

  return {
    texture,
    getState: () => workspaceState,
    update,
    dispose: () => {
      texture.dispose();
    },
  };
}
