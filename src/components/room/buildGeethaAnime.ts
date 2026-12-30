import * as THREE from 'three';

export interface GeethaAnimeHeadBundle {
  headGroup: THREE.Group;
  eyeMeshes: THREE.Mesh[];
  eyelidMeshes: THREE.Mesh[];
  closedLashMeshes: THREE.Mesh[];
  browMeshes: THREE.Mesh[];
  smile: THREE.Mesh;
  hairTresses: THREE.Mesh[];
  hairRibbonTails: THREE.Mesh[];
}

export interface GeethaAnimeOutfitMaterials {
  matSkin: THREE.MeshPhysicalMaterial;
  matHair: THREE.MeshPhysicalMaterial;
  matCreamKnit: THREE.MeshPhysicalMaterial;
  matCardiganBrown: THREE.MeshPhysicalMaterial;
  matSageTrim: THREE.MeshPhysicalMaterial;
  matBlushAccent: THREE.MeshPhysicalMaterial;
  matTrousers: THREE.MeshPhysicalMaterial;
  matGold: THREE.MeshStandardMaterial;
  matSneakerCream: THREE.MeshStandardMaterial;
  matSneakerSole: THREE.MeshStandardMaterial;
  matWalnutLeather: THREE.MeshStandardMaterial;
  matNail: THREE.MeshStandardMaterial;
}

type TrackFn = <T extends { dispose: () => void }>(res: T) => T;

