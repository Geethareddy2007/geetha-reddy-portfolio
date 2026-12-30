import * as THREE from 'three';
import { createSeasonalParticleTextures } from './proceduralTextures';
import {
  ROOM_CUBE_BOUNDS,
  clampPointToRoomCube,
  getSurfaceLandingY,
  type SeasonId,
} from '../../utils/seasonalEnvironmentLogic';
import { blendLightingScalar, type LightingWeights } from '../../utils/roomLightingLogic';

const SNOW_COUNT = 165;
const LEAF_COUNT = 125;
const PETAL_COUNT = 110;
const POLLEN_COUNT = 48;
const DUST_COUNT = 90;

// Pre-allocated scratch helpers (zero GC inside animation tick)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _beamDayCol = new THREE.Color(0xfff0c2);
const _beamEveningCol = new THREE.Color(0xffb570);
const _beamNightCol = new THREE.Color(0x9ab4e8);
const _beamBlendCol = new THREE.Color();

const _planeFloor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02);
const _planeSill = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.34);
const _planeDesk = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.112);
const _hitFloor = new THREE.Vector3();
const _hitSill = new THREE.Vector3();
const _hitDesk = new THREE.Vector3();

interface FallingParticleState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  scale: number;
  phase: number;
  swayAmp: number;
  colorHex: number;
}

