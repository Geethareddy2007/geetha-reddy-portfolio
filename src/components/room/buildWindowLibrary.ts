import * as THREE from 'three';
import { blendLightingScalar, type LightingWeights } from '../../utils/roomLightingLogic';
import {
  createInitialFallingBookmarkState,
  pickupFallingBookmark,
  stepFallingBookmark,
  triggerBookmarkBookInteraction,
  type FallingBookmarkPhase,
  type FallingBookmarkState,
} from '../../utils/roomInteractionsLogic';
import { createDarkWalnutWoodMaps } from './proceduralTextures';

export interface WindowLibraryBundle {
  group: THREE.Group;
  applyLightingWeights: (weights: LightingWeights) => void;
  update: (dt: number, breezeStrength: number, reducedMotion: boolean) => void;
  hitboxes: THREE.Object3D[];
  setHoveredBook: (hovered: boolean) => void;
  setHoveredBookmark: (hovered: boolean) => void;
  interactBook: () => boolean;
  pickupBookmark: () => boolean;
  getBookmarkState: () => { phase: FallingBookmarkPhase; fallCount: number };
  setLapThrowPose: (
    pos: { x: number; y: number; z: number },
    yaw: number,
    coverMix: number,
    breezeFlutter: number,
    elapsed: number
  ) => void;
  seatTopY: number;
  frontX: number;
}

interface BuildWindowLibraryParams {
  rightWallInnerX: number;
  backWallInnerZ: number;
  wallH: number;
  windowCenterZ: number;
  windowW: number;
  windowTopY: number;
  maxAnisotropy: number;
  track: <T extends { dispose: () => void }>(res: T) => T;
}

/**
 * Generates subtle rich dark-walnut wood grain albedo + bump maps for the custom built-in library.
 */
function createDarkWalnutMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  bump.width = size;
  bump.height = size;

  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;

  // Rich dark walnut / deep espresso wood base matching the reference photo & GIGI palette
  aCtx.fillStyle = '#4B3B33';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7E7E7E';
  bCtx.fillRect(0, 0, size, size);

  let seed = 409;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const tone = rand();
    aCtx.strokeStyle =
      tone > 0.65
        ? 'rgba(104, 82, 68, 0.36)'
        : tone > 0.3
          ? 'rgba(42, 32, 26, 0.38)'
          : 'rgba(122, 98, 82, 0.24)';
    aCtx.lineWidth = 1 + rand() * 3.2;
    aCtx.beginPath();
    aCtx.moveTo(x, 0);
    aCtx.bezierCurveTo(
      x + (rand() - 0.5) * 10,
      size * 0.35,
      x + (rand() - 0.5) * 10,
      size * 0.7,
      x + (rand() - 0.5) * 6,
      size
    );
    aCtx.stroke();

    const s = 100 + Math.floor(rand() * 56);
    bCtx.strokeStyle = `rgb(${s},${s},${s})`;
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x + (rand() - 0.5) * 5, size);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.5, 2.2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1.5, 2.2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Generates cozy woven rattan basket texture matching the lower library cubbies in the reference.
 */
function createWovenBasketTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#B88D63';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 12) {
      const offset = ((y / 8) % 2) * 6;
      ctx.fillStyle = (x + y) % 16 === 0 ? '#CEAA80' : '#8F6B48';
      ctx.fillRect(x + offset - 6, y, 10, 6);
      ctx.fillStyle = 'rgba(54, 34, 20, 0.34)';
      ctx.fillRect(x + offset - 6, y + 6, 12, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates soft woven linen cushion texture for the window seat & pillows.
 */
function createLinenTexture(hexBase: string, hexShade: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = hexBase;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = hexShade;
  for (let y = 0; y < size; y += 4) {
    ctx.globalAlpha = 0.08;
    ctx.fillRect(0, y, size, 1.5);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.globalAlpha = 0.06;
    ctx.fillRect(x, 0, 1.5, size);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

const BOOK_PALETTE = [
  0xe8bfc5, // blush pink
  0xa3b18a, // sage green
  0xf7efe5, // warm cream
  0x795548, // cocoa brown
  0x344e41, // forest green
  0xb76e79, // dusty rose
  0xd5b895, // warm taupe
  0x4b5d67, // slate teal
  0x9a4c42, // muted burgundy
  0xc89f5b, // ochre gold
  0x3d312c, // espresso spine
  0xdce3d8, // soft mint-ivory
];

export function buildWindowLibrary({
  rightWallInnerX,
  backWallInnerZ,
  wallH,
  windowCenterZ,
  windowW,
  windowTopY,
  maxAnisotropy,
  track,
}: BuildWindowLibraryParams): WindowLibraryBundle {
  const group = new THREE.Group();

  const winMinZ = windowCenterZ - windowW / 2; // -1.53
  const winMaxZ = windowCenterZ + windowW / 2; // +1.33
  const libDepth = 1.12;
  const frontX = rightWallInnerX - libDepth; // 1.405
  const benchDepth = 1.2;
  const benchFrontX = rightWallInnerX - benchDepth; // 1.325
  const benchTopY = 0.37;
  const cushionH = 0.075;
  const seatTopY = benchTopY + cushionH; // 0.445

  // Materials — unified dark walnut wood grain matching the study table & coordinated with cocoa floor
  const woodMaps = createDarkWalnutMaps(maxAnisotropy);
  track(woodMaps.map);
  track(woodMaps.bumpMap);

  const sofaWalnutMaps = createDarkWalnutWoodMaps(maxAnisotropy, 1.8, 1.0);
  track(sofaWalnutMaps.map);
  track(sofaWalnutMaps.bumpMap);
  track(sofaWalnutMaps.roughnessMap);

  const matWood = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodMaps.map,
      bumpMap: woodMaps.bumpMap,
      bumpScale: 0.005,
      roughness: 0.56,
      metalness: 0.06,
    })
  );
  const matWoodDark = track(
    new THREE.MeshStandardMaterial({
      color: 0x382b24,
      bumpMap: woodMaps.bumpMap,
      bumpScale: 0.004,
      roughness: 0.58,
      metalness: 0.06,
    })
  );
  // Hand-rubbed dark walnut finish for the integrated window-seat sofa base & shaker drawers
  const matSofaWalnut = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: sofaWalnutMaps.map,
      bumpMap: sofaWalnutMaps.bumpMap,
      bumpScale: 0.007,
      roughnessMap: sofaWalnutMaps.roughnessMap,
      roughness: 0.48,
      metalness: 0.04,
      clearcoat: 0.16,
      clearcoatRoughness: 0.34,
    })
  );
  const matSofaWalnutRecess = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8cec7, // slightly deeper shadow tone inside recessed shaker panels
      map: sofaWalnutMaps.map,
      bumpMap: sofaWalnutMaps.bumpMap,
      bumpScale: 0.006,
      roughnessMap: sofaWalnutMaps.roughnessMap,
      roughness: 0.54,
      metalness: 0.04,
      clearcoat: 0.12,
      clearcoatRoughness: 0.4,
    })
  );
  const matBrass = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6c170,
      roughness: 0.24,
      metalness: 0.84,
      emissive: new THREE.Color(0x5a4218),
      emissiveIntensity: 0.22,
    })
  );
  const basketTex = track(createWovenBasketTexture(maxAnisotropy));
  const matBasket = track(
    new THREE.MeshStandardMaterial({
      map: basketTex,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const matCushion = track(
    new THREE.MeshStandardMaterial({
      map: track(createLinenTexture('#EBC2C9', '#CB96A0', maxAnisotropy)),
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  const matCushionPiping = track(
    new THREE.MeshStandardMaterial({
      color: 0xc98c96,
      roughness: 0.85,
      metalness: 0.0,
    })
  );
  const matPillowBlush = track(
    new THREE.MeshStandardMaterial({
      map: track(createLinenTexture('#E8BFC5', '#C7929B', maxAnisotropy)),
      roughness: 0.88,
    })
  );
  const matPillowSage = track(
    new THREE.MeshStandardMaterial({
      map: track(createLinenTexture('#A3B18A', '#73825C', maxAnisotropy)),
      roughness: 0.88,
    })
  );
  const matPillowBeige = track(
    new THREE.MeshStandardMaterial({
      map: track(createLinenTexture('#E2D4C4', '#BCA995', maxAnisotropy)),
      roughness: 0.9,
    })
  );
  const matPage = track(
    new THREE.MeshStandardMaterial({ color: 0xfbf7f0, roughness: 0.92 })
  );

  const bookMats = BOOK_PALETTE.map((hex) =>
    track(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.72,
        metalness: 0.02,
      })
    )
  );

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material = matWood,
    castShadow = true
  ) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Deterministic pseudo-random generator for organic shelf arrangements
  let seed = 202612;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const populateShelfWithBooks = (
    zStart: number,
    zEnd: number,
    shelfTopY: number,
    bayXCenter: number,
    maxDepth: number,
    density = 0.86,
    allowAccent = true
  ) => {
    let cursorZ = zStart + 0.03;
    const endLimit = zEnd - 0.03;
    const shelfW = endLimit - cursorZ;
    let addedBooks = 0;

    while (cursorZ < endLimit - 0.04) {
      // Occasional cozy breathing gap or small decorative accent / horizontal stack
      const roll = rand();
      if (allowAccent && roll < 0.14 && shelfW > 0.45 && cursorZ + 0.19 < endLimit) {
        if (rand() > 0.5) {
          // Small horizontal stack of 2-3 books
          const stackH = 0.032 + rand() * 0.014;
          const stackCount = 2 + (rand() > 0.55 ? 1 : 0);
          for (let s = 0; s < stackCount; s++) {
            const bMat = bookMats[Math.floor(rand() * bookMats.length)];
            const bw = 0.14 + rand() * 0.035;
            const bd = 0.18 + rand() * 0.04;
            addBox(
              bd,
              stackH,
              bw,
              bayXCenter + 0.03 + (rand() - 0.5) * 0.02,
              shelfTopY + stackH * (s + 0.5),
              cursorZ + bw / 2,
              bMat,
              false
            );
          }
          cursorZ += 0.19;
        } else {
          // Tiny ivory/sage decorative vase accent
          const vaseMat = track(
            new THREE.MeshStandardMaterial({
              color: rand() > 0.5 ? 0xf3ece2 : 0xa3b18a,
              roughness: 0.45,
            })
          );
          const vase = new THREE.Mesh(
            track(new THREE.LatheGeometry([
              new THREE.Vector2(0, 0),
              new THREE.Vector2(0.036, 0),
              new THREE.Vector2(0.052, 0.06),
              new THREE.Vector2(0.028, 0.12),
              new THREE.Vector2(0.032, 0.145),
            ], 12)),
            vaseMat
          );
          vase.position.set(bayXCenter + 0.03, shelfTopY, cursorZ + 0.07);
          group.add(vase);
          cursorZ += 0.15;
        }
        continue;
      }

      if (roll > density && addedBooks > 2) {
        cursorZ += 0.08 + rand() * 0.08;
        continue;
      }

      const thick = 0.026 + rand() * 0.024;
      if (cursorZ + thick > endLimit) break;
      const height = 0.2 + rand() * 0.11;
      const depth = Math.min(maxDepth, 0.18 + rand() * 0.065);
      const bMat = bookMats[Math.floor(rand() * bookMats.length)];
      const tilt = rand() < 0.09 ? (rand() > 0.5 ? 0.12 : -0.12) : 0;

      const book = new THREE.Mesh(
        track(new THREE.BoxGeometry(depth, height, thick)),
        bMat
      );
      book.position.set(
        bayXCenter + 0.04 + (rand() - 0.5) * 0.022,
        shelfTopY + height / 2,
        cursorZ + thick / 2 + Math.abs(tilt) * 0.02
      );
      book.rotation.x = tilt;
      book.castShadow = false;
      book.receiveShadow = true;
      group.add(book);

      cursorZ += thick + 0.005 + Math.abs(tilt) * 0.04;
      addedBooks++;
    }
  };

  const buildWovenBasket = (cx: number, bottomY: number, cz: number, wD: number, h: number, wZ: number) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(cx, bottomY, cz);
    const body = new THREE.Mesh(
      track(new THREE.BoxGeometry(wD, h, wZ)),
      matBasket
    );
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);

    // Subtle dark-wood rim trim on basket top
    const rim = new THREE.Mesh(
      track(new THREE.BoxGeometry(wD + 0.012, 0.018, wZ + 0.012)),
      matWoodDark
    );
    rim.position.y = h - 0.006;
    bGroup.add(rim);

    // Front brass handle slot on basket
    const handle = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.014, 0.02, 0.11)),
      matBrass
    );
    handle.position.set(-wD / 2 - 0.004, h * 0.62, 0);
    bGroup.add(handle);

    group.add(bGroup);
  };

  const panelT = 0.048;
  const shelfT = 0.036;
  const backPanelX = rightWallInnerX - 0.014;
  const shelfCenterX = rightWallInnerX - libDepth / 2;

  const buildTower = (zStart: number, zEnd: number) => {
    const wZ = zEnd - zStart;
    const midZ = (zStart + zEnd) / 2;
    const innerZMin = zStart + panelT;
    const innerZMax = zEnd - panelT;

    // Back recessed dark-walnut beadboard panel
    addBox(0.02, wallH, wZ, backPanelX, wallH / 2, midZ, matWoodDark, false);

    // Left & right full-height vertical side stiles
    addBox(libDepth, wallH, panelT, shelfCenterX, wallH / 2, zStart + panelT / 2);
    addBox(libDepth, wallH, panelT, shelfCenterX, wallH / 2, zEnd - panelT / 2);

    // Front face-frame decorative vertical trim
    addBox(0.036, wallH, 0.052, frontX + 0.018, wallH / 2, zStart + 0.026, matWood);
    addBox(0.036, wallH, 0.052, frontX + 0.018, wallH / 2, zEnd - 0.026, matWood);

    // Kick-plate base
    addBox(libDepth - 0.02, 0.06, wZ - 0.02, shelfCenterX + 0.01, 0.03, midZ, matWoodDark);

    // Lower woven basket cubby shelves (matching reference photo!)
    const lowerLevels = [0.06, 0.42, 0.8];
    lowerLevels.forEach((sy, idx) => {
      addBox(libDepth - 0.02, shelfT, wZ - panelT * 1.4, shelfCenterX, sy, midZ);
      if (idx < 2) {
        buildWovenBasket(
          shelfCenterX - 0.02,
          sy + shelfT / 2,
          midZ,
          libDepth - 0.14,
          0.26,
          wZ - panelT * 2 - 0.08
        );
      }
    });

    // Subtle counter ledge overhang right above the woven-basket base
    addBox(libDepth + 0.045, 0.038, wZ + 0.03, shelfCenterX - 0.022, 0.825, midZ, matWood);

    // 5 Upper bookshelves extending up to top bridge shelf
    const upperShelfYs = [1.31, 1.8, 2.29, 2.78, 3.24];
    const bookXCenter = frontX + 0.3;
    const bookMaxDepth = 0.28;
    upperShelfYs.forEach((sy, idx) => {
      addBox(libDepth - 0.04, shelfT, wZ - panelT * 1.4, shelfCenterX + 0.01, sy, midZ);
      const prevTop = idx === 0 ? 0.844 : upperShelfYs[idx - 1] + shelfT / 2;
      populateShelfWithBooks(
        innerZMin,
        innerZMax,
        prevTop,
        bookXCenter,
        bookMaxDepth,
        idx % 2 === 0 ? 0.88 : 0.78,
        true
      );
    });

    // Topmost shelf under crown molding
    populateShelfWithBooks(
      innerZMin,
      innerZMax,
      3.24 + shelfT / 2,
      bookXCenter,
      bookMaxDepth,
      0.84,
      false
    );
  };

  // Subtle shaker-panel molding along the deep inner alcove walls flanking the window
  const addAlcoveShakerTrim = (innerWallZ: number, faceDir: 1 | -1) => {
    const trimZ = innerWallZ + faceDir * 0.008;
    const panelMidX = rightWallInnerX - libDepth / 2;
    const panelSpanX = libDepth - 0.18;
    // Recessed darker wood backing panel between lower bench ledge and upper bridge
    addBox(panelSpanX, 2.32, 0.012, panelMidX, 2.02, trimZ - faceDir * 0.004, matWoodDark, false);
    // Horizontal top, mid, and bottom rails
    [0.86, 1.88, 3.16].forEach((ry) => {
      addBox(panelSpanX + 0.04, 0.045, 0.018, panelMidX, ry, trimZ, matWood, false);
    });
    // Vertical center stile dividing the deep alcove face into two tailored shaker bays
    addBox(0.042, 2.34, 0.018, panelMidX, 2.02, trimZ, matWood, false);
  };

  // ------------------------------------------------------------------
  // 1. LEFT & RIGHT FLOOR-TO-CEILING BOOKSHELF TOWERS
  // ------------------------------------------------------------------
  const leftTowerEndZ = winMinZ; // -1.53
  const leftTowerStartZ = backWallInnerZ; // -2.275
  buildTower(leftTowerStartZ, leftTowerEndZ);
  addAlcoveShakerTrim(leftTowerEndZ, 1);

  const rightTowerStartZ = winMaxZ; // +1.33
  const rightTowerEndZ = 2.16;
  buildTower(rightTowerStartZ, rightTowerEndZ);
  addAlcoveShakerTrim(rightTowerStartZ, -1);

  // ------------------------------------------------------------------
  // 2. TOP CONNECTING BRIDGE BOOKSHELF (3 bays over the existing window)
  // ------------------------------------------------------------------
  const bridgeH = wallH - 3.24; // 0.48
  const bridgeYBottom = 3.24;
  // Floor plate of bridge bookshelf
  addBox(libDepth, 0.042, windowW, shelfCenterX, bridgeYBottom, windowCenterZ, matWood);
  // Subtle recessed back panel behind upper bridge books
  addBox(0.02, bridgeH, windowW, backPanelX, bridgeYBottom + bridgeH / 2, windowCenterZ, matWoodDark, false);
  // Face-frame rail at top & bottom of bridge
  addBox(0.04, 0.06, windowW + 0.02, frontX + 0.02, bridgeYBottom + 0.015, windowCenterZ, matWood);
  addBox(0.04, 0.06, windowW + 0.02, frontX + 0.02, wallH - 0.03, windowCenterZ, matWood);

  // 3 equal upper bays separated by vertical wood dividers (matches reference photo!)
  const bayW = windowW / 3;
  for (let b = 0; b < 3; b++) {
    const bz0 = winMinZ + b * bayW;
    const bz1 = bz0 + bayW;
    if (b > 0) {
      addBox(libDepth - 0.02, bridgeH, 0.042, shelfCenterX, bridgeYBottom + bridgeH / 2, bz0, matWood);
    }
    populateShelfWithBooks(
      bz0 + 0.02,
      bz1 - 0.02,
      bridgeYBottom + 0.021,
      frontX + 0.3,
      0.28,
      0.92,
      false
    );
  }

  // Continuous stepped crown molding spanning the entire library top against the ceiling
  const totalZMin = leftTowerStartZ;
  const totalZMax = rightTowerEndZ + 0.03;
  const totalZ = totalZMax - totalZMin;
  const totalMidZ = (totalZMin + totalZMax) / 2;
  addBox(libDepth + 0.055, 0.075, totalZ, rightWallInnerX - (libDepth + 0.055) / 2, wallH - 0.038, totalMidZ, matWoodDark);
  addBox(libDepth + 0.095, 0.038, totalZ + 0.02, rightWallInnerX - (libDepth + 0.095) / 2, wallH - 0.019, totalMidZ, matWood);

  // ------------------------------------------------------------------
  // 3. WINDOW SEAT BENCH & 3 INTEGRATED STORAGE DRAWERS
  // ------------------------------------------------------------------
  const benchCenterX = rightWallInnerX - benchDepth / 2;
  // Base cabinet shell (rich dark walnut wood finish matching the study table & built-in library)
  addBox(benchDepth - 0.02, benchTopY - 0.025, windowW, benchCenterX + 0.01, (benchTopY - 0.025) / 2, windowCenterZ, matSofaWalnutRecess);
  // Crisp overhanging wooden seat top lip
  addBox(benchDepth + 0.035, 0.034, windowW + 0.01, rightWallInnerX - (benchDepth + 0.035) / 2, benchTopY - 0.012, windowCenterZ, matSofaWalnut);

  // 3 Built-In Dark-Walnut Shaker Storage Drawers with Brushed Brass Bar Handles
  const drawerGap = 0.032;
  const drawerBayW = (windowW - drawerGap * 4) / 3;
  const drawerFrontX = benchFrontX + 0.008;
  for (let d = 0; d < 3; d++) {
    const dz = winMinZ + drawerGap + drawerBayW / 2 + d * (drawerBayW + drawerGap);
    // Outer frame
    addBox(0.022, 0.255, drawerBayW, drawerFrontX, 0.205, dz, matSofaWalnut);
    // Recessed inner shaker panel
    addBox(0.014, 0.175, drawerBayW - 0.1, drawerFrontX + 0.006, 0.205, dz, matSofaWalnutRecess, false);
    // Brushed brass bar pull handle + standoffs
    addBox(0.02, 0.014, 0.16, drawerFrontX - 0.024, 0.215, dz, matBrass, false);
    [-0.06, 0.06].forEach((hz) => {
      addBox(0.022, 0.012, 0.014, drawerFrontX - 0.012, 0.215, dz + hz, matBrass, false);
    });
  }

  // Thick soft-blush pink cushioned window seat pad
  const cushionGeo = track(new THREE.BoxGeometry(benchDepth - 0.04, cushionH, windowW - 0.04));
  const cushionMesh = new THREE.Mesh(cushionGeo, matCushion);
  cushionMesh.position.set(benchCenterX - 0.01, benchTopY + cushionH / 2, windowCenterZ);
  cushionMesh.castShadow = true;
  cushionMesh.receiveShadow = true;
  group.add(cushionMesh);

  // Subtle front stitched dusty-rose welt seam along cushion edge
  const seam = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, 0.012, windowW - 0.06)),
    matCushionPiping
  );
  seam.position.set(benchFrontX + 0.012, seatTopY - 0.014, windowCenterZ);
  group.add(seam);

  // ------------------------------------------------------------------
  // 4. COZY READING NOOK STYLING (Pillows, Book, Tiny Plant)
  // ------------------------------------------------------------------
  const makePillow = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material
  ) => {
    const shape = new THREE.Shape();
    const hw = w / 2;
    const hh = h / 2;
    const r = Math.min(w, h) * 0.22;
    shape.moveTo(-hw + r, -hh);
    shape.lineTo(hw - r, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    shape.lineTo(hw, hh - r);
    shape.quadraticCurveTo(hw, hh, hw - r, hh);
    shape.lineTo(-hw + r, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    shape.lineTo(-hw, -hh + r);
    shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

    const geo = track(
      new THREE.ExtrudeGeometry(shape, {
        depth: d * 0.55,
        bevelEnabled: true,
        bevelThickness: d * 0.35,
        bevelSize: Math.min(w, h) * 0.09,
        bevelSegments: 4,
      })
    );
    geo.center();
    const p = new THREE.Mesh(geo, mat);
    p.position.set(x, y, z);
    p.rotation.set(rx, ry, rz);
    p.castShadow = true;
    p.receiveShadow = true;
    group.add(p);
  };

  // Back-corner plush throw pillows (blush pink + sage green) & front-corner warm beige pillow
  makePillow(benchCenterX - 0.08, seatTopY + 0.165, winMinZ + 0.26, 0.22, -0.34, 0.18, 0.32, 0.3, 0.11, matPillowBlush);
  makePillow(benchCenterX - 0.18, seatTopY + 0.145, winMinZ + 0.48, 0.18, -0.68, 0.14, 0.27, 0.26, 0.1, matPillowSage);
  makePillow(benchCenterX - 0.04, seatTopY + 0.155, winMaxZ - 0.26, -0.22, 0.44, 0.18, 0.3, 0.29, 0.11, matPillowBeige);

  // Soft woven dusty-blush knit lap throw resting neatly beside the corner pillows (nudgeable & drapeable)
  const throwTex = track(createLinenTexture('#E6A9B9', '#C07C90', maxAnisotropy));
  const matLapThrow = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: throwTex,
      bumpMap: throwTex,
      bumpScale: 0.008,
      roughness: 0.91,
      metalness: 0.0,
      sheen: 0.78,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color(0xffeaf0),
      side: THREE.DoubleSide,
    })
  );
  const matThrowFringe = track(
    new THREE.MeshStandardMaterial({
      color: 0xf9e5ea,
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const lapThrowGroup = new THREE.Group();
  lapThrowGroup.name = 'PinkLapThrow';

  // High-detail sculpted knit cloth grid (24 x 18) that smoothly unfolds from a cozy folded bundle
  // into a weighted blanket draped across Geetha's crossed thighs & around the white cat's flanks.
  const THROW_SEG_X = 24;
  const THROW_SEG_Z = 18;
  const throwGeo = track(new THREE.PlaneGeometry(1, 1, THROW_SEG_X, THROW_SEG_Z));
  throwGeo.rotateX(-Math.PI / 2); // now lies in XZ: u -> x [-0.5, 0.5], v -> z [-0.5, 0.5]
  const throwMesh = new THREE.Mesh(throwGeo, matLapThrow);
  throwMesh.castShadow = true;
  throwMesh.receiveShadow = true;
  lapThrowGroup.add(throwMesh);

  // Subtle thick folded lower pad (only visible while neatly folded beside the pillows)
  const throwFoldUnder = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.038, 0.26, 4, 2, 4)),
    matLapThrow
  );
  throwFoldUnder.position.set(0, -0.008, 0);
  throwFoldUnder.castShadow = true;
  throwFoldUnder.receiveShadow = true;
  lapThrowGroup.add(throwFoldUnder);

  // Top folded pleat seam (only visible while neatly folded)
  const throwFoldSeam = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.315, 0.016, 0.048)),
    matLapThrow
  );
  throwFoldSeam.position.set(0, 0.022, 0.012);
  lapThrowGroup.add(throwFoldSeam);

  // Individual cream knit tassels anchored along both outer edges (follow live cloth hem!)
  const TASSEL_COUNT = 12;
  const tasselGeo = track(new THREE.CapsuleGeometry(0.0055, 0.022, 4, 6));
  const frontTassels: THREE.Mesh[] = [];
  const backTassels: THREE.Mesh[] = [];
  for (let i = 0; i < TASSEL_COUNT; i++) {
    const tf = new THREE.Mesh(tasselGeo, matThrowFringe);
    tf.rotation.x = Math.PI / 2;
    lapThrowGroup.add(tf);
    frontTassels.push(tf);
    const tb = new THREE.Mesh(tasselGeo, matThrowFringe);
    tb.rotation.x = Math.PI / 2;
    lapThrowGroup.add(tb);
    backTassels.push(tb);
  }

  let lastThrowCoverKey = -1;
  const sampleThrowVertex = (
    nx: number, // -1 .. +1 across knee-to-knee width
    nz: number, // -1 .. +1 (-1 = front/knees/cat-head side, +1 = back/waist/cat-back side)
    coverMix: number,
    breezeFlutter: number,
    elapsed: number,
    originY: number
  ): { x: number; y: number; z: number } => {
    // 1. Folded bundle shape (resting snugly on the couch cushion beside pillows)
    const fx = nx * 0.165;
    const fz = nz * 0.135;
    const foldEdge = Math.max(Math.abs(nx), Math.abs(nz));
    const fy =
      0.026 * (1 - Math.pow(foldEdge, 4)) +
      0.004 * Math.sin(nx * 3.1 + 0.5) -
      0.012 * Math.pow(foldEdge, 5);

    // 2. Draped cross-legged cozy wrap shape (cleanly covers both crossed knees & front shin, hugs cat back/flanks)
    // Width tapers gently toward waist (+nz) and flares generously across knees (-nz)
    const widthSpread = 0.64 + (1 - nz) * 0.045;
    const dx = nx * widthSpread;
    const dz = nz * 0.39;

    // Flat draped crown spanning BOTH crossed knees before cascading softly down onto the cushion
    const kneeSlope = Math.pow(Math.max(0, Math.abs(nx) - 0.34) / 0.66, 1.75) * 0.19;
    // Stay smoothly above the front horizontal shin, then waterfall gracefully down past the hem onto the cushion
    const frontDrop = Math.pow(Math.max(0, -nz - 0.50) / 0.50, 1.45) * 0.265;
    const backDrop = Math.pow(Math.max(0, nz - 0.42) / 0.58, 1.45) * 0.085;

    // Snug raised cocoon contour warming the curled white cat's back & sides (center slightly behind head)
    const catBackDist = Math.hypot((nx - 0.06) / 0.38, (nz - 0.18) / 0.42);
    const catBackDome = Math.exp(-catBackDist * catBackDist * 1.35) * 0.135;

    // Curved front neckline/collar recess right under the outward-facing cat's chin & front paws
    // so the cat's entire head, ears, blinking eyes, pink nose & front paws stay clearly visible ABOVE the throw!
    const headWellDist = Math.hypot((nx + 0.02) / 0.30, (nz + 0.22) / 0.32);
    const headOpeningDip = Math.exp(-headWellDist * headWellDist * 1.85) * 0.165;

    // Natural weighted knit pleats radiating organically over both knees & cat flanks
    const pleat =
      Math.sin(nx * 8.2 + nz * 1.7) * 0.013 * (0.35 + Math.abs(nx) * 0.65) +
      Math.cos(nx * 13.5 - nz * 2.4) * 0.005 * Math.pow(Math.abs(nz), 1.1);

    // Subtle synchronized breathing rise (mostly centered on cat/lap dome)
    const breath = Math.sin(elapsed * 1.55) * 0.005 * Math.exp(-(nx * nx + nz * nz) * 1.8);

    // Very subtle open-window breeze ripple strictly on loose outer draped edges (never lifts away!)
    const outerEdgeWeight = Math.pow(Math.max(Math.abs(nx), Math.abs(nz)), 2.6);
    const breezeWave =
      breezeFlutter > 0.008
        ? (Math.sin(elapsed * 2.35 + nx * 3.4 + nz * 1.9) * 0.011 +
            Math.cos(elapsed * 3.6 - nx * 2.2) * 0.004) *
          breezeFlutter *
          outerEdgeWeight
        : 0;

    // Guarantee cloth never clips below the window couch cushion surface (seatTopY = 0.445)
    const rawDy =
      0.024 + catBackDome - headOpeningDip - kneeSlope - frontDrop - backDrop + pleat + breath + breezeWave;
    const minLocalY = seatTopY + 0.012 - originY;
    const dy = Math.max(minLocalY, rawDy);

    // Subtle horizontal breeze sway only on the loose hanging bottom edge
    const swayZ =
      breezeFlutter > 0.008
        ? Math.sin(elapsed * 1.85 + nx * 2.6) * 0.009 * breezeFlutter * outerEdgeWeight
        : 0;

    const c = Math.max(0, Math.min(1, coverMix));
    const smoothC = c * c * (3 - 2 * c);
    return {
      x: fx + (dx - fx) * smoothC,
      y: fy + (dy - fy) * smoothC,
      z: fz + (dz + swayZ - fz) * smoothC,
    };
  };

  const applyClothVertices = (
    coverMix: number,
    breezeFlutter: number,
    elapsed: number,
    originY: number
  ) => {
    const posAttr = throwGeo.attributes.position as THREE.BufferAttribute;
    const cols = THROW_SEG_X + 1;
    for (let iz = 0; iz <= THROW_SEG_Z; iz++) {
      const nz = (iz / THROW_SEG_Z) * 2 - 1;
      for (let ix = 0; ix <= THROW_SEG_X; ix++) {
        const nx = (ix / THROW_SEG_X) * 2 - 1;
        const idx = iz * cols + ix;
        const v = sampleThrowVertex(nx, nz, coverMix, breezeFlutter, elapsed, originY);
        posAttr.setXYZ(idx, v.x, v.y, v.z);
      }
    }
    posAttr.needsUpdate = true;
    throwGeo.computeVertexNormals();

    // Seat delicate knit tassels right along the live front & back cloth edges
    for (let i = 0; i < TASSEL_COUNT; i++) {
      const nx = -0.92 + (i / (TASSEL_COUNT - 1)) * 1.84;
      const vf = sampleThrowVertex(nx, -1, coverMix, breezeFlutter, elapsed, originY);
      frontTassels[i].position.set(vf.x, vf.y - 0.004, vf.z - 0.016);
      frontTassels[i].rotation.x = Math.PI / 2 + coverMix * 0.42;
      const vb = sampleThrowVertex(nx, 1, coverMix, breezeFlutter, elapsed, originY);
      backTassels[i].position.set(vb.x, vb.y - 0.004, vb.z + 0.016);
      backTassels[i].rotation.x = Math.PI / 2 - coverMix * 0.25;
    }
  };

  lapThrowGroup.position.set(1.94, seatTopY + 0.028, 0.80);
  lapThrowGroup.rotation.y = 0.24;
  applyClothVertices(0, 0, 0, seatTopY + 0.028);
  group.add(lapThrowGroup);

  const setLapThrowPose = (
    pos: { x: number; y: number; z: number },
    yaw: number,
    coverMix: number,
    breezeFlutter: number,
    elapsed: number
  ) => {
    const c = Math.max(0, Math.min(1, coverMix));
    lapThrowGroup.position.set(pos.x, pos.y, pos.z);
    lapThrowGroup.rotation.set(0, yaw, 0);
    lapThrowGroup.scale.setScalar(1);
    const foldVis = c < 0.35;
    throwFoldUnder.visible = foldVis;
    throwFoldSeam.visible = c < 0.42;
    if (foldVis) {
      const fAlpha = 1 - c / 0.35;
      throwFoldUnder.scale.set(1 + c * 0.4, Math.max(0.2, fAlpha), 1 + c * 0.3);
    }

    // Recompute draped knit mesh cleanly when unfolding, breathing, or responding to breeze
    const coverKey = Math.round(c * 200);
    if (coverKey !== lastThrowCoverKey || c > 0.02 || breezeFlutter > 0.01) {
      lastThrowCoverKey = coverKey;
      applyClothVertices(c, breezeFlutter, elapsed, pos.y);
    }
  };

  // Carefully placed reading book on the window seat cushion
  const seatBook = new THREE.Group();
  seatBook.position.set(benchCenterX - 0.22, seatTopY + 0.015, -0.36);
  seatBook.rotation.y = 0.28;
  const cover = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.026, 0.17)), bookMats[4]);
  cover.castShadow = true;
  seatBook.add(cover);
  const pages = new THREE.Mesh(track(new THREE.BoxGeometry(0.206, 0.02, 0.156)), matPage);
  pages.position.x = 0.006;
  seatBook.add(pages);
  group.add(seatBook);

  // Tiny trailing sage plant resting on the left lower-shelf counter overhang
  const miniPot = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.068, 0.052, 0.1, 14)),
    track(new THREE.MeshStandardMaterial({ color: 0xf7efe5, roughness: 0.45 }))
  );
  miniPot.position.set(frontX + 0.12, 0.894, winMinZ - 0.16);
  miniPot.castShadow = true;
  group.add(miniPot);
  const leafMat = track(new THREE.MeshStandardMaterial({ color: 0x6f9468, roughness: 0.65 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(track(new THREE.SphereGeometry(0.044, 8, 6)), leafMat);
    leaf.scale.set(0.75, 1.35, 0.35);
    leaf.position.set(
      miniPot.position.x + Math.cos(a) * 0.05,
      miniPot.position.y + 0.075,
      miniPot.position.z + Math.sin(a) * 0.05
    );
    leaf.rotation.set(0.55, -a, 0.4);
    group.add(leaf);
  }

  // ------------------------------------------------------------------
  // 5. DUAL BRASS & MILK-GLASS GLOBE READING SCONCES (Matches Reference Photo!)
  // ------------------------------------------------------------------
  const matGlobe = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff8ec,
      emissive: new THREE.Color(0xffca7a),
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.04,
    })
  );
  const sconceLights: THREE.PointLight[] = [];
  [winMinZ + 0.055, winMaxZ - 0.055].forEach((sz, idx) => {
    const sg = new THREE.Group();
    const dir = idx === 0 ? 1 : -1;
    sg.position.set(frontX + 0.06, 1.88, sz);

    // Brass backplate mounted on inner bookcase cheek
    const plate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 16)), matBrass);
    plate.rotation.x = Math.PI / 2;
    sg.add(plate);

    // Curved brass arm curving slightly toward window center
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.014, 0.14)), matBrass);
    arm.position.set(-0.04, 0, dir * 0.06);
    sg.add(arm);

    const drop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8)), matBrass);
    drop.position.set(-0.04, -0.025, dir * 0.11);
    sg.add(drop);

    // Milk-glass globe bulb
    const globe = new THREE.Mesh(track(new THREE.SphereGeometry(0.072, 16, 14)), matGlobe);
    globe.position.set(-0.04, -0.095, dir * 0.11);
    sg.add(globe);

    const pLight = new THREE.PointLight(0xffcf88, 1.05, 4.4, 1.48);
    pLight.position.set(0.14, -0.06, dir * 0.24);
    sg.add(pLight);
    sconceLights.push(pLight);

    group.add(sg);
  });

  // ------------------------------------------------------------------
  // 6. FEATURED INTERACTIVE BOOK & FALLING BLUSH BOOKMARK (Right Tower)
  // ------------------------------------------------------------------
  const featuredBookBaseX = frontX + 0.11; // proud & readable on right tower shelf beside window
  const featuredBookShelfY = 1.328; // top surface of shelf level 1.31
  const featuredBookZ = winMaxZ + 0.21; // clear of vertical side stile inside open bay

  const matFeaturedCover = track(
    new THREE.MeshStandardMaterial({
      color: 0xb76e79, // dusty rose hardcover matching Gigi palette
      roughness: 0.6,
      metalness: 0.04,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matBookmarkRibbon = track(
    new THREE.MeshStandardMaterial({
      color: 0xf3dde0, // soft blush cream satin ribbon
      roughness: 0.45,
      metalness: 0.06,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matBookmarkStripe = track(
    new THREE.MeshStandardMaterial({
      color: 0xb76e79,
      roughness: 0.42,
      side: THREE.DoubleSide,
    })
  );

  const featuredBookGroup = new THREE.Group();
  featuredBookGroup.position.set(featuredBookBaseX, featuredBookShelfY, featuredBookZ);

  const fbBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.32, 0.056)), matFeaturedCover);
  fbBody.position.y = 0.16;
  fbBody.castShadow = true;
  fbBody.receiveShadow = true;
  featuredBookGroup.add(fbBody);

  // Cream page edges protruding slightly along inner edge
  const fbPages = new THREE.Mesh(track(new THREE.BoxGeometry(0.228, 0.302, 0.042)), matPage);
  fbPages.position.set(0.008, 0.16, 0);
  featuredBookGroup.add(fbPages);

  // Delicate brass spine accent bands
  [-0.08, 0.09].forEach((by) => {
    const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.012, 0.058)), matBrass);
    band.position.set(-0.121, 0.16 + by, 0);
    featuredBookGroup.add(band);
  });

  // Dedicated hitbox for clicking/hovering the featured shelf book
  const shelfBookHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.38, 0.18)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  shelfBookHitbox.position.set(-0.04, 0.16, 0);
  shelfBookHitbox.userData.interactiveId = 'shelf-book';
  featuredBookGroup.add(shelfBookHitbox);
  group.add(featuredBookGroup);

  // Blush-and-gold tassel bookmark that slips out & flutters cleanly onto the open cream window seat
  const bookmarkStartPos = {
    x: featuredBookBaseX - 0.155,
    y: featuredBookShelfY + 0.12,
    z: featuredBookZ,
  };
  const bookmarkRestPos = {
    x: benchFrontX + 0.34, // open unobstructed cream cushion area
    y: seatTopY + 0.006, // rests flush on top of cushion with zero sinking
    z: winMaxZ - 0.62,
  };
  let bookmarkState: FallingBookmarkState = createInitialFallingBookmarkState(
    bookmarkStartPos,
    bookmarkRestPos
  );

  const bookmarkGroup = new THREE.Group();
  const bmStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.005, 0.22, 0.056)),
    matBookmarkRibbon
  );
  bmStrip.castShadow = true;
  bookmarkGroup.add(bmStrip);

  const bmBorder = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.007, 0.18, 0.018)),
    matBookmarkStripe
  );
  bmBorder.position.set(0, 0.005, 0);
  bookmarkGroup.add(bmBorder);

  const bmTassel = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.014, 0.048, 8)),
    matBrass
  );
  bmTassel.position.set(0, -0.128, 0);
  bmTassel.rotation.x = Math.PI;
  bookmarkGroup.add(bmTassel);

  const bookmarkHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.18, 0.28, 0.18)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  bookmarkHitbox.userData.interactiveId = 'falling-bookmark';
  bookmarkGroup.add(bookmarkHitbox);

  bookmarkGroup.position.set(bookmarkStartPos.x, bookmarkStartPos.y, bookmarkStartPos.z);
  group.add(bookmarkGroup);

  const applyBookmarkTransform = () => {
    featuredBookGroup.position.x = featuredBookBaseX - bookmarkState.bookPullMix * 0.14;
    bookmarkGroup.position.set(bookmarkState.pos.x, bookmarkState.pos.y, bookmarkState.pos.z);
    bookmarkGroup.rotation.set(bookmarkState.rot.x, bookmarkState.rot.y, bookmarkState.rot.z);
  };
  applyBookmarkTransform();

  const setHoveredBook = (hovered: boolean) => {
    matFeaturedCover.emissive.setHex(hovered ? 0xe8bfc5 : 0x000000);
    matFeaturedCover.emissiveIntensity = hovered ? 0.34 : 0;
  };

  const setHoveredBookmark = (hovered: boolean) => {
    matBookmarkRibbon.emissive.setHex(hovered ? 0xe8bfc5 : 0x000000);
    matBookmarkRibbon.emissiveIntensity = hovered ? 0.45 : 0;
  };

  const interactBook = (): boolean => {
    const res = triggerBookmarkBookInteraction(bookmarkState);
    bookmarkState = res.state;
    applyBookmarkTransform();
    return res.didDrop;
  };

  const pickupBookmark = (): boolean => {
    const res = pickupFallingBookmark(bookmarkState);
    bookmarkState = res.state;
    applyBookmarkTransform();
    return res.didReturn;
  };

  const update = (dt: number, breezeStrength: number, reducedMotion: boolean) => {
    bookmarkState = stepFallingBookmark(bookmarkState, dt, breezeStrength, reducedMotion);
    applyBookmarkTransform();
  };

  // Ensure library sits flush inside exact room boundaries (slightly inset from window glass x=2.505)
  void windowTopY;

  const applyLightingWeights = (weights: LightingWeights) => {
    const lampOnFactor = blendLightingScalar(0.0, 0.72, 1.0, weights);
    matGlobe.emissiveIntensity = lampOnFactor * 1.45;
    sconceLights.forEach((l) => {
      l.intensity = lampOnFactor * 1.3;
    });
  };

  return {
    group,
    applyLightingWeights,
    update,
    hitboxes: [shelfBookHitbox, bookmarkHitbox],
    setHoveredBook,
    setHoveredBookmark,
    interactBook,
    pickupBookmark,
    getBookmarkState: () => ({
      phase: bookmarkState.phase,
      fallCount: bookmarkState.fallCount,
    }),
    setLapThrowPose,
    seatTopY,
    frontX,
  };
}
