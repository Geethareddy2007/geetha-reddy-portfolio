import * as THREE from 'three';
import {
  MUSIC_CORNER_SUBTITLE,
  MUSIC_CORNER_TITLE,
} from '../../data/musicCorner';

export interface MusicCornerBundle {
  group: THREE.Group;
  hitbox: THREE.Mesh;
  focusPos: THREE.Vector3;
  lookAt: THREE.Vector3;
  setHovered: (hovered: boolean) => void;
  update: (dt: number, reducedMotion: boolean) => void;
}

interface BuildMusicCornerParams {
  backWallInnerZ: number;
  shiftX?: number;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
  track: <T extends { dispose: () => void }>(res: T) => T;
}

/**
 * Generates a realistic translucent blush-pink vinyl/CD disc texture inspired by
 * the user's attached reference turntable photograph, with concentric micro-grooves,
 * crisp iridescent specular bands that catch motion as it spins, and an ivory center label.
 */
function createPinkVinylDiscTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base blush-pink translucent vinyl tone
  const baseGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.49);
  baseGrad.addColorStop(0, '#FFFDF9');
  baseGrad.addColorStop(0.26, '#F7DDE1');
  baseGrad.addColorStop(0.32, '#EFC2CA');
  baseGrad.addColorStop(0.62, '#F4CCD3');
  baseGrad.addColorStop(0.88, '#E6AEB8');
  baseGrad.addColorStop(1, '#D896A3');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle iridescent rainbow/pearlescent reflection wedges so rotation reads gracefully
  for (let i = 0; i < 6; i++) {
    const startA = (i * Math.PI) / 3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(startA);
    const sheen = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
    if (i % 2 === 0) {
      sheen.addColorStop(0, 'rgba(255,253,249,0)');
      sheen.addColorStop(0.45, 'rgba(255,253,249,0.28)');
      sheen.addColorStop(0.55, 'rgba(212,232,208,0.18)');
      sheen.addColorStop(1, 'rgba(255,253,249,0)');
    } else {
      sheen.addColorStop(0, 'rgba(183,110,121,0)');
      sheen.addColorStop(0.5, 'rgba(183,110,121,0.18)');
      sheen.addColorStop(1, 'rgba(183,110,121,0)');
    }
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, size * 0.49, -0.34, 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Concentric vinyl/CD micro-grooves
  for (let r = 92; r < 248; r += 3) {
    ctx.strokeStyle =
      r % 6 === 0 ? 'rgba(255,253,249,0.24)' : 'rgba(145,86,98,0.14)';
    ctx.lineWidth = r % 9 === 0 ? 1.4 : 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Translucent inner run-out ring just outside the label
  ctx.strokeStyle = 'rgba(255,253,249,0.52)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();

  // Ivory & blush minimalist center label with crisp typography
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(183,110,121,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 67, 0, Math.PI * 2);
  ctx.stroke();

  // Minimalist beamed eighth-note motif fitting the existing vinyl palette
  ctx.save();
  ctx.fillStyle = '#49372D';
  ctx.strokeStyle = '#49372D';
  // Note heads
  ctx.beginPath();
  ctx.ellipse(cx - 7.5, cy - 26, 4.2, 3.0, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + 6.5, cy - 29, 4.2, 3.0, -0.35, 0, Math.PI * 2);
  ctx.fill();
  // Stems
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 4.0, cy - 27);
  ctx.lineTo(cx - 4.0, cy - 41);
  ctx.moveTo(cx + 10.0, cy - 30);
  ctx.lineTo(cx + 10.0, cy - 44);
  ctx.stroke();
  // Connecting double beam
  ctx.beginPath();
  ctx.moveTo(cx - 4.0, cy - 41);
  ctx.lineTo(cx + 10.0, cy - 44);
  ctx.lineWidth = 3.0;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 4.0, cy - 36.5);
  ctx.lineTo(cx + 10.0, cy - 39.5);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#B76E79';
  ctx.font = '600 9px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOUNDTRACK', cx, cy + 34);

  // Small directional groove marker so rotation stays visibly clear at all speeds
  ctx.fillStyle = '#E8BFC5';
  ctx.beginPath();
  ctx.arc(cx + 38, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#344E41';
  ctx.beginPath();
  ctx.arc(cx - 38, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#49372D';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSoundtrackCardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const cw = 512;
  const ch = 128;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F7EFE5';
  ctx.fillRect(0, 0, cw, ch);
  ctx.strokeStyle = 'rgba(183,110,121,0.36)';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, cw - 12, ch - 12);

  ctx.fillStyle = '#49372D';
  ctx.font = '700 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(MUSIC_CORNER_TITLE, cw / 2, 34);

  ctx.fillStyle = '#795548';
  ctx.font = '600 22px "Caveat", Georgia, serif';
  ctx.fillText(MUSIC_CORNER_SUBTITLE, cw / 2, 68);

  ctx.fillStyle = '#B76E79';
  ctx.font = '600 13px "Inter", sans-serif';
  ctx.fillText('Taylor Swift  •  BTS  •  The Weeknd  •  Hindi', cw / 2, 100);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function buildMusicCorner({
  backWallInnerZ,
  shiftX = 0,
  maxAnisotropy,
  isSoftwareGl,
  track,
}: BuildMusicCornerParams): MusicCornerBundle {
  // Centered symmetrically on the clean left-center back wall beside the Vision Board
  const group = new THREE.Group();
  const posX = -0.84 + shiftX;
  const posY = 2.90;
  const boxW = 0.96;
  const boxH = 1.06;
  const boxD = 0.088;
  const frameT = 0.04;
  group.position.set(posX, posY, backWallInnerZ + boxD / 2 + 0.002);

  const matEspressoWood = track(
    new THREE.MeshStandardMaterial({
      color: 0x49372d,
      roughness: 0.48,
      metalness: 0.08,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matDeckWhite = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbf8f4,
      roughness: 0.34,
      metalness: 0.04,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matChrome = track(
    new THREE.MeshStandardMaterial({
      color: 0xd8d2cf,
      roughness: 0.18,
      metalness: 0.9,
    })
  );
  const matPlatterRing = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6e0dd,
      roughness: 0.32,
      metalness: 0.55,
    })
  );

  // Dark espresso-walnut outer shadow-box display frame (fixed firmly to wall)
  const backPanel = new THREE.Mesh(
    track(new THREE.BoxGeometry(boxW - 0.02, boxH - 0.02, 0.014)),
    matEspressoWood
  );
  backPanel.position.set(0, 0, -boxD / 2 + 0.007);
  group.add(backPanel);

  const topFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(boxW, frameT, boxD)),
    matEspressoWood
  );
  topFrame.position.set(0, boxH / 2 - frameT / 2, 0);
  topFrame.castShadow = true;
  group.add(topFrame);

  const botFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(boxW, frameT, boxD)),
    matEspressoWood
  );
  botFrame.position.set(0, -boxH / 2 + frameT / 2, 0);
  botFrame.castShadow = true;
  group.add(botFrame);

  [-1, 1].forEach((side) => {
    const sideBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(frameT, boxH - frameT * 2, boxD)),
      matEspressoWood
    );
    sideBar.position.set(side * (boxW / 2 - frameT / 2), 0, 0);
    sideBar.castShadow = true;
    group.add(sideBar);
  });

  // White modern turntable deck inside the walnut shadow box (inspired by uploaded reference)
  const deckGroup = new THREE.Group();
  deckGroup.position.set(0, 0.08, -boxD / 2 + 0.028);

  const deckW = boxW - frameT * 2 - 0.04;
  const deckH = 0.66;
  const deckPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(deckW, deckH, 0.028)),
    matDeckWhite
  );
  deckGroup.add(deckPlate);

  // Subtle recessed metallic nameplate plaque on bottom-center of white deck
  const plaque = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.11, 0.026, 0.006)),
    matChrome
  );
  plaque.position.set(0.02, -deckH * 0.38, 0.017);
  deckGroup.add(plaque);

  // Two tactile square-bezel rotary knobs in bottom-left corner (matching reference image)
  [
    [-deckW * 0.34, -deckH * 0.33, 0.028],
    [-deckW * 0.19, -deckH * 0.34, 0.024],
  ].forEach(([kx, ky, kr]) => {
    const bezel = new THREE.Mesh(
      track(new THREE.BoxGeometry(kr * 2.4, kr * 2.4, 0.009)),
      matPlatterRing
    );
    bezel.position.set(kx, ky, 0.017);
    deckGroup.add(bezel);

    const knob = new THREE.Mesh(
      track(new THREE.CylinderGeometry(kr, kr * 1.08, 0.02, 18)),
      matChrome
    );
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, ky, 0.026);
    deckGroup.add(knob);
  });

  // Brushed metallic platter cradle behind the pink vinyl/CD disc
  const discCenterX = -0.045;
  const discCenterY = 0.035;
  const platterOuter = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.282, 0.288, 0.014, 36)),
    matPlatterRing
  );
  platterOuter.rotation.x = Math.PI / 2;
  platterOuter.position.set(discCenterX, discCenterY, 0.018);
  deckGroup.add(platterOuter);

  // CONTINUOUSLY SPINNING TRANSLUCENT BLUSH-PINK DISC (ONLY this group rotates!)
  const discSpinner = new THREE.Group();
  discSpinner.position.set(discCenterX, discCenterY, 0.028);

  const discTex = track(createPinkVinylDiscTexture(maxAnisotropy));
  const matPinkDisc = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: discTex,
      roughness: 0.16,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      reflectivity: 0.9,
      emissive: new THREE.Color(0xe8bfc5),
      emissiveIntensity: 0.06,
    })
  );
  const discMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.268, 0.268, 0.008, 42)),
    matPinkDisc
  );
  discMesh.rotation.x = Math.PI / 2;
  discSpinner.add(discMesh);
  deckGroup.add(discSpinner);

  // Fixed mechanical chrome center spindle
  const spindle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.013, 0.016, 0.028, 16)),
    matChrome
  );
  spindle.rotation.x = Math.PI / 2;
  spindle.position.set(discCenterX, discCenterY, 0.036);
  deckGroup.add(spindle);

  // Sculpted S-shaped silver tonearm + gimbal pivot + counterweight + red-tipped cartridge
  const armBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.055, 0.062, 0.022, 20)),
    matChrome
  );
  armBase.rotation.x = Math.PI / 2;
  armBase.position.set(0.265, 0.215, 0.02);
  deckGroup.add(armBase);

  const counterweight = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 16)),
    matPlatterRing
  );
  counterweight.rotation.x = 0.2;
  counterweight.position.set(0.268, 0.275, 0.042);
  deckGroup.add(counterweight);

  const tonearmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.265, 0.22, 0.042),
    new THREE.Vector3(0.26, 0.09, 0.048),
    new THREE.Vector3(0.215, -0.02, 0.048),
    new THREE.Vector3(0.155, -0.095, 0.044),
  ]);
  const tonearmTube = new THREE.Mesh(
    track(new THREE.TubeGeometry(tonearmCurve, 20, 0.0085, 8, false)),
    matChrome
  );
  deckGroup.add(tonearmTube);

  const headshell = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.03, 0.064, 0.018)),
    matDeckWhite
  );
  headshell.position.set(0.145, -0.115, 0.043);
  headshell.rotation.z = -0.54;
  deckGroup.add(headshell);

  const stylusAccent = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, 0.02, 0.016)),
    track(new THREE.MeshStandardMaterial({ color: 0xb76e79, roughness: 0.35 }))
  );
  stylusAccent.position.set(0.132, -0.138, 0.036);
  stylusAccent.rotation.z = -0.54;
  deckGroup.add(stylusAccent);

  // Hinged metallic dust-cover clips along top rim (matching reference photo)
  [-0.22, 0.18].forEach((hx) => {
    const hinge = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.052, 0.034, 0.022)),
      matChrome
    );
    hinge.position.set(hx, deckH / 2 - 0.012, 0.02);
    deckGroup.add(hinge);
  });

  group.add(deckGroup);

  // Handwritten cream card tucked below the turntable inside the walnut frame
  const cardTex = track(createSoundtrackCardTexture(maxAnisotropy));
  const cardMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(boxW - frameT * 2 - 0.04, 0.175)),
    track(
      new THREE.MeshStandardMaterial({
        map: cardTex,
        roughness: 0.84,
        metalness: 0.01,
      })
    )
  );
  cardMesh.position.set(0, -0.355, -boxD / 2 + 0.026);
  group.add(cardMesh);

  // Transparent glass/acrylic front display cover catching soft highlights
  const glassCover = new THREE.Mesh(
    track(new THREE.PlaneGeometry(boxW - frameT * 2, boxH - frameT * 2)),
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0xfffdf9,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: isSoftwareGl ? 0.1 : 0.14,
        depthWrite: false,
      })
    )
  );
  glassCover.position.set(0, 0, boxD / 2 - 0.004);
  glassCover.renderOrder = 3;
  group.add(glassCover);

  // Invisible simplified hitbox covering the mounted music box
  const hitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(boxW + 0.04, boxH + 0.04, boxD + 0.06)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitbox.position.set(0, 0, 0.015);
  hitbox.userData.interactiveId = 'music-player';
  group.add(hitbox);

  const setHovered = (hovered: boolean) => {
    matEspressoWood.emissive.setHex(hovered ? 0xe8bfc5 : 0x000000);
    matEspressoWood.emissiveIntensity = hovered ? 0.22 : 0;
    matPinkDisc.emissiveIntensity = hovered ? 0.16 : 0.06;
    group.scale.setScalar(hovered ? 1.02 : 1.0);
  };

  const update = (dt: number, reducedMotion: boolean) => {
    if (reducedMotion) return;
    // Smooth, hypnotic slow vinyl/CD rotation inside the fixed display case
    discSpinner.rotation.z -= dt * 0.62;
  };

  return {
    group,
    hitbox,
    focusPos: new THREE.Vector3(posX - 0.08, posY, backWallInnerZ + 1.48),
    lookAt: new THREE.Vector3(posX, posY, backWallInnerZ + 0.04),
    setHovered,
    update,
  };
}
