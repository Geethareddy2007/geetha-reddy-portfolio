import * as THREE from 'three';
import { blendLightingScalar, type LightingWeights } from '../../utils/roomLightingLogic';
import type { SeasonId } from '../../utils/seasonalEnvironmentLogic';

export interface IndoorBreezeDebugState {
  activeWisps: number;
  activeMotes: number;
  emissionActive: boolean;
  visible: boolean;
}

export interface IndoorBreezeBundle {
  group: THREE.Group;
  applyLightingWeights: (weights: LightingWeights) => void;
  setSeason: (season: SeasonId) => void;
  update: (
    dt: number,
    elapsed: number,
    windowOpenMix: number,
    breezeStrength: number,
    reducedMotion: boolean
  ) => void;
  getDebugState: () => IndoorBreezeDebugState;
}

interface AirflowWispState {
  active: boolean;
  age: number;
  life: number;
  startX: number;
  startY: number;
  startZ: number;
  speedX: number;
  driftZ: number;
  ampY: number;
  freqY: number;
  phase: number;
  baseLength: number;
  baseThickness: number;
  peakOpacity: number;
  mesh: THREE.Group;
  mat: THREE.MeshBasicMaterial;
}

interface AirflowMoteState {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
  scale: number;
  peakOpacity: number;
}

// Actual open right-hand panoramic window aperture in world coordinates
// (curtainGroup at x=2.505, y=1.82, z=-0.1; open right sash faces directly into room along -X)
const APERTURE_X = 2.34;
const APERTURE_MIN_Y = 0.72;
const APERTURE_MAX_Y = 2.94;
const APERTURE_MIN_Z = -0.78;
const APERTURE_MAX_Z = 0.92;

const WISP_COUNT = 18;
const MOTE_COUNT = 42;
const ROOM_MIN_X = -2.25;

const _dummy = new THREE.Object3D();
const _dayWispColor = new THREE.Color(0xcde2ff);
const _eveningWispColor = new THREE.Color(0xffe7d1);
const _nightWispColor = new THREE.Color(0xd2e4ff);
const _blendColor = new THREE.Color();

function createSoftWispTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Subtle curved silk-ribbon alpha gradient fading gently at all 4 edges (never cartoon lines)
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.18, 'rgba(255,255,255,0.42)');
  hGrad.addColorStop(0.46, 'rgba(255,255,255,0.92)');
  hGrad.addColorStop(0.76, 'rgba(255,255,255,0.48)');
  hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');

  ctx.save();
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.56);
  ctx.bezierCurveTo(w * 0.25, h * 0.14, w * 0.68, h * 0.22, w, h * 0.52);
  ctx.bezierCurveTo(w * 0.68, h * 0.84, w * 0.25, h * 0.72, 0, h * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Soft vertical blur via radial/layered passes for airy feathered mist look
  const core = ctx.createRadialGradient(w * 0.48, h * 0.5, 4, w * 0.48, h * 0.5, w * 0.44);
  core.addColorStop(0.0, 'rgba(255,255,255,0.52)');
  core.addColorStop(0.5, 'rgba(255,255,255,0.18)');
  core.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

function createAirMoteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.18)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dual-layer realistic indoor airflow entering strictly from the open right-hand window sash:
 *  - Soft crossed translucent directional airflow wisps (visible from any camera orbit/zoom)
 *  - Fine sunlit/moonlit floating breeze motes drifting inward along -X
 *  - Stops emitting immediately when the window closes while existing particles fade gracefully
 */
