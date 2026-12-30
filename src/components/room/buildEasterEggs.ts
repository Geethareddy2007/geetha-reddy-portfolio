import * as THREE from 'three';
import { EASTER_EGG_CONFIG } from '../../data/easterEggs';
import type { DrawerMixes } from '../../utils/drawerLogic';
import {
  isEasterEggAccessible,
  startCrochetBounce,
  stepCrochetBounce,
  type CrochetBounceState,
  type EasterEggId,
} from '../../utils/easterEggLogic';

export interface EasterEggsBundle {
  hitboxes: THREE.Mesh[];
  applyDrawerMixes: (mixes: DrawerMixes) => void;
  setHovered: (id: EasterEggId | null) => void;
  triggerCrochetFriend: (reducedMotion?: boolean) => void;
  update: (dt: number, reducedMotion: boolean) => boolean;
}

interface BuildEasterEggsParams {
  root: THREE.Group;
  monitorWorldPos: THREE.Vector3;
  drawer1Group: THREE.Group;
  drawer3Group: THREE.Group;
  drawerInnerFloorY: number;
  backWallInnerZ: number;
  shiftX?: number;
  maxAnisotropy: number;
  track: <T extends { dispose: () => void }>(res: T) => T;
  onTextureLoaded?: () => void;
}

function createStickyNoteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Soft warm blush-cream sticky note gradient
  const bg = ctx.createLinearGradient(0, 0, 256, 256);
  bg.addColorStop(0, '#F7E2E5');
  bg.addColorStop(0.65, '#F5D5D9');
  bg.addColorStop(1, '#EAC0C6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle adhesive band shadow along top edge
  const glue = ctx.createLinearGradient(0, 0, 0, 38);
  glue.addColorStop(0, 'rgba(183, 110, 121, 0.22)');
  glue.addColorStop(1, 'rgba(183, 110, 121, 0)');
  ctx.fillStyle = glue;
  ctx.fillRect(0, 0, 256, 38);

  // Soft matte paper fiber grain
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,253,249,0.22)' : 'rgba(121,85,72,0.06)';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  // Faint natural handwriting peeking on the left edge + full message when viewed from behind
  ctx.fillStyle = 'rgba(73, 55, 45, 0.86)';
  ctx.font = '600 28px "Caveat", Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText("You're doing", 22, 82);
  ctx.fillText('better than', 24, 118);
  ctx.fillText('you think.', 26, 154);
  ctx.font = '600 25px "Caveat", Georgia, serif';
  ctx.fillStyle = 'rgba(183, 110, 121, 0.92)';
  ctx.fillText('Keep going. ♡', 28, 198);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBookmarkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 128, 384);
  grad.addColorStop(0, '#F3DDE0');
  grad.addColorStop(0.5, '#E8BFC5');
  grad.addColorStop(1, '#D7A3AC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 384);

  // Subtle vertical silk-ribbon weave
  for (let y = 0; y < 384; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(255,253,249,0.12)' : 'rgba(183,110,121,0.08)';
    ctx.fillRect(0, y, 128, 2);
  }

  // Delicate stitched gold trim lines along left & right edges
  ctx.strokeStyle = 'rgba(235, 195, 107, 0.78)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(14, 16);
  ctx.lineTo(14, 340);
  ctx.moveTo(114, 16);
  ctx.lineTo(114, 340);
  ctx.stroke();
  ctx.setLineDash([]);

  // Small pressed-daisy doodle near protruding tip
  ctx.fillStyle = '#FFFDF9';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.ellipse(64 + Math.cos(a) * 14, 290 + Math.sin(a) * 14, 7, 11, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#EBC36B';
  ctx.beginPath();
  ctx.arc(64, 290, 8, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates authentic single-crochet V-stitch albedo + bump maps so the miniature
 * crochet friend looks genuinely hand-crocheted out of soft matte cotton yarn.
 */
function createCrochetStitchMaps(
  baseHex: string,
  shadowHex: string,
  highlightHex: string,
  maxAnisotropy: number
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  bump.width = size;
  bump.height = size;

  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;

  aCtx.fillStyle = shadowHex;
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#363636';
  bCtx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 10;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = -1; r <= rows; r++) {
    const rowOffset = r % 2 === 0 ? 0 : cellW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const cx = c * cellW + rowOffset;
      const cy = r * cellH;

      // Left arm of single-crochet "V" stitch
      const drawPlait = (
        ctx: CanvasRenderingContext2D,
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        color: string,
        width: number
      ) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };

      // Shadows under loops
      drawPlait(aCtx, cx + cellW * 0.14, cy + cellH * 0.15, cx + cellW * 0.45, cy + cellH * 0.85, shadowHex, 9);
      drawPlait(aCtx, cx + cellW * 0.86, cy + cellH * 0.15, cx + cellW * 0.55, cy + cellH * 0.85, shadowHex, 9);

      // Base puffy yarn loops
      drawPlait(aCtx, cx + cellW * 0.14, cy + cellH * 0.15, cx + cellW * 0.45, cy + cellH * 0.85, baseHex, 7.5);
      drawPlait(aCtx, cx + cellW * 0.86, cy + cellH * 0.15, cx + cellW * 0.55, cy + cellH * 0.85, baseHex, 7.5);

      // Soft spun yarn highlights
      drawPlait(aCtx, cx + cellW * 0.18, cy + cellH * 0.16, cx + cellW * 0.42, cy + cellH * 0.72, highlightHex, 3);
      drawPlait(aCtx, cx + cellW * 0.82, cy + cellH * 0.16, cx + cellW * 0.58, cy + cellH * 0.72, highlightHex, 3);

      // Bump ridges
      drawPlait(bCtx, cx + cellW * 0.14, cy + cellH * 0.15, cx + cellW * 0.45, cy + cellH * 0.85, '#E4E4E4', 7.5);
      drawPlait(bCtx, cx + cellW * 0.86, cy + cellH * 0.15, cx + cellW * 0.55, cy + cellH * 0.85, '#E4E4E4', 7.5);
    }
  }

  // Tiny soft fuzz speckles for cozy cotton texture
  let seed = 109;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 650; i++) {
    aCtx.fillStyle = rand() > 0.5 ? 'rgba(255,253,249,0.2)' : 'rgba(73,55,45,0.06)';
    aCtx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.2, 2.2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.2, 2.2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function drawPolaroidPlaceholder(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#F3DDE0');
  sky.addColorStop(0.55, '#F7EFE5');
  sky.addColorStop(1, '#D4E8D0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255, 253, 249, 0.72)';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.42, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(183, 110, 121, 0.65)';
  ctx.font = '600 18px "Caveat", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('add memory', w * 0.5, h * 0.78);
}

function createPolaroidTexture(
  imageUrl: string | null,
  caption: string,
  maxAnisotropy: number,
  onTextureLoaded?: () => void
): THREE.CanvasTexture {
  const cw = 256;
  const ch = 312;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  const drawFrame = (img?: HTMLImageElement) => {
    // Classic warm ivory Polaroid stock
    ctx.fillStyle = '#FCF9F3';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle paper grain border
    ctx.strokeStyle = 'rgba(166, 138, 120, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, cw - 2, ch - 2);

    const px = 18;
    const py = 18;
    const pw = cw - 36;
    const ph = 220;

    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();

    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      // Center-top cover crop so portraits stay nicely framed
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const boxAspect = pw / ph;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      if (imgAspect > boxAspect) {
        sw = img.naturalHeight * boxAspect;
        sx = (img.naturalWidth - sw) * 0.5;
      } else {
        sh = img.naturalWidth / boxAspect;
        sy = Math.max(0, Math.min(img.naturalHeight - sh, (img.naturalHeight - sh) * 0.48));
      }
      ctx.drawImage(img, sx, sy, sw, sh, px, py, pw, ph);

      // Gentle nostalgic warm film wash
      ctx.fillStyle = 'rgba(247, 239, 229, 0.08)';
      ctx.fillRect(px, py, pw, ph);
    } else {
      drawPolaroidPlaceholder(ctx, pw, ph);
    }
    ctx.restore();

    // Inner recessed print edge
    ctx.strokeStyle = 'rgba(73, 55, 45, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, pw, ph);

    // Handwritten caption on wide bottom border
    ctx.fillStyle = 'rgba(73, 55, 45, 0.8)';
    ctx.font = '600 22px "Caveat", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, cw / 2, py + ph + (ch - (py + ph)) * 0.52);
  };

  drawFrame();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  if (imageUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      drawFrame(img);
      tex.needsUpdate = true;
      onTextureLoaded?.();
    };
    img.onerror = () => {
      // Keep neutral placeholder gracefully on missing asset
    };
    img.src = imageUrl;
  }

  return tex;
}

