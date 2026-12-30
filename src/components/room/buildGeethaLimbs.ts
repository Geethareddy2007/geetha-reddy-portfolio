import * as THREE from 'three';
import {
  LEG_SHIN_LEN,
  LEG_SOLE_OFFSET_Y,
  LEG_THIGH_LEN,
} from '../../utils/footIKLogic';
import type { FingerPose, FiveFingerPose, IntroLegPose } from '../../utils/introSequenceLogic';

export interface ArticulatedFingerRig {
  proximalPivot: THREE.Group;
  intermediatePivot: THREE.Group | null;
  distalPivot: THREE.Group;
  isThumb: boolean;
}

export interface ArticulatedHandRig {
  wristPivot: THREE.Group;
  fingers: ArticulatedFingerRig[];
}

export interface ArticulatedLegRig {
  hipPivot: THREE.Group;
  hipSpinPivot: THREE.Group;
  kneePivot: THREE.Group;
  anklePivot: THREE.Group;
}

interface BuildHandParams {
  side: -1 | 1;
  matSkin: THREE.Material;
  matNail: THREE.Material;
  matGold?: THREE.Material;
  track: <T extends { dispose: () => void }>(res: T) => T;
}

interface BuildLegParams {
  side: -1 | 1;
  matTrousers: THREE.Material;
  matSkin: THREE.Material;
  matSneakerWhite: THREE.Material;
  matSneakerSole: THREE.Material;
  matAccentBlush: THREE.Material;
  matStripeSage?: THREE.Material;
  matWalnutLeather?: THREE.Material;
  matGold?: THREE.Material;
  track: <T extends { dispose: () => void }>(res: T) => T;
}

/**
 * Anatomically sculpted anime-style palm profile:
 * narrow graceful wrist flaring subtly across the metacarpals with a curved knuckle arch.
 */
function buildPalmGeometry(side: -1 | 1): THREE.ExtrudeGeometry {
  const s = side;
  const shape = new THREE.Shape();
  // XY shape extruded along thickness then rotated to lie flat in XZ (fingers point -Z)
  shape.moveTo(-0.02 * s, 0.0);
  shape.bezierCurveTo(-0.024 * s, -0.012, -0.027 * s, -0.036, -0.023 * s, -0.05); // thumb/radial edge
  shape.quadraticCurveTo(-0.008 * s, -0.055, 0.004 * s, -0.054); // arched knuckle line (index-middle)
  shape.quadraticCurveTo(0.018 * s, -0.052, 0.027 * s, -0.044); // ring-pinky slope
  shape.bezierCurveTo(0.028 * s, -0.03, 0.024 * s, -0.012, 0.019 * s, 0.0); // ulnar/pinky edge
  shape.quadraticCurveTo(0.0, 0.005, -0.02 * s, 0.0); // wrist heel

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.0042,
    bevelSize: 0.0036,
    bevelSegments: 3,
    curveSegments: 14,
  });
  // Center palm thickness across Y=0 and orient fingers forward along local -Z
  geo.translate(0, 0, -0.005);
  geo.rotateX(Math.PI / 2);
  // Subtle natural transverse palm arch (dorsal side +Y gently rounded, palmar -Y slightly cupped)
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const arch = Math.max(0, 1 - (x / 0.032) * (x / 0.032)) * 0.0028;
    const tipTaper = 1 - Math.min(0.28, Math.max(0, (-z - 0.02) / 0.04) * 0.28);
    pos.setY(i, y * tipTaper + arch);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Arched almond fingernail plate extending along local -Z (cuticle z=0 -> tip z=-1)
 * with exact UVs so the sheer rosy-nude base, milky ivory French tip, and fine gold
 * smile-line border align cleanly on every fingertip.
 */
