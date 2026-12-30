import * as THREE from 'three';
import {
  CAT_SLEEPING_SPOTS,
  computePolylineLength,
  createInitialCatState,
  disturbCat,
  getCatPathWaypoints,
  petCat,
  stepCatBehavior,
  triggerCatStretch,
  type CatSpotId,
  type CatState,
} from '../../utils/catBehaviorLogic';
import type { CatInterruptOffset } from '../../utils/personBehaviorLogic';

export interface CatIntroOverride {
  pos: { x: number; y: number; z: number };
  yaw: number;
  petAmount: number;
  slowBlinkAmount: number;
  heldAmount: number;
}

export interface RoommateCatSync {
  personPettingAmount?: number;
  lookAtPersonAmount?: number;
  personFaceWorld?: { x: number; y: number; z: number };
  slowBlinkAmount?: number;
  interruptOffset?: CatInterruptOffset;
  windowOpenMix?: number;
  breezeStrength?: number;
  interactionLocked?: boolean;
  introOverride?: CatIntroOverride;
}

export interface SleepingCatBundle {
  propsGroup: THREE.Group;
  catRoot: THREE.Group;
  hitbox: THREE.Mesh;
  getState: () => {
    spot: CatSpotId;
    phase: string;
    visits: number;
    pets: number;
    wantsPetCalls: number;
    calling: boolean;
  };
  setHovered: (hovered: boolean) => void;
  disturb: () => boolean;
  pet: () => void;
  triggerStretch: () => boolean;
  walkToSpot: (targetSpot: CatSpotId) => boolean;
  getWorldPose: () => { pos: { x: number; y: number; z: number }; yaw: number };
  wakeForCarry: () => boolean;
  settleOnSpot: (spot: CatSpotId) => void;
  getPetTargetsWorld: (outHead: THREE.Vector3, outBack: THREE.Vector3) => void;
  update: (
    dt: number,
    elapsed: number,
    reducedMotion: boolean,
    sync?: number | RoommateCatSync
  ) => void;
}

interface BuildSleepingCatParams {
  maxAnisotropy: number;
  shadowDiscMat: THREE.MeshBasicMaterial;
  track: <T extends { dispose: () => void }>(res: T) => T;
}

/**
 * Soft ivory-white Maine Coon fur maps with silky directional long-hair strands
 * and delicate pearl-silver undertones so sculpted contours read crisply in both day and night light.
 */
