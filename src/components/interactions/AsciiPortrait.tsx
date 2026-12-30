import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  balancePortraitExposure,
  brightnessToAsciiChar,
  computeColoredAsciiRgb,
  computePortraitTone,
  computeWaterRippleOffset,
} from '../../utils/portfolioLogic';
import { soundEngine } from '../../utils/soundEngine';

interface AsciiPortraitProps {
  onBackToRoom: () => void;
  isMuted: boolean;
  onToggleMute?: () => void;
}

interface AsciiCell {
  col: number;
  row: number;
  baseX: number;
  baseY: number;
  char: string;
  r: number;
  g: number;
  b: number;
  lum: number;
  baseColor: string;
  offsetX: number;
  offsetY: number;
}

// Geetha's portrait image
const GEETHA_PORTRAIT_URL = '/assets/aistudio/WhatsApp_Image_2026-12-16_at_4.33.25_PM_b4de22b8.jpeg';

// Dash-free crisp ASCII ramp (prevents horizontal line artifacts across curved facial shading)
const DETAILED_ASCII_RAMP = ' .,:;+*#%@';
const BAYER_2X2 = [
  [-9, 5],
  [9, -5],
];

/**
 * Fallback portrait silhouette used strictly if external image load fails.
 */
function drawStylizedFaceSource(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.4;

  // Flowing dark hair
  ctx.fillStyle = '#242226';
  ctx.beginPath();
  ctx.ellipse(cx, cy + h * 0.04, w * 0.25, h * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // White ruffled top
  ctx.fillStyle = '#f2f4f8';
  ctx.beginPath();
  ctx.moveTo(w * 0.14, h);
  ctx.quadraticCurveTo(w * 0.22, h * 0.64, cx - w * 0.12, h * 0.64);
  ctx.lineTo(cx + w * 0.12, h * 0.64);
  ctx.quadraticCurveTo(w * 0.8, h * 0.64, w * 0.88, h);
  ctx.closePath();
  ctx.fill();

  // Warm face oval
  ctx.fillStyle = '#d48d68';
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.15, h * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();
}

export const AsciiPortrait: React.FC<AsciiPortraitProps> = ({
  onBackToRoom,
  isMuted,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });

  const [sourceMode, setSourceMode] = useState<'uploaded' | 'stylized'>('uploaded');

  // Drive calm ambient synth pad while portrait view is active and unmuted
  useEffect(() => {
    if (!isMuted) {
      soundEngine.startAmbientPad();
    } else {
      soundEngine.stopAmbientPad();
    }
    return () => {
      soundEngine.stopAmbientPad();
    };
  }, [isMuted]);

  useEffect(() => {
    const probe = new Image();
    probe.onload = () => {
      if (probe.naturalWidth > 0) setSourceMode('uploaded');
    };
    probe.onerror = () => setSourceMode('stylized');
    probe.src = GEETHA_PORTRAIT_URL;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let cells: AsciiCell[] = [];
    let cols = 104;
    let rows = 78;
    let cellW = 5;
    let cellH = 6.8;
    let portraitStartX = 0;
    let portraitStartY = 0;
    let portraitWidth = 480;
    let portraitHeight = 520;
    let disposed = false;

    const offscreen = document.createElement('canvas');
    const offCtx = offscreen.getContext('2d', { willReadFrequently: true })!;
    const staticLayer = document.createElement('canvas');
    const staticCtx = staticLayer.getContext('2d')!;
    let canvasCssW = 320;
    let canvasCssH = 320;

    const samplePortraitIntoGrid = (img?: HTMLImageElement) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(320, Math.floor(rect.height));
      canvasCssW = w;
      canvasCssH = h;

      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      staticLayer.width = w * dpr;
      staticLayer.height = h * dpr;
      staticCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Preserve the exact portrait shape & proportions while packing finer micro-pixels
      const leftPaneW = w >= 640 ? w * 0.55 : w * 0.58;
      const topPad = w >= 640 ? 54 : 78;
      const availH = Math.max(220, h - topPad - 26);
      portraitWidth = Math.max(
        180,
        Math.min(leftPaneW - (w >= 640 ? 40 : 12), availH * 0.92, 590)
      );
      portraitHeight = Math.min(availH, portraitWidth * 1.1);

      // High-definition pixel-locked grid (~295x216 on desktop) with exact device-pixel step sizes to eliminate moire lines
      const targetCellW = Math.max(2, portraitWidth / 295);
      const targetCellH = Math.max(2.5, portraitHeight / 225);
      cellW = Math.max(2, Math.round(targetCellW * dpr)) / dpr;
      cellH = Math.max(2.5, Math.round(targetCellH * dpr)) / dpr;
      cols = Math.max(110, Math.min(310, Math.floor(portraitWidth / cellW)));
      rows = Math.max(88, Math.min(245, Math.floor(portraitHeight / cellH)));
      portraitWidth = cols * cellW;
      portraitHeight = rows * cellH;

      offscreen.width = cols;
      offscreen.height = rows;

      const isDefaultSelfie = Boolean(
        img && img.src.includes('WhatsApp_Image_2026-12-16_at_4.33.25_PM_b4de22b8')
      );

      if (img && img.naturalWidth > 0) {
        // 2-stage smooth Lanczos-style downsampling prevents moire bands and jagged pixel edges
        const midCanvas = document.createElement('canvas');
        midCanvas.width = cols * 2;
        midCanvas.height = rows * 2;
        const midCtx = midCanvas.getContext('2d')!;
        midCtx.imageSmoothingEnabled = true;
        midCtx.imageSmoothingQuality = 'high';
        midCtx.fillStyle = '#000000';
        midCtx.fillRect(0, 0, midCanvas.width, midCanvas.height);

        // Full rounded crown + flowing hair + radiant face + floral pendant + soft bust neckline
        const sx = isDefaultSelfie ? Math.floor(img.naturalWidth * 0.28) : 0;
        const sy = isDefaultSelfie ? Math.floor(img.naturalHeight * 0.145) : 0;
        const sw = isDefaultSelfie ? Math.floor(img.naturalWidth * 0.47) : img.naturalWidth;
        const sh = isDefaultSelfie ? Math.floor(img.naturalHeight * 0.64) : img.naturalHeight;

        const scale = isDefaultSelfie
          ? Math.max(midCanvas.width / sw, midCanvas.height / sh)
          : Math.min(midCanvas.width / sw, midCanvas.height / sh);
        const dw = sw * scale;
        const dh = sh * scale;
        const dx = (midCanvas.width - dw) / 2;
        const dy = (midCanvas.height - dh) / 2;
        midCtx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);

        offCtx.imageSmoothingEnabled = true;
        offCtx.imageSmoothingQuality = 'high';
        offCtx.clearRect(0, 0, cols, rows);
        offCtx.drawImage(midCanvas, 0, 0, cols, rows);
      } else {
        const hiRes = document.createElement('canvas');
        hiRes.width = 280;
        hiRes.height = 300;
        const hiCtx = hiRes.getContext('2d')!;
        drawStylizedFaceSource(hiCtx, 280, 300);
        offCtx.drawImage(hiRes, 0, 0, cols, rows);
      }

      const rawData = offCtx.getImageData(0, 0, cols, rows).data;
      const total = cols * rows;
      const rawLums = new Float32Array(total);
      const isBg = new Uint8Array(total);

      for (let i = 0; i < total; i++) {
        const idx = i * 4;
        const rCh = rawData[idx];
        const gCh = rawData[idx + 1];
        const bCh = rawData[idx + 2];
        rawLums[i] = 0.299 * rCh + 0.587 * gCh + 0.114 * bCh;
      }

      if (isDefaultSelfie) {
        // Flood-fill the warm cream wall & wall wires cleanly while preserving rounded hair crown & sleeves
        const queue = new Int32Array(total);
        let qHead = 0;
        let qTail = 0;

        const isBackdropCandidate = (idx: number) => {
          const row = Math.floor(idx / cols);
          const col = idx - row * cols;

          const p = idx * 4;
          const rCh = rawData[p];
          const gCh = rawData[p + 1];
          const bCh = rawData[p + 2];
          const lum = rawLums[idx];
          const chroma = Math.max(rCh, gCh, bCh) - Math.min(rCh, gCh, bCh);

          // Protect cool/neutral white top & ruffles in lower portrait
          const isWhiteTop =
            lum > 176 &&
            Math.abs(rCh - bCh) < 18 &&
            row > rows * 0.6 &&
            col > cols * 0.08 &&
            col < cols * 0.92;
          if (isWhiteTop) return false;

          // Protect warm facial, neck, and shoulder skin
          const isSkin =
            rCh - gCh > 24 &&
            rCh > 98 &&
            lum > 58 &&
            (row > rows * 0.7 || (col > cols * 0.14 && col < cols * 0.86));
          if (isSkin) return false;

          // Trim any tiny outer corner shadow or door edge
          const isOuterCorner =
            (col < Math.floor(cols * 0.06) || col > Math.floor(cols * 0.94)) &&
            row < Math.floor(rows * 0.66);
          if (isOuterCorner && lum < 150) return true;

          // Warm cream wall or thin gray wall wires (threshold >= 144 preserves soft hair edges)
          const isCreamWall = lum > 144 && rCh - bCh > 13 && rCh - gCh <= 25;
          const isWallWire = lum > 125 && chroma < 26 && row < Math.floor(rows * 0.66);
          return lum < 4 || isCreamWall || isWallWire;
        };

        for (let c = 0; c < cols; c++) {
          if (isBackdropCandidate(c)) {
            isBg[c] = 1;
            queue[qTail++] = c;
          }
        }
        for (let r = 1; r < rows; r++) {
          const leftIdx = r * cols;
          const rightIdx = r * cols + (cols - 1);
          if (!isBg[leftIdx] && isBackdropCandidate(leftIdx)) {
            isBg[leftIdx] = 1;
            queue[qTail++] = leftIdx;
          }
          if (!isBg[rightIdx] && isBackdropCandidate(rightIdx)) {
            isBg[rightIdx] = 1;
            queue[qTail++] = rightIdx;
          }
        }

        while (qHead < qTail) {
          const curr = queue[qHead++];
          const cr = Math.floor(curr / cols);
          const cc = curr - cr * cols;
          const neighbors = [
            cr > 0 ? curr - cols : -1,
            cr < rows - 1 ? curr + cols : -1,
            cc > 0 ? curr - 1 : -1,
            cc < cols - 1 ? curr + 1 : -1,
          ];
          for (let k = 0; k < 4; k++) {
            const nb = neighbors[k];
            if (nb >= 0 && !isBg[nb] && isBackdropCandidate(nb)) {
              isBg[nb] = 1;
              queue[qTail++] = nb;
            }
          }
        }

        // Remove tiny isolated floating specks scaled proportionally to grid density
        const minComponentCells = Math.max(14, Math.round((cols * rows) / 1050));
        const visited = new Uint8Array(total);
        const compQueue = new Int32Array(total);
        for (let i = 0; i < total; i++) {
          if (isBg[i] || visited[i]) continue;
          let head = 0;
          let tail = 0;
          visited[i] = 1;
          compQueue[tail++] = i;
          while (head < tail) {
            const curr = compQueue[head++];
            const cr = Math.floor(curr / cols);
            const cc = curr - cr * cols;
            const nbs = [
              cr > 0 ? curr - cols : -1,
              cr < rows - 1 ? curr + cols : -1,
              cc > 0 ? curr - 1 : -1,
              cc < cols - 1 ? curr + 1 : -1,
            ];
            for (let k = 0; k < 4; k++) {
              const nb = nbs[k];
              if (nb >= 0 && !isBg[nb] && !visited[nb]) {
                visited[nb] = 1;
                compQueue[tail++] = nb;
              }
            }
          }
          if (tail < minComponentCells) {
            for (let k = 0; k < tail; k++) {
              isBg[compQueue[k]] = 1;
            }
          }
        }
      } else {
        for (let i = 0; i < total; i++) {
          if (rawLums[i] < 4) isBg[i] = 1;
        }
      }

      const lums = new Float32Array(total);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (isBg[i]) {
            lums[i] = 0;
            continue;
          }
          const p = i * 4;
          const rCh = rawData[p];
          const gCh = rawData[p + 1];
          const isSkinOrFaceZone = rCh - gCh > 14 && rCh > 60;

          // Smooth elliptical face fill-light + eye feature preservation
          const faceDist = Math.hypot((c / cols - 0.5) / 0.24, (r / rows - 0.42) / 0.28);
          const faceProximity = Math.max(0, 1 - faceDist * 0.8);
          const eyeDist = Math.hypot((c / cols - 0.5) / 0.14, (r / rows - 0.37) / 0.08);
          const isDarkEyeFeature = eyeDist < 1.0 && rawLums[i] < 42;

          if (isSkinOrFaceZone || faceProximity > 0.25) {
            lums[i] = balancePortraitExposure(rawLums[i], faceProximity, isDarkEyeFeature);
          } else if (rawLums[i] < 66) {
            const eyeGuard = Math.max(0, Math.min(1, (eyeDist - 0.7) / 0.6));
            const liftedHair = 46 + rawLums[i] * 0.68;
            lums[i] = rawLums[i] * (1 - eyeGuard) + liftedHair * eyeGuard;
          } else {
            lums[i] = balancePortraitExposure(rawLums[i], 0, false);
          }
        }
      }

      const leftCenterX = w >= 640 ? (w * 0.55) / 2 : 10 + portraitWidth / 2;
      portraitStartX = Math.round(Math.max(10, leftCenterX - portraitWidth / 2) * dpr) / dpr;
      const topOffset = w >= 640 ? 52 : 74;
      portraitStartY = Math.round((topOffset + (h - topOffset - portraitHeight) / 2) * dpr) / dpr;

      const nextCells: AsciiCell[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (isBg[i]) continue;

          const p = i * 4;
          let rCh = rawData[p];
          let gCh = rawData[p + 1];
          let bCh = rawData[p + 2];

          const centerLum = lums[i];

          // Subtle 3x3 detail crispness for eyes, lashes, bindi & smile without harsh halo artifacts
          let neighborSum = 0;
          let count = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
                const ni = nr * cols + nc;
                if (!isBg[ni]) {
                  neighborSum += lums[ni];
                  count++;
                }
              }
            }
          }
          const avgNeighbor = count > 0 ? neighborSum / count : centerLum;
          const sharpened = centerLum + (centerLum - avgNeighbor) * 0.16;

          // Smooth elliptical studio bust vignette so portrait never ends in harsh rectangular corners
          const rowFrac = r / (rows - 1);
          const colFrac = Math.abs(c / (cols - 1) - 0.5) * 2;
          const bottomVignette = rowFrac > 0.74 ? Math.max(0, 1 - (rowFrac - 0.74) / 0.26) : 1;
          const sideVignette = colFrac > 0.82 ? Math.max(0, 1 - (colFrac - 0.82) / 0.18) : 1;
          const ovalDist = Math.hypot((c / (cols - 1) - 0.5) / 0.49, (r / (rows - 1) - 0.5) / 0.51);
          const ovalVignette = ovalDist > 0.84 ? Math.max(0, 1 - (ovalDist - 0.84) / 0.22) : 1;
          const edgeMask = Math.min(bottomVignette, sideVignette) * ovalVignette;

          const maskedLum = Math.max(0, Math.min(255, sharpened)) * edgeMask;
          if (maskedLum < 12) continue;

          // Warm natural sheen on neutral dark hair strands outside the eye box
          const eyeDist = Math.hypot((c / cols - 0.5) / 0.14, (r / rows - 0.37) / 0.08);
          if (rawLums[i] < 54 && rCh - gCh <= 16 && eyeDist > 1.05) {
            rCh = Math.max(rCh, 72);
            gCh = Math.max(gCh, 64);
            bCh = Math.max(bCh, 60);
          }

          const dither = BAYER_2X2[r & 1][c & 1];
          const charTone = computePortraitTone(Math.max(0, Math.min(255, maskedLum + dither)));
          const ch = brightnessToAsciiChar(charTone, DETAILED_ASCII_RAMP);
          if (ch === ' ') continue;

          const baseRgb = computeColoredAsciiRgb(rCh, gCh, bCh, maskedLum, 0, 0);
          const cellBaseX = Math.round((portraitStartX + c * cellW + cellW * 0.5) * dpr) / dpr;
          const cellBaseY = Math.round((portraitStartY + r * cellH + cellH * 0.5) * dpr) / dpr;
          nextCells.push({
            col: c,
            row: r,
            baseX: cellBaseX,
            baseY: cellBaseY,
            char: ch,
            r: rCh,
            g: gCh,
            b: bCh,
            lum: maskedLum,
            baseColor: `rgb(${baseRgb.r}, ${baseRgb.g}, ${baseRgb.b})`,
            offsetX: 0,
            offsetY: 0,
          });
        }
      }
      cells = nextCells;

      // Paint static stage backdrop + full high-res portrait onto offscreen backing layer once
      const paintBackdrop = (targetCtx: CanvasRenderingContext2D) => {
        targetCtx.fillStyle = '#070608';
        targetCtx.fillRect(0, 0, canvasCssW, canvasCssH);
        const glowCx = portraitStartX + portraitWidth * 0.5;
        const glowCy = portraitStartY + portraitHeight * 0.44;
        const stageGlow = targetCtx.createRadialGradient(
          glowCx,
          glowCy,
          portraitWidth * 0.06,
          glowCx,
          glowCy,
          Math.max(portraitWidth, portraitHeight) * 0.65
        );
        stageGlow.addColorStop(0, '#140F12');
        stageGlow.addColorStop(0.55, '#0B090B');
        stageGlow.addColorStop(1, '#070608');
        targetCtx.fillStyle = stageGlow;
        targetCtx.fillRect(0, 0, canvasCssW, canvasCssH);
      };

      paintBackdrop(staticCtx);
      const fontSize = Math.max(2.9, cellH * 1.04);
      staticCtx.font = `700 ${fontSize.toFixed(2)}px "JetBrains Mono", monospace`;
      staticCtx.textAlign = 'center';
      staticCtx.textBaseline = 'middle';
      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        staticCtx.fillStyle = cell.baseColor;
        staticCtx.fillText(cell.char, cell.baseX, cell.baseY);
      }
    };

    const startTime = performance.now();

    const drawCurrentFrame = (now: number) => {
      if (disposed) return;
      const elapsedSec = (now - startTime) / 1000;
      const w = canvasCssW;
      const h = canvasCssH;

      // Blit pre-rendered high-density portrait layer cleanly (no horizontal scanline sweep across face)
      ctx.drawImage(staticLayer, 0, 0, w, h);

      const fontSize = Math.max(2.9, cellH * 1.04);
      ctx.font = `700 ${fontSize.toFixed(2)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const pointer = pointerRef.current;

      // Update ripple displacements and track bounding box of active cells
      let hasRipple = false;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        const nearPointer =
          pointer.active &&
          Math.abs(cell.baseX - pointer.x) < 120 &&
          Math.abs(cell.baseY - pointer.y) < 120;
        const wasDisplaced = cell.offsetX !== 0 || cell.offsetY !== 0;

        if (nearPointer || wasDisplaced) {
          const targetRipple = computeWaterRippleOffset(
            cell.baseX,
            cell.baseY,
            pointer.x,
            pointer.y,
            pointer.active,
            115,
            12,
            elapsedSec
          );
          cell.offsetX += (targetRipple.dx - cell.offsetX) * 0.28;
          cell.offsetY += (targetRipple.dy - cell.offsetY) * 0.28;
          if (!pointer.active && Math.hypot(cell.offsetX, cell.offsetY) < 0.08) {
            cell.offsetX = 0;
            cell.offsetY = 0;
          }
          if (nearPointer || cell.offsetX !== 0 || cell.offsetY !== 0) {
            hasRipple = true;
            if (cell.baseX < minX) minX = cell.baseX;
            if (cell.baseY < minY) minY = cell.baseY;
            if (cell.baseX > maxX) maxX = cell.baseX;
            if (cell.baseY > maxY) maxY = cell.baseY;
          }
        }
      }

      if (hasRipple) {
        const pad = 22;
        const rx = Math.max(0, minX - pad);
        const ry = Math.max(0, minY - pad);
        const rw = Math.min(w - rx, maxX - minX + pad * 2);
        const rh = Math.min(h - ry, maxY - minY + pad * 2);

        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();

        ctx.fillStyle = '#070608';
        ctx.fillRect(rx, ry, rw, rh);
        const glowCx = portraitStartX + portraitWidth * 0.5;
        const glowCy = portraitStartY + portraitHeight * 0.44;
        const stageGlow = ctx.createRadialGradient(
          glowCx,
          glowCy,
          portraitWidth * 0.06,
          glowCx,
          glowCy,
          Math.max(portraitWidth, portraitHeight) * 0.65
        );
        stageGlow.addColorStop(0, '#140F12');
        stageGlow.addColorStop(0.55, '#0B090B');
        stageGlow.addColorStop(1, '#070608');
        ctx.fillStyle = stageGlow;
        ctx.fillRect(rx, ry, rw, rh);

        for (let i = 0; i < cells.length; i++) {
          const cell = cells[i];
          if (
            cell.baseX < rx - 14 ||
            cell.baseX > rx + rw + 14 ||
            cell.baseY < ry - 14 ||
            cell.baseY > ry + rh + 14
          ) {
            continue;
          }
          const dist = pointer.active
            ? Math.hypot(cell.baseX - pointer.x, cell.baseY - pointer.y)
            : 999;
          const rippleIntensity = dist < 115 ? 1 - dist / 115 : 0;
          const rgb = computeColoredAsciiRgb(
            cell.r,
            cell.g,
            cell.b,
            cell.lum,
            0,
            rippleIntensity
          );
          ctx.fillStyle = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
          ctx.fillText(cell.char, cell.baseX + cell.offsetX, cell.baseY + cell.offsetY);
        }
        ctx.restore();
      }
    };

    const loadSourceAndRebuild = () => {
      if (sourceMode === 'uploaded') {
        const img = new Image();
        img.onload = () => {
          if (!disposed) {
            samplePortraitIntoGrid(img);
            drawCurrentFrame(performance.now());
          }
        };
        img.onerror = () => {
          if (!disposed) {
            samplePortraitIntoGrid();
            drawCurrentFrame(performance.now());
          }
        };
        img.src = GEETHA_PORTRAIT_URL;
      } else {
        samplePortraitIntoGrid();
        drawCurrentFrame(performance.now());
      }
    };

    loadSourceAndRebuild();

    const renderFrame = (now: number) => {
      if (disposed) return;
      drawCurrentFrame(now);

      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    const handleResize = () => {
      loadSourceAndRebuild();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [sourceMode]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    };
  };

  const handlePointerLeave = () => {
    pointerRef.current.active = false;
  };

  return (
    <section
      aria-label="Geetha ASCII Portrait Experience"
      className="relative min-h-[100dvh] w-full bg-[#070608] text-[#FFFDF9] overflow-hidden flex flex-col justify-between"
    >
      {/* Interactive Full-Color Code Portrait (left side) */}
      <canvas
        ref={canvasRef}
        data-testid="ascii-portrait-canvas"
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
      />

      {/* Top Controls */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-5 py-4 sm:px-8">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBackToRoom();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#141114]/90 border border-[#362C30] text-sm font-medium text-[#F3DDE0] hover:border-[#E8BFC5] hover:text-white transition-colors cursor-pointer backdrop-blur-sm"
        >
          <ArrowLeft className="w-4 h-4 text-[#E8BFC5]" />
          <span>Back to 3D Room</span>
        </button>
      </header>

      {/* Right-Side Editorial Title & Tagline */}
      <div className="relative z-10 flex-1 flex items-center justify-end pointer-events-none">
        <div
          data-testid="ascii-portrait-details"
          className="w-[42%] sm:w-[45%] pl-2 pr-4 sm:pl-6 sm:pr-12 lg:pr-20 text-left"
        >
          <p className="font-mono-code text-[10px] sm:text-xs uppercase tracking-[0.28em] text-[#E8BFC5]/80 mb-2 sm:mb-3">
            Interactive Code Portrait
          </p>
          <h1 className="font-mono-code text-2xl sm:text-5xl lg:text-6xl font-bold tracking-[0.18em] sm:tracking-[0.24em] text-[#FFFDF9]">
            GEETHA
          </h1>
          <p className="font-mono-code text-xs sm:text-xl lg:text-2xl text-[#E8BFC5] mt-2 sm:mt-3 leading-snug">
            Student by day. Builder by night.
          </p>
        </div>
      </div>
    </section>
  );
};
