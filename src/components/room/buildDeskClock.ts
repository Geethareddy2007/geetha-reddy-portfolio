import * as THREE from 'three';
import {
  detectVisitorLocale,
  detectVisitorTimezone,
  formatVisitorLocalClock,
  getDeskClockDisplayLighting,
  type FormattedDeskClock,
} from '../../utils/deskClockLogic';
import type { LightingWeights } from '../../utils/roomLightingLogic';

export interface DeskClockBundle {
  group: THREE.Group;
  applyLightingWeights: (weights: LightingWeights) => void;
  update: (dt: number, reducedMotion: boolean) => void;
}

interface BuildDeskClockParams {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  maxAnisotropy: number;
  track: <T extends { dispose: () => void }>(res: T) => T;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function createWoodGrainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich warm dark-walnut body matching GIGI's cocoa/espresso palette
  ctx.fillStyle = '#4A372D';
  ctx.fillRect(0, 0, size, size);

  let seed = 8821;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 160; i++) {
    const y = rand() * size;
    ctx.strokeStyle =
      rand() > 0.55
        ? 'rgba(116, 86, 70, 0.24)'
        : 'rgba(38, 26, 20, 0.28)';
    ctx.lineWidth = 1 + rand() * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      size * 0.35,
      y + (rand() - 0.5) * 6,
      size * 0.7,
      y + (rand() - 0.5) * 6,
      size,
      y + (rand() - 0.5) * 4
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// Crisp rounded 7-segment bitmask (a, b, c, d, e, f, g)
const SEGMENT_MAP: Record<string, readonly number[]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
};

function drawRoundedSegment(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  thick: number,
  horizontal: boolean
) {
  const r = thick / 2;
  ctx.beginPath();
  if (horizontal) {
    ctx.roundRect(x, y, len, thick, r);
  } else {
    ctx.roundRect(x, y, thick, len, r);
  }
  ctx.fill();
}

function drawSevenSegmentDigit(
  ctx: CanvasRenderingContext2D,
  char: string,
  x: number,
  y: number,
  w: number,
  h: number,
  thick: number,
  onColor: string,
  ghostColor: string,
  glowColor: string,
  alpha = 1
) {
  const active = SEGMENT_MAP[char] ?? SEGMENT_MAP['0'];
  const gap = Math.max(2, thick * 0.28);
  const segW = w - thick - gap * 2;
  const halfH = (h - thick) / 2;
  const vLen = halfH - gap * 1.4;

  const rects: Array<[number, number, number, boolean]> = [
    [x + thick / 2 + gap, y, segW, true], // a (top)
    [x + w - thick, y + thick / 2 + gap * 0.7, vLen, false], // b (top-right)
    [x + w - thick, y + halfH + thick / 2 + gap * 0.7, vLen, false], // c (bot-right)
    [x + thick / 2 + gap, y + h - thick, segW, true], // d (bottom)
    [x, y + halfH + thick / 2 + gap * 0.7, vLen, false], // e (bot-left)
    [x, y + thick / 2 + gap * 0.7, vLen, false], // f (top-left)
    [x + thick / 2 + gap, y + halfH, segW, true], // g (middle)
  ];

  // Very subtle unlit segment silhouettes for authentic physical LED realism
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.fillStyle = ghostColor;
  for (const [rx, ry, len, horiz] of rects) {
    drawRoundedSegment(ctx, rx, ry, len, thick, horiz);
  }
  ctx.restore();

  // Lit glowing segments
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = onColor;
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 12;
  for (let i = 0; i < 7; i++) {
    if (!active[i]) continue;
    const [rx, ry, len, horiz] = rects[i];
    drawRoundedSegment(ctx, rx, ry, len, thick, horiz);
  }
  ctx.restore();
}