function buildAlmondNailGeometry(): THREE.BufferGeometry {
  const segU = 10;
  const segV = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = cuticle, 1 = almond tip
    // Graceful almond width profile: softly rounded cuticle base -> sleek tapered almond point
    const baseRound = Math.sqrt(Math.max(0.001, Math.min(1, v / 0.24)));
    const tipTaper = v < 0.34 ? 1.0 : Math.pow(Math.max(0, 1 - (v - 0.34) / 0.66), 0.62);
    const halfWidth = 0.5 * baseRound * tipTaper;
    // Slight natural lengthwise arch peaking mid-nail and curving down gently at tip
    const archLen = Math.sin(v * Math.PI * 0.88) * 0.14;
    const z = -v;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0..1 across nail width
      const nx = (u - 0.5) * 2.0; // -1..1
      const x = nx * halfWidth;
      // Smooth convex C-curve cross-section
      const y = archLen + (1.0 - nx * nx) * 0.26 * (0.55 + 0.45 * tipTaper);
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = (iv + 1) * (segU + 1) + iu;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Tiny sculpted 3D metallic gold ribbon bow charm seated across the French smile line. */
function createGoldNailBow(
  matGold: THREE.Material,
  track: <T extends { dispose: () => void }>(res: T) => T,
  scale = 1.0
): THREE.Group {
  const bow = new THREE.Group();
  bow.scale.setScalar(scale);

  const knot = new THREE.Mesh(track(new THREE.SphereGeometry(0.00072, 8, 6)), matGold);
  bow.add(knot);

  const loopGeo = track(new THREE.SphereGeometry(0.00105, 8, 6));
  const tailGeo = track(new THREE.CylinderGeometry(0.00024, 0.00046, 0.0022, 6));
  ([-1, 1] as const).forEach((s) => {
    const loop = new THREE.Mesh(loopGeo, matGold);
    loop.scale.set(1.22, 0.56, 0.72);
    loop.position.set(s * 0.00118, 0.00018, 0.0001);
    loop.rotation.y = s * 0.25;
    loop.rotation.z = s * 0.28;
    bow.add(loop);

    const tail = new THREE.Mesh(tailGeo, matGold);
    tail.position.set(s * 0.00068, -0.00005, 0.00115);
    tail.rotation.x = Math.PI * 0.52;
    tail.rotation.z = s * 0.42;
    bow.add(tail);
  });

  return bow;
}

/**
 * Anatomically modeled anime-inspired human hand:
 * - tapered wrist collar matched seamlessly to the sculpted forearm
 * - flat-arched extruded trapezoidal palm (zero mitten/blob look)
 * - rounded thenar thumb pad & subtle dorsal metacarpal contours
 * - opposable 2-phalanx thumb on angled CMC saddle mount
 * - 4 distinct 3-phalanx fingers (proximal + intermediate + distal) with MCP/PIP/DIP joints
 * - glossy almond sheer rosy-nude French tip nails with metallic gold smile-lines,
 *   sculpted 3D gold bow charms on the thumb & ring finger, and a dainty twin-crystal ring.
 */
export function buildArticulatedHand({
  side,
  matSkin,
  matNail,
  matGold,
  track,
}: BuildHandParams): ArticulatedHandRig {
  const wristPivot = new THREE.Group();
  const matCrystal = matGold
    ? track(
        new THREE.MeshPhysicalMaterial({
          color: 0xfefeff,
          roughness: 0.04,
          metalness: 0.12,
          clearcoat: 1.0,
          emissive: new THREE.Color(0xdbe8f8),
          emissiveIntensity: 0.35,
        })
      )
    : null;

  // Seamless oval wrist bridge matching tapered forearm end (local Z = +0.01 to -0.006)
  const wrist = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0205, 0.0245, 0.026, 14)),
    matSkin
  );
  wrist.rotation.x = Math.PI / 2;
  wrist.scale.set(1.06, 1.0, 0.68);
  wrist.position.set(0, 0.0, 0.006);
  wristPivot.add(wrist);

  // Subtle dorsal wrist bone (ulnar styloid) contour for realistic anime elegance
  const wristHead = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.006, 8, 6)),
    matSkin
  );
  wristHead.position.set(side * 0.017, 0.0055, 0.002);
  wristPivot.add(wristHead);

  // Sculpted flat-arched human palm
  const palm = new THREE.Mesh(track(buildPalmGeometry(side)), matSkin);
  wristPivot.add(palm);

  // Rounded thenar thumb eminence curving organically underneath thumb base
  const thenarPad = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0135, 10, 8)),
    matSkin
  );
  thenarPad.scale.set(0.95, 0.56, 1.45);
  thenarPad.position.set(-side * 0.017, -0.0035, -0.016);
  thenarPad.rotation.y = side * 0.34;
  wristPivot.add(thenarPad);

  // Soft hypothenar cushion along outer pinky palm edge
  const hypoPad = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.011, 8, 6)),
    matSkin
  );
  hypoPad.scale.set(0.8, 0.52, 1.65);
  hypoPad.position.set(side * 0.021, -0.003, -0.024);
  wristPivot.add(hypoPad);

  // Reusable UV-mapped arched almond fingernail plate (cuticle z=0 -> tip z=-1)
  const nailGeo = track(buildAlmondNailGeometry());

  // Helper to build a smoothly tapered cylindrical phalanx segment pointing along local -Z
  const makePhalanx = (rBase: number, rTip: number, len: number): THREE.Mesh => {
    const geo = track(new THREE.CylinderGeometry(rTip, rBase, len, 10));
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 0, -len * 0.5);
    return new THREE.Mesh(geo, matSkin);
  };

  // Opposable thumb on angled radial CMC saddle mount (index 0)
  // Left hand (side=-1): thumb is on inner (+X) edge; right hand (side=+1): thumb on inner (-X) edge
  const thumbMount = new THREE.Group();
  thumbMount.position.set(-side * 0.0255, -0.004, -0.018);
  thumbMount.rotation.set(-0.18, side * 0.72, side * 0.58);
  wristPivot.add(thumbMount);

  const thumbBaseJoint = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0068, 8, 8)),
    matSkin
  );
  thumbMount.add(thumbBaseJoint);

  const thumbProxPivot = new THREE.Group();
  thumbMount.add(thumbProxPivot);
  const thumbProxLen = 0.022;
  thumbProxPivot.add(makePhalanx(0.0068, 0.0059, thumbProxLen));

  const thumbDistPivot = new THREE.Group();
  thumbDistPivot.position.set(0, 0, -thumbProxLen);
  thumbProxPivot.add(thumbDistPivot);
  thumbDistPivot.add(
    new THREE.Mesh(track(new THREE.SphereGeometry(0.0058, 8, 8)), matSkin)
  );
  const thumbDistLen = 0.019;
  thumbDistPivot.add(makePhalanx(0.0057, 0.0046, thumbDistLen));

  const thumbTip = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0046, 8, 6)),
    matSkin
  );
  thumbTip.position.set(0, 0, -thumbDistLen);
  thumbDistPivot.add(thumbTip);

  const thumbNail = new THREE.Mesh(nailGeo, matNail);
  const thumbNailLen = 0.0138;
  thumbNail.scale.set(0.0086, 0.0032, thumbNailLen);
  thumbNail.position.set(0, 0.0044, -thumbDistLen * 0.44);
  thumbNail.rotation.x = 0.06;
  thumbDistPivot.add(thumbNail);

  // Sculpted 3D metallic gold bow charm across the thumb's French smile line
  if (matGold) {
    const thumbBow = createGoldNailBow(matGold, track, 1.02);
    thumbBow.position.set(0, 0.0055, -thumbDistLen * 0.44 - thumbNailLen * 0.58);
    thumbDistPivot.add(thumbBow);
  }

  const fingers: ArticulatedFingerRig[] = [
    {
      proximalPivot: thumbProxPivot,
      intermediatePivot: null,
      distalPivot: thumbDistPivot,
      isThumb: true,
    },
  ];

  // Four slender 3-phalanx fingers: [x, y, z, proxLen, midLen, distLen, baseRad, splayYaw]
  const fingerSpecs: Array<[number, number, number, number, number, number, number, number]> = [
    [-side * 0.0195, 0.0005, -0.0525, 0.021, 0.0145, 0.012, 0.0054, side * 0.065],  // index
    [-side * 0.0055, 0.0018, -0.0552, 0.024, 0.0165, 0.013, 0.0056, side * 0.012],  // middle
    [side * 0.009, 0.0008, -0.0532, 0.022, 0.015, 0.012, 0.0053, -side * 0.04],     // ring
    [side * 0.0225, -0.0018, -0.0462, 0.017, 0.012, 0.01, 0.0046, -side * 0.115],   // pinky
  ];

  fingerSpecs.forEach(([fx, fy, fz, proxLen, midLen, distLen, baseRad, splayYaw], fIdx) => {
    const baseMount = new THREE.Group();
    baseMount.position.set(fx, fy, fz);
    baseMount.rotation.y = splayYaw;
    wristPivot.add(baseMount);

    // Subtle dorsal knuckle (MCP) arch ridge
    const knuckle = new THREE.Mesh(
      track(new THREE.SphereGeometry(baseRad * 1.08, 8, 8)),
      matSkin
    );
    knuckle.scale.set(1.02, 0.88, 1.02);
    baseMount.add(knuckle);

    const proximalPivot = new THREE.Group();
    baseMount.add(proximalPivot);

    const rMid = baseRad * 0.88;
    const rDip = baseRad * 0.77;
    const rTip = baseRad * 0.68;

    proximalPivot.add(makePhalanx(baseRad, rMid, proxLen));

    // PIP middle knuckle joint
    const intermediatePivot = new THREE.Group();
    intermediatePivot.position.set(0, 0, -proxLen);
    proximalPivot.add(intermediatePivot);
    intermediatePivot.add(
      new THREE.Mesh(track(new THREE.SphereGeometry(rMid * 1.01, 8, 8)), matSkin)
    );
    intermediatePivot.add(makePhalanx(rMid, rDip, midLen));

    // DIP distal joint
    const distalPivot = new THREE.Group();
    distalPivot.position.set(0, 0, -midLen);
    intermediatePivot.add(distalPivot);
    distalPivot.add(
      new THREE.Mesh(track(new THREE.SphereGeometry(rDip * 1.0, 8, 8)), matSkin)
    );
    distalPivot.add(makePhalanx(rDip, rTip, distLen));

    // Rounded delicate fingertip pad
    const tipPad = new THREE.Mesh(
      track(new THREE.SphereGeometry(rTip, 8, 6)),
      matSkin
    );
    tipPad.scale.set(1.0, 0.88, 1.05);
    tipPad.position.set(0, -0.0004, -distLen);
    distalPivot.add(tipPad);

    // Dainty thin polished gold ring with two tiny crystal studs on the ring finger
    if (fIdx === 2 && matGold) {
      const ringBand = new THREE.Mesh(
        track(new THREE.TorusGeometry(baseRad * 0.99, 0.00095, 8, 18)),
        matGold
      );
      ringBand.position.set(0, 0, -proxLen * 0.42);
      proximalPivot.add(ringBand);

      if (matCrystal) {
        ([-1, 1] as const).forEach((cs) => {
          const gem = new THREE.Mesh(
            track(new THREE.SphereGeometry(0.00125, 8, 6)),
            matCrystal
          );
          gem.position.set(cs * 0.0013, baseRad * 1.18, -proxLen * 0.42);
          proximalPivot.add(gem);
        });
      }
    }

    // Glossy almond sheer rosy-nude French tip nail with metallic gold smile-line
    const nail = new THREE.Mesh(nailGeo, matNail);
    const nailLen = distLen * 0.96;
    nail.scale.set(rDip * 1.56, rTip * 0.68, nailLen);
    nail.position.set(0, rDip * 0.72, -distLen * 0.36);
    nail.rotation.x = 0.05;
    distalPivot.add(nail);

    // Sculpted 3D metallic gold mini bow charm across the ring finger smile line (matching reference nails)
    if (fIdx === 2 && matGold) {
      const ringBow = createGoldNailBow(matGold, track, 0.92);
      ringBow.position.set(0, rDip * 0.92, -distLen * 0.36 - nailLen * 0.56);
      distalPivot.add(ringBow);
    }

    fingers.push({
      proximalPivot,
      intermediatePivot,
      distalPivot,
      isThumb: false,
    });
  });

  return { wristPivot, fingers };
}

