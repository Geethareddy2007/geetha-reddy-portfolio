import * as THREE from 'three';
import {
  EVENING_WINDOW_IMAGE,
  ORDERED_SEASONS,
  SEASON_META,
  type SeasonId,
} from '../../utils/seasonalEnvironmentLogic';

export interface WoodFloorMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createWoodFloorMaps(maxAnisotropy: number): WoodFloorMaps {
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [albedo, bump, rough].forEach((c) => {
    c.width = 512;
    c.height = 512;
  });

  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;

  aCtx.fillStyle = '#795548';
  aCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#D8D8D8';
  bCtx.fillRect(0, 0, 512, 512);
  rCtx.fillStyle = '#828282';
  rCtx.fillRect(0, 0, 512, 512);

  const plankHeight = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankHeight;
    const toneShift = ((row * 7) % 5) * 4 - 8;
    aCtx.fillStyle = `rgb(${121 + toneShift}, ${85 + toneShift}, ${72 + Math.floor(toneShift * 0.6)})`;
    aCtx.fillRect(0, y, 512, plankHeight - 2);

    const roughVal = 118 + ((row * 13) % 24);
    rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
    rCtx.fillRect(0, y, 512, plankHeight - 2);

    // Rich satin hardwood grain lines (Cocoa Brown & Warm Taupe)
    for (let g = 0; g < 16; g++) {
      const gy = y + 3 + g * 3.85;
      aCtx.strokeStyle =
        g % 4 === 0
          ? 'rgba(58, 42, 34, 0.30)'
          : g % 2 === 0
            ? 'rgba(73, 55, 45, 0.20)'
            : 'rgba(176, 146, 126, 0.16)';
      aCtx.lineWidth = g % 3 === 0 ? 1.3 : 0.7;
      aCtx.beginPath();
      aCtx.moveTo(0, gy);
      aCtx.bezierCurveTo(
        150,
        gy + (g % 2 === 0 ? 3.2 : -2.4),
        340,
        gy + (g % 3 === 0 ? -2.2 : 1.8),
        512,
        gy
      );
      aCtx.stroke();

      bCtx.strokeStyle = g % 3 === 0 ? 'rgba(148, 148, 148, 0.5)' : 'rgba(182, 182, 182, 0.38)';
      bCtx.lineWidth = 0.9;
      bCtx.beginPath();
      bCtx.moveTo(0, gy);
      bCtx.bezierCurveTo(
        150,
        gy + (g % 2 === 0 ? 3.2 : -2.4),
        340,
        gy + (g % 3 === 0 ? -2.2 : 1.8),
        512,
        gy
      );
      bCtx.stroke();
    }

    // Beveled Deep Espresso plank seam
    aCtx.fillStyle = '#49372D';
    aCtx.fillRect(0, y + plankHeight - 2, 512, 2);
    bCtx.fillStyle = '#242424';
    bCtx.fillRect(0, y + plankHeight - 3, 512, 3);
    rCtx.fillStyle = '#DCDCDC';
    rCtx.fillRect(0, y + plankHeight - 2, 512, 2);

    const jointX = ((row * 173 + 90) % 420) + 40;
    aCtx.fillRect(jointX, y, 2, plankHeight);
    bCtx.fillRect(jointX, y, 3, plankHeight);
    rCtx.fillRect(jointX, y, 2, plankHeight);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bump);
  const roughnessMap = new THREE.CanvasTexture(rough);

  [map, bumpMap, roughnessMap].forEach((tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.8, 2.8);
    tex.anisotropy = maxAnisotropy;
  });

  return { map, bumpMap, roughnessMap };
}

/**
 * Rich hand-rubbed dark walnut wood PBR maps coordinated with the cocoa floor (#795548),
 * darker for elegant architectural contrast across the study table and window-seat sofa.
 */