function drawClockDisplay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clock: FormattedDeskClock,
  prevClock: FormattedDeskClock | null,
  blend: number,
  nightAmount: number
) {
  // High-contrast deep obsidian LED backing so digits pop effortlessly in Day & Night lighting
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#120C0B');
  bg.addColorStop(1, '#090606');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Crisp luminous LED colors (tight glow keeps strokes razor-sharp from full-room distance)
  const onColor = '#FFFFFF';
  const glowColor = nightAmount > 0.5 ? 'rgba(255, 226, 230, 0.65)' : 'rgba(255, 255, 255, 0.45)';
  const secColor = '#FCE3E6';
  const secGlow = 'rgba(252, 227, 230, 0.52)';
  const ghostColor = 'rgba(255, 255, 255, 0.05)';

  // Bold, oversized HH:MM digits filling the 1024x512 display crisply
  const digitW = 148;
  const digitH = 336;
  const thick = 38;
  const digitGap = 24;
  const colonW = 48;
  const startX = 42;
  const startY = (h - digitH) / 2;

  const drawMainDigits = (c: FormattedDeskClock, alpha: number) => {
    drawSevenSegmentDigit(ctx, c.hours[0], startX, startY, digitW, digitH, thick, onColor, ghostColor, glowColor, alpha);
    drawSevenSegmentDigit(
      ctx,
      c.hours[1],
      startX + digitW + digitGap,
      startY,
      digitW,
      digitH,
      thick,
      onColor,
      ghostColor,
      glowColor,
      alpha
    );
    const mStartX = startX + (digitW + digitGap) * 2 + colonW;
    drawSevenSegmentDigit(ctx, c.minutes[0], mStartX, startY, digitW, digitH, thick, onColor, ghostColor, glowColor, alpha);
    drawSevenSegmentDigit(
      ctx,
      c.minutes[1],
      mStartX + digitW + digitGap,
      startY,
      digitW,
      digitH,
      thick,
      onColor,
      ghostColor,
      glowColor,
      alpha
    );
  };

  if (prevClock && blend < 1 && (prevClock.hours !== clock.hours || prevClock.minutes !== clock.minutes)) {
    drawMainDigits(prevClock, (1 - blend) * 0.45);
    drawMainDigits(clock, 0.55 + blend * 0.45);
  } else {
    drawMainDigits(clock, 1);
  }

  // Crisp pulsing LED colon dots synced to visitor seconds
  const colonX = startX + digitW * 2 + digitGap * 2 + colonW / 2 - 4;
  const colonAlpha = clock.colonVisible ? 1.0 : 0.3;
  ctx.save();
  ctx.globalAlpha = colonAlpha;
  ctx.fillStyle = '#FFE4E8';
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(colonX, startY + digitH * 0.33, 18, 0, Math.PI * 2);
  ctx.arc(colonX, startY + digitH * 0.67, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Prominent high-contrast AM/PM indicator stacked above crisp seconds on right column
  const secX = startX + (digitW + digitGap) * 4 + colonW + 18;
  const secW = 74;
  const secH = 138;
  const secThick = 18;
  const secY = startY + digitH - secH - 4;

  if (clock.period) {
    ctx.save();
    ctx.fillStyle = '#E6F5CE'; // high-visibility bright sage-cream AM/PM LED readout
    ctx.shadowColor = 'rgba(205, 228, 172, 0.72)';
    ctx.shadowBlur = 12;
    ctx.font = '800 94px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(clock.period, secX + secW + 8, startY + 24);
    ctx.restore();
  }

  drawSevenSegmentDigit(ctx, clock.seconds[0], secX, secY, secW, secH, secThick, secColor, ghostColor, secGlow, 1.0);
  drawSevenSegmentDigit(
    ctx,
    clock.seconds[1],
    secX + secW + 16,
    secY,
    secW,
    secH,
    secThick,
    secColor,
    ghostColor,
    secGlow,
    1.0
  );
}

export function buildDeskClock({
  x,
  y,
  z,
  rotationY,
  maxAnisotropy,
  track,
}: BuildDeskClockParams): DeskClockBundle {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotationY;

  const bodyW = 0.44;
  const bodyH = 0.218;
  const bodyD = 0.106;
  const footH = 0.007;

  // Materials matching GIGI's warm cocoa, blush-pink & sage-green palette
  const woodTex = track(createWoodGrainTexture(maxAnisotropy));
  const matBody = track(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.48,
      metalness: 0.06,
    })
  );
  const matBlushAccent = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8bfc5,
      roughness: 0.36,
      metalness: 0.12,
    })
  );
  const matSageAccent = track(
    new THREE.MeshStandardMaterial({
      color: 0xa3b18a,
      roughness: 0.42,
      metalness: 0.16,
    })
  );
  const matBezel = track(
    new THREE.MeshStandardMaterial({
      color: 0x2a1f1a,
      roughness: 0.34,
      metalness: 0.24,
    })
  );
  const matFoot = track(
    new THREE.MeshStandardMaterial({
      color: 0x241c18,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  // Two subtle low-profile rubberized feet keeping clock grounded firmly on the desk
  const footGeo = track(new THREE.BoxGeometry(0.056, footH, 0.062));
  [-0.092, 0.092].forEach((fx) => {
    const foot = new THREE.Mesh(footGeo, matFoot);
    foot.position.set(fx, footH / 2, 0);
    foot.castShadow = true;
    foot.receiveShadow = true;
    group.add(foot);
  });

  // Rounded dark-walnut rectangular housing
  const bodyShape = createRoundedRectShape(bodyW, bodyH, 0.018);
  const bodyGeo = track(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: bodyD - 0.014,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.007,
      bevelSegments: 4,
    })
  );
  bodyGeo.center();
  const bodyMesh = new THREE.Mesh(bodyGeo, matBody);
  bodyMesh.position.set(0, footH + bodyH / 2 + 0.005, 0);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Subtle recessed dark bezel framing the front LED glass panel
  const bezelShape = createRoundedRectShape(bodyW - 0.026, bodyH - 0.026, 0.011);
  const bezelGeo = track(
    new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.006,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    })
  );
  bezelGeo.center();
  const bezelMesh = new THREE.Mesh(bezelGeo, matBezel);
  bezelMesh.position.set(0, footH + bodyH / 2 + 0.005, bodyD / 2 - 0.001);
  group.add(bezelMesh);

  // Thin sage-green recessed trim hairline along the bottom front lip
  const sageTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyW - 0.056, 0.004, 0.004)),
    matSageAccent
  );
  sageTrim.position.set(0, footH + 0.011, bodyD / 2 + 0.003);
  group.add(sageTrim);

  // Minimal blush-pink capacitive snooze bar on top
  const snoozeShape = createRoundedRectShape(0.088, 0.026, 0.008);
  const snoozeGeo = track(
    new THREE.ExtrudeGeometry(snoozeShape, {
      depth: 0.006,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    })
  );
  snoozeGeo.rotateX(Math.PI / 2);
  snoozeGeo.center();
  const snoozeBar = new THREE.Mesh(snoozeGeo, matBlushAccent);
  snoozeBar.position.set(0, footH + bodyH + 0.015, -0.004);
  snoozeBar.castShadow = true;
  group.add(snoozeBar);

  // High-resolution 1024x512 dynamic LED display texture (4x pixels for crisp distance readability)
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const screenTex = track(new THREE.CanvasTexture(canvas));
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.generateMipmaps = true;
  screenTex.minFilter = THREE.LinearMipmapLinearFilter;
  screenTex.magFilter = THREE.LinearFilter;
  screenTex.anisotropy = maxAnisotropy;

  const matScreen = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: screenTex,
      emissive: new THREE.Color(0xfff5f0),
      emissiveMap: screenTex,
      emissiveIntensity: 1.52,
      transparent: true,
      opacity: 0.98,
      roughness: 0.1,
      metalness: 0.06,
    })
  );

  const screenMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(bodyW - 0.036, bodyH - 0.036)),
    matScreen
  );
  screenMesh.position.set(0, footH + bodyH / 2 + 0.005, bodyD / 2 + 0.0052);
  group.add(screenMesh);

  // Real-time visitor local timezone & locale detection (never hardcoded)
  const visitorTimeZone = detectVisitorTimezone();
  const visitorLocale = detectVisitorLocale();
  let lastClock: FormattedDeskClock | null = null;
  let prevClock: FormattedDeskClock | null = null;
  let transitionElapsed = 1;
  let lastNightAmount = 1;
  let checkAccum = 0;

  const renderNow = (force = false) => {
    const nowClock = formatVisitorLocalClock(new Date(), {
      timeZone: visitorTimeZone,
      locale: visitorLocale,
      hour12: true,
    });
    if (!force && lastClock && lastClock.tickKey === nowClock.tickKey) {
      return;
    }
    if (lastClock && (lastClock.hours !== nowClock.hours || lastClock.minutes !== nowClock.minutes)) {
      prevClock = lastClock;
      transitionElapsed = 0;
    } else {
      prevClock = null;
      transitionElapsed = 1;
    }
    lastClock = nowClock;
    drawClockDisplay(ctx, canvas.width, canvas.height, nowClock, prevClock, transitionElapsed, lastNightAmount);
    screenTex.needsUpdate = true;
  };

  // Draw immediately on creation so frame 1 shows accurate local time
  renderNow(true);

  const applyLightingWeights = (weights: LightingWeights) => {
    const lighting = getDeskClockDisplayLighting(weights);
    matScreen.emissiveIntensity = lighting.screenEmissiveIntensity;
    matScreen.opacity = lighting.screenOpacity;
    matScreen.roughness = lighting.glassRoughness;
    lastNightAmount = weights.night;
    if (lastClock) {
      drawClockDisplay(ctx, canvas.width, canvas.height, lastClock, null, 1, lastNightAmount);
      screenTex.needsUpdate = true;
    }
  };

  const update = (dt: number, reducedMotion: boolean) => {
    checkAccum += dt;
    if (checkAccum >= 0.2) {
      checkAccum = 0;
      renderNow(false);
    }
    if (!reducedMotion && prevClock && transitionElapsed < 1 && lastClock) {
      transitionElapsed = Math.min(1, transitionElapsed + dt / 0.22);
      drawClockDisplay(ctx, canvas.width, canvas.height, lastClock, prevClock, transitionElapsed, lastNightAmount);
      screenTex.needsUpdate = true;
      if (transitionElapsed >= 1) {
        prevClock = null;
      }
    }
  };

  return {
    group,
    applyLightingWeights,
    update,
  };
}