/** Applies smooth, anatomically balanced flexion across all 3 phalanges for all 5 fingers. */
export function applyHandFingerPose(
  hand: ArticulatedHandRig,
  pose: FiveFingerPose | readonly [number, number, number, number, number]
): void {
  for (let i = 0; i < 5; i++) {
    const f = hand.fingers[i];
    const entry = pose[i];
    let prox = 0;
    let dist = 0;
    if (typeof entry === 'number') {
      prox = entry * 0.76;
      dist = entry * 0.56;
    } else {
      const fp: FingerPose = entry;
      prox = fp.proximal;
      dist = fp.distal;
    }
    // Slight natural cascade so each finger articulates gracefully without clawing or merging
    if (f.isThumb) {
      f.proximalPivot.rotation.x = -prox * 0.68;
      f.distalPivot.rotation.x = -dist * 0.72;
    } else if (f.intermediatePivot) {
      f.proximalPivot.rotation.x = -prox * 0.74;
      f.intermediatePivot.rotation.x = -dist * 0.85;
      f.distalPivot.rotation.x = -dist * 0.55;
    } else {
      f.proximalPivot.rotation.x = -prox;
      f.distalPivot.rotation.x = -dist;
    }
  }
}

/**
 * Anatomically sculpted rounded-arch Oxford-Loafer sole profile (flat bottom at y = -LEG_SOLE_OFFSET_Y).
 */
function buildFootSoleGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // XY shape in foot footprint (narrower heel at +Y -> sculpted arch -> wider forefoot at -Y)
  shape.moveTo(-0.032, 0.056);
  shape.quadraticCurveTo(0.0, 0.068, 0.032, 0.056); // rounded heel back
  shape.bezierCurveTo(0.038, 0.034, 0.03, 0.0, 0.034, -0.028); // outer arch waist
  shape.bezierCurveTo(0.042, -0.06, 0.048, -0.095, 0.042, -0.13); // forefoot flare
  shape.quadraticCurveTo(0.022, -0.158, 0.0, -0.16); // rounded toe front
  shape.quadraticCurveTo(-0.024, -0.158, -0.042, -0.128);
  shape.bezierCurveTo(-0.046, -0.092, -0.036, -0.056, -0.028, -0.026); // subtle medial arch
  shape.bezierCurveTo(-0.025, 0.004, -0.038, 0.032, -0.032, 0.056);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.015,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.0025,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.rotateX(Math.PI / 2);
  // Align exact flat bottom of sole + bevel to y = -LEG_SOLE_OFFSET_Y (-0.054)
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -LEG_SOLE_OFFSET_Y - geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Contoured anime-style human leg wearing:
 * - relaxed vintage washed slate grey-blue wide-leg denim jeans draping cleanly over boots
 * - warm chestnut-tan suede platform shearling mini boots with plush ivory fur collars
 *
 * Exact lengths match footIKLogic.ts 1:1:
 *   LEG_THIGH_LEN = 0.375, LEG_SHIN_LEN = 0.402, LEG_SOLE_OFFSET_Y = 0.054.
 */