export function buildIndoorBreeze({
  maxAnisotropy,
  track,
}: {
  maxAnisotropy: number;
  track: <T extends { dispose: () => void }>(res: T) => T;
}): IndoorBreezeBundle {
  const group = new THREE.Group();
  group.name = 'IndoorBreezeRoot';
  group.visible = false;

  const wispTex = track(createSoftWispTexture(maxAnisotropy));
  const moteTex = track(createAirMoteTexture());

  let lightingWeights: LightingWeights = { day: 0, evening: 0, night: 1 };
  let activeSeason: SeasonId = 'winter';
  let wasOpen = false;
  let emissionActive = false;
  let closeFade = 0;

  const wisps: AirflowWispState[] = [];
  const motes: AirflowMoteState[] = [];

  // Slightly arched translucent plane geometry crossed at ±28° so wisps read cleanly from all orbit angles
  const baseWispGeo = track(new THREE.PlaneGeometry(1.0, 1.0, 6, 1));
  const wp = baseWispGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < wp.count; i++) {
    const x = wp.getX(i);
    wp.setY(i, wp.getY(i) + Math.sin((x + 0.5) * Math.PI) * 0.08);
  }
  baseWispGeo.computeVertexNormals();

  let seed = 133719;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < WISP_COUNT; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: 0xd2e4ff,
        map: wispTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const holder = new THREE.Group();
    const planeA = new THREE.Mesh(baseWispGeo, mat);
    planeA.rotation.x = 0.42;
    const planeB = new THREE.Mesh(baseWispGeo, mat);
    planeB.rotation.x = -0.68;
    holder.add(planeA, planeB);
    holder.visible = false;
    group.add(holder);

    wisps.push({
      active: false,
      age: 0,
      life: 2.6,
      startX: APERTURE_X,
      startY: 1.5,
      startZ: 0.3,
      speedX: 1.4,
      driftZ: 0,
      ampY: 0.14,
      freqY: 2.1,
      phase: rand() * Math.PI * 2,
      baseLength: 1.15,
      baseThickness: 0.24,
      peakOpacity: 0.22,
      mesh: holder,
      mat,
    });
  }

  const moteGeo = track(new THREE.PlaneGeometry(0.052, 0.052));
  const moteMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf4f9ff,
      map: moteTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
  moteMesh.frustumCulled = false;
  moteMesh.renderOrder = 3;
  group.add(moteMesh);

  for (let i = 0; i < MOTE_COUNT; i++) {
    motes.push({
      active: false,
      age: 0,
      life: 2.8,
      x: APERTURE_X,
      y: 1.5,
      z: 0.3,
      vx: -1.1,
      vy: 0,
      vz: 0,
      phase: rand() * Math.PI * 2,
      scale: 0.8 + rand() * 0.9,
      peakOpacity: 0.72,
    });
    _dummy.scale.setScalar(0);
    _dummy.updateMatrix();
    moteMesh.setMatrixAt(i, _dummy.matrix);
  }
  moteMesh.instanceMatrix.needsUpdate = true;

  const getPaletteVisibility = () => {
    // Normal translucent mist looks crisp against bright Day walls AND softly glowing at Night
    const seasonTone = activeSeason === 'autumn' ? 0.96 : activeSeason === 'summer' ? 1.06 : 1.0;
    const wispOpacityScale =
      blendLightingScalar(0.42, 0.35, 0.34, lightingWeights) * seasonTone;
    const moteOpacityScale =
      blendLightingScalar(0.68, 0.70, 0.80, lightingWeights) * seasonTone;

    _blendColor.setRGB(
      _dayWispColor.r * lightingWeights.day +
        _eveningWispColor.r * lightingWeights.evening +
        _nightWispColor.r * lightingWeights.night,
      _dayWispColor.g * lightingWeights.day +
        _eveningWispColor.g * lightingWeights.evening +
        _nightWispColor.g * lightingWeights.night,
      _dayWispColor.b * lightingWeights.day +
        _eveningWispColor.b * lightingWeights.evening +
        _nightWispColor.b * lightingWeights.night
    );
    return { wispOpacityScale, moteOpacityScale };
  };

  const applyLightingWeights = (weights: LightingWeights) => {
    lightingWeights = weights;
    const { moteOpacityScale } = getPaletteVisibility();
    moteMat.color.copy(_blendColor);
    moteMat.opacity = moteOpacityScale;
    for (let i = 0; i < wisps.length; i++) {
      wisps[i].mat.color.copy(_blendColor);
    }
  };

  const setSeason = (season: SeasonId) => {
    activeSeason = season;
    applyLightingWeights(lightingWeights);
  };

  const spawnWisp = (w: AirflowWispState, ageOffset = 0) => {
    w.active = true;
    w.age = ageOffset;
    w.life = 2.0 + rand() * 1.55;
    w.startX = APERTURE_X - rand() * 0.22;
    w.startY = APERTURE_MIN_Y + rand() * (APERTURE_MAX_Y - APERTURE_MIN_Y);
    w.startZ = APERTURE_MIN_Z + rand() * (APERTURE_MAX_Z - APERTURE_MIN_Z);
    w.speedX = 1.25 + rand() * 0.95;
    w.driftZ = (rand() - 0.56) * 0.36; // slight gentle fan into the room toward desk/center
    w.ampY = 0.08 + rand() * 0.14;
    w.freqY = 1.6 + rand() * 1.4;
    w.phase = rand() * Math.PI * 2;
    w.baseLength = 0.85 + rand() * 0.88;
    w.baseThickness = 0.16 + rand() * 0.16;
    w.peakOpacity = 0.72 + rand() * 0.28;
    w.mesh.visible = true;
  };

  const spawnMote = (m: AirflowMoteState, ageOffset = 0) => {
    m.active = true;
    m.age = ageOffset;
    m.life = 2.4 + rand() * 1.9;
    m.x = APERTURE_X - rand() * 0.18;
    m.y = APERTURE_MIN_Y + rand() * (APERTURE_MAX_Y - APERTURE_MIN_Y);
    m.z = APERTURE_MIN_Z + rand() * (APERTURE_MAX_Z - APERTURE_MIN_Z);
    m.vx = -(0.95 + rand() * 0.9);
    m.vy = (rand() - 0.45) * 0.16;
    m.vz = (rand() - 0.56) * 0.34;
    m.phase = rand() * Math.PI * 2;
    m.scale = 0.72 + rand() * 1.05;
    m.peakOpacity = 0.85 + rand() * 0.15;
  };

  const update = (
    dtRaw: number,
    elapsed: number,
    windowOpenMix: number,
    breezeStrength: number,
    reducedMotion: boolean
  ) => {
    const dt = Math.min(0.1, Math.max(0.001, dtRaw));
    const canEmit = !reducedMotion && windowOpenMix > 0.08 && breezeStrength > 0.02;
    emissionActive = canEmit;

    // Seed an immediate subtle incoming breeze wave when the window first opens so airflow reads right away
    if (canEmit && !wasOpen) {
      closeFade = 1;
      for (let i = 0; i < 10; i++) {
        spawnWisp(wisps[i], (i / 10) * 1.15);
      }
      for (let i = 0; i < 20; i++) {
        const m = motes[i];
        spawnMote(m, (i / 20) * 1.25);
        m.x = Math.max(ROOM_MIN_X, m.x + m.vx * m.age * 0.78);
      }
    }
    if (canEmit) {
      closeFade = Math.min(1, closeFade + dt * 3.8);
    } else {
      closeFade = Math.max(0, closeFade - dt * 1.15);
    }
    wasOpen = canEmit;

    const { wispOpacityScale } = getPaletteVisibility();
    const fadeCloseFactor = canEmit ? 1.0 : closeFade;
    const forceClearClosed = !canEmit && closeFade <= 0.015;

    let activeWisps = 0;
    let activeMotes = 0;
    let needWispSpawn = canEmit ? Math.max(0, Math.round(WISP_COUNT * (0.45 + 0.55 * windowOpenMix))) : 0;

    for (let i = 0; i < wisps.length; i++) {
      const w = wisps[i];
      if (!w.active) {
        if (canEmit && needWispSpawn > 0 && rand() < dt * 4.5) {
          spawnWisp(w);
          needWispSpawn--;
        } else {
          w.mesh.visible = false;
          continue;
        }
      }

      if (forceClearClosed) {
        w.active = false;
        w.mat.opacity = 0;
        w.mesh.visible = false;
        continue;
      }

      w.age += dt;
      // Gracefully shorten remaining life when closing window so particles fade naturally
      if (!canEmit) {
        w.age += dt * 1.35;
      }

      const t = w.age / w.life;
      if (t >= 1) {
        if (canEmit) {
          spawnWisp(w);
        } else {
          w.active = false;
          w.mat.opacity = 0;
          w.mesh.visible = false;
          continue;
        }
      }

      const lifeT = Math.min(1, w.age / w.life);
      // Smooth sine-arch alpha fade: 0 -> soft peak -> 0
      const env = Math.sin(lifeT * Math.PI);
      const speedMul = 0.72 + Math.max(0.15, breezeStrength) * 0.65;
      const travelX = w.startX - w.speedX * speedMul * w.age;
      if (travelX < ROOM_MIN_X) {
        if (canEmit) {
          spawnWisp(w);
          activeWisps++;
          continue;
        } else {
          w.active = false;
          w.mat.opacity = 0;
          w.mesh.visible = false;
          continue;
        }
      }

      const curY = w.startY + Math.sin(elapsed * w.freqY + w.phase + w.age * 1.6) * w.ampY;
      const curZ = w.startZ + w.driftZ * w.age + Math.cos(elapsed * 1.15 + w.phase) * 0.08;

      w.mesh.position.set(travelX, curY, curZ);
      const stretch = 0.78 + 0.45 * Math.sin(lifeT * Math.PI);
      w.mesh.scale.set(w.baseLength * stretch, w.baseThickness, 1);
      w.mesh.rotation.y = Math.atan2(-w.driftZ, w.speedX) * 0.7;
      w.mesh.rotation.z = Math.cos(elapsed * w.freqY + w.phase) * 0.07;

      const alpha =
        env *
        w.peakOpacity *
        wispOpacityScale *
        Math.max(0.28, breezeStrength) *
        (canEmit ? 1.0 : Math.min(1, fadeCloseFactor * (1 - lifeT)));
      w.mat.opacity = Math.max(0, Math.min(0.45, alpha));
      w.mesh.visible = w.mat.opacity > 0.004;
      if (w.mesh.visible) activeWisps++;
    }

    // Update drifting fine breeze motes
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      if (!m.active) {
        if (canEmit && rand() < dt * 7.5) {
          spawnMote(m);
        } else {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          moteMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
      }

      if (forceClearClosed) {
        m.active = false;
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        moteMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      m.age += dt;
      if (!canEmit) {
        m.age += dt * 1.45;
      }

      const t = m.age / m.life;
      if (t >= 1 || m.x < ROOM_MIN_X || m.y < 0.12 || m.y > 3.55 || m.z < -2.35 || m.z > 2.2) {
        if (canEmit) {
          spawnMote(m);
        } else {
          m.active = false;
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          moteMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
      }

      const speedMul = 0.68 + Math.max(0.15, breezeStrength) * 0.72;
      m.x += m.vx * speedMul * dt;
      m.y += (m.vy + Math.sin(elapsed * 2.1 + m.phase) * 0.18) * dt;
      m.z += (m.vz + Math.cos(elapsed * 1.65 + m.phase) * 0.16) * dt;

      const env = Math.sin(Math.min(1, m.age / m.life) * Math.PI) * fadeCloseFactor;
      const sz = m.scale * env * (0.65 + 0.55 * Math.max(0.2, breezeStrength));
      _dummy.position.set(m.x, m.y, m.z);
      _dummy.rotation.set(-0.26, -0.58, 0);
      _dummy.scale.setScalar(Math.max(0.001, sz));
      _dummy.updateMatrix();
      moteMesh.setMatrixAt(i, _dummy.matrix);
      if (sz > 0.04) activeMotes++;
    }
    moteMesh.instanceMatrix.needsUpdate = true;

    group.visible = activeWisps > 0 || activeMotes > 0;
  };

  applyLightingWeights(lightingWeights);

  return {
    group,
    applyLightingWeights,
    setSeason,
    update,
    getDebugState: () => ({
      activeWisps: wisps.filter((w) => w.active && w.mesh.visible).length,
      activeMotes: motes.filter((m) => m.active).length,
      emissionActive,
      visible: group.visible,
    }),
  };
}