function createWhiteMaineCoonFurMaps(maxAnisotropy: number): {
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

  // Soft natural warm-white base coat (stays richly sculpted under bright Day & warm Night light)
  aCtx.fillStyle = '#eae5dd';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#686868';
  bCtx.fillRect(0, 0, size, size);

  // Subtle cream & light-grey shadow feathering bands for fluffy white coat depth
  const pearlGrad = aCtx.createLinearGradient(0, 0, size, size);
  pearlGrad.addColorStop(0, 'rgba(255, 253, 249, 0.34)');
  pearlGrad.addColorStop(0.48, 'rgba(188, 182, 178, 0.38)');
  pearlGrad.addColorStop(1, 'rgba(226, 220, 212, 0.3)');
  aCtx.fillStyle = pearlGrad;
  aCtx.fillRect(0, 0, size, size);

  let seed = 1409;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 5200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 5 + rand() * 11;
    const shade = rand();
    aCtx.strokeStyle =
      shade > 0.7
        ? 'rgba(255, 253, 250, 0.65)'
        : shade > 0.36
          ? 'rgba(210, 202, 192, 0.5)'
          : 'rgba(156, 150, 148, 0.48)';
    aCtx.lineWidth = shade > 0.88 ? 1.35 : 0.95;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + (rand() - 0.5) * 3.0, y + len);
    aCtx.stroke();

    const s = 76 + Math.floor(rand() * 124);
    bCtx.strokeStyle = `rgb(${s},${s},${s})`;
    bCtx.lineWidth = 1.05;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + (rand() - 0.5) * 2.4, y + len);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.5, 1.5);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1.5, 1.5);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function createHeartGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.012);
  s.bezierCurveTo(0.016, -0.002, 0.02, 0.014, 0.009, 0.018);
  s.bezierCurveTo(0.003, 0.02, 0, 0.014, 0, 0.012);
  s.bezierCurveTo(0, 0.014, -0.003, 0.02, -0.009, 0.018);
  s.bezierCurveTo(-0.02, 0.014, -0.016, -0.002, 0, -0.012);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.005,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function buildSleepingCat({
  maxAnisotropy,
  shadowDiscMat,
  track,
}: BuildSleepingCatParams): SleepingCatBundle {
  // All resting spots are invisible natural surfaces (desk, CPU top, lap, window sill, floor rug)
  const propsGroup = new THREE.Group();
  propsGroup.visible = false;

  const ADULT_CAT_SCALE = 3.25;
  const catRoot = new THREE.Group();
  const initialSpot = CAT_SLEEPING_SPOTS[5];
  catRoot.position.set(initialSpot.pos.x, initialSpot.pos.y, initialSpot.pos.z);
  catRoot.rotation.y = initialSpot.restYaw;
  // Uniform adult domestic scale: head-to-rump body length (~0.71m) matches Geetha's seated leg (~0.68-0.71m)
  catRoot.scale.setScalar(ADULT_CAT_SCALE);

  const shadowDisc = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.3, 0.26)),
    shadowDiscMat
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.0025;
  catRoot.add(shadowDisc);

  const furMaps = createWhiteMaineCoonFurMaps(maxAnisotropy);
  track(furMaps.map);
  track(furMaps.bumpMap);

  const matFur = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf7f4ef,
      map: furMaps.map,
      bumpMap: furMaps.bumpMap,
      bumpScale: 0.014,
      roughness: 0.84,
      metalness: 0.01,
      sheen: 0.42,
      sheenRoughness: 0.66,
      sheenColor: new THREE.Color(0xfaf6f0),
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matRuff = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdfd8cf,
      map: furMaps.map,
      bumpMap: furMaps.bumpMap,
      bumpScale: 0.015,
      roughness: 0.88,
      metalness: 0.01,
      sheen: 0.34,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xf5efe6),
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matDarkTuft = track(
    new THREE.MeshStandardMaterial({
      color: 0xcfc8c0,
      map: furMaps.map,
      bumpMap: furMaps.bumpMap,
      bumpScale: 0.011,
      roughness: 0.86,
      metalness: 0.01,
    })
  );
  const matEarFluff = track(
    new THREE.MeshStandardMaterial({
      color: 0xddd0cd,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  // Preserve original dark nose detail cleanly
  const matNoseBlack = track(
    new THREE.MeshStandardMaterial({
      color: 0x18171c,
      roughness: 0.28,
      metalness: 0.14,
    })
  );
  const matMouthPink = track(
    new THREE.MeshStandardMaterial({
      color: 0xc27b86,
      roughness: 0.52,
    })
  );
  // Preserve original olive-amber Maine Coon eyes
  const matEyeIris = track(
    new THREE.MeshStandardMaterial({
      color: 0xb9be72,
      emissive: new THREE.Color(0x6d7438),
      emissiveIntensity: 0.38,
      roughness: 0.16,
      metalness: 0.08,
    })
  );
  const matPupil = track(
    new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.12 })
  );
  const matEyeLine = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b464a,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
      roughness: 0.55,
    })
  );
  const matCatchlight = track(
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  const matWhisker = track(
    new THREE.LineBasicMaterial({ color: 0x9e9896, transparent: true, opacity: 0.66 })
  );

  // Body pivot lifts cleanly between curled sleep posture and proud standing posture
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.048;
  catRoot.add(bodyPivot);

  // Longer, fuller muscular Maine Coon torso
  const torso = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.05, 0.088, 12, 16)),
    matFur
  );
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(1.08, 1, 0.94);
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Shaggy flank & back fur tufts so the silhouette feels genuinely long-haired
  const flankGeo = track(new THREE.ConeGeometry(0.022, 0.042, 7));
  [
    [-0.042, 0.014, 0.02, 0.25, 0, 1.35],
    [0.042, 0.014, 0.02, 0.25, 0, -1.35],
    [-0.044, 0.01, -0.022, -0.25, 0, 1.4],
    [0.044, 0.01, -0.022, -0.25, 0, -1.4],
    [0, 0.042, -0.012, -1.25, 0, 0],
  ].forEach(([fx, fy, fz, rx, ry, rz]) => {
    const tuft = new THREE.Mesh(flankGeo, matRuff);
    tuft.position.set(fx, fy, fz);
    tuft.rotation.set(rx, ry, rz);
    bodyPivot.add(tuft);
  });

  // Iconic majestic Maine Coon lion-like chest ruff / neck mane
  const ruffGroup = new THREE.Group();
  ruffGroup.position.set(0, 0.008, 0.054);
  const maneCore = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.05, 14, 12)),
    matRuff
  );
  maneCore.scale.set(1.16, 1.05, 0.72);
  maneCore.castShadow = true;
  ruffGroup.add(maneCore);

  const ruffTuftGeo = track(new THREE.ConeGeometry(0.021, 0.052, 6));
  for (let i = 0; i < 11; i++) {
    const angle = (i / 10) * Math.PI * 1.45 - Math.PI * 0.725;
    const tx = Math.sin(angle) * 0.048;
    const ty = -Math.cos(angle) * 0.036 + 0.006;
    const rTuft = new THREE.Mesh(ruffTuftGeo, i % 2 === 0 ? matFur : matRuff);
    rTuft.position.set(tx, ty, 0.018 + (i % 2) * 0.005);
    rTuft.rotation.set(0.58, 0, angle * 0.85);
    rTuft.castShadow = true;
    ruffGroup.add(rTuft);
  }
  bodyPivot.add(ruffGroup);

  // 4 Articulated Legs with oversized tufted Maine Coon paws
  const legGeo = track(new THREE.CapsuleGeometry(0.018, 0.04, 6, 10));
  const pawGeo = track(new THREE.SphereGeometry(0.02, 10, 8));
  const toeTuftGeo = track(new THREE.ConeGeometry(0.008, 0.018, 5));
  const makeLeg = (x: number, z: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.016, z);
    const leg = new THREE.Mesh(legGeo, matFur);
    leg.position.y = -0.022;
    leg.castShadow = true;
    pivot.add(leg);
    const paw = new THREE.Mesh(pawGeo, matDarkTuft);
    paw.scale.set(1.06, 0.72, 1.32);
    paw.position.set(0, -0.048, 0.008);
    pivot.add(paw);
    // Tiny fluffy toe-tuft hair feathers around Maine Coon paws
    [-0.01, 0, 0.01].forEach((tx) => {
      const toe = new THREE.Mesh(toeTuftGeo, matRuff);
      toe.position.set(tx, -0.052, 0.028);
      toe.rotation.x = Math.PI * 0.56;
      pivot.add(toe);
    });
    bodyPivot.add(pivot);
    return pivot;
  };
  const legFL = makeLeg(-0.032, 0.05);
  const legFR = makeLeg(0.032, 0.05);
  const legBL = makeLeg(-0.034, -0.05);
  const legBR = makeLeg(0.034, -0.05);

  // Articulated Noble Maine Coon Head Pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.028, 0.078);
  bodyPivot.add(headPivot);

  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.046, 18, 16)), matFur);
  skull.scale.set(1.06, 0.98, 1.0);
  skull.castShadow = true;
  headPivot.add(skull);

  // Fluffy cheek ruffs on either side of face
  const cheekGeo = track(new THREE.ConeGeometry(0.022, 0.044, 6));
  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(cheekGeo, matRuff);
    cheek.position.set(side * 0.042, -0.006, 0.012);
    cheek.rotation.set(0.18, 0, -side * 1.25);
    headPivot.add(cheek);
  });

  // Strong, boxy Maine Coon muzzle & chin
  const muzzle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.046, 0.028, 0.032)),
    matRuff
  );
  muzzle.position.set(0, -0.012, 0.039);
  headPivot.add(muzzle);

  [-0.014, 0.014].forEach((wx) => {
    const pad = new THREE.Mesh(track(new THREE.SphereGeometry(0.015, 10, 8)), matRuff);
    pad.scale.set(1.08, 0.85, 0.92);
    pad.position.set(wx, -0.013, 0.049);
    headPivot.add(pad);
  });

  const nose = new THREE.Mesh(track(new THREE.SphereGeometry(0.0072, 10, 8)), matNoseBlack);
  nose.scale.set(1.3, 0.88, 0.72);
  nose.position.set(0, -0.004, 0.059);
  headPivot.add(nose);

  const callMouth = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.009, 8, 8)),
    matMouthPink
  );
  callMouth.scale.set(0.95, 0.01, 0.55);
  callMouth.position.set(0, -0.022, 0.054);
  callMouth.visible = false;
  headPivot.add(callMouth);

  // Expressive eyes: sleeping arcs, piercing amber-olive Maine Coon eyes, & happy ^ ^ crescents
  const closedEyeMeshes: THREE.Mesh[] = [];
  const openEyeGroups: THREE.Group[] = [];
  const happyEyeMeshes: THREE.Mesh[] = [];
  [-0.019, 0.019].forEach((ex, i) => {
    const closedEye = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0075, 0.002, 6, 10, Math.PI)),
      matEyeLine
    );
    closedEye.rotation.x = Math.PI;
    closedEye.position.set(ex, 0.009, 0.044);
    headPivot.add(closedEye);
    closedEyeMeshes.push(closedEye);

    const openG = new THREE.Group();
    openG.position.set(ex, 0.01, 0.043);
    openG.rotation.z = i === 0 ? -0.14 : 0.14;
    const iris = new THREE.Mesh(track(new THREE.SphereGeometry(0.0078, 12, 10)), matEyeIris);
    iris.scale.set(1.12, 0.86, 0.55);
    openG.add(iris);
    const pupil = new THREE.Mesh(track(new THREE.SphereGeometry(0.0048, 8, 8)), matPupil);
    pupil.scale.set(0.62, 1.0, 0.4);
    pupil.position.z = 0.0034;
    openG.add(pupil);
    const glint = new THREE.Mesh(track(new THREE.SphereGeometry(0.0018, 6, 6)), matCatchlight);
    glint.position.set(0.0022, 0.0024, 0.0052);
    openG.add(glint);
    openG.visible = false;
    headPivot.add(openG);
    openEyeGroups.push(openG);

    const happyEye = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0085, 0.0024, 6, 12, Math.PI)),
      matEyeIris
    );
    happyEye.position.set(ex, 0.007, 0.045);
    happyEye.visible = false;
    headPivot.add(happyEye);
    happyEyeMeshes.push(happyEye);
  });

  // Fine long delicate whiskers framing the white Maine Coon muzzle (grouped for cool-breeze twitch)
  const whiskerPivots: THREE.Group[] = [];
  [-1, 1].forEach((side) => {
    const wp = new THREE.Group();
    [-0.007, 0, 0.007].forEach((dy, idx) => {
      const wGeo = track(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(side * 0.018, -0.012 + dy * 0.5, 0.052),
          new THREE.Vector3(side * 0.072, -0.015 + dy * 2.4, 0.036 + idx * 0.003),
        ])
      );
      wp.add(new THREE.Line(wGeo, matWhisker));
    });
    headPivot.add(wp);
    whiskerPivots.push(wp);
  });

  // Tall, large pointed Maine Coon ears with iconic lynx ear-tip tufts & smoky ear furnishings
  const earPivots: THREE.Group[] = [];
  [-0.028, 0.028].forEach((ex, idx) => {
    const ePivot = new THREE.Group();
    ePivot.position.set(ex, 0.036, -0.004);
    ePivot.rotation.z = idx === 0 ? 0.16 : -0.16;

    const outerEar = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.021, 0.052, 6)),
      matFur
    );
    outerEar.position.y = 0.024;
    outerEar.scale.set(0.92, 1.0, 0.58);
    outerEar.castShadow = true;
    ePivot.add(outerEar);

    // Signature Maine Coon lynx tip plume rising straight from the ear tip!
    const lynxTip = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.0055, 0.022, 5)),
      matDarkTuft
    );
    lynxTip.position.set(0, 0.056, 0);
    lynxTip.rotation.z = idx === 0 ? 0.08 : -0.08;
    ePivot.add(lynxTip);

    // Smoky silvery inner ear fluff tufts
    const earFluff = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.013, 0.032, 5)),
      matEarFluff
    );
    earFluff.position.set(idx === 0 ? 0.004 : -0.004, 0.02, 0.006);
    earFluff.rotation.z = idx === 0 ? -0.25 : 0.25;
    earFluff.scale.set(0.9, 1, 0.35);
    ePivot.add(earFluff);

    headPivot.add(ePivot);
    earPivots.push(ePivot);
  });

  // Massive extra-plush continuous Maine Coon plume tail (smooth tapered loft, zero segmented gaps)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.008, -0.082);
  bodyPivot.add(tailPivot);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.012, 0.016, -0.048),
    new THREE.Vector3(0.036, 0.044, -0.088),
    new THREE.Vector3(0.068, 0.072, -0.106),
  ]);
  const tailTubeSegs = 28;
  const tailRadSegs = 12;
  const tailGeo = track(new THREE.TubeGeometry(tailCurve, tailTubeSegs, 0.022, tailRadSegs, false));
  // Smooth organic radius envelope: slender base -> plush fluffy mid-plume -> soft rounded tip
  const tailPosAttr = tailGeo.attributes.position as THREE.BufferAttribute;
  const centerPt = new THREE.Vector3();
  const vPt = new THREE.Vector3();
  for (let i = 0; i <= tailTubeSegs; i++) {
    const t = i / tailTubeSegs;
    tailCurve.getPointAt(t, centerPt);
    const radiusScale = 0.72 + Math.sin(Math.pow(t, 0.78) * Math.PI) * 0.72 - t * 0.34;
    for (let j = 0; j <= tailRadSegs; j++) {
      const idx = i * (tailRadSegs + 1) + j;
      vPt.fromBufferAttribute(tailPosAttr, idx);
      vPt.sub(centerPt).multiplyScalar(Math.max(0.28, radiusScale)).add(centerPt);
      tailPosAttr.setXYZ(idx, vPt.x, vPt.y, vPt.z);
    }
  }
  tailGeo.computeVertexNormals();
  const tailCore = new THREE.Mesh(tailGeo, matFur);
  tailCore.castShadow = true;
  tailPivot.add(tailCore);

  // Soft tapered tail tip cap so the plume silhouette ends smoothly
  const tailTipPt = tailCurve.getPointAt(1);
  const tailTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.012, 10, 8)), matRuff);
  tailTip.position.copy(tailTipPt);
  tailTip.scale.set(0.95, 0.95, 1.2);
  tailTip.castShadow = true;
  tailPivot.add(tailTip);

  // Subtle floating 3D blush-pink hearts visible only while being petted (zero HTML popups)
  const heartGeo = track(createHeartGeometry());
  const heartMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe87d91,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const happyHeartsGroup = new THREE.Group();
  const heartMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const h = new THREE.Mesh(heartGeo, heartMat);
    h.visible = false;
    happyHeartsGroup.add(h);
    heartMeshes.push(h);
  }
  catRoot.add(happyHeartsGroup);

  // Subtle soft 3D attention ripple ring floating near the head when cat trills for pets
  const callRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf7e3d4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const callRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.032, 0.003, 6, 20)), callRingMat);
  callRing.position.set(0.02, 0.16, 0.08);
  callRing.visible = false;
  catRoot.add(callRing);

  // Generous invisible hitbox moving with the larger cat for effortless click, double-click & swipe petting
  const hitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.28, 0.22, 0.3)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitbox.position.y = 0.085;
  hitbox.userData.interactiveId = 'desk-cat';
  catRoot.add(hitbox);

  let catState: CatState = createInitialCatState();
  const _tmpHead = new THREE.Vector3();
  const _tmpBack = new THREE.Vector3();

  const applyPose = (
    pose: ReturnType<typeof stepCatBehavior>['pose'],
    elapsed: number,
    sync?: RoommateCatSync
  ) => {
    const intro = sync?.introOverride;
    const personPet = Math.max(
      0,
      Math.min(1, intro ? intro.petAmount : (sync?.personPettingAmount ?? 0))
    );
    const lookAtAmt = intro ? 0 : Math.max(0, Math.min(1, sync?.lookAtPersonAmount ?? 0));
    const slowBlinkAmt = Math.max(
      0,
      Math.min(1, intro ? intro.slowBlinkAmount : (sync?.slowBlinkAmount ?? 0))
    );
    const heldAmt = intro ? Math.max(0, Math.min(1, intro.heldAmount)) : 0;
    const interrupt = !intro && sync?.interruptOffset?.active ? sync.interruptOffset : undefined;
    const interruptActive = Boolean(interrupt);
    const interruptWalk = interrupt ? Math.max(0, Math.min(1, interrupt.walkAmount)) : 0;
    const interruptNudge = interrupt ? Math.max(0, Math.min(1, interrupt.nudgeAmount)) : 0;
    const sniffAmt = interrupt ? Math.max(0, Math.min(1, interrupt.sniffAmount)) : 0;
    const tiltAmt = interrupt ? Math.max(-1, Math.min(1, interrupt.headTiltAmount)) : 0;
    const pawTapAmt = interrupt ? Math.max(0, Math.min(1, interrupt.pawTapAmount)) : 0;
    const watchAmt = interrupt ? Math.max(0, Math.min(1, interrupt.watchAmount)) : 0;

    if (intro) {
      catRoot.position.set(intro.pos.x, intro.pos.y, intro.pos.z);
      catRoot.rotation.y = intro.yaw;
    } else {
      catRoot.position.set(
        pose.pos.x + (interrupt ? interrupt.x : 0),
        pose.pos.y + (interrupt ? interrupt.y : 0),
        pose.pos.z + (interrupt ? interrupt.z : 0)
      );
      catRoot.rotation.y = pose.yaw + (interrupt ? interrupt.yawOffset : 0);
    }

    const standY = 0.076;
    const sleepY = 0.044;
    // Gently stand up whenever approaching Geetha's keyboard hand or investigating the mouse;
    // keep a relaxed loaf / cradled tuck during the cinematic lap-to-cushion intro.
    const curl = intro
      ? 0.92 * (1 - heldAmt * 0.34)
      : interruptActive
        ? pose.curlFactor * Math.max(0, 1 - Math.min(1, interruptWalk * 2.2 + 0.85))
        : pose.curlFactor;
    const stretch = intro ? 0 : pose.stretchFactor;

    const isJumping = !intro && pose.jumpAmount > 0.05;
    if (isJumping) {
      const jp = pose.jumpPhase;
      if (jp < 0.2) {
        // Crouch takeoff anticipation
        const ct = jp / 0.2;
        bodyPivot.position.y = standY - ct * 0.026;
        bodyPivot.rotation.set(-ct * 0.22, 0, 0);
        torso.scale.set(1.12, 0.92, 0.98);
        headPivot.position.set(0, 0.024, 0.074);
        legFL.rotation.x = -0.38 * ct;
        legFR.rotation.x = -0.38 * ct;
        legBL.rotation.x = 0.62 * ct;
        legBR.rotation.x = 0.62 * ct;
        tailPivot.rotation.set(-0.18, pose.tailWag, 0);
      } else if (jp <= 0.82) {
        // Full airborne parabolic leap — front paws forward, hind legs back, tail streamed
        const ft = (jp - 0.2) / 0.62;
        const pitch = Math.cos(ft * Math.PI) * -0.48;
        const airStretch = Math.sin(ft * Math.PI);
        bodyPivot.position.y = standY + airStretch * 0.01;
        bodyPivot.rotation.set(pitch, 0, 0);
        torso.scale.set(1.04, 1.08 + airStretch * 0.18, 0.92);
        headPivot.position.set(0, 0.032, 0.088);
        legFL.rotation.x = -0.96 * (0.6 + 0.4 * airStretch);
        legFR.rotation.x = -0.92 * (0.6 + 0.4 * airStretch);
        legBL.rotation.x = 0.96 * (0.6 + 0.4 * airStretch);
        legBR.rotation.x = 0.92 * (0.6 + 0.4 * airStretch);
        tailPivot.rotation.set(-0.36, 0, 0);
      } else {
        // Soft cushioned landing compression
        const lt = (jp - 0.82) / 0.18;
        const squash = Math.sin(lt * Math.PI);
        bodyPivot.position.y = standY - squash * 0.024;
        bodyPivot.rotation.set(squash * 0.14, 0, 0);
        torso.scale.set(1.08 + squash * 0.08, 0.98 - squash * 0.06, 0.96);
        headPivot.position.set(0, 0.026, 0.076);
        legFL.rotation.x = -0.42 * squash;
        legFR.rotation.x = -0.42 * squash;
        legBL.rotation.x = 0.42 * squash;
        legBR.rotation.x = 0.42 * squash;
        tailPivot.rotation.set(-0.18 * squash + pose.tailLift * 0.35, 0, 0);
      }
    } else {
      // Synchronized natural reaction when Geetha gently pets the cat or cat investigates mouse:
      const leanUp = personPet * 0.01 + interruptNudge * 0.004 - sniffAmt * 0.008;
      bodyPivot.position.y = sleepY + (standY - sleepY) * (1 - curl) - stretch * 0.015 + leanUp;
      bodyPivot.rotation.set(
        stretch * 0.24 - personPet * 0.06 - interruptNudge * 0.05 + sniffAmt * 0.14 + watchAmt * 0.04,
        0,
        pose.bodyRoll + personPet * Math.sin(elapsed * 2.2) * 0.025
      );
      torso.scale.set(
        1.08 + curl * 0.14,
        1.0 - curl * 0.1 + stretch * 0.16 + personPet * 0.03,
        0.94 * pose.breathScale - curl * 0.06
      );

      headPivot.position.set(
        curl * 0.022 + interruptNudge * 0.004,
        0.028 - curl * 0.01 + stretch * 0.018 + personPet * 0.009 + interruptNudge * 0.006 - sniffAmt * 0.014,
        0.078 - curl * 0.014 + interruptNudge * 0.014 + sniffAmt * 0.016
      );
    }

    // Mutual gaze: softly turn cat's head toward Geetha's face (clamped within natural feline neck range)
    let lookYaw = 0;
    let lookPitch = 0;
    if (lookAtAmt > 0.04 && sync?.personFaceWorld && !isJumping) {
      const dx = sync.personFaceWorld.x - catRoot.position.x;
      const dy = sync.personFaceWorld.y - (catRoot.position.y + 0.22);
      const dz = sync.personFaceWorld.z - catRoot.position.z;
      const horiz = Math.max(0.2, Math.hypot(dx, dz));
      const worldYawToPerson = Math.atan2(dx, dz);
      let relYaw = worldYawToPerson - catRoot.rotation.y;
      while (relYaw > Math.PI) relYaw -= Math.PI * 2;
      while (relYaw < -Math.PI) relYaw += Math.PI * 2;
      lookYaw = Math.max(-0.68, Math.min(0.68, relYaw)) * lookAtAmt;
      lookPitch = Math.max(-0.34, Math.min(0.18, -Math.atan2(dy, horiz))) * lookAtAmt;
    }

    const breezeReact = Math.max(0, Math.min(1, pose.breezeReactAmount ?? 0));
    const sniffBob = sniffAmt * (0.28 + Math.sin(elapsed * 18.0) * 0.045);
    const petHeadLift = -personPet * 0.14 + Math.sin(elapsed * 3.1) * 0.04 * personPet - interruptNudge * 0.1;
    headPivot.rotation.set(
      pose.headPitch + petHeadLift + lookPitch + sniffBob + watchAmt * 0.16,
      pose.headYaw + Math.sin(elapsed * 2.1) * 0.12 * personPet + lookYaw,
      pose.callingAmount * 0.14 + pose.bodyRoll * 0.6 + personPet * 0.08 + interruptNudge * 0.06 + tiltAmt * 0.34 + breezeReact * Math.sin(elapsed * 1.9) * 0.08
    );

    const petStirAwake = personPet > 0.14 && personPet <= 0.38;
    const petBlissEyes = personPet > 0.38;
    const slowBlinkClosing = slowBlinkAmt > 0.25;
    const gazeEyesOpen =
      (lookAtAmt > 0.22 || interruptActive || watchAmt > 0.15) &&
      !slowBlinkClosing &&
      !pose.happyEyes &&
      !petBlissEyes;
    const showClosed = (pose.eyesClosed && !gazeEyesOpen && !petStirAwake && !petBlissEyes && !pose.happyEyes) || (slowBlinkClosing && !pose.happyEyes && !petBlissEyes);
    const showOpen = (!pose.eyesClosed || petStirAwake || gazeEyesOpen) && !showClosed && !pose.happyEyes && !petBlissEyes;
    closedEyeMeshes.forEach((m) => (m.visible = showClosed));
    openEyeGroups.forEach((g) => (g.visible = showOpen));
    happyEyeMeshes.forEach((m) => (m.visible = pose.happyEyes || petBlissEyes));

    callMouth.visible = pose.yawnAmount > 0.1;
    callMouth.scale.y = Math.max(0.01, pose.yawnAmount * 1.15);

    earPivots[0].rotation.z = 0.16 + pose.earTwitch - personPet * 0.08 + lookAtAmt * 0.05 + watchAmt * 0.09;
    earPivots[1].rotation.z = -0.16 - pose.earTwitchR + personPet * 0.08 - lookAtAmt * 0.05 - watchAmt * 0.09;

    // Gentle cool-breeze whisker twitch (strictly 0 when window is closed)
    if (whiskerPivots.length === 2) {
      const wTwitch = breezeReact > 0.04 ? Math.pow(Math.max(0, Math.sin(elapsed * 2.4)), 6) * Math.sin(elapsed * 22.0) * 0.085 * breezeReact : 0;
      const wSway = breezeReact > 0.04 ? Math.sin(elapsed * 3.1 + 0.7) * 0.035 * breezeReact : 0;
      whiskerPivots[0].rotation.y = wTwitch + wSway;
      whiskerPivots[1].rotation.y = -wTwitch * 0.88 - wSway;
      whiskerPivots[0].rotation.z = wSway * 0.7;
      whiskerPivots[1].rotation.z = -wSway * 0.7;
    }

    if (!isJumping) {
      const effectiveWalk = Math.max(pose.walkAmount, interruptWalk);
      const effectiveCycle = interruptWalk > pose.walkAmount ? elapsed * 9.5 : pose.walkCycle;
      const wAmp = effectiveWalk * 0.46;
      const sA = Math.sin(effectiveCycle) * wAmp;
      const sB = Math.sin(effectiveCycle + Math.PI) * wAmp;
      const kneadL = personPet * Math.sin(elapsed * 4.4) * 0.08;
      // Gentle inquisitive paw tap reaching lightly toward the mouse (stops cleanly above desk/mouse)
      const kneadR =
        personPet * Math.cos(elapsed * 4.4) * 0.08 +
        interruptNudge * -0.16 +
        pawTapAmt * -0.58;

      if (heldAmt > 0.05) {
        // Gently tucked paws while cradled cleanly in Geetha's hands
        const tuck = 0.88 + heldAmt * 0.28;
        legFL.rotation.x = -tuck;
        legFR.rotation.x = -tuck;
        legBL.rotation.x = tuck * 0.92;
        legBR.rotation.x = tuck * 0.92;
      } else if (curl > 0.55) {
        legFL.rotation.x = -1.25 * curl + pose.pawTwitchL + kneadL;
        legFR.rotation.x = -1.25 * curl + pose.pawTwitchR + kneadR;
        legBL.rotation.x = 1.2 * curl;
        legBR.rotation.x = 1.2 * curl;
      } else if (stretch > 0.1) {
        legFL.rotation.x = -0.82 * stretch;
        legFR.rotation.x = -0.82 * stretch;
        legBL.rotation.x = 0.22 * stretch;
        legBR.rotation.x = 0.22 * stretch;
      } else {
        legFL.rotation.x = sA + pose.pawTwitchL * 0.4 + kneadL;
        legBR.rotation.x = sA;
        legFR.rotation.x = sB + pose.pawTwitchR * 0.4 + kneadR;
        legBL.rotation.x = sB;
      }

      tailPivot.rotation.set(
        -curl * 0.16 + pose.tailLift * 0.44 + personPet * 0.28 + (interruptActive ? 0.24 : 0),
        curl * 1.38 +
          pose.tailWag +
          Math.sin(elapsed * (watchAmt > 0.2 ? 4.6 : 3.4)) *
            (0.24 * Math.max(personPet, interruptActive ? 0.72 : 0) + watchAmt * 0.18),
        -curl * 0.14
      );
    }

    // Floating happy 3D hearts when petted
    const showHearts = pose.happyAmount > 0.04;
    heartMat.opacity = showHearts ? Math.min(0.95, pose.happyAmount * 1.15) : 0;
    heartMeshes.forEach((h, idx) => {
      h.visible = showHearts;
      if (!showHearts) return;
      const t = (elapsed * 1.15 + idx * 0.34) % 1;
      h.position.set(
        (idx - 1) * 0.055 + Math.sin(elapsed * 3.5 + idx) * 0.015,
        0.165 + t * 0.14,
        0.05 + (idx % 2) * 0.02
      );
      h.rotation.y = elapsed * 1.8 + idx;
      const s = 0.72 + (1 - Math.abs(t - 0.5) * 2) * 0.45;
      h.scale.setScalar(s);
    });

    // Subtle pulsing ivory sound ring when cat meows asking for pets
    const showCall = pose.callingAmount > 0.08 && !showHearts && !isJumping;
    callRing.visible = showCall;
    if (showCall) {
      const pulse = (elapsed * 1.6) % 1;
      callRingMat.opacity = (1 - pulse) * pose.callingAmount * 0.72;
      const rs = 0.7 + pulse * 1.35;
      callRing.scale.setScalar(rs);
      callRing.position.set(0.02, 0.165 + pulse * 0.04, 0.085);
    }
  };

  applyPose(stepCatBehavior(catState, 0, 0).pose, 0);

  const setHovered = (hovered: boolean) => {
    matFur.emissive.setHex(hovered ? 0xe8bfc5 : 0x000000);
    matFur.emissiveIntensity = hovered ? 0.18 : 0;
    matRuff.emissive.setHex(hovered ? 0xe8bfc5 : 0x000000);
    matRuff.emissiveIntensity = hovered ? 0.15 : 0;
  };

  const disturb = (): boolean => {
    const prevPhase = catState.phase;
    catState = disturbCat(catState);
    return catState.phase !== prevPhase;
  };

  const pet = (): void => {
    catState = petCat(catState);
  };

  const triggerStretch = (): boolean => {
    const prevPhase = catState.phase;
    catState = triggerCatStretch(catState);
    return catState.phase !== prevPhase;
  };

  const getPetTargetsWorld = (outHead: THREE.Vector3, outBack: THREE.Vector3) => {
    catRoot.updateMatrixWorld(true);
    headPivot.getWorldPosition(_tmpHead);
    torso.getWorldPosition(_tmpBack);
    // Exact scaled fur top surface offsets (catRoot.scale = ADULT_CAT_SCALE)
    outHead.set(_tmpHead.x, _tmpHead.y + 0.039 * ADULT_CAT_SCALE, _tmpHead.z);
    outBack.set(_tmpBack.x, _tmpBack.y + 0.043 * ADULT_CAT_SCALE, _tmpBack.z);
  };

  const update = (
    dt: number,
    elapsed: number,
    reducedMotion: boolean,
    sync?: number | RoommateCatSync
  ) => {
    if (reducedMotion && catState.phase !== 'sleeping' && catState.phase !== 'happy') {
      catState = {
        ...catState,
        phase: 'sleeping',
        currentSpot: catState.targetSpot,
        phaseElapsed: 0,
      };
    }
    const normalizedSync: RoommateCatSync | undefined =
      typeof sync === 'number' ? { personPettingAmount: sync } : sync;
    const { state, pose } = stepCatBehavior(
      catState,
      normalizedSync?.introOverride ? 0 : dt,
      elapsed,
      normalizedSync?.windowOpenMix ?? 0,
      Boolean(normalizedSync?.interactionLocked || normalizedSync?.introOverride)
    );
    catState = state;
    applyPose(pose, elapsed, reducedMotion ? undefined : normalizedSync);
  };

  const walkToSpot = (targetSpot: CatSpotId): boolean => {
    if (
      catState.currentSpot === targetSpot ||
      catState.phase === 'walking' ||
      catState.phase === 'jumping' ||
      catState.phase === 'waking'
    ) {
      return false;
    }
    const path = getCatPathWaypoints(catState.currentSpot, targetSpot);
    catState = {
      ...catState,
      phase: 'waking',
      targetSpot,
      phaseElapsed: 0,
      visitCount: catState.visitCount + 1,
      callingTimer: 0,
      energy: 0.88,
      path,
      pathLength: computePolylineLength(path),
    };
    return true;
  };

  const getWorldPose = () => ({
    pos: {
      x: catRoot.position.x,
      y: catRoot.position.y,
      z: catRoot.position.z,
    },
    yaw: catRoot.rotation.y,
  });

  const wakeForCarry = (): boolean => {
    if (catState.phase === 'sleeping' || catState.phase === 'sleeping_stretch') {
      catState = {
        ...catState,
        phase: 'waking',
        phaseElapsed: 0,
        callingTimer: 0,
      };
      return true;
    }
    return false;
  };

  const settleOnSpot = (spot: CatSpotId): void => {
    const def = CAT_SLEEPING_SPOTS[spot];
    catState = {
      ...catState,
      currentSpot: spot,
      targetSpot: spot,
      phase: 'settling',
      phaseElapsed: 0,
      path: [],
      pathLength: 0,
      callingTimer: 0,
    };
    catRoot.position.set(def.pos.x, def.pos.y, def.pos.z);
    catRoot.rotation.y = def.restYaw;
  };

  return {
    propsGroup,
    catRoot,
    hitbox,
    getState: () => ({
      spot: catState.currentSpot,
      phase: catState.phase,
      visits: catState.visitCount,
      pets: catState.petCount,
      wantsPetCalls: catState.wantsPetCalls,
      calling: catState.callingTimer > 0,
    }),
    setHovered,
    disturb,
    pet,
    triggerStretch,
    walkToSpot,
    getWorldPose,
    wakeForCarry,
    settleOnSpot,
    getPetTargetsWorld,
    update,
  };
}
