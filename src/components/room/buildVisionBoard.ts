import * as THREE from 'three';
import {
  VISION_AFFIRMATION,
  VISION_PIN_ITEMS,
  type VisionImageKey,
  type VisionPinItem,
} from '../../data/visionBoard';
import { VISION_BOARD_IMAGES } from '../../data/visionBoardImages';

export interface VisionBoardBundle {
  group: THREE.Group;
  hitbox: THREE.Mesh;
  focusPos: THREE.Vector3;
  lookAt: THREE.Vector3;
  setHovered: (hovered: boolean) => void;
}

interface BuildVisionBoardParams {
  backWallInnerZ: number;
  shiftX?: number;
  maxAnisotropy: number;
  track: <T extends { dispose: () => void }>(res: T) => T;
  onTextureLoaded?: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function createCorkBumpMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let seed = 733;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 4800; i++) {
    const shade = 88 + Math.floor(rand() * 96);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(rand() * size, rand() * size, 1.5 + rand() * 3.5, 1.2 + rand() * 2.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2.2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createVisionBoardCanvasTexture(
  maxAnisotropy: number,
  onTextureLoaded?: () => void
): THREE.CanvasTexture {
  const cw = 1024;
  const ch = 748;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  const loadedImages: Partial<Record<VisionImageKey, HTMLImageElement>> = {};

  const drawCorkBackground = () => {
    const bg = ctx.createLinearGradient(0, 0, cw, ch);
    bg.addColorStop(0, '#C9A382');
    bg.addColorStop(0.5, '#BF9572');
    bg.addColorStop(1, '#AE825F');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cw, ch);

    // Rich organic cork grain speckles
    let seed = 2026;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 6500; i++) {
      const pick = rand();
      ctx.fillStyle =
        pick > 0.65
          ? 'rgba(255,244,230,0.13)'
          : pick > 0.3
            ? 'rgba(98,68,48,0.14)'
            : 'rgba(65,44,32,0.1)';
      const w = 1.5 + rand() * 4.2;
      const h = 1.2 + rand() * 2.8;
      ctx.fillRect(rand() * cw, rand() * ch, w, h);
    }

    // Subtle soft warm vignette inside the wood frame
    const vig = ctx.createRadialGradient(cw * 0.5, ch * 0.45, cw * 0.25, cw * 0.5, ch * 0.5, cw * 0.68);
    vig.addColorStop(0, 'rgba(255,248,238,0.08)');
    vig.addColorStop(1, 'rgba(62,40,28,0.22)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, cw, ch);
  };

  const drawTwineThreads = () => {
    ctx.save();
    ctx.strokeStyle = 'rgba(247, 239, 229, 0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cw * 0.19, ch * 0.14);
    ctx.quadraticCurveTo(cw * 0.5, ch * 0.24, cw * 0.8, ch * 0.14);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(183, 110, 121, 0.48)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(cw * 0.18, ch * 0.68);
    ctx.quadraticCurveTo(cw * 0.5, ch * 0.56, cw * 0.84, ch * 0.68);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  };

  const drawPinItem = (item: VisionPinItem) => {
    const cx = cw * (0.5 + item.x);
    const cy = ch * (0.5 - item.y);
    const pw = cw * item.w;
    const ph = ch * item.h;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-item.rotation);

    // Paper drop shadow on cork
    ctx.fillStyle = 'rgba(46, 30, 20, 0.28)';
    drawRoundedRect(ctx, -pw / 2 + 6, -ph / 2 + 8, pw, ph, 4);
    ctx.fill();

    // Card stock background
    ctx.fillStyle = item.cardTint;
    drawRoundedRect(ctx, -pw / 2, -ph / 2, pw, ph, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(121, 85, 72, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (item.kind === 'photo' && item.imageKey) {
      const padX = pw * 0.065;
      const padTop = pw * 0.065;
      const imgW = pw - padX * 2;
      const imgH = ph - padTop - ph * 0.22;

      ctx.save();
      ctx.beginPath();
      ctx.rect(-pw / 2 + padX, -ph / 2 + padTop, imgW, imgH);
      ctx.clip();

      const img = loadedImages[item.imageKey];
      if (img && img.naturalWidth > 0) {
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const boxAspect = imgW / imgH;
        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;
        if (imgAspect > boxAspect) {
          sw = img.naturalHeight * boxAspect;
          sx = (img.naturalWidth - sw) * 0.5;
        } else {
          sh = img.naturalWidth / boxAspect;
          sy = (img.naturalHeight - sh) * 0.45;
        }
        ctx.drawImage(img, sx, sy, sw, sh, -pw / 2 + padX, -ph / 2 + padTop, imgW, imgH);
        // Subtle warm film wash blending photos cohesively into room palette
        ctx.fillStyle = 'rgba(247, 239, 229, 0.07)';
        ctx.fillRect(-pw / 2 + padX, -ph / 2 + padTop, imgW, imgH);
      } else {
        const grad = ctx.createLinearGradient(0, -ph / 2, 0, ph / 2);
        grad.addColorStop(0, '#F3DDE0');
        grad.addColorStop(1, '#D4E8D0');
        ctx.fillStyle = grad;
        ctx.fillRect(-pw / 2 + padX, -ph / 2 + padTop, imgW, imgH);
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(73, 55, 45, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-pw / 2 + padX, -ph / 2 + padTop, imgW, imgH);

      // Handwritten Polaroid caption
      ctx.fillStyle = '#49372D';
      ctx.font = `600 ${Math.round(pw * 0.095)}px "Caveat", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.caption, 0, ph / 2 - ph * 0.11);
    } else if (item.kind === 'stamp') {
      // Vintage airmail postage postcard for London • New York • World
      ctx.strokeStyle = 'rgba(183,110,121,0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(-pw / 2 + 8, -ph / 2 + 8, pw - 16, ph - 16);
      ctx.setLineDash([]);

      ctx.fillStyle = '#344E41';
      ctx.font = `700 ${Math.round(pw * 0.11)}px "Inter", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('WORLD', 0, -ph * 0.18);

      ctx.fillStyle = '#795548';
      ctx.font = `600 ${Math.round(pw * 0.115)}px "Caveat", Georgia, serif`;
      ctx.fillText('London • NYC', 0, ph * 0.08);
      ctx.fillText('Kyoto • More', 0, ph * 0.28);
    } else {
      // Soft handwritten note card
      ctx.fillStyle = 'rgba(183,110,121,0.85)';
      ctx.font = `700 ${Math.round(pw * 0.068)}px "Inter", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(item.title.toUpperCase(), 0, -ph * 0.22);

      ctx.fillStyle = '#49372D';
      ctx.font = `600 ${Math.round(pw * 0.135)}px "Caveat", Georgia, serif`;
      ctx.fillText(item.caption, 0, ph * 0.08);

      // Tiny doodle underline
      ctx.strokeStyle = 'rgba(121,85,72,0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-pw * 0.24, ph * 0.26);
      ctx.lineTo(pw * 0.24, ph * 0.24);
      ctx.stroke();
    }

    // Washi tape strip on taped cards
    if (item.tapeStyle === 'washi-blush' || item.tapeStyle === 'washi-sage') {
      ctx.fillStyle =
        item.tapeStyle === 'washi-sage'
          ? 'rgba(163, 177, 138, 0.82)'
          : 'rgba(232, 191, 197, 0.86)';
      ctx.save();
      ctx.translate(0, -ph / 2 + 2);
      ctx.rotate(-0.08);
      ctx.fillRect(-pw * 0.22, -10, pw * 0.44, 20);
      ctx.restore();
    }

    ctx.restore();
  };

  const drawMainAffirmation = () => {
    const cx = cw * 0.5;
    const cy = ch * 0.49;
    const pw = cw * 0.4;
    const ph = ch * 0.175;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.02);

    // Deeper drop shadow since it's pinned slightly proud above other items
    ctx.fillStyle = 'rgba(46, 30, 20, 0.34)';
    drawRoundedRect(ctx, -pw / 2 + 7, -ph / 2 + 9, pw, ph, 5);
    ctx.fill();

    const grad = ctx.createLinearGradient(-pw / 2, -ph / 2, pw / 2, ph / 2);
    grad.addColorStop(0, '#F9E6E9');
    grad.addColorStop(0.65, '#F3DDE0');
    grad.addColorStop(1, '#E8BFC5');
    ctx.fillStyle = grad;
    drawRoundedRect(ctx, -pw / 2, -ph / 2, pw, ph, 4);
    ctx.fill();

    ctx.strokeStyle = 'rgba(183, 110, 121, 0.52)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Subtle paper tape corners
    ctx.fillStyle = 'rgba(255, 253, 249, 0.78)';
    ctx.fillRect(-pw * 0.16, -ph / 2 - 7, pw * 0.32, 16);

    ctx.fillStyle = '#3D2B22';
    ctx.font = '700 30px "Caveat", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(VISION_AFFIRMATION, 0, -4, pw - 34);

    ctx.fillStyle = 'rgba(183, 110, 121, 0.95)';
    ctx.font = '600 20px "Caveat", Georgia, serif';
    ctx.fillText('♡', 0, 32);

    ctx.restore();
  };

  const drawThemeCornerLabels = () => {
    const labels: Array<{ text: string; x: number; y: number; bg: string; rot: number }> = [
      { text: 'CAREER', x: 0.18, y: 0.06, bg: '#E8BFC5', rot: -0.05 },
      { text: 'EDUCATION', x: 0.81, y: 0.06, bg: '#D4E8D0', rot: 0.04 },
      { text: 'TRAVEL', x: 0.17, y: 0.94, bg: '#F7EFE5', rot: 0.03 },
      { text: 'PERSONAL', x: 0.84, y: 0.94, bg: '#F3DDE0', rot: -0.04 },
    ];
    labels.forEach((l) => {
      ctx.save();
      ctx.translate(cw * l.x, ch * l.y);
      ctx.rotate(l.rot);
      ctx.fillStyle = l.bg;
      drawRoundedRect(ctx, -56, -13, 112, 26, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(73,55,45,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#49372D';
      ctx.font = '700 12px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(l.text, 0, 0.5);
      ctx.restore();
    });
  };

  const redraw = () => {
    drawCorkBackground();
    drawTwineThreads();
    drawThemeCornerLabels();
    VISION_PIN_ITEMS.forEach((item) => drawPinItem(item));
    drawMainAffirmation();
  };

  redraw();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  // Asynchronously paint all 6 bundled photos onto the corkboard canvas
  (Object.keys(VISION_BOARD_IMAGES) as VisionImageKey[]).forEach((key) => {
    const img = new Image();
    const paint = () => {
      if (img.naturalWidth === 0) return;
      loadedImages[key] = img;
      redraw();
      tex.needsUpdate = true;
      onTextureLoaded?.();
    };
    img.onload = paint;
    img.onerror = () => {
      onTextureLoaded?.();
    };
    img.src = VISION_BOARD_IMAGES[key];
    if (img.complete && img.naturalWidth > 0) {
      paint();
    }
  });

  return tex;
}

export function buildVisionBoard({
  backWallInnerZ,
  shiftX = 0,
  maxAnisotropy,
  track,
  onTextureLoaded,
}: BuildVisionBoardParams): VisionBoardBundle {
  const group = new THREE.Group();
  // Centered symmetrically on the clean right-center back wall beside the Music Corner
  const boardX = 0.72 + shiftX;
  const boardY = 2.90;
  const boardW = 1.62;
  const boardH = 1.12;
  const frameDepth = 0.048;
  const frameThickness = 0.045;
  group.position.set(boardX, boardY, backWallInnerZ + frameDepth / 2 + 0.002);

  const matWoodFrame = track(
    new THREE.MeshStandardMaterial({
      color: 0x795548,
      roughness: 0.58,
      metalness: 0.04,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matBrass = track(
    new THREE.MeshStandardMaterial({
      color: 0xd5a956,
      roughness: 0.3,
      metalness: 0.82,
    })
  );

  // Recessed corkboard surface with photographic collage + subtle bump
  const corkTex = track(createVisionBoardCanvasTexture(maxAnisotropy, onTextureLoaded));
  const corkBump = track(createCorkBumpMap(maxAnisotropy));
  const matCork = track(
    new THREE.MeshStandardMaterial({
      map: corkTex,
      bumpMap: corkBump,
      bumpScale: 0.006,
      roughness: 0.86,
      metalness: 0.01,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );

  const corkW = boardW - frameThickness * 2;
  const corkH = boardH - frameThickness * 2;

  // Back backing panel
  const backing = new THREE.Mesh(
    track(new THREE.BoxGeometry(boardW - 0.02, boardH - 0.02, 0.014)),
    track(new THREE.MeshStandardMaterial({ color: 0x49372d, roughness: 0.78 }))
  );
  backing.position.set(0, 0, -frameDepth * 0.35);
  group.add(backing);

  const corkPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(corkW, corkH)), matCork);
  corkPlane.position.set(0, 0, frameDepth * 0.14);
  corkPlane.receiveShadow = true;
  group.add(corkPlane);

  // 4-sided warm cocoa wood outer frame with subtle depth
  const topBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(boardW, frameThickness, frameDepth)),
    matWoodFrame
  );
  topBar.position.set(0, boardH / 2 - frameThickness / 2, 0);
  topBar.castShadow = true;
  group.add(topBar);

  const botBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(boardW, frameThickness, frameDepth)),
    matWoodFrame
  );
  botBar.position.set(0, -boardH / 2 + frameThickness / 2, 0);
  botBar.castShadow = true;
  group.add(botBar);

  [-1, 1].forEach((side) => {
    const sideBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(frameThickness, boardH - frameThickness * 2, frameDepth)),
      matWoodFrame
    );
    sideBar.position.set(side * (boardW / 2 - frameThickness / 2), 0, 0);
    sideBar.castShadow = true;
    group.add(sideBar);
  });

  // Subtle brass corner accent pins on frame
  [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ].forEach(([sx, sy]) => {
    const stud = new THREE.Mesh(track(new THREE.SphereGeometry(0.01, 8, 8)), matBrass);
    stud.position.set(
      sx * (boardW / 2 - frameThickness * 0.5),
      sy * (boardH / 2 - frameThickness * 0.5),
      frameDepth / 2 + 0.004
    );
    group.add(stud);
  });

  // Physical raised 3D pushpin heads on pinned items for true parallax depth
  const pinColorMap: Record<VisionPinItem['tapeStyle'], number | null> = {
    'pushpin-pink': 0xb76e79,
    'pushpin-sage': 0x344e41,
    'pushpin-gold': 0xd5a956,
    clip: 0x795548,
    'washi-blush': null,
    'washi-sage': null,
  };
  const pinHeadGeo = track(new THREE.SphereGeometry(0.012, 10, 8));
  const pinStemGeo = track(new THREE.CylinderGeometry(0.003, 0.003, 0.018, 6));
  const pinStemMat = track(new THREE.MeshStandardMaterial({ color: 0xa68a78, metalness: 0.7, roughness: 0.3 }));

  VISION_PIN_ITEMS.forEach((item) => {
    const col = pinColorMap[item.tapeStyle];
    if (col === null) return;
    const pinHead = new THREE.Mesh(
      pinHeadGeo,
      track(new THREE.MeshStandardMaterial({ color: col, roughness: 0.36, metalness: 0.18 }))
    );
    const px = item.x * corkW;
    const py = (item.y + item.h * 0.45) * corkH;
    pinHead.position.set(px, py, frameDepth * 0.14 + 0.016);
    pinHead.castShadow = true;
    group.add(pinHead);

    const stem = new THREE.Mesh(pinStemGeo, pinStemMat);
    stem.rotation.x = Math.PI / 2;
    stem.position.set(px, py, frameDepth * 0.14 + 0.008);
    group.add(stem);
  });

  // Raised hero pearl pushpin at center affirmation
  const heroPin = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.015, 12, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0xb76e79, roughness: 0.25, metalness: 0.12 }))
  );
  heroPin.position.set(0, 0.088 * corkH, frameDepth * 0.14 + 0.02);
  heroPin.castShadow = true;
  group.add(heroPin);

  // Invisible simplified hitbox for smooth mouse & touch clicking
  const hitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(boardW + 0.04, boardH + 0.04, frameDepth + 0.06)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitbox.position.set(0, 0, 0.015);
  hitbox.userData.interactiveId = 'vision-board';
  group.add(hitbox);

  const setHovered = (hovered: boolean) => {
    matWoodFrame.emissive.setHex(hovered ? 0xe8bfc5 : 0x000000);
    matWoodFrame.emissiveIntensity = hovered ? 0.18 : 0;
    matCork.emissive.setHex(hovered ? 0xfffdf9 : 0x000000);
    matCork.emissiveIntensity = hovered ? 0.08 : 0;
    group.scale.setScalar(hovered ? 1.018 : 1.0);
  };

  return {
    group,
    hitbox,
    focusPos: new THREE.Vector3(boardX - 0.14, boardY - 0.02, backWallInnerZ + 1.55),
    lookAt: new THREE.Vector3(boardX, boardY, backWallInnerZ + 0.02),
    setHovered,
  };
}