function makeSeededRand(seedInit: number): () => number {
  let seed = seedInit;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export class SeasonalEffectsController {
  public readonly group = new THREE.Group();

  private activeSeason: SeasonId = 'winter';
  private particlesEnabled = true;
  private lightingWeights: LightingWeights = { day: 0, evening: 0, night: 1 };
  private curtainMix = 1;

  private readonly snowFallMesh: THREE.InstancedMesh;
  private readonly snowFallMat: THREE.MeshBasicMaterial;

  private readonly autumnFallMesh: THREE.InstancedMesh;
  private readonly autumnFallMat: THREE.MeshStandardMaterial;

  private readonly springPetalMesh: THREE.InstancedMesh;
  private readonly springPollenMesh: THREE.InstancedMesh;
  private readonly springPetalMat: THREE.MeshBasicMaterial;
  private readonly springPollenMat: THREE.MeshBasicMaterial;
  private readonly springBlossomGroup = new THREE.Group();

  private readonly summerDustMesh: THREE.InstancedMesh;
  private readonly summerDustMat: THREE.MeshBasicMaterial;
  private readonly summerSunbeamGroup = new THREE.Group();
  private readonly beamMats: THREE.MeshBasicMaterial[] = [];

  private readonly snowParticles: FallingParticleState[] = [];
  private readonly autumnParticles: FallingParticleState[] = [];
  private readonly springPetals: FallingParticleState[] = [];
  private readonly springPollen: FallingParticleState[] = [];
  private readonly summerDust: FallingParticleState[] = [];

  private cursorActive = false;
  private cursorX = 0;
  private cursorY = 0;
  private cursorZ = 0;
  private cursorIdleTimer = 0;

  private readonly disposables: { dispose: () => void }[] = [];
  private readonly particleTextures: ReturnType<typeof createSeasonalParticleTextures>;

  constructor(maxAnisotropy: number) {
    this.group.name = 'SeasonalEffectsRoot';
    this.particleTextures = createSeasonalParticleTextures(maxAnisotropy);
    this.disposables.push(this.particleTextures);

    const track = <T extends { dispose: () => void }>(res: T): T => {
      this.disposables.push(res);
      return res;
    };

    const rand = makeSeededRand(9187);

    // ----------------------------------------------------------------
    // 1. WINTER: Soft crystalline snowfall inside 3D cube (zero floor/furniture piles)
    // ----------------------------------------------------------------
    const flakeGeo = track(new THREE.PlaneGeometry(0.036, 0.036));
    this.snowFallMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.particleTextures.snowTex,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.snowFallMesh = new THREE.InstancedMesh(flakeGeo, this.snowFallMat, SNOW_COUNT);
    this.snowFallMesh.frustumCulled = false;
    this.group.add(this.snowFallMesh);

    // ----------------------------------------------------------------
    // 2. AUTUMN: Curled dry falling leaves inside 3D cube (zero floor/furniture piles)
    // ----------------------------------------------------------------
    const curledLeafGeo = track(new THREE.PlaneGeometry(0.068, 0.068, 2, 3));
    const leafPos = curledLeafGeo.attributes.position;
    for (let i = 0; i < leafPos.count; i++) {
      const lx = leafPos.getX(i);
      const ly = leafPos.getY(i);
      const curl = (lx * lx * 16 + ly * ly * 7) * 0.22;
      leafPos.setZ(i, curl);
    }
    curledLeafGeo.computeVertexNormals();

    this.autumnFallMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.particleTextures.leafTex,
        emissive: 0x3b1d0b,
        emissiveIntensity: 0.24,
        alphaTest: 0.35,
        roughness: 0.74,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    );
    this.autumnFallMesh = new THREE.InstancedMesh(curledLeafGeo, this.autumnFallMat, LEAF_COUNT);
    this.autumnFallMesh.frustumCulled = false;
    this.group.add(this.autumnFallMesh);

    // ----------------------------------------------------------------
    // 3. SPRING: Delicate flower petals + pollen + tiny botanical blossoms on plants
    // ----------------------------------------------------------------
    const petalGeo = track(new THREE.PlaneGeometry(0.056, 0.056, 2, 2));
    const pPos = petalGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const px = pPos.getX(i);
      const py = pPos.getY(i);
      pPos.setZ(i, (px * px + py * py) * 1.4);
    }
    petalGeo.computeVertexNormals();

    this.springPetalMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.particleTextures.petalTex,
        alphaTest: 0.3,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    this.springPetalMesh = new THREE.InstancedMesh(petalGeo, this.springPetalMat, PETAL_COUNT);
    this.springPetalMesh.frustumCulled = false;
    this.group.add(this.springPetalMesh);

    const moteGeo = track(new THREE.PlaneGeometry(0.028, 0.028));
    this.springPollenMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf7eec4,
        map: this.particleTextures.dustTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.springPollenMesh = new THREE.InstancedMesh(moteGeo, this.springPollenMat, POLLEN_COUNT);
    this.springPollenMesh.frustumCulled = false;
    this.group.add(this.springPollenMesh);

    // Subtle tiny spring cherry/peach blossoms & fresh shoots on existing potted plants + sill corner
    const blossomGeo = track(new THREE.SphereGeometry(0.022, 8, 8));
    const budLeafGeo = track(new THREE.SphereGeometry(0.026, 8, 6));
    const blossomPinkMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf9cbd8, roughness: 0.55 })
    );
    const blossomCreamMat = track(
      new THREE.MeshStandardMaterial({ color: 0xfff8f2, roughness: 0.55 })
    );
    const budGreenMat = track(
      new THREE.MeshStandardMaterial({ color: 0x7cb368, roughness: 0.52 })
    );

    const blossomAnchors: [number, number, number][] = [
      // Delicate window sill edge sprig only (desk pot owns its own seasonal blossoms)
      [2.41, 0.36, -1.36],
      [2.42, 0.38, -1.32],
    ];
    blossomAnchors.forEach(([bx, by, bz], idx) => {
      const fl = new THREE.Mesh(blossomGeo, idx % 2 === 0 ? blossomPinkMat : blossomCreamMat);
      fl.position.set(bx, by, bz);
      this.springBlossomGroup.add(fl);

      const bud = new THREE.Mesh(budLeafGeo, budGreenMat);
      bud.scale.set(0.55, 1.3, 0.45);
      bud.position.set(bx + 0.02, by - 0.015, bz + 0.012);
      bud.rotation.set(0.4, idx, 0.3);
      this.springBlossomGroup.add(bud);
    });
    this.group.add(this.springBlossomGroup);

    // ----------------------------------------------------------------
    // 4. SUMMER: Subtle dust motes + gentle window sunbeams
    // ----------------------------------------------------------------
    this.summerDustMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xfff3c8,
        map: this.particleTextures.dustTex,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.summerDustMesh = new THREE.InstancedMesh(moteGeo, this.summerDustMat, DUST_COUNT);
    this.summerDustMesh.frustumCulled = false;
    this.group.add(this.summerDustMesh);

    const beamGeo = track(new THREE.PlaneGeometry(0.95, 3.3));
    [-0.78, -0.06, 0.68].forEach((bz, bIdx) => {
      const bMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xfff0c2,
          map: this.particleTextures.sunbeamTex,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      );
      this.beamMats.push(bMat);
      const beam = new THREE.Mesh(beamGeo, bMat);
      beam.position.set(1.42, 1.38 + bIdx * 0.04, bz);
      beam.rotation.z = 0.64;
      beam.rotation.y = 0.16;
      this.summerSunbeamGroup.add(beam);
    });
    this.group.add(this.summerSunbeamGroup);

    // ----------------------------------------------------------------
    // Seed initial airborne seasonal particle pools (100% bounded inside cube)
    // ----------------------------------------------------------------
    const spawnFalling = (
      vyMin: number,
      vyMax: number,
      scaleMin: number,
      scaleMax: number,
      palette: number[]
    ): FallingParticleState => ({
      x: ROOM_CUBE_BOUNDS.minX + 0.1 + rand() * (ROOM_CUBE_BOUNDS.maxX - ROOM_CUBE_BOUNDS.minX - 0.2),
      y: 0.35 + rand() * (ROOM_CUBE_BOUNDS.maxY - 0.45),
      z: ROOM_CUBE_BOUNDS.minZ + 0.1 + rand() * (ROOM_CUBE_BOUNDS.maxZ - ROOM_CUBE_BOUNDS.minZ - 0.2),
      vx: (rand() - 0.5) * 0.12,
      vy: -(vyMin + rand() * (vyMax - vyMin)),
      vz: (rand() - 0.5) * 0.12,
      rotX: rand() * Math.PI * 2,
      rotY: rand() * Math.PI * 2,
      rotZ: rand() * Math.PI * 2,
      spinX: (rand() - 0.5) * 2.1,
      spinY: (rand() - 0.5) * 2.2,
      spinZ: (rand() - 0.5) * 1.6,
      scale: scaleMin + rand() * (scaleMax - scaleMin),
      phase: rand() * Math.PI * 2,
      swayAmp: 0.08 + rand() * 0.14,
      colorHex: palette[Math.floor(rand() * palette.length)],
    });

    const snowColors = [0xffffff, 0xf2f7ff, 0xe8f1fc];
    for (let i = 0; i < SNOW_COUNT; i++) {
      const p = spawnFalling(0.28, 0.58, 0.72, 1.35, snowColors);
      this.snowParticles.push(p);
      _color.setHex(p.colorHex);
      this.snowFallMesh.setColorAt(i, _color);
    }
    if (this.snowFallMesh.instanceColor) this.snowFallMesh.instanceColor.needsUpdate = true;

    const autumnColors = [0xd96b27, 0xe59c38, 0xd8b24c, 0xc2492c, 0xb5623a, 0xc95a2b];
    for (let i = 0; i < LEAF_COUNT; i++) {
      const p = spawnFalling(0.32, 0.62, 0.85, 1.32, autumnColors);
      this.autumnParticles.push(p);
      _color.setHex(p.colorHex);
      this.autumnFallMesh.setColorAt(i, _color);
    }
    if (this.autumnFallMesh.instanceColor) this.autumnFallMesh.instanceColor.needsUpdate = true;

    const petalColors = [0xfadce4, 0xfffdf9, 0xf3c1cf, 0xe8bfc5, 0xfbe9ee];
    for (let i = 0; i < PETAL_COUNT; i++) {
      const p = spawnFalling(0.22, 0.44, 0.78, 1.25, petalColors);
      this.springPetals.push(p);
      _color.setHex(p.colorHex);
      this.springPetalMesh.setColorAt(i, _color);
    }
    if (this.springPetalMesh.instanceColor) this.springPetalMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < POLLEN_COUNT; i++) {
      this.springPollen.push(spawnFalling(0.02, 0.08, 0.65, 1.15, [0xf7e9b4, 0xd4e8d0]));
    }

    for (let i = 0; i < DUST_COUNT; i++) {
      this.summerDust.push(spawnFalling(0.01, 0.05, 0.6, 1.2, [0xfff5d4, 0xffe8a3]));
    }

    this.syncVisibility();
    this.update(0.016, 0, true);
  }

  public setSeason(season: SeasonId): void {
    if (this.activeSeason === season) return;
    this.activeSeason = season;
    this.syncVisibility();
  }

  public setParticlesEnabled(enabled: boolean): void {
    if (this.particlesEnabled === enabled) return;
    this.particlesEnabled = enabled;
    this.syncVisibility();
  }

  public toggleParticlesEnabled(): boolean {
    this.particlesEnabled = !this.particlesEnabled;
    this.syncVisibility();
    return this.particlesEnabled;
  }

  public isParticlesEnabled(): boolean {
    return this.particlesEnabled;
  }

  public setLightingAndCurtains(weights: LightingWeights, curtainMix: number): void {
    this.lightingWeights = weights;
    this.curtainMix = Math.max(0, Math.min(1, curtainMix));

    // Gentle summer sunlight shaft modulation by curtain openness & 3-state lamp lighting
    const beamIntensity = blendLightingScalar(0.28, 0.23, 0.06, weights);
    const beamOpacity =
      this.activeSeason === 'summer' ? this.curtainMix * beamIntensity : 0;

    _beamBlendCol.setRGB(
      _beamDayCol.r * weights.day + _beamEveningCol.r * weights.evening + _beamNightCol.r * weights.night,
      _beamDayCol.g * weights.day + _beamEveningCol.g * weights.evening + _beamNightCol.g * weights.night,
      _beamDayCol.b * weights.day + _beamEveningCol.b * weights.evening + _beamNightCol.b * weights.night
    );

    this.beamMats.forEach((m, idx) => {
      m.color.copy(_beamBlendCol);
      m.opacity = beamOpacity * (1 - idx * 0.12);
    });
    this.summerSunbeamGroup.visible = this.activeSeason === 'summer' && beamOpacity > 0.015;

    this.snowFallMat.opacity = blendLightingScalar(0.88, 0.82, 0.74, weights);
    this.summerDustMat.opacity =
      this.curtainMix * blendLightingScalar(0.52, 0.44, 0.28, weights);
  }

  public handlePointerRay(ray: THREE.Ray, isTouch = false): void {
    let bestHit: THREE.Vector3 | null = null;
    let bestDistSq = Infinity;

    const testHit = (plane: THREE.Plane, out: THREE.Vector3) => {
      if (ray.intersectPlane(plane, out)) {
        if (
          out.x >= ROOM_CUBE_BOUNDS.minX &&
          out.x <= ROOM_CUBE_BOUNDS.maxX &&
          out.z >= ROOM_CUBE_BOUNDS.minZ &&
          out.z <= ROOM_CUBE_BOUNDS.maxZ
        ) {
          const dSq = ray.origin.distanceToSquared(out);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestHit = out;
          }
        }
      }
    };

    testHit(_planeDesk, _hitDesk);
    testHit(_planeSill, _hitSill);
    testHit(_planeFloor, _hitFloor);

    if (bestHit) {
      const hit = bestHit as THREE.Vector3;
      this.cursorX = hit.x;
      this.cursorY = hit.y;
      this.cursorZ = hit.z;
      this.cursorActive = true;
      this.cursorIdleTimer = isTouch ? 0.28 : 0.22;
    }
  }

  private syncVisibility(): void {
    const s = this.activeSeason;
    const on = this.particlesEnabled;
    this.snowFallMesh.visible = on && s === 'winter';
    this.autumnFallMesh.visible = on && s === 'autumn';
    this.springPetalMesh.visible = on && s === 'spring';
    this.springPollenMesh.visible = on && s === 'spring';
    this.springBlossomGroup.visible = s === 'spring';
    this.summerDustMesh.visible = on && s === 'summer';
    this.setLightingAndCurtains(this.lightingWeights, this.curtainMix);
  }

  private stepFallingPool(
    list: FallingParticleState[],
    mesh: THREE.InstancedMesh,
    dt: number,
    elapsed: number,
    driftScale: number,
    billboardOnly: boolean,
    reducedMotion: boolean
  ): void {
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const landY = getSurfaceLandingY(p.x, p.z);
      const targetMinY = landY ?? ROOM_CUBE_BOUNDS.minY;

      if (!reducedMotion) {
        const swayX = Math.sin(elapsed * 1.4 + p.phase) * p.swayAmp * driftScale;
        const swayZ = Math.cos(elapsed * 1.15 + p.phase * 1.3) * p.swayAmp * driftScale;

        // Subtle cursor swirl/push on airborne snowflakes, leaves, petals & dust
        if (this.cursorActive) {
          const dx = p.x - this.cursorX;
          const dz = p.z - this.cursorZ;
          const dy = (p.y - this.cursorY) * 0.45;
          const dist = Math.hypot(dx, dy, dz);
          if (dist < 0.72 && dist > 0.01) {
            const push = (1 - dist / 0.72) * 1.65 * dt;
            p.vx += (dx / dist) * push;
            p.vz += (dz / dist) * push;
            p.vy += 0.25 * push;
          }
        }

        p.vx *= 0.96;
        p.vz *= 0.96;
        p.x += (p.vx + swayX) * dt;
        p.y += p.vy * dt;
        p.z += (p.vz + swayZ) * dt;

        p.rotX += p.spinX * dt;
        p.rotY += p.spinY * dt;
        p.rotZ += p.spinZ * dt;

        // Strict room cube boundary containment
        if (p.x < ROOM_CUBE_BOUNDS.minX || p.x > ROOM_CUBE_BOUNDS.maxX) {
          p.x = Math.max(ROOM_CUBE_BOUNDS.minX, Math.min(ROOM_CUBE_BOUNDS.maxX, p.x));
          p.vx *= -0.5;
        }
        if (p.z < ROOM_CUBE_BOUNDS.minZ || p.z > ROOM_CUBE_BOUNDS.maxZ) {
          p.z = Math.max(ROOM_CUBE_BOUNDS.minZ, Math.min(ROOM_CUBE_BOUNDS.maxZ, p.z));
          p.vz *= -0.5;
        }

        // Avoid protected desk/person objects by smoothly steering outward
        if (landY === null && p.y < 1.55) {
          p.vx += (p.x >= -0.18 ? 0.55 : -0.55) * dt;
          p.vz += (p.z >= -0.34 ? 0.55 : -0.55) * dt;
        }

        if (p.y <= targetMinY + 0.015 || p.y > ROOM_CUBE_BOUNDS.maxY) {
          // Dissolve/disappear cleanly on contact and respawn gently at top of cube (zero accumulation)
          p.y = ROOM_CUBE_BOUNDS.maxY - (i % 7) * 0.08;
          p.x =
            ROOM_CUBE_BOUNDS.minX +
            0.12 +
            ((Math.sin(elapsed * 3.1 + i * 1.7) * 0.5 + 0.5) *
              (ROOM_CUBE_BOUNDS.maxX - ROOM_CUBE_BOUNDS.minX - 0.24));
          p.z =
            ROOM_CUBE_BOUNDS.minZ +
            0.12 +
            ((Math.cos(elapsed * 2.3 + i * 2.3) * 0.5 + 0.5) *
              (ROOM_CUBE_BOUNDS.maxZ - ROOM_CUBE_BOUNDS.minZ - 0.24));
          p.vx = 0;
          p.vz = 0;
        }
      }

      const bounded = clampPointToRoomCube(p.x, p.y, p.z);
      _dummy.position.set(bounded.x, bounded.y, bounded.z);
      if (billboardOnly) {
        _dummy.rotation.set(-0.34, -0.58, p.rotZ);
      } else {
        _dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
      }
      // Gentle natural vanish/melt taper right before touching floor/furniture
      const distAboveSurface = Math.max(0, bounded.y - targetMinY);
      const contactFade = distAboveSurface < 0.14 ? Math.max(0.12, distAboveSurface / 0.14) : 1;
      _dummy.scale.setScalar(p.scale * contactFade);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  public update(dtRaw: number, elapsed: number, reducedMotion: boolean): void {
    const dt = Math.min(0.12, Math.max(0.001, dtRaw));

    if (this.cursorIdleTimer > 0) {
      this.cursorIdleTimer -= dt;
      if (this.cursorIdleTimer <= 0) {
        this.cursorActive = false;
      }
    }

    if (this.particlesEnabled) {
      if (this.activeSeason === 'winter') {
        this.stepFallingPool(this.snowParticles, this.snowFallMesh, dt, elapsed, 0.8, true, reducedMotion);
      } else if (this.activeSeason === 'autumn') {
        this.stepFallingPool(this.autumnParticles, this.autumnFallMesh, dt, elapsed, 1.35, false, reducedMotion);
      } else if (this.activeSeason === 'spring') {
        this.stepFallingPool(this.springPetals, this.springPetalMesh, dt, elapsed, 1.15, false, reducedMotion);
        this.stepFallingPool(this.springPollen, this.springPollenMesh, dt, elapsed, 0.5, true, reducedMotion);
      } else if (this.activeSeason === 'summer') {
        this.stepFallingPool(this.summerDust, this.summerDustMesh, dt, elapsed, 0.35, true, reducedMotion);
      }
    }
    if (this.activeSeason === 'summer') {

      if (!reducedMotion) {
        this.summerSunbeamGroup.children.forEach((child, idx) => {
          child.position.z = [-0.78, -0.06, 0.68][idx] + Math.sin(elapsed * 0.55 + idx * 1.4) * 0.05;
        });
      }
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