export function buildArticulatedLeg({
  side,
  matTrousers,
  matSkin,
  matSneakerWhite,
  matSneakerSole,
  matAccentBlush,
  matStripeSage,
  matWalnutLeather,
  matGold,
  track,
}: BuildLegParams): ArticulatedLegRig {
  const matSuede = matWalnutLeather ?? matSneakerSole;
  const matPlatformSole = matSneakerSole;
  const matShearling = matSneakerWhite;
  void matAccentBlush;
  void matStripeSage;
  void matGold;
  void matSkin;

  const hipPivot = new THREE.Group();
  hipPivot.rotation.order = 'YXZ';
  hipPivot.position.set(side * 0.104, 0, 0);

  // Inner axial thigh rotation pivot (external rotation for natural cross-legged folding)
  const hipSpinPivot = new THREE.Group();
  hipPivot.add(hipSpinPivot);

  // Smooth rounded denim hip cap bridging pelvis seamlessly
  const hipCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.074, 16, 12)),
    matTrousers
  );
  hipSpinPivot.add(hipCap);

  // Relaxed wide-leg vintage washed denim thigh profile (exact LEG_THIGH_LEN = 0.375)
  const thighProfile = [
    new THREE.Vector2(0.002, 0.0),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.072, 0.09),
    new THREE.Vector2(0.075, 0.2),
    new THREE.Vector2(0.077, 0.3),
    new THREE.Vector2(0.076, 0.35),
    new THREE.Vector2(0.072, LEG_THIGH_LEN),
    new THREE.Vector2(0.002, LEG_THIGH_LEN),
  ];
  const thighGeo = track(new THREE.LatheGeometry(thighProfile, 22));
  const thighMesh = new THREE.Mesh(thighGeo, matTrousers);
  thighMesh.position.y = -LEG_THIGH_LEN;
  hipSpinPivot.add(thighMesh);

  // Knee pivot for smooth zero-gap bending from 0° standing to 125° cross-legged
  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -LEG_THIGH_LEN, 0);
  hipSpinPivot.add(kneePivot);

  const kneeCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.066, 16, 12)),
    matTrousers
  );
  kneeCap.scale.set(1.0, 1.04, 1.06);
  kneePivot.add(kneeCap);

  // Full draped wide-leg denim lower leg flaring gently over the mini shearling boot cuff (exact LEG_SHIN_LEN = 0.402)
  const calfProfile = [
    new THREE.Vector2(0.002, 0.0),
    new THREE.Vector2(0.066, 0.0),
    new THREE.Vector2(0.065, 0.08),
    new THREE.Vector2(0.064, 0.2),
    new THREE.Vector2(0.065, 0.3),
    new THREE.Vector2(0.066, 0.36),
    new THREE.Vector2(0.065, LEG_SHIN_LEN),
    new THREE.Vector2(0.002, LEG_SHIN_LEN),
  ];
  const calfGeo = track(new THREE.LatheGeometry(calfProfile, 22));
  // Subtle natural drape fall at front/rear so wide-leg jeans read soft and lived-in
  const cp = calfGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cp.count; i++) {
    const y = cp.getY(i);
    const z = cp.getZ(i);
    if (z > 0) {
      const drapeWave = Math.sin((y / LEG_SHIN_LEN) * Math.PI) * 0.009;
      cp.setZ(i, z + drapeWave * (z / 0.066));
    }
  }
  calfGeo.computeVertexNormals();
  const calfMesh = new THREE.Mesh(calfGeo, matTrousers);
  calfMesh.position.y = -LEG_SHIN_LEN;
  kneePivot.add(calfMesh);

  // Clean wide-leg denim hem cuff ring resting lightly right above the shearling boot collar
  const hemRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0655, 0.0082, 8, 24)),
    matTrousers
  );
  hemRing.rotation.x = Math.PI / 2;
  hemRing.position.set(0, -LEG_SHIN_LEN + 0.034, 0);
  kneePivot.add(hemRing);

  // Subtle darker denim topstitch line inside the wide hem
  const stitchRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0672, 0.0024, 6, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0x45505c, roughness: 0.92 }))
  );
  stitchRing.rotation.x = Math.PI / 2;
  stitchRing.position.set(0, -LEG_SHIN_LEN + 0.045, 0);
  kneePivot.add(stitchRing);

  // Ankle pivot carrying the warm chestnut-tan suede platform shearling mini boot
  // Exact flat sole bottom sits precisely at local y = -LEG_SOLE_OFFSET_Y (-0.054)
  const anklePivot = new THREE.Group();
  anklePivot.position.set(0, -LEG_SHIN_LEN, 0);
  kneePivot.add(anklePivot);

  const shoeGroup = new THREE.Group();
  anklePivot.add(shoeGroup);

  // Chunky cocoa-brown platform sole (bottom flush at y = -LEG_SOLE_OFFSET_Y)
  const lowerPlatform = new THREE.Mesh(track(buildFootSoleGeometry()), matPlatformSole);
  lowerPlatform.scale.set(1.06, 1.0, 1.02);
  shoeGroup.add(lowerPlatform);

  const upperPlatform = new THREE.Mesh(track(buildFootSoleGeometry()), matPlatformSole);
  upperPlatform.scale.set(1.045, 0.98, 1.01);
  upperPlatform.position.set(0, 0.014, 0);
  shoeGroup.add(upperPlatform);

  // Soft warm chestnut-tan suede rounded mini-boot forefoot toe box
  const vampGeo = track(new THREE.SphereGeometry(0.048, 18, 14));
  const vp = vampGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < vp.count; i++) {
    let x = vp.getX(i);
    let y = vp.getY(i);
    let z = vp.getZ(i);
    if (y < 0) y *= 0.2;
    else y *= 0.88;
    if (z < 0) {
      z *= 2.38;
      const t = Math.min(1, -z / 0.114);
      x *= 1.04 - t * 0.16;
      y *= 1 - t * 0.24;
    } else {
      z *= 1.48;
      x *= 0.96;
    }
    vp.setXYZ(i, x, y, z);
  }
  vampGeo.computeVertexNormals();
  const bootUpper = new THREE.Mesh(vampGeo, matSuede);
  bootUpper.position.set(0, -0.022, -0.046);
  shoeGroup.add(bootUpper);

  // Structured short chestnut suede mini-boot ankle shaft
  const bootShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.046, 0.0475, 0.048, 18)),
    matSuede
  );
  bootShaft.scale.set(0.98, 1.0, 1.08);
  bootShaft.position.set(0, -0.002, 0.012);
  shoeGroup.add(bootShaft);

  // Subtle rounded suede piping seam arching around the mini-boot collar & instep
  const instepSeam = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0455, 0.0038, 6, 18, Math.PI)),
    matSuede
  );
  instepSeam.scale.set(0.98, 0.72, 1.4);
  instepSeam.position.set(0, -0.018, -0.032);
  shoeGroup.add(instepSeam);

  // Plush fluffy ivory-cream shearling fur lining rim peeking cleanly under wide denim hem
  const shearlingCollar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.046, 0.0155, 10, 22)),
    matShearling
  );
  shearlingCollar.rotation.x = Math.PI / 2;
  shearlingCollar.scale.set(1.02, 1.1, 1.0);
  shearlingCollar.position.set(0, 0.024, 0.012);
  shoeGroup.add(shearlingCollar);

  // Cozy inner shearling cuff fill so top opening looks lush and plush
  const shearlingFill = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.042, 0.04, 0.016, 16)),
    matShearling
  );
  shearlingFill.scale.set(0.96, 1.0, 1.06);
  shearlingFill.position.set(0, 0.017, 0.012);
  shoeGroup.add(shearlingFill);

  // Signature chestnut-tan suede rear heel pull-tab loop
  const heelTab = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.01, 0.0036, 6, 12, Math.PI)),
    matSuede
  );
  heelTab.rotation.y = Math.PI / 2;
  heelTab.rotation.z = -0.35;
  heelTab.position.set(0, 0.012, 0.058);
  shoeGroup.add(heelTab);

  return { hipPivot, hipSpinPivot, kneePivot, anklePivot };
}