export function createDarkWalnutWoodMaps(
  maxAnisotropy: number,
  repeatX = 1.6,
  repeatY = 1.2
): WoodFloorMaps {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [albedo, bump, rough].forEach((c) => {
    c.width = size;
    c.height = size;
  });

  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;

  // Rich warm dark walnut base (same brown family as floor #795548, distinctly deeper)
  aCtx.fillStyle = '#4B362C';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#8C8C8C';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#7A7A7A';
  rCtx.fillRect(0, 0, size, size);

  // Subtle horizontal tonal banding simulating real joined walnut boards
  const boardH = 128;
  for (let b = 0; b < 4; b++) {
    const by = b * boardH;
    const shift = ((b * 5) % 4) * 3 - 5;
    aCtx.fillStyle = `rgb(${75 + shift}, ${54 + Math.floor(shift * 0.8)}, ${44 + Math.floor(shift * 0.6)})`;
    aCtx.fillRect(0, by, size, boardH);

    // Subtle varied satin oil sheen per board
    const rTone = 114 + ((b * 11) % 18);
    rCtx.fillStyle = `rgb(${rTone}, ${rTone}, ${rTone})`;
    rCtx.fillRect(0, by, size, boardH);

    // Fine hairline board seam
    aCtx.fillStyle = 'rgba(34, 22, 17, 0.34)';
    aCtx.fillRect(0, by + boardH - 1, size, 1);
    bCtx.fillStyle = 'rgba(54, 54, 54, 0.48)';
    bCtx.fillRect(0, by + boardH - 1, size, 1);
  }

  // Deterministic organic walnut grain fibers, soft swirls & micro-pores
  let seed = 8821;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 320; i++) {
    const y = rand() * size;
    const amp = 2 + rand() * 8;
    const freq = 1 + Math.floor(rand() * 2);
    const phase = rand() * Math.PI * 2;
    const tone = rand();

    aCtx.strokeStyle =
      tone > 0.72
        ? 'rgba(112, 82, 65, 0.28)' // warm chestnut highlight grain
        : tone > 0.34
          ? 'rgba(38, 25, 19, 0.34)' // deep espresso walnut fiber
          : 'rgba(56, 38, 30, 0.26)';
    aCtx.lineWidth = 0.7 + rand() * 2.2;
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.bezierCurveTo(
      size * 0.33,
      y + Math.sin(phase) * amp,
      size * 0.66,
      y - Math.cos(phase + freq) * amp,
      size,
      y
    );
    aCtx.stroke();

    const bv = tone > 0.55 ? 162 : 108;
    bCtx.strokeStyle = `rgba(${bv}, ${bv}, ${bv}, 0.36)`;
    bCtx.lineWidth = 0.6 + rand() * 1.1;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.bezierCurveTo(
      size * 0.33,
      y + Math.sin(phase) * amp,
      size * 0.66,
      y - Math.cos(phase + freq) * amp,
      size,
      y
    );
    bCtx.stroke();

    const rv = tone > 0.5 ? 102 : 138;
    rCtx.strokeStyle = `rgba(${rv}, ${rv}, ${rv}, 0.28)`;
    rCtx.lineWidth = 1.0 + rand() * 1.6;
    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(size, y + (rand() - 0.5) * 4);
    rCtx.stroke();
  }

  // Tiny dark open walnut wood pores for tactile closeup realism
  for (let p = 0; p < 550; p++) {
    const px = rand() * size;
    const py = rand() * size;
    const plen = 3 + rand() * 11;
    aCtx.fillStyle = 'rgba(26, 17, 13, 0.24)';
    aCtx.fillRect(px, py, plen, 1);
    bCtx.fillStyle = 'rgba(62, 62, 62, 0.32)';
    bCtx.fillRect(px, py, plen, 1);
    rCtx.fillStyle = 'rgba(170, 170, 170, 0.25)';
    rCtx.fillRect(px, py, plen, 1);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bump);
  const roughnessMap = new THREE.CanvasTexture(rough);

  [map, bumpMap, roughnessMap].forEach((tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
  });

  return { map, bumpMap, roughnessMap };
}

export function createWallPanelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#F7EFE5');
  grad.addColorStop(0.55, '#EFE5D8');
  grad.addColorStop(0.9, '#E8DED2');
  grad.addColorStop(1, '#DFD2C3'); // Soft Beige floor junction ambient occlusion
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle romantic blush & sage ambient plaster wash
  const glow = ctx.createRadialGradient(256, 250, 24, 256, 250, 260);
  glow.addColorStop(0, 'rgba(232, 191, 197, 0.28)');
  glow.addColorStop(0.65, 'rgba(163, 177, 138, 0.14)');
  glow.addColorStop(1, 'rgba(247, 239, 229, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 512);

  // Micro matte plaster grain
  let seed = 19;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,253,249,0.18)' : 'rgba(166,138,120,0.06)';
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFabricWeaveBumpMap(
  maxAnisotropy: number,
  repeatCount: number = 6,
  ribbedOnly: boolean = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  if (ribbedOnly) {
    // Realistic vertical ribbed knit texture matching Geetha's brown ribbed top
    for (let x = 0; x < 256; x += 6) {
      ctx.fillStyle = '#C8C8C8';
      ctx.fillRect(x, 0, 3, 256);
      ctx.fillStyle = '#484848';
      ctx.fillRect(x + 3, 0, 3, 256);
    }
  } else {
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const checker = ((x + y) / 4) % 2 === 0;
        ctx.fillStyle = checker ? '#A6A6A6' : '#6A6A6A';
        ctx.fillRect(x, y, 3, 3);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatCount, repeatCount);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface RugMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return createWavyCarpetMaps(maxAnisotropy).map;
}