/** Soft feathered radial blush texture so cheeks glow gently like anime art without hard edges. */
function createFeatheredBlushTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(232, 126, 134, 0.56)');
  grad.addColorStop(0.45, 'rgba(226, 134, 138, 0.28)');
  grad.addColorStop(1, 'rgba(226, 134, 138, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * High-resolution hand-painted anime iris texture tailored to Geetha's deep espresso almond eyes:
 * layered sclera shadow, rich dark-brown iris with warm chestnut/amber radial highlights,
 * crisp dark pupil, winged upper lash line, and signature dual glossy catchlights.
 */
function createAnimeEyeTexture(isLeftEye: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.53;
  const rx = size * 0.42;
  const ry = size * 0.37;

  // Clip to sculpted large expressive anime almond eye opening
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy + 5);
  ctx.bezierCurveTo(cx - rx * 0.66, cy - ry * 1.18, cx + rx * 0.66, cy - ry * 1.18, cx + rx, cy + 3);
  ctx.bezierCurveTo(cx + rx * 0.64, cy + ry * 0.98, cx - rx * 0.64, cy + ry * 0.98, cx - rx, cy + 5);
  ctx.closePath();
  ctx.clip();

  // Soft warm ivory sclera with gentle cool-lavender anime upper lid shadow
  const scleraGrad = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
  scleraGrad.addColorStop(0, '#c8c0d4');
  scleraGrad.addColorStop(0.26, '#f8f3f0');
  scleraGrad.addColorStop(1, '#eee5e2');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, size, size);

  // Large glossy oval anime iris matching Geetha's deep expressive dark eyes
  const irX = cx + (isLeftEye ? 3 : -3);
  const irY = cy + 2;
  const irRx = size * 0.27;
  const irRy = size * 0.32;

  // Crisp outer iris espresso ring
  ctx.fillStyle = '#180f14';
  ctx.beginPath();
  ctx.ellipse(irX, irY, irRx, irRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main iris velvet espresso -> warm chestnut-amber anime gradient
  const irisGrad = ctx.createLinearGradient(irX, irY - irRy, irX, irY + irRy);
  irisGrad.addColorStop(0.0, '#140c12');
  irisGrad.addColorStop(0.28, '#2b1a1c');
  irisGrad.addColorStop(0.64, '#704133');
  irisGrad.addColorStop(0.86, '#a86b4a');
  irisGrad.addColorStop(1.0, '#d89b6c');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.ellipse(irX, irY, irRx * 0.92, irRy * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();

  // Radial golden-amber anime iris shimmer streaks
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(irX, irY, irRx * 0.89, irRy * 0.89, 0, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(238, 178, 128, 0.32)' : 'rgba(24, 12, 16, 0.24)';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(irX + Math.cos(a) * irRx * 0.34, irY + Math.sin(a) * irRy * 0.34);
    ctx.lineTo(irX + Math.cos(a) * irRx * 0.88, irY + Math.sin(a) * irRy * 0.88);
    ctx.stroke();
  }
  ctx.restore();

  // Luminous lower warm amber crescent bounce light
  ctx.strokeStyle = 'rgba(255, 214, 164, 0.86)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(irX, irY + irRy * 0.14, irRx * 0.65, irRy * 0.56, 0, 0.16 * Math.PI, 0.84 * Math.PI);
  ctx.stroke();

  // Crisp deep pupil
  ctx.fillStyle = '#0f0910';
  ctx.beginPath();
  ctx.ellipse(irX, irY - 2, irRx * 0.43, irRy * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft upper iris cast shadow for dreamy anime depth
  ctx.fillStyle = 'rgba(22, 12, 26, 0.36)';
  ctx.beginPath();
  ctx.ellipse(irX, irY - irRy * 0.62, irRx * 1.1, irRy * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Primary bright glossy oval anime catchlight (upper left)
  ctx.fillStyle = '#fffefc';
  ctx.beginPath();
  ctx.ellipse(irX - irRx * 0.35, irY - irRy * 0.34, 17, 21, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Secondary sparkling lower-right dewdrop catchlight
  ctx.fillStyle = 'rgba(255, 249, 242, 0.96)';
  ctx.beginPath();
  ctx.arc(irX + irRx * 0.38, irY + irRy * 0.32, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Tiny upper micro-sparkle
  ctx.fillStyle = 'rgba(255, 244, 236, 0.88)';
  ctx.beginPath();
  ctx.arc(irX + irRx * 0.22, irY - irRy * 0.52, 5.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Delicate anime double-eyelid crease whisper line above upper lash
  ctx.strokeStyle = 'rgba(116, 68, 60, 0.42)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.62, cy - ry * 1.1);
  ctx.quadraticCurveTo(cx, cy - ry * 1.38, cx + rx * 0.62, cy - ry * 1.08);
  ctx.stroke();

  // Crisp thick winged dark anime upper eyelash arch
  ctx.strokeStyle = '#140c14';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const outerDir = isLeftEye ? -1 : 1;
  ctx.moveTo(cx - rx * (isLeftEye ? 1.08 : 0.96), cy + (isLeftEye ? -6 : 4));
  ctx.bezierCurveTo(
    cx - rx * 0.66,
    cy - ry * 1.18,
    cx + rx * 0.66,
    cy - ry * 1.18,
    cx + rx * (isLeftEye ? 0.96 : 1.08),
    cy + (isLeftEye ? 4 : -6)
  );
  ctx.stroke();

  // Subtle feminine outer wing flick
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(cx + outerDir * rx * 0.94, cy - 2);
  ctx.lineTo(cx + outerDir * rx * 1.14, cy - 18);
  ctx.stroke();

  // Soft lower lash whisper line
  ctx.strokeStyle = 'rgba(34, 20, 26, 0.44)';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.56, cy + ry * 0.86);
  ctx.quadraticCurveTo(cx, cy + ry * 0.99, cx + rx * 0.56, cy + ry * 0.86);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/** Silky dark-raven anime hair texture with subtle vertical strands and glossy lavender halo ring. */
function createAnimeHairTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#14101c');
  baseGrad.addColorStop(0.32, '#221a2d');
  baseGrad.addColorStop(0.56, '#17121f');
  baseGrad.addColorStop(1, '#100c16');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle glossy anime angel-ring specular sheen across mid-crown
  const halo = ctx.createLinearGradient(0, h * 0.24, 0, h * 0.44);
  halo.addColorStop(0, 'rgba(130, 112, 152, 0)');
  halo.addColorStop(0.45, 'rgba(162, 138, 178, 0.34)');
  halo.addColorStop(0.62, 'rgba(210, 182, 206, 0.22)');
  halo.addColorStop(1, 'rgba(130, 112, 152, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, h * 0.22, w, h * 0.24);

  // Fine vertical individual hair strand strokes
  let seed = 4207;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const x = rand() * w;
    const isLight = rand() > 0.65;
    ctx.strokeStyle = isLight
      ? `rgba(118, 96, 138, ${0.08 + rand() * 0.16})`
      : `rgba(8, 6, 12, ${0.18 + rand() * 0.2})`;
    ctx.lineWidth = 0.8 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rand() - 0.5) * 6, h * 0.35, x + (rand() - 0.5) * 6, h * 0.68, x, h);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/** Soft sculpted anime face geometry: full upper cheeks tapering gracefully to a soft V-heart chin. */
function buildAnimeHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.168, 36, 28);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Classic charming anime head proportions: fuller rounded upper cheeks, shorter graceful V-chin
    x *= 1.02;
    y *= 1.0;
    z *= 0.95;

    // Gentle heart-shaped chin taper starting just below cheekbones
    if (y < -0.01) {
      const t = Math.min(1, (-y - 0.01) / 0.16);
      const taper = 1 - Math.pow(t, 1.38) * 0.36;
      x *= taper;
      if (z < 0) {
        // Subtle delicate forward chin projection for pretty anime side profile
        z -= Math.sin(t * Math.PI * 0.85) * 0.016;
      }
      // Gentle jawline lift near sides so face never looks round/bulbous
      if (z < 0.025) {
        y += Math.abs(x) * t * 0.22;
      }
    }

    // Soft smooth forehead contour
    if (z < -0.08 && y > 0.02 && y < 0.12) {
      z *= 0.97;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds a smooth tapered hair strand following a 3D Catmull-Rom curve. */
function buildHairStrandMesh(
  points: THREE.Vector3[],
  baseRadius: number,
  tipRadius: number,
  flattenZ: number,
  material: THREE.Material,
  track: TrackFn
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const tubularSegs = 16;
  const radialSegs = 8;
  const geo = track(new THREE.TubeGeometry(curve, tubularSegs, baseRadius, radialSegs, false));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, center);
    // Smooth tapered anime lock: lush volume at root -> delicate pointed tip
    const rScale = THREE.MathUtils.lerp(1, tipRadius / baseRadius, Math.pow(t, 1.15));
    const bulb = Math.sin(t * Math.PI) * 0.22;
    const s = rScale + bulb;
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(center);
      v.x *= s;
      v.y *= s;
      v.z *= s * flattenZ;
      v.add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

/** Tileable dark espresso-chocolate chunky ribbed wool knit for the half-zip sweater. */
function createEspressoKnitTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#3B251E';
  ctx.fillRect(0, 0, size, size);

  // Soft vertical knit ribs with subtle highlight/shadow so sweater reads richly sculpted in all lighting
  const ribW = 8;
  for (let x = 0; x < size; x += ribW) {
    const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0, '#2B1914');
    grad.addColorStop(0.42, '#4A2F26');
    grad.addColorStop(0.75, '#3E2720');
    grad.addColorStop(1, '#261611');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribW, size);
  }
  // Tiny interlocked knit stitch chevrons
  for (let y = 0; y < size; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(116, 80, 64, 0.14)' : 'rgba(20, 10, 8, 0.16)';
    ctx.fillRect(0, y, size, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.4, 2.2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Tileable soft brushed warm oatmeal-ivory wool texture for the cozy fringe scarf. */
function createOatmealScarfTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#EDE3D3';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255, 251, 244, 0.42)' : 'rgba(198, 182, 160, 0.28)';
    ctx.fillRect(0, y, size, 2);
  }
  for (let i = 0; i < 420; i++) {
    const fx = (i * 67) % size;
    const fy = (i * 113) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(168, 148, 124, 0.2)' : 'rgba(255, 253, 248, 0.32)';
    ctx.fillRect(fx, fy, 4, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.4, 1.8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Tileable vintage washed grey-blue wide-leg denim with soft center fade and diagonal twill weave. */
function createVintageDenimTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6C7A86';
  ctx.fillRect(0, 0, size, size);

  // Subtle vintage washed vertical fade (lighter down center leg, richer slate-blue near seams)
  const washGrad = ctx.createLinearGradient(0, 0, size, 0);
  washGrad.addColorStop(0, 'rgba(54, 65, 76, 0.56)');
  washGrad.addColorStop(0.28, 'rgba(116, 128, 138, 0.28)');
  washGrad.addColorStop(0.5, 'rgba(168, 178, 186, 0.44)');
  washGrad.addColorStop(0.72, 'rgba(116, 128, 138, 0.28)');
  washGrad.addColorStop(1, 'rgba(54, 65, 76, 0.56)');
  ctx.fillStyle = washGrad;
  ctx.fillRect(0, 0, size, size);

  // Fine diagonal cotton twill lines
  for (let d = -size; d < size * 2; d += 5) {
    ctx.strokeStyle = d % 10 === 0 ? 'rgba(218, 224, 230, 0.14)' : 'rgba(42, 50, 58, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + size, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.4, 2.2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Glossy warm amber-and-espresso mottled tortoiseshell acetate texture for the claw clip. */
function createTortoiseShellTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2B170D';
  ctx.fillRect(0, 0, size, size);

  const spots = [
    [22, 28, 20, '#9A5B2A'],
    [68, 18, 18, '#B87439'],
    [104, 46, 22, '#7D441D'],
    [44, 68, 24, '#C88542'],
    [92, 92, 18, '#9A5B2A'],
    [18, 102, 16, '#844920'],
    [66, 110, 20, '#5E3215'],
    [114, 18, 14, '#D0904B'],
  ] as const;
  for (const [x, y, r, color] of spots) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(43, 23, 13, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Glossy sheer rosy-nude almond French manicure texture with milky blush-ivory tips
 * and fine metallic gold smile-line borders (matched directly to reference nail art).
 */
function createAlmondFrenchNailTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 128;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Sheer rosy-nude glossy gel base
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#EEDFD8');
  base.addColorStop(0.32, '#DFB6AE');
  base.addColorStop(0.76, '#D6A49B');
  base.addColorStop(1, '#CA938A');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Soft milky blush-ivory curved French almond tip along the outer top edge (UV y=0..0.44)
  ctx.fillStyle = '#F2E5DD';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h * 0.44);
  ctx.quadraticCurveTo(w * 0.5, h * 0.16, 0, h * 0.44);
  ctx.closePath();
  ctx.fill();

  // Crisp metallic gold French smile-line border
  const goldGrad = ctx.createLinearGradient(0, 0, w, h * 0.45);
  goldGrad.addColorStop(0, '#B98C35');
  goldGrad.addColorStop(0.35, '#F8E39A');
  goldGrad.addColorStop(0.65, '#CFA045');
  goldGrad.addColorStop(1, '#F5DC8E');
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, h * 0.44);
  ctx.quadraticCurveTo(w * 0.5, h * 0.16, w + 4, h * 0.44);
  ctx.stroke();

  // Subtle glossy white studio gel highlight streak along left arch
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(w * 0.25, h * 0.14);
  ctx.quadraticCurveTo(w * 0.18, h * 0.48, w * 0.28, h * 0.8);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/** Creates the coordinated designer material palette matching Geetha's reference outfit & nails. */
export function createGeethaAnimeMaterials({
  maxAnisotropy,
  ribbedBumpTex,
  fabricBumpTex,
  track,
}: {
  maxAnisotropy: number;
  ribbedBumpTex: THREE.CanvasTexture;
  fabricBumpTex: THREE.CanvasTexture;
  track: TrackFn;
}): GeethaAnimeOutfitMaterials {
  const hairTex = track(createAnimeHairTexture(maxAnisotropy));
  const espressoKnitTex = track(createEspressoKnitTexture(maxAnisotropy));
  const oatmealScarfTex = track(createOatmealScarfTexture(maxAnisotropy));
  const vintageDenimTex = track(createVintageDenimTexture(maxAnisotropy));
  const tortoiseTex = track(createTortoiseShellTexture(maxAnisotropy));
  const nailTex = track(createAlmondFrenchNailTexture(maxAnisotropy));

  // Warm golden-olive South Asian skin matching Geetha's passport photo with soft anime satin finish
  const matSkin = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd09879,
      roughness: 0.72,
      metalness: 0.0,
      sheen: 0.36,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xf6c4aa),
      emissive: new THREE.Color(0x28120c),
      emissiveIntensity: 0.14,
    })
  );

  // Silky raven-black anime hair with glossy lavender-rose angel-ring sheen
  const matHair = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: hairTex,
      roughness: 0.36,
      metalness: 0.08,
      sheen: 0.82,
      sheenRoughness: 0.3,
      sheenColor: new THREE.Color(0x886ea8),
      emissive: new THREE.Color(0x161022),
      emissiveIntensity: 0.2,
    })
  );

  // Cozy warm oatmeal-cream brushed wool scarf
  const matCreamKnit = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: oatmealScarfTex,
      bumpMap: ribbedBumpTex,
      bumpScale: 0.011,
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.65,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color(0xfffaf0),
      side: THREE.DoubleSide,
    })
  );

  // Hero dark espresso-chocolate chunky ribbed half-zip knit sweater (body, collar, sleeves & cuffs)
  const matCardiganBrown = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: espressoKnitTex,
      bumpMap: ribbedBumpTex,
      bumpScale: 0.014,
      roughness: 0.86,
      metalness: 0.01,
      sheen: 0.44,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0x8e6454),
      side: THREE.DoubleSide,
    })
  );

  // Brushed silver metal hardware for half-zipper track, zipper pull, and denim button
  const matSageTrim = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdce0e6,
      roughness: 0.2,
      metalness: 0.92,
      clearcoat: 0.3,
    })
  );

  // Glossy warm mottled tortoiseshell acetate for the claw clip
  const matBlushAccent = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tortoiseTex,
      roughness: 0.18,
      metalness: 0.06,
      clearcoat: 0.95,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide,
    })
  );

  // Vintage washed slate grey-blue wide-leg denim jeans
  const matTrousers = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: vintageDenimTex,
      bumpMap: fabricBumpTex,
      bumpScale: 0.01,
      roughness: 0.86,
      metalness: 0.01,
      sheen: 0.28,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color(0xbac4cd),
    })
  );

  // Polished warm yellow-gold for chunky hoop earrings, 3D nail bows, dainty rings & bangle
  const matGold = track(
    new THREE.MeshStandardMaterial({
      color: 0xefd07e,
      roughness: 0.18,
      metalness: 0.94,
    })
  );

  // Crisp soft white cotton tee peek & plush ivory shearling boot collar lining
  const matSneakerCream = track(
    new THREE.MeshStandardMaterial({
      color: 0xf7f2ea,
      roughness: 0.84,
      metalness: 0.0,
    })
  );

  // Rich chestnut-brown platform sole for shearling mini boots
  const matSneakerSole = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c3823,
      roughness: 0.78,
      metalness: 0.02,
    })
  );

  // Warm velvety chestnut-tan suede upper for mini platform shearling boots
  const matWalnutLeather = track(
    new THREE.MeshStandardMaterial({
      color: 0x7c4e33,
      bumpMap: fabricBumpTex,
      bumpScale: 0.008,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  // Glossy almond sheer-nude + milky ivory French tip + fine gold smile-line nails
  const matNail = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: nailTex,
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    })
  );

  return {
    matSkin,
    matHair,
    matCreamKnit,
    matCardiganBrown,
    matSageTrim,
    matBlushAccent,
    matTrousers,
    matGold,
    matSneakerCream,
    matSneakerSole,
    matWalnutLeather,
    matNail,
  };
}