/** Applies hip flexion, optional cross-legged abduction/external rotation, knee bend, and ankle articulation. */
export function applyLegPose(leg: ArticulatedLegRig, pose: IntroLegPose): void {
  // Right-hand rule around +X for forward axis -Z (with YXZ order on hipPivot):
  //   1. hipSpinPivot.Ry rotates the thigh around its long axis so knee bends inward horizontally when cross-legged
  //   2. hipPivot.Rx(+theta) swings thigh forward (-Z)
  //   3. hipPivot.Ry(hipYaw) opens knees gracefully across the cushion
  const hipSpin = pose.hipSpin ?? 0;
  const hipYaw = pose.hipYaw ?? 0;
  leg.hipPivot.rotation.set(pose.hipPitch, hipYaw, 0);
  leg.hipSpinPivot.rotation.y = hipSpin;
  leg.kneePivot.rotation.x = -pose.kneeBend;

  // Blend smoothly from level-preserving foot IK (hipSpin = 0) to relaxed cross-legged ankle angle
  const spinBlend = Math.min(1, Math.abs(hipSpin) / 0.8);
  const levelAnkleX = -pose.hipPitch + pose.kneeBend + pose.anklePitch;
  leg.anklePivot.rotation.set(
    levelAnkleX * (1 - spinBlend) + pose.anklePitch * spinBlend,
    pose.ankleYaw ?? 0,
    pose.ankleRoll ?? 0
  );
}