export function createWavyCarpetMaps(maxAnisotropy: number): RugMaps {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const aCtx = albedo.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);
  const aData = aImg.data;

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bCtx = bump.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);
  const bData = bImg.data;

  // Deterministic pseudo-random helper for plush wool tuft grain
  const hash = (x: number, y: number): number => {
    const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return h - Math.floor(h);
  };

  for (let py = 0; py < size; py++) {
    const ny = py / size;
    for (let px = 0; px < size; px++) {
      const nx = px / size;

      // Multi-frequency organic wool tuft grain (clusters of ~2-3px loops)
      const tx = Math.floor(px / 2);
      const ty = Math.floor(py / 2);
      const nCoarse = hash(tx, ty);
      const nFine = hash(px, py);
      const yarnFiber = (nCoarse * 0.65 + nFine * 0.35 - 0.5) * 26;
      const tuftJitter = (nCoarse - 0.5) * 0.032;

      // Warped undulating checkerboard matching the reference pink-and-cream wavy rug
      const wx =
        nx * 5.8 +
        0.48 * Math.sin(ny * Math.PI * 2.25 + 0.45) +
        0.22 * Math.cos(nx * Math.PI * 1.8 - 0.35) +
        tuftJitter;
      const wy =
        ny * 4.6 +
        0.45 * Math.sin(nx * Math.PI * 2.05 - 0.55) +
        0.2 * Math.cos(ny * Math.PI * 2.4 + 0.7) +
        tuftJitter;

      const fx = Math.floor(wx);
      const fy = Math.floor(wy);
      const isPink = (((fx + fy) % 2) + 2) % 2 === 0;

      // Subtle darker valley right along tufted color seams
      const dxEdge = Math.min(wx - fx, 1 - (wx - fx));
      const dyEdge = Math.min(wy - fy, 1 - (wy - fy));
      const edgeDist = Math.min(dxEdge, dyEdge);
      const seamShade = edgeDist < 0.045 ? -10 * (1 - edgeDist / 0.045) : 0;

      const idx = (py * size + px) * 4;
      if (isPink) {
        // Warm tufted blush-rose wool (#DF9FB1)
        aData[idx] = Math.max(0, Math.min(255, Math.round(223 + yarnFiber + seamShade)));
        aData[idx + 1] = Math.max(0, Math.min(255, Math.round(161 + yarnFiber * 0.85 + seamShade)));
        aData[idx + 2] = Math.max(0, Math.min(255, Math.round(179 + yarnFiber * 0.88 + seamShade)));
      } else {
        // Warm cream wool (#F2ECE2)
        aData[idx] = Math.max(0, Math.min(255, Math.round(242 + yarnFiber * 0.75 + seamShade)));
        aData[idx + 1] = Math.max(0, Math.min(255, Math.round(236 + yarnFiber * 0.75 + seamShade)));
        aData[idx + 2] = Math.max(0, Math.min(255, Math.round(226 + yarnFiber * 0.75 + seamShade)));
      }
      aData[idx + 3] = 255;

      const bumpVal = Math.max(
        0,
        Math.min(255, Math.round(138 + (nCoarse - 0.5) * 95 + (nFine - 0.5) * 45 + seamShade * 3))
      );
      bData[idx] = bumpVal;
      bData[idx + 1] = bumpVal;
      bData[idx + 2] = bumpVal;
      bData[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createWavyCurtainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  for (let x = 0; x < 512; x++) {
    const wave = Math.sin((x / 512) * Math.PI * 16) * 0.5 + 0.5;
    // Rich Dusty Rose #B76E79 -> Blush Pink #E8BFC5 pleats
    const r = Math.round(168 + wave * 64);
    const g = Math.round(98 + wave * 93);
    const b = Math.round(110 + wave * 87);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(x, 0, 1, 512);
  }

  for (let y = 0; y < 512; y += 3) {
    const alpha = (Math.sin((y / 512) * Math.PI * 12) * 0.5 + 0.5) * 0.08;
    ctx.fillStyle = `rgba(243, 221, 224, ${alpha})`;
    ctx.fillRect(0, y, 512, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface WindowCityscapeTextures {
  dayTex: THREE.CanvasTexture;
  nightTex: THREE.CanvasTexture;
}

/**
 * Generates aligned Day (lamp off) and Night (lamp on) cityscape views
 * for the openable window behind the curtains, matching skyline height,
 * tall right-hand tower framing, and building proportions.
 */
export function createWindowCityscapeTextures(
  maxAnisotropy: number,
  onLoad?: () => void
): WindowCityscapeTextures {
  const cw = 1024;
  const ch = 918;
  const targetAspect = cw / ch;

  const dayCanvas = document.createElement('canvas');
  dayCanvas.width = cw;
  dayCanvas.height = ch;
  const dCtx = dayCanvas.getContext('2d')!;
  const dayGrad = dCtx.createLinearGradient(0, 0, 0, ch);
  dayGrad.addColorStop(0, '#D4DFEC');
  dayGrad.addColorStop(0.55, '#B7C6D4');
  dayGrad.addColorStop(1, '#6C8088');
  dCtx.fillStyle = dayGrad;
  dCtx.fillRect(0, 0, cw, ch);

  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = cw;
  nightCanvas.height = ch;
  const nCtx = nightCanvas.getContext('2d')!;
  const nightGrad = nCtx.createLinearGradient(0, 0, 0, ch);
  nightGrad.addColorStop(0, '#2C264C');
  nightGrad.addColorStop(0.5, '#784A79');
  nightGrad.addColorStop(1, '#221C29');
  nCtx.fillStyle = nightGrad;
  nCtx.fillRect(0, 0, cw, ch);

  const dayTex = new THREE.CanvasTexture(dayCanvas);
  dayTex.colorSpace = THREE.SRGBColorSpace;
  dayTex.anisotropy = maxAnisotropy;

  const nightTex = new THREE.CanvasTexture(nightCanvas);
  nightTex.colorSpace = THREE.SRGBColorSpace;
  nightTex.anisotropy = maxAnisotropy;

  if (typeof Image !== 'undefined') {
    const dayImg = new Image();
    dayImg.onload = () => {
      const iw = dayImg.naturalWidth;
      const ih = dayImg.naturalHeight;
      const sx = Math.round(iw * 0.228);
      const sw = Math.round(iw * 0.58);
      const sy = Math.round(ih * 0.295);
      const sh = Math.min(ih - sy, Math.round(sw / targetAspect));

      dCtx.save();
      dCtx.clearRect(0, 0, cw, ch);
      // Mirror horizontally so the tallest tower mass aligns on the right side
      // directly matching the night skyscraper composition
      dCtx.translate(cw, 0);
      dCtx.scale(-1, 1);
      dCtx.drawImage(dayImg, sx, sy, sw, sh, 0, 0, cw, ch);
      dCtx.restore();
      dayTex.needsUpdate = true;
      onLoad?.();
    };
    dayImg.src = '/assets/aistudio/image_2eab9533.jpg';

    const nightImg = new Image();
    nightImg.onload = () => {
      const iw = nightImg.naturalWidth;
      const ih = nightImg.naturalHeight;
      const sx = Math.round(iw * 0.468);
      const sw = Math.round(iw * 0.472);
      const sy = Math.round(ih * 0.415);
      const sh = Math.min(ih - sy, Math.round(sw / targetAspect));

      nCtx.clearRect(0, 0, cw, ch);
      nCtx.drawImage(nightImg, sx, sy, sw, sh, 0, 0, cw, ch);
      nightTex.needsUpdate = true;
      onLoad?.();
    };
    nightImg.src = '/assets/aistudio/image_e7189542.jpg';
  }

  return { dayTex, nightTex };
}

export interface SeasonalWindowTextures {
  morning: Record<SeasonId, THREE.CanvasTexture>;
  night: Record<SeasonId, THREE.CanvasTexture>;
  evening: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Loads all 9 user-supplied seasonal cityscape photographs (summer morning/night,
 * winter morning/night, fall morning/night, spring morning/night, and evening),
 * cropping cleanly to the tall 3-pane architectural glass vista while excluding the
 * curtain strip, wooden floor, and bottom corner watermark.
 */
export function createSeasonalWindowTextures(
  maxAnisotropy: number,
  onLoad?: () => void
): SeasonalWindowTextures {
  const cw = 896;
  const ch = 960;
  const allTextures: THREE.CanvasTexture[] = [];

  const createCroppedPhotoTexture = (
    src: string,
    fallbackTop: string,
    fallbackMid: string,
    fallbackBottom: string
  ): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, ch);
    grad.addColorStop(0, fallbackTop);
    grad.addColorStop(0.55, fallbackMid);
    grad.addColorStop(1, fallbackBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    allTextures.push(tex);

    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = () => {
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;
        // Crop glass panes only (excludes left curtain strip x<0.14, slanted ceiling top y<0.08, and wooden floor/watermark y>0.70)
        const sx = Math.round(iw * 0.14);
        const sw = Math.round(iw * 0.79);
        const sy = Math.round(ih * 0.08);
        const sh = Math.round(ih * 0.62);

        ctx.clearRect(0, 0, cw, ch);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
        tex.needsUpdate = true;
        onLoad?.();
      };
      img.src = src;
    }

    return tex;
  };

  const morning = {} as Record<SeasonId, THREE.CanvasTexture>;
  const night = {} as Record<SeasonId, THREE.CanvasTexture>;

  const morningFallbacks: Record<SeasonId, [string, string, string]> = {
    summer: ['#7AA9D6', '#BFD5EA', '#5E7F58'],
    winter: ['#C4D4E5', '#DCE4EC', '#8B96A4'],
    autumn: ['#D9C5A9', '#E6B882', '#9D6D47'],
    spring: ['#A8CFEA', '#DDEBF5', '#7DA46B'],
  };

  const nightFallbacks: Record<SeasonId, [string, string, string]> = {
    summer: ['#13203E', '#2B3E68', '#222839'],
    winter: ['#162646', '#2A3F6A', '#2B3548'],
    autumn: ['#19213C', '#433853', '#27232A'],
    spring: ['#172B54', '#384E75', '#272E42'],
  };

  ORDERED_SEASONS.forEach((season) => {
    const meta = SEASON_META[season];
    const [mt, mm, mb] = morningFallbacks[season];
    const [nt, nm, nb] = nightFallbacks[season];
    morning[season] = createCroppedPhotoTexture(meta.morningWindowImage, mt, mm, mb);
    night[season] = createCroppedPhotoTexture(meta.nightWindowImage, nt, nm, nb);
  });

  const evening = createCroppedPhotoTexture(
    EVENING_WINDOW_IMAGE,
    '#344675',
    '#E89E68',
    '#2B2A38'
  );

  return {
    morning,
    night,
    evening,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}

export interface SeasonalParticleTextures {
  snowTex: THREE.CanvasTexture;
  leafTex: THREE.CanvasTexture;
  petalTex: THREE.CanvasTexture;
  dustTex: THREE.CanvasTexture;
  sunbeamTex: THREE.CanvasTexture;
  dispose: () => void;
}

export function createSeasonalParticleTextures(maxAnisotropy: number): SeasonalParticleTextures {
  // 1. Delicate crystalline snowflake sprite
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = 64;
  snowCanvas.height = 64;
  const sCtx = snowCanvas.getContext('2d')!;
  const snowGrad = sCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  snowGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  snowGrad.addColorStop(0.45, 'rgba(235, 245, 255, 0.85)');
  snowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  sCtx.fillStyle = snowGrad;
  sCtx.beginPath();
  sCtx.arc(32, 32, 30, 0, Math.PI * 2);
  sCtx.fill();

  sCtx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  sCtx.lineWidth = 2.4;
  sCtx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    sCtx.beginPath();
    sCtx.moveTo(32, 32);
    sCtx.lineTo(32 + Math.cos(a) * 23, 32 + Math.sin(a) * 23);
    sCtx.stroke();
  }

  // 2. Curled autumn dry leaf sprite (tintable white albedo + alpha)
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 64;
  leafCanvas.height = 64;
  const lCtx = leafCanvas.getContext('2d')!;
  lCtx.fillStyle = '#FFFFFF';
  lCtx.beginPath();
  lCtx.moveTo(32, 6);
  lCtx.bezierCurveTo(48, 14, 56, 30, 48, 46);
  lCtx.quadraticCurveTo(38, 56, 32, 58);
  lCtx.quadraticCurveTo(26, 56, 16, 46);
  lCtx.bezierCurveTo(8, 30, 16, 14, 32, 6);
  lCtx.closePath();
  lCtx.fill();

  lCtx.strokeStyle = 'rgba(90, 50, 25, 0.35)';
  lCtx.lineWidth = 1.6;
  lCtx.beginPath();
  lCtx.moveTo(32, 10);
  lCtx.lineTo(32, 57);
  lCtx.stroke();

  // 3. Soft notched spring flower petal sprite
  const petalCanvas = document.createElement('canvas');
  petalCanvas.width = 64;
  petalCanvas.height = 64;
  const pCtx = petalCanvas.getContext('2d')!;
  const pGrad = pCtx.createRadialGradient(32, 42, 4, 32, 30, 28);
  pGrad.addColorStop(0, 'rgba(255, 215, 226, 1)');
  pGrad.addColorStop(1, 'rgba(255, 250, 252, 0.95)');
  pCtx.fillStyle = pGrad;
  pCtx.beginPath();
  pCtx.moveTo(32, 56);
  pCtx.bezierCurveTo(10, 44, 12, 16, 26, 10);
  pCtx.quadraticCurveTo(32, 16, 38, 10);
  pCtx.bezierCurveTo(52, 16, 54, 44, 32, 56);
  pCtx.closePath();
  pCtx.fill();

  // 4. Warm soft floating dust / pollen mote
  const dustCanvas = document.createElement('canvas');
  dustCanvas.width = 32;
  dustCanvas.height = 32;
  const dCtx = dustCanvas.getContext('2d')!;
  const dGrad = dCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  dGrad.addColorStop(0, 'rgba(255, 252, 232, 1)');
  dGrad.addColorStop(0.5, 'rgba(255, 245, 200, 0.55)');
  dGrad.addColorStop(1, 'rgba(255, 245, 200, 0)');
  dCtx.fillStyle = dGrad;
  dCtx.fillRect(0, 0, 32, 32);

  // 5. Feathered summer sunlight shaft texture
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 256;
  beamCanvas.height = 256;
  const bCtx = beamCanvas.getContext('2d')!;
  const beamGrad = bCtx.createLinearGradient(0, 0, 0, 256);
  beamGrad.addColorStop(0, 'rgba(255, 246, 210, 0.52)');
  beamGrad.addColorStop(0.55, 'rgba(255, 238, 185, 0.24)');
  beamGrad.addColorStop(1, 'rgba(255, 235, 175, 0)');
  bCtx.fillStyle = beamGrad;
  bCtx.fillRect(0, 0, 256, 256);

  // Soft lateral vignette across beam width so beam edges never look hard-edged
  bCtx.globalCompositeOperation = 'destination-in';
  const sideMask = bCtx.createLinearGradient(0, 0, 256, 0);
  sideMask.addColorStop(0, 'rgba(255,255,255,0)');
  sideMask.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  sideMask.addColorStop(0.5, 'rgba(255,255,255,1)');
  sideMask.addColorStop(0.75, 'rgba(255,255,255,0.85)');
  sideMask.addColorStop(1, 'rgba(255,255,255,0)');
  bCtx.fillStyle = sideMask;
  bCtx.fillRect(0, 0, 256, 256);

  const makeTex = (c: HTMLCanvasElement) => {
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  const snowTex = makeTex(snowCanvas);
  const leafTex = makeTex(leafCanvas);
  const petalTex = makeTex(petalCanvas);
  const dustTex = makeTex(dustCanvas);
  const sunbeamTex = makeTex(beamCanvas);

  return {
    snowTex,
    leafTex,
    petalTex,
    dustTex,
    sunbeamTex,
    dispose: () => {
      snowTex.dispose();
      leafTex.dispose();
      petalTex.dispose();
      dustTex.dispose();
      sunbeamTex.dispose();
    },
  };
}

export function createMonitorScreenTexture(
  maxAnisotropy: number,
  onLoad?: () => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 576;
  const ctx = canvas.getContext('2d')!;

  const drawAppBar = () => {
    ctx.fillStyle = 'rgba(73, 55, 45, 0.78)';
    ctx.beginPath();
    ctx.roundRect(300, 514, 424, 40, 12);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#E8BFC5' : i % 3 === 1 ? '#D4E8D0' : '#FFFDF9';
      ctx.beginPath();
      ctx.roundRect(322 + i * 44, 523, 24, 22, 5);
      ctx.fill();
    }
  };

  // Warm neutral placeholder matching the whiteboard photo while the image loads
  ctx.fillStyle = '#9F9789';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawAppBar();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      const cw = canvas.width;
      const ch = canvas.height;
      const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const canvasAspect = cw / ch;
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

      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
      drawAppBar();
      tex.needsUpdate = true;
      onLoad?.();
    };
    img.src = '/assets/aistudio/image_0f5a6ef2.jpg';
  }

  return tex;
}

export function createWallArtTexture(
  variant: 'trees' | 'graphic' | 'portrait',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  if (variant === 'trees') {
    ctx.fillStyle = '#E8DED2';
    ctx.fillRect(0, 0, 256, 320);
    const sky = ctx.createLinearGradient(0, 0, 0, 260);
    sky.addColorStop(0, '#D4E8D0');
    sky.addColorStop(0.55, '#F7EFE5');
    sky.addColorStop(1, '#F3DDE0');
    ctx.fillStyle = sky;
    ctx.fillRect(16, 16, 224, 288);

    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#344E41' : '#A3B18A';
      const tx = 22 + i * 13.5;
      const th = 148 + ((i * 41) % 95);
      ctx.beginPath();
      ctx.moveTo(tx, 304);
      ctx.lineTo(tx + 6.7, 304 - th);
      ctx.lineTo(tx + 13.5, 304);
      ctx.closePath();
      ctx.fill();
    }
  } else if (variant === 'graphic') {
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#D4E8D0';
    ctx.beginPath();
    ctx.roundRect(28, 38, 200, 244, 18);
    ctx.fill();
    ctx.fillStyle = '#B76E79';
    ctx.beginPath();
    ctx.arc(128, 160, 56, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#F3DDE0';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#49372D';
    ctx.beginPath();
    ctx.arc(128, 128, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(128, 250, 74, 60, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export type SocialPlatformLogoId =
  | 'instagram'
  | 'linkedin'
  | 'github'
  | 'leetcode'
  | 'hackerrank'
  | 'guvi'
  | 'email';

/**
 * Draws pure, authentic original platform brand emblems centered cleanly on the 3D keycap
 * with zero text approximation beneath.
 */
export function createSocialBrandKeyTexture(
  id: SocialPlatformLogoId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Matte sculpted PBT keycap surface in Ivory & Warm Cream with Soft Beige rim
  const capGrad = ctx.createRadialGradient(128, 118, 20, 128, 128, 155);
  capGrad.addColorStop(0, '#FFFDF9');
  capGrad.addColorStop(1, '#F7EFE5');
  ctx.fillStyle = capGrad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#E8DED2';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 232, 232);

  const cx = 128;
  const cy = 128;

  if (id === 'instagram') {
    const grad = ctx.createLinearGradient(58, 198, 198, 58);
    grad.addColorStop(0, '#F58529');
    grad.addColorStop(0.5, '#DD2A7B');
    grad.addColorStop(1, '#8134AF');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(54, 54, 148, 148, 38);
    ctx.fill();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.roundRect(80, 80, 96, 96, 24);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(161, 95, 8.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'linkedin') {
    ctx.fillStyle = '#0A66C2';
    ctx.beginPath();
    ctx.roundRect(54, 54, 148, 148, 26);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 94px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('in', cx, cy + 5);
  } else if (id === 'github') {
    ctx.fillStyle = '#1F2328';
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 44, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 36, cy - 12);
    ctx.lineTo(cx - 34, cy - 46);
    ctx.lineTo(cx - 10, cy - 26);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 36, cy - 12);
    ctx.lineTo(cx + 34, cy - 46);
    ctx.lineTo(cx + 10, cy - 26);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(cx - 24, cy + 26, 48, 48, 16);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 54);
    ctx.quadraticCurveTo(cx - 48, cy + 52, cx - 54, cy + 32);
    ctx.stroke();
  } else if (id === 'leetcode') {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#25232A';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(132, 56);
    ctx.lineTo(66, 128);
    ctx.lineTo(132, 200);
    ctx.stroke();

    ctx.strokeStyle = '#FFA116';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(166, 90);
    ctx.quadraticCurveTo(138, 58, 108, 90);
    ctx.lineTo(92, 110);
    ctx.quadraticCurveTo(72, 134, 100, 166);
    ctx.quadraticCurveTo(132, 198, 168, 164);
    ctx.stroke();

    ctx.strokeStyle = '#B3B3B8';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(118, 128);
    ctx.lineTo(192, 128);
    ctx.stroke();
  } else if (id === 'hackerrank') {
    ctx.fillStyle = '#00EA64';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const hx = cx + Math.cos(a) * 76;
      const hy = cy + Math.sin(a) * 76;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1D2432';
    ctx.fillRect(cx - 34, cy - 34, 18, 68);
    ctx.fillRect(cx + 4, cy - 34, 18, 68);
    ctx.fillRect(cx - 34, cy - 8, 56, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx + 26, cy + 16, 16, 18);
  } else if (id === 'guvi') {
    ctx.fillStyle = '#09D15E';
    ctx.beginPath();
    ctx.roundRect(54, 54, 148, 148, 34);
    ctx.fill();

    // Bold crisp GUVI 'G' emblem
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, 40, -0.24 * Math.PI, 0.08 * Math.PI, true);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + 4, cy + 2);
    ctx.lineTo(cx + 40, cy + 2);
    ctx.lineTo(cx + 40, cy + 22);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#B76E79';
    ctx.fillStyle = '#F3DDE0';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.roundRect(50, 74, 156, 108, 18);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(58, 84);
    ctx.lineTo(cx, 138);
    ctx.lineTo(198, 84);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Draws a sculpted matte blush-pink PBT keycap texture with a clean folded-corner
 * PDF/document emblem above crisp uppercase "RESUME" lettering.
 */
export function createResumeKeyTexture(
  maxAnisotropy: number,
  label: string = 'RESUME'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Subtle matte blush-pink PBT keycap surface distinguishing it clearly under bright studio lighting
  const capGrad = ctx.createRadialGradient(256, 224, 30, 256, 256, 325);
  capGrad.addColorStop(0, '#FBE2E8');
  capGrad.addColorStop(0.55, '#F0BAC7');
  capGrad.addColorStop(1, '#E39BAE');
  ctx.fillStyle = capGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Sculpted inner rim bevel
  ctx.strokeStyle = '#C97E8F';
  ctx.lineWidth = 14;
  ctx.strokeRect(20, 20, 472, 472);

  // Subtle top glossy light-catch highlight line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(48, 44);
  ctx.lineTo(464, 44);
  ctx.stroke();

  // Clean folded-corner PDF/document icon (upper center)
  const docX = 158;
  const docY = 66;
  const docW = 196;
  const docH = 236;
  const fold = 52;

  ctx.save();
  ctx.shadowColor = 'rgba(73, 55, 45, 0.22)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;

  // Document sheet body
  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = '#6B313B';
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(docX + 22, docY);
  ctx.lineTo(docX + docW - fold, docY);
  ctx.lineTo(docX + docW, docY + fold);
  ctx.lineTo(docX + docW, docY + docH - 22);
  ctx.quadraticCurveTo(docX + docW, docY + docH, docX + docW - 22, docY + docH);
  ctx.lineTo(docX + 22, docY + docH);
  ctx.quadraticCurveTo(docX, docY + docH, docX, docY + docH - 22);
  ctx.lineTo(docX, docY + 22);
  ctx.quadraticCurveTo(docX, docY, docX + 22, docY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#6B313B';
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(docX + 22, docY);
  ctx.lineTo(docX + docW - fold, docY);
  ctx.lineTo(docX + docW, docY + fold);
  ctx.lineTo(docX + docW, docY + docH - 22);
  ctx.quadraticCurveTo(docX + docW, docY + docH, docX + docW - 22, docY + docH);
  ctx.lineTo(docX + 22, docY + docH);
  ctx.quadraticCurveTo(docX, docY + docH, docX, docY + docH - 22);
  ctx.lineTo(docX, docY + 22);
  ctx.quadraticCurveTo(docX, docY, docX + 22, docY);
  ctx.closePath();
  ctx.stroke();

  // Folded top-right dog-ear corner
  ctx.fillStyle = '#E8A8B6';
  ctx.beginPath();
  ctx.moveTo(docX + docW - fold, docY);
  ctx.lineTo(docX + docW - fold, docY + fold);
  ctx.lineTo(docX + docW, docY + fold);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Refined deep rose "PDF" badge band across upper-middle of document
  ctx.fillStyle = '#9E4C5A';
  ctx.beginPath();
  ctx.roundRect(docX + 24, docY + 68, docW - 48, 62, 12);
  ctx.fill();

  ctx.fillStyle = '#FFFDF9';
  ctx.font = '800 40px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PDF', docX + docW / 2, docY + 100);

  // Clean subtle document lines below badge
  ctx.strokeStyle = '#9D6D76';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(docX + 36, docY + 160);
  ctx.lineTo(docX + docW - 36, docY + 160);
  ctx.moveTo(docX + 36, docY + 186);
  ctx.lineTo(docX + docW - 54, docY + 186);
  ctx.moveTo(docX + 36, docY + 210);
  ctx.lineTo(docX + docW - 78, docY + 210);
  ctx.stroke();

  // Crisp, high-contrast rich espresso uppercase label at bottom center
  ctx.fillStyle = '#33211B';
  ctx.font = '800 84px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 404);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0, 'rgba(73, 55, 45, 0.38)');
  grad.addColorStop(0.55, 'rgba(73, 55, 45, 0.14)');
  grad.addColorStop(1, 'rgba(73, 55, 45, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDiaryCoverTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  const bgGrad = ctx.createLinearGradient(0, 0, 512, 640);
  bgGrad.addColorStop(0, '#F3DDE0');
  bgGrad.addColorStop(0.45, '#E8BFC5');
  bgGrad.addColorStop(1, '#D89AA4');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 640);

  // Subtle bookbinding spine shading on left edge
  const spineGrad = ctx.createLinearGradient(0, 0, 56, 0);
  spineGrad.addColorStop(0, 'rgba(183, 110, 121, 0.55)');
  spineGrad.addColorStop(0.6, 'rgba(183, 110, 121, 0.14)');
  spineGrad.addColorStop(1, 'rgba(183, 110, 121, 0)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(0, 0, 56, 640);

  // Dashed ivory stitching frame
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 253, 249, 0.72)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.strokeRect(26, 26, 460, 588);
  ctx.restore();

  // Embossed cream & dusty-rose central nameplate plaque
  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = '#B76E79';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(78, 178, 368, 232, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#B76E79';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText("Geetha's Diary", 262, 276);

  ctx.fillStyle = '#795548';
  ctx.font = '700 21px sans-serif';
  ctx.fillText('GUESTBOOK & NOTES', 262, 326);

  // Decorative blush heart
  ctx.fillStyle = '#D77DAA';
  ctx.beginPath();
  ctx.arc(254, 364, 7, 0, Math.PI * 2);
  ctx.arc(270, 364, 7, 0, Math.PI * 2);
  ctx.moveTo(247, 366);
  ctx.lineTo(262, 384);
  ctx.lineTo(277, 366);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDiaryPageTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, 512, 640);

  // Subtle cream vignette near left binding gutter
  const gutterGrad = ctx.createLinearGradient(0, 0, 64, 0);
  gutterGrad.addColorStop(0, 'rgba(166, 138, 120, 0.25)');
  gutterGrad.addColorStop(1, 'rgba(255, 253, 249, 0)');
  ctx.fillStyle = gutterGrad;
  ctx.fillRect(0, 0, 64, 640);

  // Vertical pink margin line
  ctx.strokeStyle = 'rgba(232, 191, 197, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(68, 0);
  ctx.lineTo(68, 640);
  ctx.stroke();

  // Horizontal ruled lines
  ctx.strokeStyle = 'rgba(215, 125, 170, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 78; y < 600; y += 34) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(484, y);
    ctx.stroke();
  }

  // Soft handwritten-style squiggles
  ctx.strokeStyle = 'rgba(121, 85, 72, 0.45)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  [112, 146, 180, 248, 282].forEach((ly, idx) => {
    ctx.beginPath();
    ctx.moveTo(88, ly - 6);
    const width = 220 + ((idx * 53) % 140);
    for (let x = 88; x < 88 + width; x += 18) {
      ctx.quadraticCurveTo(x + 9, ly - 13, x + 18, ly - 6);
    }
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