/**
 * Builds Geetha's sculpted anime head with expressive hand-painted dual-catchlight eyes,
 * curved lashes, arched brows, signature forehead bindi, delicate nose/lips, soft blush,
 * gold stud earrings, and lush multi-strand half-up hairstyle with blush velvet ribbon.
 */
export function buildGeethaAnimeHead({
  mats,
  maxAnisotropy,
  track,
}: {
  mats: GeethaAnimeOutfitMaterials;
  maxAnisotropy: number;
  track: TrackFn;
}): GeethaAnimeHeadBundle {
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.625, -0.028);
  headGroup.rotation.x = 0.02;

  const headGeo = track(buildAnimeHeadGeometry());
  const headMesh = new THREE.Mesh(headGeo, mats.matSkin);
  headGroup.add(headMesh);

  // Delicate small sculpted anime ears tucked cleanly behind hair locks
  [-0.156, 0.156].forEach((ex) => {
    const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.026, 10, 10)), mats.matSkin);
    ear.scale.set(0.45, 1.15, 0.78);
    ear.position.set(ex, -0.015, 0.008);
    headGroup.add(ear);

    // Chunky polished gold hoop earrings matching the reference outfit collage
    const hoopSide = ex < 0 ? -1 : 1;
    const earHoop = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.018, 0.0052, 10, 22)),
      mats.matGold
    );
    earHoop.rotation.y = Math.PI / 2;
    earHoop.position.set(ex * 1.06 + hoopSide * 0.004, -0.042, 0.004);
    headGroup.add(earHoop);
  });

  // Delicate tiny anime nose tip positioned cleanly between eyes and lips
  const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.0082, 0.02, 10)), mats.matSkin);
  nose.rotation.x = -Math.PI * 0.56;
  nose.scale.set(0.82, 1.0, 0.68);
  nose.position.set(0, -0.04, -0.159);
  headGroup.add(nose);

  // Painted feathered blush texture
  const blushTex = track(createFeatheredBlushTexture());
  const matBlushDecal = track(
    new THREE.MeshBasicMaterial({
      map: blushTex,
      transparent: true,
      depthWrite: false,
    })
  );

  // Large expressive painted anime eyes + smooth blinking lids + closed-lash smile curve
  const eyeTexL = track(createAnimeEyeTexture(true, maxAnisotropy));
  const eyeTexR = track(createAnimeEyeTexture(false, maxAnisotropy));
  const matEyeL = track(
    new THREE.MeshBasicMaterial({
      map: eyeTexL,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const matEyeR = track(
    new THREE.MeshBasicMaterial({
      map: eyeTexR,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    })
  );

  const matLash = track(
    new THREE.MeshStandardMaterial({
      color: 0x160f16,
      roughness: 0.65,
      metalness: 0.04,
    })
  );

  const eyeMeshes: THREE.Mesh[] = [];
  const eyelidMeshes: THREE.Mesh[] = [];
  const closedLashMeshes: THREE.Mesh[] = [];
  const browMeshes: THREE.Mesh[] = [];

  [-0.055, 0.055].forEach((ex, idx) => {
    const isLeft = idx === 0;
    const eyePlaneGeo = track(new THREE.PlaneGeometry(0.092, 0.08, 10, 8));
    // Curve eye plane BACKWARD (negative local Z after rotation.y=PI maps to +Z toward head center)
    // so outer corners hug the cheek contour flush with zero floating gap!
    const ep = eyePlaneGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < ep.count; i++) {
      const px = ep.getX(i);
      const py = ep.getY(i);
      const bendZ = -((px * px) * 2.55 + (py * py) * 1.1);
      ep.setZ(i, bendZ);
    }
    eyePlaneGeo.computeVertexNormals();

    const eyeMesh = new THREE.Mesh(eyePlaneGeo, isLeft ? matEyeL : matEyeR);
    eyeMesh.position.set(ex, -0.008, -0.155);
    // Face outward along -Z with gentle cheek follow
    eyeMesh.rotation.y = Math.PI + (isLeft ? 0.16 : -0.16);
    eyeMesh.renderOrder = 2;
    headGroup.add(eyeMesh);
    eyeMeshes.push(eyeMesh);

    // Smooth flat skin blink eyelid cover hugging face cleanly (zero circular rim seam)
    const lidGeo = track(new THREE.PlaneGeometry(0.094, 0.082, 8, 6));
    const lp = lidGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < lp.count; i++) {
      const px = lp.getX(i);
      const py = lp.getY(i);
      const bendZ = -((px * px) * 2.5 + (py * py) * 1.05);
      lp.setZ(i, bendZ);
    }
    lidGeo.computeVertexNormals();
    const lidMat = track(
      new THREE.MeshPhysicalMaterial({
        color: mats.matSkin.color,
        roughness: 0.78,
        metalness: 0.0,
        sheen: 0.2,
        emissive: new THREE.Color(0x28120c),
        emissiveIntensity: 0.14,
        side: THREE.DoubleSide,
      })
    );
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.scale.set(1.0, 0.01, 1.0);
    lid.position.set(ex, 0.022, -0.158);
    lid.rotation.y = Math.PI + (isLeft ? 0.16 : -0.16);
    lid.visible = false;
    lid.renderOrder = 3;
    headGroup.add(lid);
    eyelidMeshes.push(lid);

    // Cute curved closed-eye anime lash line shown during blink peak
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.034, 0.005, 0.004),
      new THREE.Vector3(0, -0.007, -0.004),
      new THREE.Vector3(0.034, 0.006, 0.004),
    ]);
    const closedLash = new THREE.Mesh(
      track(new THREE.TubeGeometry(lashCurve, 12, 0.0045, 6, false)),
      matLash
    );
    closedLash.position.set(ex, -0.012, -0.163);
    closedLash.rotation.y = isLeft ? 0.16 : -0.16;
    closedLash.visible = false;
    closedLash.renderOrder = 4;
    headGroup.add(closedLash);
    closedLashMeshes.push(closedLash);

    // Softly arched delicate anime eyebrow matching Geetha's photo
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(isLeft ? -0.034 : -0.028, isLeft ? -0.003 : 0.003, 0.006),
      new THREE.Vector3(0, 0.008, -0.003),
      new THREE.Vector3(isLeft ? 0.028 : 0.034, isLeft ? 0.003 : -0.003, 0.006),
    ]);
    const brow = new THREE.Mesh(
      track(new THREE.TubeGeometry(browCurve, 10, 0.0036, 6, false)),
      matLash
    );
    brow.position.set(ex * 0.96, 0.046, -0.15);
    brow.rotation.y = isLeft ? 0.16 : -0.16;
    headGroup.add(brow);
    browMeshes.push(brow);

    // Soft feathered peach-rose anime blush tucked warmly under outer eye
    const blush = new THREE.Mesh(track(new THREE.PlaneGeometry(0.06, 0.04)), matBlushDecal);
    blush.position.set(ex * 1.44, -0.044, -0.143);
    blush.rotation.y = Math.PI + (isLeft ? 0.42 : -0.42);
    blush.renderOrder = 1;
    headGroup.add(blush);
  });

  // Signature delicate black forehead bindi (from reference photo)
  const bindi = new THREE.Mesh(track(new THREE.SphereGeometry(0.0054, 8, 8)), matLash);
  bindi.scale.set(1.0, 1.0, 0.45);
  bindi.position.set(0, 0.044, -0.158);
  headGroup.add(bindi);

  // Sweet sculpted rose-mauve anime lips in a gentle warm smile
  const matLip = track(
    new THREE.MeshStandardMaterial({
      color: 0xc26c72,
      roughness: 0.36,
      metalness: 0.02,
    })
  );
  const smile = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.022, 0.0044, 8, 16, Math.PI)),
    matLip
  );
  smile.rotation.x = Math.PI;
  smile.position.set(0, -0.072, -0.152);
  headGroup.add(smile);

  // ------------------------------------------------------------------
  // MULTI-STRAND ANIME HALF-UP HAIRSTYLE (Side part, lush sweeping bangs,
  // cheek tendrils, velvet blush bow & 9 layered cascading back locks)
  // ------------------------------------------------------------------
  const hairCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.18, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    mats.matHair
  );
  hairCap.scale.set(1.04, 1.04, 1.0);
  hairCap.rotation.x = -0.22; // frames forehead gently while leaving expressive eyes & bindi clearly visible
  hairCap.position.set(0, 0.038, 0.024);
  headGroup.add(hairCap);

  // Back skull rounded hair volume covering nape smoothly
  const backVolume = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.17, 22, 18)),
    mats.matHair
  );
  backVolume.scale.set(1.02, 1.02, 0.94);
  backVolume.position.set(0, 0.006, 0.044);
  headGroup.add(backVolume);

  // Side-parted lush sweeping anime curtain bangs curving down near brows & temples
  const bangStrands: THREE.Vector3[][] = [
    // Outer left sweeping lock
    [
      new THREE.Vector3(-0.028, 0.168, -0.055),
      new THREE.Vector3(-0.095, 0.125, -0.138),
      new THREE.Vector3(-0.142, 0.048, -0.138),
      new THREE.Vector3(-0.148, -0.038, -0.106),
    ],
    // Inner left sweeping fringe kissing outer left brow
    [
      new THREE.Vector3(-0.018, 0.168, -0.068),
      new THREE.Vector3(-0.064, 0.122, -0.152),
      new THREE.Vector3(-0.108, 0.058, -0.156),
      new THREE.Vector3(-0.122, 0.0, -0.14),
    ],
    // Wispy side-swept center accent (parts gently past bindi without hiding it!)
    [
      new THREE.Vector3(-0.01, 0.166, -0.078),
      new THREE.Vector3(-0.032, 0.118, -0.158),
      new THREE.Vector3(-0.052, 0.064, -0.164),
      new THREE.Vector3(-0.06, 0.024, -0.158),
    ],
    // Inner right sweeping fringe
    [
      new THREE.Vector3(0.004, 0.168, -0.068),
      new THREE.Vector3(0.058, 0.124, -0.152),
      new THREE.Vector3(0.106, 0.058, -0.154),
      new THREE.Vector3(0.124, -0.002, -0.136),
    ],
    // Outer right sweeping lock
    [
      new THREE.Vector3(0.022, 0.168, -0.055),
      new THREE.Vector3(0.096, 0.125, -0.138),
      new THREE.Vector3(0.142, 0.048, -0.136),
      new THREE.Vector3(0.148, -0.036, -0.104),
    ],
  ];
  bangStrands.forEach((pts, idx) => {
    const rBase = idx === 2 ? 0.014 : idx === 0 || idx === 4 ? 0.028 : 0.023;
    const bang = buildHairStrandMesh(pts, rBase, 0.0035, 0.44, mats.matHair, track);
    headGroup.add(bang);
  });

  // Delicate face-framing anime cheek tendrils hugging gracefully down beside jaw
  [-1, 1].forEach((side) => {
    const tendril = buildHairStrandMesh(
      [
        new THREE.Vector3(side * 0.144, 0.08, -0.048),
        new THREE.Vector3(side * 0.158, -0.02, -0.088),
        new THREE.Vector3(side * 0.138, -0.11, -0.082),
        new THREE.Vector3(side * 0.112, -0.18, -0.06),
      ],
      0.022,
      0.004,
      0.55,
      mats.matHair,
      track
    );
    headGroup.add(tendril);
  });

  // Half-up dark messy bun gathered neatly with a glossy tortoiseshell claw clip (matching reference!)
  const clipGroup = new THREE.Group();
  clipGroup.position.set(0, 0.056, 0.196);

  // Soft gathered dark hair puff tucked behind the claw clip
  const bunPuff = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.068, 16, 14)),
    mats.matHair
  );
  bunPuff.scale.set(1.06, 0.88, 0.72);
  bunPuff.position.set(0, 0.012, -0.028);
  clipGroup.add(bunPuff);

  // Curved tortoiseshell claw clip jaw halves + sculpted rounded teeth gripping the twist
  [-1, 1].forEach((side) => {
    const spine = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.012, 0.072, 8, 14)),
      mats.matBlushAccent
    );
    spine.rotation.z = side * 0.14;
    spine.position.set(side * 0.028, 0.008, 0.016);
    clipGroup.add(spine);

    for (let t = 0; t < 5; t++) {
      const ty = -0.028 + t * 0.018;
      const tooth = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.026, 0.008, 0.018)),
        mats.matBlushAccent
      );
      tooth.position.set(side * 0.018, ty, 0.004);
      tooth.rotation.y = side * -0.35;
      clipGroup.add(tooth);
    }
  });

  // Subtle central gold spring hinge pin between clip handles
  const clipSpring = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0065, 0.0065, 0.036, 10)),
    mats.matGold
  );
  clipSpring.position.set(0, 0.008, 0.022);
  clipGroup.add(clipSpring);

  const hairRibbonTails: THREE.Mesh[] = [];
  headGroup.add(clipGroup);

  // 9 layered sculpted curved back hair locks cascading gracefully down shoulders & back (sway with breeze!)
  const hairTresses: THREE.Mesh[] = [];
  const tressConfigs: Array<{ x: number; spreadX: number; len: number; r: number; zOff: number }> = [
    { x: -0.132, spreadX: -0.158, len: 0.34, r: 0.032, zOff: 0.085 },
    { x: -0.102, spreadX: -0.125, len: 0.38, r: 0.036, zOff: 0.125 },
    { x: -0.068, spreadX: -0.082, len: 0.42, r: 0.038, zOff: 0.148 },
    { x: -0.034, spreadX: -0.042, len: 0.44, r: 0.04, zOff: 0.16 },
    { x: 0.0, spreadX: 0.0, len: 0.46, r: 0.044, zOff: 0.166 },
    { x: 0.034, spreadX: 0.042, len: 0.44, r: 0.04, zOff: 0.16 },
    { x: 0.068, spreadX: 0.082, len: 0.42, r: 0.038, zOff: 0.148 },
    { x: 0.102, spreadX: 0.125, len: 0.38, r: 0.036, zOff: 0.125 },
    { x: 0.132, spreadX: 0.158, len: 0.34, r: 0.032, zOff: 0.085 },
  ];
  tressConfigs.forEach((cfg, idx) => {
    const wave = idx % 2 === 0 ? 0.018 : -0.012;
    const tress = buildHairStrandMesh(
      [
        new THREE.Vector3(cfg.x, 0.03, cfg.zOff),
        new THREE.Vector3(cfg.x * 1.06 + wave, -cfg.len * 0.34, cfg.zOff + 0.034),
        new THREE.Vector3(cfg.spreadX - wave * 0.6, -cfg.len * 0.7, cfg.zOff + 0.018),
        new THREE.Vector3(cfg.spreadX * 1.04, -cfg.len, cfg.zOff + 0.042),
      ],
      cfg.r,
      0.008,
      0.66,
      mats.matHair,
      track
    );
    headGroup.add(tress);
    hairTresses.push(tress);
  });

  return {
    headGroup,
    eyeMeshes,
    eyelidMeshes,
    closedLashMeshes,
    browMeshes,
    smile,
    hairTresses,
    hairRibbonTails,
  };
}