export function buildEasterEggs({
  root,
  monitorWorldPos,
  drawer1Group,
  drawer3Group,
  drawerInnerFloorY,
  backWallInnerZ,
  shiftX = 0,
  maxAnisotropy,
  track,
  onTextureLoaded,
}: BuildEasterEggsParams): EasterEggsBundle {
  const invisibleHitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const hitboxes: THREE.Mesh[] = [];

  // ------------------------------------------------------------------
  // 1. SECRET STICKY NOTE — Partially tucked behind monitor's left edge
  // ------------------------------------------------------------------
  const stickyNoteGroup = new THREE.Group();
  // Monitor frame world center: (-0.18, 1.108 + 0.665, -1.56), left edge x = -1.012, back z = -1.572
  stickyNoteGroup.position.set(
    monitorWorldPos.x - 0.835,
    monitorWorldPos.y + 0.89,
    monitorWorldPos.z - 0.022
  );
  stickyNoteGroup.rotation.set(0.03, -0.06, 0.14);

  const noteGeo = track(new THREE.PlaneGeometry(0.22, 0.22, 10, 10));
  const notePos = noteGeo.attributes.position;
  // Subtle natural curl lifting the lower-left peeking corner forward
  for (let i = 0; i < notePos.count; i++) {
    const vx = notePos.getX(i); // -0.11..+0.11
    const vy = notePos.getY(i); // -0.11..+0.11
    const u = Math.max(0, (0.11 - vx) / 0.22); // 0 on right (stuck behind bezel) -> 1 on left edge
    const v = Math.max(0, (0.11 - vy) / 0.22); // 0 on top (adhesive edge) -> 1 on bottom
    const curl = Math.pow(v, 1.8) * (0.014 + u * 0.024);
    notePos.setZ(i, curl);
  }
  noteGeo.computeVertexNormals();

  const stickyTex = track(createStickyNoteTexture(maxAnisotropy));
  const stickyMat = track(
    new THREE.MeshStandardMaterial({
      map: stickyTex,
      roughness: 0.88,
      metalness: 0.01,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const stickyMesh = new THREE.Mesh(noteGeo, stickyMat);
  stickyMesh.castShadow = true;
  stickyMesh.receiveShadow = true;
  stickyNoteGroup.add(stickyMesh);

  // Hitbox positioned strictly on the peeking section + rear side so it never steals monitor clicks
  const stickyHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.18, 0.24, 0.07)),
    invisibleHitMat
  );
  stickyHitbox.position.set(-0.045, 0, 0.018);
  stickyHitbox.userData.interactiveId = 'sticky-note' satisfies EasterEggId;
  stickyNoteGroup.add(stickyHitbox);
  hitboxes.push(stickyHitbox);

  root.add(stickyNoteGroup);

  // ------------------------------------------------------------------
  // 2. HIDDEN BOOKMARK — Inside the top sage-mint book in Drawer 1
  // ------------------------------------------------------------------
  const bookmarkGroup = new THREE.Group();
  // Top stacked book in Drawer 1: (0.182, innerFloorY + 0.063, 0.365), h=0.026, d=0.21, rotY=-0.14
  bookmarkGroup.position.set(0.182, drawerInnerFloorY + 0.076, 0.365);
  bookmarkGroup.rotation.y = -0.14;

  const bmTex = track(createBookmarkTexture(maxAnisotropy));
  const bmMat = track(
    new THREE.MeshStandardMaterial({
      map: bmTex,
      roughness: 0.82,
      metalness: 0.04,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );

  // Subtle ribbon shape extending out the front edge of the pages and curving down slightly
  const bmShape = new THREE.Shape();
  bmShape.moveTo(-0.02, 0);
  bmShape.lineTo(0.02, 0);
  bmShape.lineTo(0.02, -0.095);
  bmShape.lineTo(0, -0.076);
  bmShape.lineTo(-0.02, -0.095);
  bmShape.closePath();

  const bmGeo = track(new THREE.ShapeGeometry(bmShape));
  // Normalize UVs onto 0..1 for the stitched texture
  const bmUv = bmGeo.attributes.uv;
  for (let i = 0; i < bmUv.count; i++) {
    const ux = (bmUv.getX(i) + 0.02) / 0.04;
    const uy = 1 + bmUv.getY(i) / 0.095;
    bmUv.setXY(i, ux, uy);
  }
  bmUv.needsUpdate = true;

  const bmTail = new THREE.Mesh(bmGeo, bmMat);
  bmTail.rotation.x = -Math.PI / 2 + 0.28;
  bmTail.position.set(0.018, 0.002, 0.092);
  bmTail.castShadow = true;
  bookmarkGroup.add(bmTail);

  // Inner bookmark slip peeking subtly between the pages
  const bmSlip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.036, 0.003, 0.055)),
    bmMat
  );
  bmSlip.position.set(0.018, 0.002, 0.076);
  bookmarkGroup.add(bmSlip);

  // Delicate tiny satin tassel knot at the bookmark tail tip
  const tasselDot = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.007, 8, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xebc36b, roughness: 0.42, metalness: 0.52 }))
  );
  tasselDot.position.set(0.018, -0.022, 0.168);
  bookmarkGroup.add(tasselDot);

  // Hitbox slightly generous for easy click/touch ONLY when Drawer 1 is open
  const bookmarkHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.085, 0.06, 0.14)),
    invisibleHitMat
  );
  bookmarkHitbox.position.set(0.018, 0.0, 0.125);
  bookmarkHitbox.userData.interactiveId = 'bookmark' satisfies EasterEggId;
  bookmarkHitbox.visible = false;
  bookmarkGroup.add(bookmarkHitbox);
  hitboxes.push(bookmarkHitbox);

  drawer1Group.add(bookmarkGroup);

  // ------------------------------------------------------------------
  // 3. TINY CROCHET FRIEND — Miniature handmade pastel bunny in Drawer 3
  // ------------------------------------------------------------------
  const crochetFriendAnchor = new THREE.Group();
  // Cozy unobstructed open spot in Drawer 3 between the yarn balls (left),
  // folded skeins (right), and behind the granny square so the drawer front rim never hides it
  crochetFriendAnchor.position.set(0.025, drawerInnerFloorY + 0.002, 0.215);
  crochetFriendAnchor.rotation.y = 0.42;
  crochetFriendAnchor.scale.setScalar(1.18);

  const crochetBodyPivot = new THREE.Group();
  crochetFriendAnchor.add(crochetBodyPivot);

  const creamYarn = createCrochetStitchMaps('#F6EEE3', '#DFCEBC', '#FFFDF9', maxAnisotropy);
  const blushYarn = createCrochetStitchMaps('#EBC5CC', '#CFA1A9', '#F9E6E9', maxAnisotropy);
  const roseYarn = createCrochetStitchMaps('#B97882', '#975B64', '#D699A2', maxAnisotropy);
  track(creamYarn.map);
  track(creamYarn.bumpMap);
  track(blushYarn.map);
  track(blushYarn.bumpMap);
  track(roseYarn.map);
  track(roseYarn.bumpMap);

  const matYarnCream = track(
    new THREE.MeshStandardMaterial({
      map: creamYarn.map,
      bumpMap: creamYarn.bumpMap,
      bumpScale: 0.009,
      roughness: 0.96,
      metalness: 0.0,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matYarnBlush = track(
    new THREE.MeshStandardMaterial({
      map: blushYarn.map,
      bumpMap: blushYarn.bumpMap,
      bumpScale: 0.008,
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const matYarnRose = track(
    new THREE.MeshStandardMaterial({
      map: roseYarn.map,
      bumpMap: roseYarn.bumpMap,
      bumpScale: 0.007,
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const matStitchDark = track(
    new THREE.MeshStandardMaterial({
      color: 0x49372d,
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  // Soft plump pear-shaped body
  const bodyMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.032, 16, 14)),
    matYarnCream
  );
  bodyMesh.scale.set(1.02, 1.08, 0.96);
  bodyMesh.position.set(0, 0.033, 0);
  bodyMesh.castShadow = true;
  crochetBodyPivot.add(bodyMesh);

  // Tiny stubby crocheted feet
  [-0.017, 0.017].forEach((fx) => {
    const foot = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.012, 10, 8)),
      matYarnCream
    );
    foot.scale.set(0.95, 0.72, 1.25);
    foot.position.set(fx, 0.009, 0.02);
    crochetBodyPivot.add(foot);
  });

  // Tiny crochet pom-pom tail on the back
  const pomTail = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.013, 10, 8)),
    matYarnBlush
  );
  pomTail.position.set(0, 0.02, -0.033);
  crochetBodyPivot.add(pomTail);

  // Little handmade arms on independent pivots for playful wave
  const armPivots: THREE.Group[] = [];
  [-0.03, 0.03].forEach((ax, idx) => {
    const aPivot = new THREE.Group();
    aPivot.position.set(ax, 0.044, 0.006);
    const arm = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.009, 0.014, 6, 8)),
      matYarnCream
    );
    arm.position.set(0, -0.008, 0.008);
    arm.rotation.set(0.55, 0, idx === 0 ? 0.35 : -0.35);
    aPivot.add(arm);
    crochetBodyPivot.add(aPivot);
    armPivots.push(aPivot);
  });

  // Dusty-rose knitted mini scarf wrapped around the neck
  const scarfCollar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.026, 0.008, 8, 18)),
    matYarnRose
  );
  scarfCollar.rotation.x = Math.PI / 2 + 0.06;
  scarfCollar.position.set(0, 0.056, 0.002);
  crochetBodyPivot.add(scarfCollar);

  const scarfTail = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, 0.028, 0.007)),
    matYarnRose
  );
  scarfTail.position.set(0.014, 0.044, 0.027);
  scarfTail.rotation.set(-0.22, 0.14, 0.2);
  crochetBodyPivot.add(scarfTail);

  // Head pivot for playful head tilt & nod
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.058, 0.002);

  const headMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.035, 16, 14)),
    matYarnCream
  );
  headMesh.scale.set(1.06, 0.94, 0.98);
  headMesh.position.set(0, 0.026, 0);
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  // Embroidered French-knot eyes + rosy blush stitches + tiny stitched nose
  [-0.013, 0.013].forEach((ex) => {
    const eye = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0038, 8, 8)),
      matStitchDark
    );
    eye.position.set(ex, 0.028, 0.032);
    headPivot.add(eye);

    const cheek = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0055, 8, 6)),
      matYarnBlush
    );
    cheek.scale.set(1.25, 0.72, 0.35);
    cheek.position.set(ex * 1.62, 0.02, 0.029);
    headPivot.add(cheek);
  });

  const nose = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0036, 8, 8)),
    matYarnRose
  );
  nose.scale.set(1.25, 0.85, 0.65);
  nose.position.set(0, 0.022, 0.0345);
  headPivot.add(nose);

  // Cute slightly drooping handmade bunny ears with blush inner pads
  const earPivots: THREE.Group[] = [];
  [-0.018, 0.018].forEach((ex, idx) => {
    const ePivot = new THREE.Group();
    ePivot.position.set(ex, 0.052, -0.002);
    ePivot.rotation.set(-0.08, 0, idx === 0 ? 0.24 : -0.32);

    const outerEar = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.011, 0.028, 6, 10)),
      matYarnCream
    );
    outerEar.scale.set(0.92, 1, 0.62);
    outerEar.position.set(0, 0.021, 0);
    outerEar.castShadow = true;
    ePivot.add(outerEar);

    const innerEar = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.006, 0.018, 5, 8)),
      matYarnBlush
    );
    innerEar.scale.set(0.9, 1, 0.35);
    innerEar.position.set(0, 0.02, 0.0055);
    ePivot.add(innerEar);

    headPivot.add(ePivot);
    earPivots.push(ePivot);
  });

  crochetBodyPivot.add(headPivot);

  // Dedicated hitbox active ONLY when Drawer 3 is open
  const crochetHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.11, 0.16, 0.11)),
    invisibleHitMat
  );
  crochetHitbox.position.set(0, 0.075, 0);
  crochetHitbox.userData.interactiveId = 'crochet-friend' satisfies EasterEggId;
  crochetHitbox.visible = false;
  crochetFriendAnchor.add(crochetHitbox);
  hitboxes.push(crochetHitbox);

  drawer3Group.add(crochetFriendAnchor);

  // ------------------------------------------------------------------
  // 4. HIDDEN POLAROID — Tucked onto the built-in dark-walnut bookshelf for the room hunt
  // ------------------------------------------------------------------
  void shiftX;
  const polaroidGroup = new THREE.Group();
  polaroidGroup.position.set(1.485, 1.328 + 0.138, 1.72);
  polaroidGroup.rotation.order = 'YXZ';
  polaroidGroup.rotation.set(-0.16, -Math.PI / 2 + 0.22, 0.04);

  // Soft natural drop shadow behind the Polaroid print
  const polaroidShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.242, 0.292)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x3a2a22,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    )
  );
  polaroidShadow.position.set(0.008, -0.009, -0.006);
  polaroidGroup.add(polaroidShadow);

  const polaroidTex = track(
    createPolaroidTexture(
      EASTER_EGG_CONFIG.polaroid.imageUrl,
      EASTER_EGG_CONFIG.polaroid.caption,
      maxAnisotropy,
      onTextureLoaded
    )
  );
  const polaroidMat = track(
    new THREE.MeshStandardMaterial({
      map: polaroidTex,
      roughness: 0.62,
      metalness: 0.02,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const polaroidEdgeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf7efe5,
      roughness: 0.78,
      metalness: 0.01,
    })
  );

  // Subtle physical paper thickness so edge catches room lighting cleanly
  const polaroidCard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.228, 0.278, 0.006)),
    [
      polaroidEdgeMat,
      polaroidEdgeMat,
      polaroidEdgeMat,
      polaroidEdgeMat,
      polaroidMat,
      polaroidEdgeMat,
    ]
  );
  polaroidGroup.add(polaroidCard);

  // Tiny semi-translucent blush washi tape holding the tilted top-right corner
  const tape = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.088, 0.024, 0.003)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xe8bfc5,
        roughness: 0.85,
        transparent: true,
        opacity: 0.84,
      })
    )
  );
  tape.position.set(0.068, 0.132, 0.005);
  tape.rotation.z = -0.58;
  polaroidGroup.add(tape);

  const polaroidHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.29, 0.04)),
    invisibleHitMat
  );
  polaroidHitbox.position.set(0.01, 0, 0.01);
  polaroidHitbox.userData.interactiveId = 'polaroid' satisfies EasterEggId;
  polaroidGroup.add(polaroidHitbox);
  hitboxes.push(polaroidHitbox);

  root.add(polaroidGroup);

  // ------------------------------------------------------------------
  // 5. SUBTLE HOVER & INTERACTION-ONLY ANIMATION STATE
  // ------------------------------------------------------------------
  let crochetAnim: CrochetBounceState = { active: false, elapsed: 0, duration: 1.05 };

  const applyDrawerMixes = (mixes: DrawerMixes) => {
    bookmarkHitbox.visible = isEasterEggAccessible('bookmark', mixes);
    crochetHitbox.visible = isEasterEggAccessible('crochet-friend', mixes);
  };

  const setHovered = (id: EasterEggId | null) => {
    stickyMat.emissive.setHex(id === 'sticky-note' ? 0xf3dde0 : 0x000000);
    stickyMat.emissiveIntensity = id === 'sticky-note' ? 0.2 : 0;

    bmMat.emissive.setHex(id === 'bookmark' ? 0xe8bfc5 : 0x000000);
    bmMat.emissiveIntensity = id === 'bookmark' ? 0.24 : 0;

    matYarnCream.emissive.setHex(id === 'crochet-friend' ? 0xf3dde0 : 0x000000);
    matYarnCream.emissiveIntensity = id === 'crochet-friend' ? 0.16 : 0;

    polaroidMat.emissive.setHex(id === 'polaroid' ? 0xfffdf9 : 0x000000);
    polaroidMat.emissiveIntensity = id === 'polaroid' ? 0.12 : 0;
  };

  const triggerCrochetFriend = (reducedMotion = false) => {
    if (reducedMotion) return;
    crochetAnim = startCrochetBounce();
  };

  const update = (dt: number, reducedMotion: boolean): boolean => {
    if (reducedMotion) {
      crochetAnim = { active: false, elapsed: 0, duration: crochetAnim.duration };
      crochetBodyPivot.position.y = 0;
      crochetBodyPivot.scale.set(1, 1, 1);
      headPivot.rotation.set(0, 0, 0);
      earPivots[0].rotation.z = 0.24;
      earPivots[1].rotation.z = -0.32;
      armPivots[0].rotation.z = 0;
      armPivots[1].rotation.z = 0;
      return false;
    }

    if (!crochetAnim.active) return false;

    const { state, pose } = stepCrochetBounce(crochetAnim, dt);
    crochetAnim = state;

    crochetBodyPivot.position.y = pose.bodyOffsetY;
    crochetBodyPivot.scale.set(pose.bodyScaleXZ, pose.bodyScaleY, pose.bodyScaleXZ);
    headPivot.rotation.set(pose.headRotX, 0, pose.headRotZ);
    earPivots[0].rotation.z = 0.24 + pose.earBobZ;
    earPivots[1].rotation.z = -0.32 - pose.earBobZ;
    armPivots[0].rotation.z = pose.armWaveZ;
    armPivots[1].rotation.z = -pose.armWaveZ;

    return pose.active;
  };

  return {
    hitboxes,
    applyDrawerMixes,
    setHovered,
    triggerCrochetFriend,
    update,
  };
}
