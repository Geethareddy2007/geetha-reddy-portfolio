import * as THREE from 'three';
import type { SeasonId } from '../../utils/seasonalEnvironmentLogic';
import { blendLightingScalar, type LightingWeights } from '../../utils/roomLightingLogic';

export interface SeasonalDeskPotBundle {
  group: THREE.Group;
  hitbox: THREE.Mesh;
  setSeason: (season: SeasonId) => void;
  applyLightingWeights: (weights: LightingWeights) => void;
  setHovered: (hovered: boolean) => void;
  setParticlesActive: (active: boolean) => void;
  update: (dt: number, elapsed: number, reducedMotion: boolean, breezeStrength?: number) => void;
}

interface BuildSeasonalDeskPotParams {
  x: number;
  y: number;
  z: number;
  track: <T extends { dispose: () => void }>(res: T) => T;
}

interface BulbEntry {
  mat: THREE.MeshStandardMaterial;
  baseColor: number;
  phase: number;
}

export function buildSeasonalDeskPot({
  x,
  y,
  z,
  track,
}: BuildSeasonalDeskPotParams): SeasonalDeskPotBundle {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  // Shared tactile ceramic fluted pot base (color adapts slightly per season)
  const potMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf7efe5,
      roughness: 0.42,
      metalness: 0.04,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const potPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.088, 0),
    new THREE.Vector2(0.106, 0.08),
    new THREE.Vector2(0.122, 0.165),
    new THREE.Vector2(0.11, 0.165),
  ];
  const potMesh = new THREE.Mesh(track(new THREE.LatheGeometry(potPts, 20)), potMat);
  potMesh.castShadow = true;
  potMesh.receiveShadow = true;
  group.add(potMesh);

  const soilMat = track(new THREE.MeshStandardMaterial({ color: 0x49372d, roughness: 0.94 }));
  const soil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.102, 0.02, 16)), soilMat);
  soil.position.y = 0.15;
  group.add(soil);

  // Soft local point light for lamp-ON fairy glow (0 intensity when lamp is OFF)
  const fairyPointLight = new THREE.PointLight(0xffcf88, 0, 1.35, 2.0);
  fairyPointLight.position.set(0, 0.36, 0.08);
  group.add(fairyPointLight);

  const bulbsBySeason: Record<SeasonId, BulbEntry[]> = {
    winter: [],
    autumn: [],
    summer: [],
    spring: [],
  };

  const makeBulb = (
    parent: THREE.Group,
    season: SeasonId,
    bx: number,
    by: number,
    bz: number,
    hex: number,
    phase: number,
    radius = 0.0138
  ) => {
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: new THREE.Color(hex),
        emissiveIntensity: 0,
        roughness: 0.2,
        metalness: 0.05,
      })
    );
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(radius, 8, 8)), mat);
    bulb.position.set(bx, by, bz);
    parent.add(bulb);
    bulbsBySeason[season].push({ mat, baseColor: hex, phase });
  };

  // ------------------------------------------------------------------
  // 1. WINTER — Miniature Christmas Tree with ornaments, gold star & fairy lights
  // ------------------------------------------------------------------
  const winterGroup = new THREE.Group();
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4b38, roughness: 0.9 }));
  const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.028, 0.075, 10)), trunkMat);
  trunk.position.y = 0.185;
  winterGroup.add(trunk);

  const pineDark = track(new THREE.MeshStandardMaterial({ color: 0x264234, roughness: 0.78 }));
  const pineLight = track(new THREE.MeshStandardMaterial({ color: 0x345c44, roughness: 0.76 }));
  const tiers = [
    { r: 0.145, h: 0.17, y: 0.275, mat: pineDark },
    { r: 0.112, h: 0.16, y: 0.365, mat: pineLight },
    { r: 0.078, h: 0.14, y: 0.45, mat: pineDark },
    { r: 0.045, h: 0.1, y: 0.52, mat: pineLight },
  ];
  tiers.forEach((t) => {
    const cone = new THREE.Mesh(track(new THREE.ConeGeometry(t.r, t.h, 12)), t.mat);
    cone.position.y = t.y;
    cone.castShadow = true;
    winterGroup.add(cone);
  });

  // Glowing star topper
  const starMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffd778,
      emissive: new THREE.Color(0xffc95e),
      emissiveIntensity: 0,
      roughness: 0.22,
      metalness: 0.7,
    })
  );
  const star = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.028, 0)), starMat);
  star.position.y = 0.585;
  winterGroup.add(star);
  bulbsBySeason.winter.push({ mat: starMat, baseColor: 0xffc95e, phase: 0.4 });

  // Tiny blush & gold baubles + twinkling fairy lights spiraling around tree
  const winterColors = [0xffdf99, 0xf8c3cf, 0xfff5d6, 0xffd07a];
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const angle = i * 1.48;
    const by = 0.22 + t * 0.29;
    const radius = 0.132 * (1 - t * 0.72) + 0.008;
    makeBulb(
      winterGroup,
      'winter',
      Math.cos(angle) * radius,
      by,
      Math.sin(angle) * radius,
      winterColors[i % winterColors.length],
      i * 0.7
    );
  }

  // Snow-dusted pot rim accent
  const snowRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.112, 0.012, 8, 22)),
    track(new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.9 }))
  );
  snowRim.rotation.x = Math.PI / 2;
  snowRim.position.y = 0.16;
  winterGroup.add(snowRim);
  group.add(winterGroup);

  // ------------------------------------------------------------------
  // 2. AUTUMN — Mini pumpkin, russet/gold maple foliage, acorns & amber fairy lights
  // ------------------------------------------------------------------
  const autumnGroup = new THREE.Group();
  const pumpkinMat = track(new THREE.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.68 }));
  const pumpkin = new THREE.Mesh(track(new THREE.SphereGeometry(0.072, 14, 12)), pumpkinMat);
  pumpkin.scale.set(1.12, 0.82, 1.04);
  pumpkin.position.set(0.02, 0.205, 0.02);
  pumpkin.castShadow = true;
  autumnGroup.add(pumpkin);

  const stem = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.008, 0.013, 0.042, 7)),
    trunkMat
  );
  stem.position.set(0.02, 0.268, 0.02);
  stem.rotation.z = -0.22;
  autumnGroup.add(stem);

  const autumnLeafColors = [0xc2492c, 0xe59c38, 0xd8b24c, 0xa84c2a];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const h = 0.21 + (i % 3) * 0.055;
    const r = 0.06 + (i % 2) * 0.048;
    const leaf = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.045, 8, 6)),
      track(new THREE.MeshStandardMaterial({ color: autumnLeafColors[i % 4], roughness: 0.74 }))
    );
    leaf.scale.set(0.8, 1.35, 0.22);
    leaf.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
    leaf.rotation.set(0.5, -a, 0.35);
    autumnGroup.add(leaf);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7 + 0.3;
    makeBulb(
      autumnGroup,
      'autumn',
      Math.cos(a) * 0.11,
      0.24 + (i % 2) * 0.09,
      Math.sin(a) * 0.11,
      i % 2 === 0 ? 0xffbb66 : 0xff9a44,
      i * 0.9
    );
  }
  group.add(autumnGroup);

  // ------------------------------------------------------------------
  // 3. SUMMER — Lush sunny botanical pot with golden sunflowers & warm glow beads
  // ------------------------------------------------------------------
  const summerGroup = new THREE.Group();
  const summerLeafDark = track(new THREE.MeshStandardMaterial({ color: 0x3b6e4c, roughness: 0.68 }));
  const summerLeafBright = track(new THREE.MeshStandardMaterial({ color: 0x6ba368, roughness: 0.66 }));
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI * 2) / 10;
    const leaf = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.058, 10, 8)),
      i % 2 === 0 ? summerLeafDark : summerLeafBright
    );
    leaf.scale.set(0.58, 1.65, 0.22);
    leaf.position.set(Math.cos(a) * 0.072, 0.24 + (i % 2) * 0.035, Math.sin(a) * 0.072);
    leaf.rotation.set(0.45, -a, 0.28);
    summerGroup.add(leaf);
  }

  const petalMat = track(new THREE.MeshStandardMaterial({ color: 0xf7c948, roughness: 0.55 }));
  const centerMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3c28, roughness: 0.85 }));
  const bloomSpots = [
    [-0.045, 0.34, 0.03],
    [0.052, 0.36, -0.02],
    [0.0, 0.39, 0.025],
  ];
  bloomSpots.forEach(([fx, fy, fz], idx) => {
    const fg = new THREE.Group();
    fg.position.set(fx, fy, fz);
    fg.rotation.x = 0.22;
    fg.rotation.y = (idx - 1) * 0.35;
    for (let p = 0; p < 8; p++) {
      const pa = (p * Math.PI * 2) / 8;
      const pet = new THREE.Mesh(track(new THREE.SphereGeometry(0.022, 8, 6)), petalMat);
      pet.scale.set(0.65, 1.35, 0.32);
      pet.position.set(Math.cos(pa) * 0.032, Math.sin(pa) * 0.032, 0);
      pet.rotation.z = pa - Math.PI / 2;
      fg.add(pet);
    }
    const core = new THREE.Mesh(track(new THREE.SphereGeometry(0.02, 10, 8)), centerMat);
    core.position.z = 0.008;
    fg.add(core);
    summerGroup.add(fg);

    makeBulb(summerGroup, 'summer', fx + 0.02, fy - 0.035, fz + 0.04, 0xffe89e, idx * 1.1, 0.01);
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    makeBulb(summerGroup, 'summer', Math.cos(a) * 0.11, 0.22, Math.sin(a) * 0.11, 0xfff0b5, i * 0.8);
  }
  group.add(summerGroup);

  // ------------------------------------------------------------------
  // 4. SPRING — Delicate cherry-blossom / sakura branch pot with pastel fairy lights
  // ------------------------------------------------------------------
  const springGroup = new THREE.Group();
  const moss = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.102, 12, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0x8fb07a, roughness: 0.92 }))
  );
  moss.scale.set(1, 0.25, 1);
  moss.position.y = 0.16;
  springGroup.add(moss);

  const branchCurves = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.16, 0),
      new THREE.Vector3(-0.04, 0.28, 0.02),
      new THREE.Vector3(-0.1, 0.4, 0.04),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.16, 0),
      new THREE.Vector3(0.05, 0.27, -0.02),
      new THREE.Vector3(0.11, 0.39, -0.01),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.01, 0.16, 0),
      new THREE.Vector3(0.01, 0.32, 0.02),
      new THREE.Vector3(-0.02, 0.47, -0.01),
    ]),
  ];
  const branchMat = track(new THREE.MeshStandardMaterial({ color: 0x6f5143, roughness: 0.85 }));
  const blossomPink = track(new THREE.MeshStandardMaterial({ color: 0xf9cbd8, roughness: 0.55 }));
  const blossomCream = track(new THREE.MeshStandardMaterial({ color: 0xfff8f2, roughness: 0.52 }));
  branchCurves.forEach((curve, cIdx) => {
    const branch = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 12, 0.01, 6, false)), branchMat);
    springGroup.add(branch);
    for (let i = 1; i <= 5; i++) {
      const pt = curve.getPoint(i / 5);
      const fl = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.024, 8, 8)),
        (i + cIdx) % 2 === 0 ? blossomPink : blossomCream
      );
      fl.position.set(pt.x + (i % 2 === 0 ? 0.015 : -0.015), pt.y + 0.01, pt.z + 0.014);
      springGroup.add(fl);
      if (i % 2 === 1) {
        makeBulb(springGroup, 'spring', pt.x, pt.y - 0.01, pt.z + 0.022, 0xffe6f0, cIdx + i * 0.7, 0.01);
      }
    }
  });
  group.add(springGroup);

  // Invisible comfortable click hitbox covering pot + seasonal topper
  const hitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.62, 0.32)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitbox.position.y = 0.31;
  hitbox.userData.interactiveId = 'seasonal-pot';
  group.add(hitbox);

  let currentSeason: SeasonId = 'winter';
  let currentWeights: LightingWeights = { day: 0, evening: 0, night: 1 };
  let hovered = false;
  let particlesActive = true;
  let pulseBounce = 0;

  const syncPotLook = () => {
    winterGroup.visible = currentSeason === 'winter';
    autumnGroup.visible = currentSeason === 'autumn';
    summerGroup.visible = currentSeason === 'summer';
    springGroup.visible = currentSeason === 'spring';

    const potPalette: Record<SeasonId, number> = {
      winter: 0xf7efe5,
      autumn: 0xb97a5b,
      summer: 0xe69f7b,
      spring: 0xf3dde0,
    };
    potMat.color.setHex(potPalette[currentSeason]);
    potMat.emissive.setHex(hovered ? 0xe8bfc5 : 0x000000);
    potMat.emissiveIntensity = hovered ? 0.24 : 0;

    const lightPalette: Record<SeasonId, number> = {
      winter: 0xffd788,
      autumn: 0xffaa55,
      summer: 0xffe699,
      spring: 0xffd6e6,
    };
    fairyPointLight.color.setHex(lightPalette[currentSeason]);
  };

  const setSeason = (season: SeasonId) => {
    currentSeason = season;
    syncPotLook();
  };

  const applyLightingWeights = (weights: LightingWeights) => {
    currentWeights = weights;
  };

  const setHovered = (isHot: boolean) => {
    hovered = isHot;
    syncPotLook();
  };

  const setParticlesActive = (active: boolean) => {
    particlesActive = active;
    pulseBounce = 1;
  };

  const update = (dt: number, elapsed: number, reducedMotion: boolean, breezeStrength = 0) => {
    // Lamp-linked light intensity: OFF (0) in Day (lamp OFF), cozy glow in Evening & bright twinkle in Night (lamp ON)
    const lampOnFactor = blendLightingScalar(0, 0.72, 1.0, currentWeights);
    fairyPointLight.intensity = lampOnFactor * (particlesActive ? 0.92 : 0.56);

    const bulbs = bulbsBySeason[currentSeason];
    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i];
      if (lampOnFactor <= 0.01) {
        b.mat.emissiveIntensity = 0;
      } else {
        const twinkle = reducedMotion ? 1 : 0.8 + 0.25 * Math.sin(elapsed * 3.1 + b.phase);
        b.mat.emissiveIntensity = lampOnFactor * 2.15 * twinkle;
      }
    }

    // Gentle breeze sway + tactile click pop
    if (pulseBounce > 0) {
      pulseBounce = Math.max(0, pulseBounce - dt * 3.8);
    }
    const baseScale = hovered ? 1.06 : 1.0;
    const bounceScale = baseScale + Math.sin(pulseBounce * Math.PI) * 0.08;
    group.scale.setScalar(bounceScale);

    if (reducedMotion || breezeStrength <= 0.01) {
      group.rotation.set(0, 0, 0);
      return;
    }
    const breeze = Math.min(1, breezeStrength);
    group.rotation.z = Math.sin(elapsed * 1.45) * 0.032 * breeze;
    group.rotation.x = Math.cos(elapsed * 1.15) * 0.022 * breeze;
  };

  syncPotLook();

  return {
    group,
    hitbox,
    setSeason,
    applyLightingWeights,
    setHovered,
    setParticlesActive,
    update,
  };
}