/**
 * Builds Geetha's reference cozy outfit torso:
 * - Dark espresso-chocolate chunky ribbed half-zip knit sweater with tall folded collar
 * - Crisp white crew-neck cotton tee peeking inside the unzipped V-opening
 * - Metallic silver half-zipper track & gleaming teardrop pull
 * - Cozy warm oatmeal-cream brushed wool wrap scarf with subtle fringed tail
 * - High-waisted vintage washed slate grey-blue denim jeans waistband with silver button & belt loops
 */
export function buildGeethaAnimeTorso({
  torsoPivot,
  mats,
  track,
}: {
  torsoPivot: THREE.Group;
  mats: GeethaAnimeOutfitMaterials;
  track: TrackFn;
}): { shoulderCaps: THREE.Mesh[] } {
  // ------------------------------------------------------------------
  // 1. CHUNKY DARK ESPRESSO-CHOCOLATE HALF-ZIP SWEATER BODY
  // ------------------------------------------------------------------
  const sweaterBody = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.148, 0.205, 16, 26)),
    mats.matCardiganBrown
  );
  sweaterBody.scale.set(1.09, 1.0, 0.77);
  sweaterBody.position.set(0, 0.208, 0.0);
  torsoPivot.add(sweaterBody);

  // Relaxed ribbed bottom hem blouson band resting flush above high-waisted jeans
  const sweaterHem = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.14, 0.024, 12, 30)),
    mats.matCardiganBrown
  );
  sweaterHem.rotation.x = Math.PI / 2;
  sweaterHem.scale.set(1.08, 0.77, 1.0);
  sweaterHem.position.set(0, 0.088, 0.0);
  torsoPivot.add(sweaterHem);

  // Crisp white crew-neck cotton tee peeking cleanly inside the open half-zip V
  const whiteTeeShape = new THREE.Shape();
  whiteTeeShape.moveTo(-0.062, 0.12);
  whiteTeeShape.lineTo(0.062, 0.12);
  whiteTeeShape.lineTo(0.02, -0.018);
  whiteTeeShape.lineTo(-0.02, -0.018);
  whiteTeeShape.closePath();
  const whiteTeeGeo = track(
    new THREE.ExtrudeGeometry(whiteTeeShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    })
  );
  const whiteTee = new THREE.Mesh(whiteTeeGeo, mats.matSneakerCream);
  whiteTee.position.set(0, 0.272, -0.112);
  whiteTee.rotation.x = -0.08;
  torsoPivot.add(whiteTee);

  // White crew-neck ribbed rim right across collarbone
  const teeRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.056, 0.0068, 8, 22, Math.PI * 1.15)),
    mats.matSneakerCream
  );
  teeRim.rotation.x = Math.PI / 2 + 0.16;
  teeRim.rotation.z = Math.PI * 0.92;
  teeRim.position.set(0, 0.39, -0.036);
  torsoPivot.add(teeRim);

  // Tall folded ribbed dark espresso half-zip collar framing left & right of white tee V-neck
  [-1, 1].forEach((side) => {
    const flapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.014, 0.258, -0.119),
      new THREE.Vector3(side * 0.062, 0.352, -0.106),
      new THREE.Vector3(side * 0.094, 0.408, -0.034),
      new THREE.Vector3(side * 0.056, 0.418, 0.066),
      new THREE.Vector3(0, 0.414, 0.088),
    ]);
    const flap = new THREE.Mesh(
      track(new THREE.TubeGeometry(flapCurve, 20, 0.024, 10, false)),
      mats.matCardiganBrown
    );
    torsoPivot.add(flap);

    // Crisp metallic silver zipper edge lining along inner V-placket
    const zipEdgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.009, 0.254, -0.128),
      new THREE.Vector3(side * 0.044, 0.338, -0.119),
      new THREE.Vector3(side * 0.072, 0.392, -0.082),
    ]);
    const zipEdge = new THREE.Mesh(
      track(new THREE.TubeGeometry(zipEdgeCurve, 12, 0.0038, 6, false)),
      mats.matSageTrim
    );
    torsoPivot.add(zipEdge);
  });

  // Closed lower silver half-zipper track descending down center chest
  const zipTrack = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.011, 0.084, 0.008)),
    mats.matSageTrim
  );
  zipTrack.position.set(0, 0.214, -0.123);
  torsoPivot.add(zipTrack);

  // Gleaming metallic silver zipper slider & teardrop pull resting at bottom of V-opening
  const zipSlider = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.015, 0.019, 0.012)),
    mats.matSageTrim
  );
  zipSlider.position.set(0, 0.254, -0.129);
  torsoPivot.add(zipSlider);

  const zipPull = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.009, 0.028, 0.005)),
    mats.matSageTrim
  );
  zipPull.position.set(0, 0.232, -0.133);
  zipPull.rotation.x = 0.14;
  torsoPivot.add(zipPull);

  // ------------------------------------------------------------------
  // 2. COZY WARM OATMEAL BRUSHED WOOL WRAP SCARF WITH FRINGE
  // ------------------------------------------------------------------
  // Snug softly draped wrap nestled around the back & shoulders so the front half-zip V,
  // silver zipper, and white crew-neck tee stay cleanly visible (matching the reference!)
  const scarfBackCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.095, 0.348, -0.088),
    new THREE.Vector3(-0.128, 0.362, -0.01),
    new THREE.Vector3(-0.104, 0.376, 0.088),
    new THREE.Vector3(0.0, 0.382, 0.108),
    new THREE.Vector3(0.104, 0.376, 0.088),
    new THREE.Vector3(0.128, 0.362, -0.01),
    new THREE.Vector3(0.102, 0.344, -0.072),
  ]);
  const scarfBack = new THREE.Mesh(
    track(new THREE.TubeGeometry(scarfBackCurve, 28, 0.028, 10, false)),
    mats.matCreamKnit
  );
  torsoPivot.add(scarfBack);

  // Softly draped flat scarf tail flowing neatly down left front chest (zero Z double-offset)
  const drapeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.088, 0.346, -0.096),
    new THREE.Vector3(-0.094, 0.285, -0.122),
    new THREE.Vector3(-0.092, 0.21, -0.124),
    new THREE.Vector3(-0.084, 0.148, -0.118),
  ]);
  const drapeGeo = track(new THREE.TubeGeometry(drapeCurve, 14, 0.028, 10, false));
  const dp = drapeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < dp.count; i++) {
    const z = dp.getZ(i);
    // Flatten gently against chest curvature without shifting overall Z origin
    dp.setZ(i, -0.12 + (z + 0.12) * 0.38);
  }
  drapeGeo.computeVertexNormals();
  const scarfDrape = new THREE.Mesh(drapeGeo, mats.matCreamKnit);
  torsoPivot.add(scarfDrape);

  for (let i = 0; i < 6; i++) {
    const fx = -0.106 + i * 0.009;
    const tassel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0032, 0.0024, 0.042, 6)),
      mats.matCreamKnit
    );
    tassel.position.set(fx, 0.124, -0.119);
    tassel.rotation.z = (i - 2.5) * 0.04;
    torsoPivot.add(tassel);
  }

  // ------------------------------------------------------------------
  // 3. HIGH-WAISTED VINTAGE WASHED GREY-BLUE DENIM WAISTBAND
  // ------------------------------------------------------------------
  const pelvisBridge = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.149, 20, 14)),
    mats.matTrousers
  );
  pelvisBridge.scale.set(1.07, 0.64, 0.75);
  pelvisBridge.position.set(0, 0.012, 0.0);
  torsoPivot.add(pelvisBridge);

  const waistband = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.147, 0.151, 0.046, 26)),
    mats.matTrousers
  );
  waistband.scale.set(1.05, 1.0, 0.74);
  waistband.position.set(0, 0.05, -0.002);
  torsoPivot.add(waistband);

  // Silver jeans top button + subtle vertical fly placket
  const jeanBtn = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.009, 0.009, 0.007, 14)),
    mats.matSageTrim
  );
  jeanBtn.rotation.x = Math.PI / 2;
  jeanBtn.position.set(0, 0.054, -0.114);
  torsoPivot.add(jeanBtn);

  const flySeam = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.012, 0.056, 0.006)),
    mats.matTrousers
  );
  flySeam.position.set(0, 0.016, -0.11);
  torsoPivot.add(flySeam);

  [-0.068, 0.068].forEach((lx) => {
    const loop = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.012, 0.036, 0.012)),
      mats.matTrousers
    );
    loop.position.set(lx, 0.05, -0.104);
    torsoPivot.add(loop);
  });

  // Cozy drop-shoulder dark espresso knit shoulder caps blending continuously into sleeves
  const shoulderCaps: THREE.Mesh[] = [];
  [-0.148, 0.148].forEach((sx) => {
    const cap = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.056, 0.102, 12, 16)),
      mats.matCardiganBrown
    );
    cap.rotation.z = sx < 0 ? 0.36 : -0.36;
    cap.position.set(sx, 0.322, 0.002);
    torsoPivot.add(cap);
    shoulderCaps.push(cap);
  });

  // Smooth upper neck skin tucked cleanly beneath folded collar & scarf
  const neck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.04, 0.049, 0.152, 18)),
    mats.matSkin
  );
  neck.position.set(0, 0.464, -0.014);
  torsoPivot.add(neck);

  return { shoulderCaps };
}
