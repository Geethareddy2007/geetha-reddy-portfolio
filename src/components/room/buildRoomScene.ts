import * as THREE from 'three';
import {
  createContactShadowTexture,
  createDiaryCoverTexture,
  createDiaryPageTexture,
  createFabricWeaveBumpMap,
  createWallPanelTexture,
  createWavyCarpetMaps,
  createWavyCurtainTexture,
  createSeasonalWindowTextures,
  createWoodFloorMaps,
  createDarkWalnutWoodMaps,
} from './proceduralTextures';
import { buildMonitorDisplay } from './buildMonitorDisplay';
import {
  resolveCoordinatedActivityState,
  type ActivityState,
  type MonitorMode,
} from '../../utils/activityCoordinatorLogic';
import { SeasonalEffectsController } from './SeasonalEffectsController';
import { buildIndoorBreeze } from './buildIndoorBreeze';
import {
  buildDeskDrawers,
  type DrawerInteractiveId,
} from './buildDeskDrawers';
import { buildEasterEggs } from './buildEasterEggs';
import { buildVisionBoard } from './buildVisionBoard';
import { buildMusicCorner } from './buildMusicCorner';
import { buildSleepingCat } from './buildSleepingCat';
import { buildSeasonalDeskPot } from './buildSeasonalDeskPot';
import { buildWindowLibrary } from './buildWindowLibrary';
import { buildDeskClock } from './buildDeskClock';
import { buildDeskCalendar } from './buildDeskCalendar';
import { buildAirPodsMax } from './buildAirPodsMax';
import {
  applyHandFingerPose,
  applyLegPose,
  buildArticulatedHand,
  buildArticulatedLeg,
  type ArticulatedHandRig,
} from './buildGeethaLimbs';
import {
  buildGeethaAnimeHead,
  buildGeethaAnimeTorso,
  createGeethaAnimeMaterials,
} from './buildGeethaAnime';
import {
  createInitialIntroState,
  stepIntroSequence,
  type FiveFingerPose,
  type IntroPhase,
  type IntroSequenceState,
} from '../../utils/introSequenceLogic';
import {
  createInitialDailyRoutineState,
  notifyArrivalComplete,
  stepDailyRoutine,
  type DailyRoutinePhase,
  type DailyRoutineState,
} from '../../utils/dailyRoutineLogic';
import {
  computeIndoorBreeze,
  type FallingBookmarkPhase,
} from '../../utils/roomInteractionsLogic';
import { type DrawerMixes } from '../../utils/drawerLogic';
import { parseEasterEggId, type EasterEggId } from '../../utils/easterEggLogic';
import { ROOM_DESK_SHIFT_X, type CatSpotId } from '../../utils/catBehaviorLogic';
import {
  createInitialCatWindowComfortState,
  stepCatWindowComfort,
  type CatWindowComfortState,
} from '../../utils/catWindowComfortLogic';
import {
  getFloorHeightAtWorld,
  solveSeatedFootIK,
} from '../../utils/footIKLogic';
import {
  ELBOW_POLE_LEFT,
  ELBOW_POLE_RIGHT,
  FOREARM_LEN,
  KEYBOARD_HAND_LEFT_LOCAL,
  KEYBOARD_HAND_RIGHT_LOCAL,
  PERSON_BASE_SCALE as RIG_PERSON_BASE_SCALE,
  PERSON_WORLD_POS,
  SHOULDER_LEFT_TORSO,
  SHOULDER_RIGHT_TORSO,
  TORSO_PIVOT_LOCAL_Y,
  UPPER_ARM_LEN,
  createInitialPersonState,
  solveTwoBoneArmIK,
  stepPersonBehavior,
  type PersonPhase,
  type PersonState,
} from '../../utils/personBehaviorLogic';
import {
  DAY_LIGHTING_PRESET,
  EVENING_LIGHTING_PRESET,
  NIGHT_LIGHTING_PRESET,
  blendLightingScalar,
  getEggStandAppearance,
  lerpScalar,
  type LightingWeights,
} from '../../utils/roomLightingLogic';
import {
  detectSeasonFromDate,
  type SeasonId,
} from '../../utils/seasonalEnvironmentLogic';

export type InteractiveTargetId =
  | 'monitor'
  | 'person'
  | 'keyboard'
  | 'diary'
  | 'lamp'
  | 'curtains'
  | 'headphones'
  | DrawerInteractiveId
  | EasterEggId
  | 'vision-board'
  | 'music-player'
  | 'desk-cat'
  | 'seasonal-pot'
  | 'window-handle'
  | 'window-sash'
  | 'shelf-book'
  | 'falling-bookmark'
  | 'desk-calendar';

export interface RoomSceneBundle {
  root: THREE.Group;
  interactables: THREE.Object3D[];
  monitorFocusPos: THREE.Vector3;
  monitorLookAt: THREE.Vector3;
  visionBoardFocusPos: THREE.Vector3;
  visionBoardLookAt: THREE.Vector3;
  musicCornerFocusPos: THREE.Vector3;
  musicCornerLookAt: THREE.Vector3;
  monitorWorldCenter: THREE.Vector3;
  personWorldCenter: THREE.Vector3;
  keyboardWorldCenter: THREE.Vector3;
  diaryWorldCenter: THREE.Vector3;
  lampWorldCenter: THREE.Vector3;
  studyShiftX: number;
  setHovered: (id: InteractiveTargetId | null) => void;
  applyLightingWeights: (weights: LightingWeights) => void;
  applyCurtainMix: (mix: number) => void;
  applyWindowOpenMix: (mix: number) => void;
  applySoundOn: (isSoundOn: boolean) => void;
  applyDrawerMixes: (mixes: DrawerMixes) => void;
  setSeason: (season: SeasonId) => void;
  toggleSeasonParticles: () => boolean;
  isSeasonParticlesEnabled: () => boolean;
  triggerCrochetFriend: (reducedMotion?: boolean) => void;
  disturbCat: () => boolean;
  petCat: () => void;
  interactShelfBook: () => boolean;
  pickupFallingBookmark: () => boolean;
  getBookmarkState: () => { phase: FallingBookmarkPhase; fallCount: number };
  setCalendarDate: (date: Date, reducedMotion?: boolean) => void;
  getCalendarState: () => { dateKey: string; flipsCompleted: number; flipping: boolean };
  getBreezeState: () => {
    strength: number;
    audioLevel: number;
    activeWisps: number;
    activeMotes: number;
    emissionActive: boolean;
  };
  getCatState: () => {
    spot: CatSpotId;
    phase: string;
    visits: number;
    pets: number;
    wantsPetCalls: number;
    calling: boolean;
  };
  getPersonState: () => {
    phase: PersonPhase;
    pettingContact: boolean;
    pettingAmount: number;
    headphoneAdjustSide: -1 | 1;
    headphoneAdjustAmount: number;
    totalPetsInitiated: number;
    totalStretches: number;
    totalHeadphoneAdjustsLeft: number;
    totalHeadphoneAdjustsRight: number;
  };
  getIntroState: () => {
    phase: IntroPhase;
    active: boolean;
    elapsed: number;
    personYaw: number;
    headTotalYaw: number;
  };
  getComfortState: () => {
    throwPhase: string;
    throwCover: number;
    breezeEnjoy: number;
    deskVisitsTriggered: number;
    throwGesturesCompleted: number;
  };
  getActivityState: () => {
    activityState: ActivityState;
    geethaState: ActivityState;
    catState: 'CAT_MOVING' | 'CAT_SLEEPING' | 'PETTING_CAT';
    monitorMode: MonitorMode;
    monitorBlend: number;
    monitorTab: string;
    monitorCharsTyped: number;
    monitorTabSwitches: number;
    monitorPaused: boolean;
  };
  getRoutineState: () => {
    phase: DailyRoutinePhase;
    cyclesCompleted: number;
    windowOpensByGeetha: number;
    windowClosesByGeetha: number;
    curtainOpensByGeetha: number;
    curtainClosesByGeetha: number;
    lastCurtainDecision: string | null;
    timerElapsedMs: number;
    pausedByUser: boolean;
    fatigueAmount: number;
  };
  handlePointerRay: (ray: THREE.Ray, isTouch?: boolean) => void;
  updateSeasonAnimation: (dt: number, elapsed: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

function createWavyCarpetShape(w: number, h: number): THREE.Shape {
  const pts: THREE.Vector2[] = [];
  const segments = 128;
  const rx = w * 0.48;
  const ry = h * 0.48;

  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    // Superellipse fullness (n = 2.6) blended with organic asymmetric scalloped waves
    const superR = Math.pow(Math.pow(Math.abs(c), 2.6) + Math.pow(Math.abs(s), 2.6), -1 / 2.6);
    const wave =
      1.0 +
      0.088 * Math.sin(6 * theta + 0.5) +
      0.062 * Math.cos(4 * theta - 0.85) +
      0.036 * Math.sin(8 * theta + 1.4);
    pts.push(new THREE.Vector2(c * superR * rx * wave, s * superR * ry * wave));
  }

  const shape = new THREE.Shape();
  shape.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i].x, pts[i].y);
  }
  shape.closePath();
  return shape;
}

export function buildRoomScene(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  onTextureLoaded?: () => void,
  onRequestOpenWindow?: () => void,
  onRequestSetCurtains?: (nextState: 'open' | 'closed') => void,
  onRequestCloseWindow?: () => void
): RoomSceneBundle {
  const maxAnisotropy = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const root = new THREE.Group();

  // Procedural PBR textures
  const floorMaps = createWoodFloorMaps(maxAnisotropy);
  track(floorMaps.map);
  track(floorMaps.bumpMap);
  track(floorMaps.roughnessMap);

  const wallPanelTex = track(createWallPanelTexture(maxAnisotropy));
  const fabricBumpTex = track(createFabricWeaveBumpMap(maxAnisotropy, 7, false));
  const ribbedBumpTex = track(createFabricWeaveBumpMap(maxAnisotropy, 5, true));
  const rugMaps = createWavyCarpetMaps(maxAnisotropy);
  track(rugMaps.map);
  track(rugMaps.bumpMap);
  const curtainTex = track(createWavyCurtainTexture(maxAnisotropy));
  const seasonalWindowTextures = track(createSeasonalWindowTextures(maxAnisotropy, onTextureLoaded));
  const monitorDisplay = track(buildMonitorDisplay(maxAnisotropy, onTextureLoaded));
  const monitorTex = monitorDisplay.texture;
  const shadowTex = track(createContactShadowTexture());
  const diaryCoverTex = track(createDiaryCoverTexture(maxAnisotropy));
  const diaryPageTex = track(createDiaryPageTexture(maxAnisotropy));

  // Realistic PBR Materials
  const matFloor = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorMaps.map,
      bumpMap: floorMaps.bumpMap,
      bumpScale: 0.009,
      roughnessMap: floorMaps.roughnessMap,
      roughness: 0.58,
      metalness: 0.05,
    })
  );
  const matWallPinkGlow = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wallPanelTex,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const deskWalnutMaps = createDarkWalnutWoodMaps(maxAnisotropy, 1.9, 1.15);
  track(deskWalnutMaps.map);
  track(deskWalnutMaps.bumpMap);
  track(deskWalnutMaps.roughnessMap);

  const matDeskWhite = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfffdf9,
      roughness: 0.34,
      metalness: 0.03,
      clearcoat: 0.18,
      clearcoatRoughness: 0.36,
    })
  );
  // Hand-rubbed rich dark walnut finish for the study table (same family as cocoa floor, darker contrast)
  const matDeskWalnut = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: deskWalnutMaps.map,
      bumpMap: deskWalnutMaps.bumpMap,
      bumpScale: 0.007,
      roughnessMap: deskWalnutMaps.roughnessMap,
      roughness: 0.48,
      metalness: 0.04,
      clearcoat: 0.16,
      clearcoatRoughness: 0.34,
    })
  );
  const matTrimWhite = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8ded2,
      roughness: 0.54,
      metalness: 0.03,
    })
  );
  const matBrushedMetal = track(
    new THREE.MeshStandardMaterial({
      color: 0xa68a78,
      roughness: 0.26,
      metalness: 0.78,
    })
  );
  const matGunmetal = track(
    new THREE.MeshStandardMaterial({
      color: 0x49372d,
      roughness: 0.38,
      metalness: 0.52,
    })
  );
  const matPinkChairLeather = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe8bfc5,
      bumpMap: fabricBumpTex,
      bumpScale: 0.0035,
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.14,
      clearcoatRoughness: 0.48,
    })
  );
  const matPinkChairMesh = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8bfc5,
      bumpMap: fabricBumpTex,
      bumpScale: 0.009,
      roughness: 0.72,
      metalness: 0.02,
    })
  );
  const matPinkCurtain = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: curtainTex,
      bumpMap: fabricBumpTex,
      bumpScale: 0.006,
      emissive: 0xb76e79,
      emissiveIntensity: 0.1,
      roughness: 0.78,
      metalness: 0.02,
    })
  );
  const matPinkNeon = track(
    new THREE.MeshStandardMaterial({
      color: 0xf3dde0,
      emissive: 0xe8bfc5,
      emissiveIntensity: 1.05,
      roughness: 0.24,
    })
  );
  const matPinkDeep = track(
    new THREE.MeshStandardMaterial({
      color: 0xb76e79,
      roughness: 0.42,
      metalness: 0.08,
    })
  );
  // (Shelf Gigi figurine removed with back-wall shelves)
  const matWoodWarm = track(
    new THREE.MeshStandardMaterial({
      color: 0x795548,
      bumpMap: floorMaps.bumpMap,
      bumpScale: 0.004,
      roughness: 0.58,
      metalness: 0.04,
    })
  );
  const matCharcoal = track(
    new THREE.MeshStandardMaterial({
      color: 0x49372d,
      roughness: 0.56,
      metalness: 0.1,
    })
  );
  const matDarkReveal = track(
    new THREE.MeshStandardMaterial({
      color: 0x352720,
      roughness: 0.72,
      metalness: 0.08,
    })
  );
  const matDeskMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe8bfc5,
      bumpMap: fabricBumpTex,
      bumpScale: 0.0045,
      roughness: 0.88,
      metalness: 0.01,
      sheen: 0.44,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color(0xf6d8dc),
    })
  );
  const matLampGlow = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xf7efe5,
      emissiveIntensity: 0.85,
      roughness: 0.34,
    })
  );
  const matHeadphonesPink = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe8bfc5,
      bumpMap: fabricBumpTex,
      bumpScale: 0.0035,
      roughness: 0.44,
      metalness: 0.03,
      clearcoat: 0.16,
      clearcoatRoughness: 0.44,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matTeardropLamp = track(
    new THREE.MeshStandardMaterial({
      color: DAY_LIGHTING_PRESET.teardropColorHex,
      emissive: DAY_LIGHTING_PRESET.teardropEmissiveHex,
      emissiveIntensity: DAY_LIGHTING_PRESET.teardropEmissiveIntensity,
      roughness: 0.34,
    })
  );
  const matCeramicPot = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf7efe5,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.48,
      clearcoatRoughness: 0.18,
    })
  );
  // (Seasonal desk pot owns its own soil and foliage materials)

  // Character materials matched to Geetha's warm natural palette
  const matSkin = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xb77c5c,
      roughness: 0.58,
      metalness: 0.01,
      sheen: 0.16,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color(0xd9a084),
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matHair = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x16131a,
      roughness: 0.46,
      metalness: 0.05,
      sheen: 0.48,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(0x4b4052),
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matLip = track(
    new THREE.MeshStandardMaterial({
      color: 0x9b5456,
      roughness: 0.44,
    })
  );
  const matGold = track(
    new THREE.MeshStandardMaterial({
      color: 0xebc36b,
      roughness: 0.2,
      metalness: 0.9,
    })
  );
  const matRibbedBrownTop = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x5e4338,
      bumpMap: ribbedBumpTex,
      bumpScale: 0.013,
      roughness: 0.82,
      metalness: 0.01,
      sheen: 0.52,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color(0x9a7868),
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matTrousers = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x2d2b36,
      bumpMap: fabricBumpTex,
      bumpScale: 0.0045,
      roughness: 0.8,
      metalness: 0.01,
      sheen: 0.26,
      sheenRoughness: 0.84,
      sheenColor: new THREE.Color(0x524f5e),
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matSneakerWhite = track(
    new THREE.MeshStandardMaterial({
      color: 0xf7f5f7,
      roughness: 0.54,
      metalness: 0.04,
    })
  );
  const matSneakerSole = track(
    new THREE.MeshStandardMaterial({
      color: 0xefeae4,
      roughness: 0.78,
      metalness: 0.01,
    })
  );
  const matNail = track(
    new THREE.MeshStandardMaterial({
      color: 0xd39e95,
      roughness: 0.34,
      metalness: 0.04,
    })
  );
  const matCheekBlush = track(
    new THREE.MeshBasicMaterial({
      color: 0xd6898d,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  const matEyeCatchlight = track(
    new THREE.MeshBasicMaterial({
      color: 0xfffdf9,
    })
  );

  // Interactive hover materials
  const matMonitorFrame = track(
    new THREE.MeshStandardMaterial({
      color: 0x49372d,
      roughness: 0.3,
      metalness: 0.32,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matMonitorScreen = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: monitorTex,
      emissive: new THREE.Color(0xfffdf9),
      emissiveMap: monitorTex,
      emissiveIntensity: DAY_LIGHTING_PRESET.monitorScreenEmissiveIntensity,
      roughness: 0.14,
      metalness: 0.04,
    })
  );
  const matKeyboardBase = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8bfc5,
      roughness: 0.34,
      metalness: 0.2,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matDiaryCover = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: diaryCoverTex,
      bumpMap: fabricBumpTex,
      bumpScale: 0.004,
      roughness: 0.56,
      metalness: 0.04,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matDiaryBackCover = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8bfc5,
      bumpMap: fabricBumpTex,
      bumpScale: 0.004,
      roughness: 0.58,
      metalness: 0.04,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const matDiaryPaperEdge = track(
    new THREE.MeshStandardMaterial({
      color: 0xf7efe5,
      roughness: 0.88,
      metalness: 0.01,
    })
  );
  const matDiaryOpenPage = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: diaryPageTex,
      roughness: 0.82,
      metalness: 0.01,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );

  const shadowDiscMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    })
  );

  const addShadows = (obj: THREE.Object3D, cast = true, receive = true) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = cast;
        child.receiveShadow = receive;
      }
    });
  };

  const tagInteractive = (obj: THREE.Object3D, id: InteractiveTargetId) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.interactiveId = id;
      }
    });
  };

  // ------------------------------------------------------------------
  // 1. ARCHITECTURAL SHELL (Hardwood Floor, Rounded Shag Rug, Walls, 3D Pleated Curtain)
  // ------------------------------------------------------------------
  const roomW = 5.45;
  const roomD = 4.95;
  const wallH = 3.72;
  const wallT = 0.2;
  const DESK_SHIFT_X = ROOM_DESK_SHIFT_X;
  const leftExt = 1.15;
  const totalFloorW = roomW + leftExt;
  const roomCenterX = -leftExt / 2;

  const floorMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(totalFloorW, 0.24, roomD)),
    matFloor
  );
  floorMesh.position.set(roomCenterX, -0.12, 0);
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  const plinthMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(totalFloorW + 0.16, 0.14, roomD + 0.16)),
    matTrimWhite
  );
  plinthMesh.position.set(roomCenterX, -0.3, 0);
  root.add(plinthMesh);

  // Organic wavy-edged pink-and-cream checkered tufted carpet
  const rugShape = createWavyCarpetShape(3.26, 2.48);
  const rugGeo = track(
    new THREE.ExtrudeGeometry(rugShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.014,
      bevelSegments: 3,
      curveSegments: 48,
    })
  );
  rugGeo.rotateX(Math.PI / 2);
  rugGeo.computeBoundingBox();
  if (rugGeo.boundingBox && rugGeo.attributes.uv && rugGeo.attributes.position) {
    const { min, max } = rugGeo.boundingBox;
    const spanX = Math.max(0.001, max.x - min.x);
    const spanZ = Math.max(0.001, max.z - min.z);
    const posAttr = rugGeo.attributes.position;
    const uvAttr = rugGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const u = (posAttr.getX(i) - min.x) / spanX;
      const v = (posAttr.getZ(i) - min.z) / spanZ;
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;
  }

  const rugMesh = new THREE.Mesh(
    rugGeo,
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: rugMaps.map,
        bumpMap: rugMaps.bumpMap,
        bumpScale: 0.014,
        roughness: 0.94,
        metalness: 0.0,
        sheen: 0.5,
        sheenRoughness: 0.88,
        sheenColor: new THREE.Color(0xf6e6e8),
      })
    )
  );
  rugMesh.position.set(-1.28, 0.028, -0.24);
  rugMesh.receiveShadow = true;
  root.add(rugMesh);

  // Back & right walls (extended left only so right wall & window stay untouched)
  const backWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(totalFloorW, wallH, wallT)),
    matWallPinkGlow
  );
  backWall.position.set(roomCenterX, wallH / 2, -roomD / 2 + wallT / 2);
  addShadows(backWall, false, true);
  root.add(backWall);

  const rightWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(wallT, wallH, roomD)),
    matWallPinkGlow
  );
  rightWall.position.set(roomW / 2 - wallT / 2, wallH / 2, 0);
  addShadows(rightWall, false, true);
  root.add(rightWall);

  // Baseboards + top crown trim
  const backBaseboard = new THREE.Mesh(
    track(new THREE.BoxGeometry(totalFloorW - wallT, 0.14, 0.045)),
    matTrimWhite
  );
  backBaseboard.position.set(roomCenterX - wallT / 2, 0.07, -roomD / 2 + wallT + 0.02);
  root.add(backBaseboard);

  const rightBaseboard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.045, 0.14, roomD - wallT)),
    matTrimWhite
  );
  rightBaseboard.position.set(roomW / 2 - wallT - 0.02, 0.07, wallT / 2);
  root.add(rightBaseboard);

  // 3D Sculpted Pleated Wavy Curtain Panels + Enlarged Panoramic 3-Pane Seasonal Window
  const curtainGroup = new THREE.Group();
  curtainGroup.position.set(roomW / 2 - wallT - 0.02, 1.82, -0.1);

  const curtainW = 2.86;
  const curtainH = 3.04;
  const pleats = 20;

  let currentSeason: SeasonId = detectSeasonFromDate(new Date());

  // Recessed Window View behind the curtains
  const windowViewGroup = new THREE.Group();
  windowViewGroup.position.set(0.012, 0, 0);
  windowViewGroup.visible = false;

  const matWindowFrame = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b2d26,
      roughness: 0.4,
      metalness: 0.18,
    })
  );
  const matWindowMorning = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: seasonalWindowTextures.morning[currentSeason],
      emissive: new THREE.Color(0xffffff),
      emissiveMap: seasonalWindowTextures.morning[currentSeason],
      emissiveIntensity: 0.56,
      roughness: 0.28,
      metalness: 0.02,
    })
  );
  const matWindowEvening = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: seasonalWindowTextures.evening,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: seasonalWindowTextures.evening,
      emissiveIntensity: 0.7,
      roughness: 0.26,
      metalness: 0.02,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const matWindowNight = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: seasonalWindowTextures.night[currentSeason],
      emissive: new THREE.Color(0xffffff),
      emissiveMap: seasonalWindowTextures.night[currentSeason],
      emissiveIntensity: 0.88,
      roughness: 0.24,
      metalness: 0.02,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );

  const paneW = curtainW - 0.08;
  const paneH = curtainH - 0.08;

  const windowMorningMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(paneW, paneH)),
    matWindowMorning
  );
  windowMorningMesh.rotation.y = -Math.PI / 2;
  windowMorningMesh.position.set(0.002, 0, 0);
  windowViewGroup.add(windowMorningMesh);

  const windowEveningMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(paneW, paneH)),
    matWindowEvening
  );
  windowEveningMesh.rotation.y = -Math.PI / 2;
  windowEveningMesh.position.set(0.0, 0, 0);
  windowEveningMesh.visible = false;
  windowViewGroup.add(windowEveningMesh);

  const windowNightMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(paneW, paneH)),
    matWindowNight
  );
  windowNightMesh.rotation.y = -Math.PI / 2;
  windowNightMesh.position.set(-0.002, 0, 0);
  windowNightMesh.visible = false;
  windowViewGroup.add(windowNightMesh);

  // Crisp outer architectural window frame & deep bottom sill (matches snow/petal sill surface at y=0.34)
  const frameT = 0.042;
  const frameD = 0.026;
  const topFrameBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(frameD, frameT, curtainW)),
    matWindowFrame
  );
  topFrameBar.position.set(-0.004, paneH / 2 + frameT / 2 - 0.01, 0);
  windowViewGroup.add(topFrameBar);

  const bottomSillBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.14, frameT + 0.014, curtainW + 0.04)),
    matTrimWhite
  );
  bottomSillBar.position.set(-0.062, -paneH / 2 - frameT / 2 + 0.016, 0);
  bottomSillBar.receiveShadow = true;
  windowViewGroup.add(bottomSillBar);

  [-paneW / 2, paneW / 2].forEach((fz) => {
    const sideBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(frameD, curtainH, frameT)),
      matWindowFrame
    );
    sideBar.position.set(-0.004, 0, fz);
    windowViewGroup.add(sideBar);
  });

  // Slim architectural center mullion & interactive sliding casement sash with brass handle
  const sashFrameT = 0.036;
  const sashHalfW = paneW / 2;
  const fixedMullion = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.022, paneH, 0.032)),
    matWindowFrame
  );
  fixedMullion.position.set(-0.022, 0, 0);
  windowViewGroup.add(fixedMullion);

  // Subtle fixed left glass reflection sheen
  const matGlassSheen = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xeaf4ff,
      transparent: true,
      opacity: 0.08,
      roughness: 0.08,
      metalness: 0.06,
      depthWrite: false,
    })
  );
  const fixedGlass = new THREE.Mesh(
    track(new THREE.PlaneGeometry(sashHalfW - 0.04, paneH - 0.06)),
    matGlassSheen
  );
  fixedGlass.rotation.y = -Math.PI / 2;
  fixedGlass.position.set(-0.02, 0, -sashHalfW / 2);
  windowViewGroup.add(fixedGlass);

  // Operable sliding right-hand sash panel (slides cleanly behind fixed pane when open)
  const operableSashGroup = new THREE.Group();
  operableSashGroup.position.set(-0.032, 0, sashHalfW / 2);

  const matSashEdge = track(
    new THREE.MeshStandardMaterial({
      color: 0x3f3028,
      roughness: 0.42,
      metalness: 0.16,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const sashTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.024, sashFrameT, sashHalfW)),
    matSashEdge
  );
  sashTop.position.set(0, paneH / 2 - sashFrameT / 2 - 0.008, 0);
  operableSashGroup.add(sashTop);

  const sashBottom = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.024, sashFrameT, sashHalfW)),
    matSashEdge
  );
  sashBottom.position.set(0, -paneH / 2 + sashFrameT / 2 + 0.008, 0);
  operableSashGroup.add(sashBottom);

  const sashLeftStile = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.024, paneH - 0.016, sashFrameT)),
    matSashEdge
  );
  sashLeftStile.position.set(0, 0, -sashHalfW / 2 + sashFrameT / 2);
  operableSashGroup.add(sashLeftStile);

  const sashRightStile = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.024, paneH - 0.016, sashFrameT)),
    matSashEdge
  );
  sashRightStile.position.set(0, 0, sashHalfW / 2 - sashFrameT / 2);
  operableSashGroup.add(sashRightStile);

  // Subtle horizontal glazing divider bar for authentic architectural craft
  const sashCrossBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.018, 0.018, sashHalfW - 0.04)),
    matSashEdge
  );
  sashCrossBar.position.set(0, 0.16, 0);
  operableSashGroup.add(sashCrossBar);

  const slidingGlass = new THREE.Mesh(
    track(new THREE.PlaneGeometry(sashHalfW - 0.05, paneH - 0.08)),
    matGlassSheen
  );
  slidingGlass.rotation.y = -Math.PI / 2;
  slidingGlass.position.set(0.002, 0, 0);
  operableSashGroup.add(slidingGlass);

  // Unobtrusive click/tap hitbox across operable window glass
  const windowSashHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.09, paneH - 0.08, sashHalfW - 0.04)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  windowSashHitbox.position.set(-0.02, 0, 0);
  windowSashHitbox.userData.interactiveId = 'window-sash' satisfies InteractiveTargetId;
  operableSashGroup.add(windowSashHitbox);

  // Physical brushed-brass window handle (rotates smoothly when opening/closing)
  const matWindowHandleBrass = track(
    new THREE.MeshStandardMaterial({
      color: 0xebd085,
      roughness: 0.22,
      metalness: 0.84,
      emissive: new THREE.Color(0x6e511e),
      emissiveIntensity: 0.34,
    })
  );
  const windowHandleGroup = new THREE.Group();
  windowHandleGroup.position.set(-0.024, -0.06, -sashHalfW / 2 + 0.062);

  // Subtle dark walnut escutcheon backing plate so brushed brass reads cleanly against sky or city lights
  const handleBackPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, 0.165, 0.056)),
    matSashEdge
  );
  handleBackPlate.position.set(0.004, 0, 0);
  windowHandleGroup.add(handleBackPlate);

  const handlePlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.016, 0.132, 0.036)),
    matWindowHandleBrass
  );
  windowHandleGroup.add(handlePlate);

  const handleLeverPivot = new THREE.Group();
  handleLeverPivot.position.set(-0.022, 0.026, 0);
  const handleStem = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.032, 0.022, 0.022)),
    matWindowHandleBrass
  );
  handleStem.position.set(0.01, 0, 0);
  handleLeverPivot.add(handleStem);

  const handleLever = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.013, 0.125, 6, 10)),
    matWindowHandleBrass
  );
  handleLever.position.set(-0.014, -0.062, 0);
  handleLeverPivot.add(handleLever);
  windowHandleGroup.add(handleLeverPivot);

  // Generous touch/click target for desktop & mobile reliability
  const windowHandleHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.34, 0.24)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  windowHandleHitbox.position.set(-0.06, -0.02, 0);
  windowHandleHitbox.userData.interactiveId = 'window-handle' satisfies InteractiveTargetId;
  windowHandleGroup.add(windowHandleHitbox);

  operableSashGroup.add(windowHandleGroup);
  windowViewGroup.add(operableSashGroup);

  // Stationary hitbox covering the full visible panoramic window glass so visitors can click
  // either the brass handle OR anywhere across the glass opening to open/close it cleanly on desktop & mobile.
  const windowOpeningHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.14, paneH - 0.08, paneW - 0.08)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  windowOpeningHitbox.position.set(-0.04, 0, 0);
  windowOpeningHitbox.userData.interactiveId = 'window-sash' satisfies InteractiveTargetId;
  windowViewGroup.add(windowOpeningHitbox);

  curtainGroup.add(windowViewGroup);

  const buildCurtainHalf = (tStart: number, tEnd: number, anchorZ: number) => {
    const shape = new THREE.Shape();
    const steps = 36;
    const zStart = -curtainW / 2 + tStart * curtainW - anchorZ;
    const zEnd = -curtainW / 2 + tEnd * curtainW - anchorZ;
    shape.moveTo(0, zStart);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const t = tStart + u * (tEnd - tStart);
      const zPos = -curtainW / 2 + t * curtainW - anchorZ;
      const depth = Math.sin(t * Math.PI * pleats) * 0.032 - 0.045;
      shape.lineTo(depth, zPos);
    }
    shape.lineTo(0, zEnd);
    shape.closePath();

    // Subdivide vertically by building a dense ribbon mesh? Wait: ExtrudeGeometry depth steps gives vertical vertices for cloth waves!
    const geo = track(
      new THREE.ExtrudeGeometry(shape, {
        depth: curtainH,
        steps: 10,
        bevelEnabled: false,
        curveSegments: 12,
      })
    );
    geo.rotateX(Math.PI / 2);
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const restPositions = new Float32Array(posAttr.array.length);
    restPositions.set(posAttr.array);

    const mesh = new THREE.Mesh(geo, matPinkCurtain);
    mesh.position.set(0, curtainH / 2, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const pivot = new THREE.Group();
    pivot.position.set(0, 0, anchorZ);
    pivot.add(mesh);
    return { pivot, mesh, restPositions, geo };
  };

  const curtainBackHalf = buildCurtainHalf(0, 0.5, -curtainW / 2);
  const curtainFrontHalf = buildCurtainHalf(0.5, 1.0, curtainW / 2);
  const curtainBackPivot = curtainBackHalf.pivot;
  const curtainFrontPivot = curtainFrontHalf.pivot;
  curtainGroup.add(curtainBackPivot);
  curtainGroup.add(curtainFrontPivot);

  // LED Strip Frame around panoramic window (kept hidden behind the custom built-in window library frame to prevent bleeding through bookshelves)
  const ledTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.055, 0.032, curtainW + 0.1)),
    matPinkNeon
  );
  ledTop.position.set(-0.04, curtainH / 2 + 0.025, 0);
  ledTop.visible = false;
  curtainGroup.add(ledTop);

  const ledBottom = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.055, 0.032, curtainW + 0.1)),
    matPinkNeon
  );
  ledBottom.position.set(-0.04, -curtainH / 2 - 0.025, 0);
  ledBottom.visible = false;
  curtainGroup.add(ledBottom);

  const ledFront = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.055, curtainH + 0.08, 0.032)),
    matPinkNeon
  );
  ledFront.position.set(-0.04, 0, curtainW / 2 + 0.034);
  ledFront.visible = false;
  curtainGroup.add(ledFront);

  const ledBack = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.055, curtainH + 0.08, 0.032)),
    matPinkNeon
  );
  ledBack.position.set(-0.04, 0, -curtainW / 2 - 0.034);
  ledBack.visible = false;
  curtainGroup.add(ledBack);

  tagInteractive(curtainBackPivot, 'curtains');
  tagInteractive(curtainFrontPivot, 'curtains');

  // Full-opening hitbox active ONLY when curtains are nearly closed so open center glass clicks reach 'window'
  const curtainClosedHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.14, curtainH + 0.06, curtainW + 0.06)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  curtainClosedHitbox.position.set(-0.035, 0, 0);
  curtainClosedHitbox.userData.interactiveId = 'curtains' satisfies InteractiveTargetId;
  curtainGroup.add(curtainClosedHitbox);

  root.add(curtainGroup);

  // Built-in floor-to-ceiling dark-walnut window library wrapping the existing window
  const windowLibrary = buildWindowLibrary({
    rightWallInnerX: roomW / 2 - wallT,
    backWallInnerZ: -roomD / 2 + wallT,
    wallH,
    windowCenterZ: -0.1,
    windowW: curtainW,
    windowTopY: 3.34,
    maxAnisotropy,
    track,
  });
  root.add(windowLibrary.group);

  // ------------------------------------------------------------------
  // 2. WORKSTATION DESK (Beveled Tabletop, 4-Drawer Alex Unit, Desk Mat, Rear Underglow)
  // ------------------------------------------------------------------
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-0.14 + DESK_SHIFT_X, 0, -1.32);

  const deskW = 3.58;
  const deskD = 1.32;
  const deskTopY = 1.06;

  // Beveled laminate tabletop
  const tabletopShape = createRoundedRectShape(deskW, deskD, 0.04);
  const tabletopGeo = track(
    new THREE.ExtrudeGeometry(tabletopShape, {
      depth: 0.056,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    })
  );
  tabletopGeo.rotateX(Math.PI / 2);
  const deskTop = new THREE.Mesh(tabletopGeo, matDeskWalnut);
  deskTop.position.set(0, deskTopY + 0.036, 0);
  deskGroup.add(deskTop);

  // Subtle brushed aluminum under-rail for structural realism
  const underRail = new THREE.Mesh(
    track(new THREE.BoxGeometry(deskW - 1.25, 0.038, 0.06)),
    matBrushedMetal
  );
  underRail.position.set(0.32, deskTopY - 0.038, -deskD / 2 + 0.2);
  deskGroup.add(underRail);

  // Cable grommet ring on right-back of desk
  const grommet = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.042, 0.008, 8, 20)),
    matGunmetal
  );
  grommet.rotation.x = Math.PI / 2;
  grommet.position.set(0.74, deskTopY + 0.05, -deskD / 2 + 0.22);
  deskGroup.add(grommet);

  // Rear LED underglow strip
  const deskLedStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(deskW - 0.14, 0.024, 0.028)),
    matPinkNeon
  );
  deskLedStrip.position.set(0, deskTopY + 0.025, -deskD / 2 + 0.025);
  deskGroup.add(deskLedStrip);

  // LEFT 4-Drawer Interactive Hobby Pedestal (Reading Corner, IoT Workshop, Crochet Corner, Beads)
  const pedW = 0.85;
  const pedH = deskTopY - 0.028;
  const pedX = -deskW / 2 + pedW / 2 + 0.08;
  const pedD = deskD - 0.1;

  const deskDrawers = buildDeskDrawers({
    pedW,
    pedH,
    pedX,
    pedD,
    track,
    createRoundedRectShape,
    sharedMats: {
      matDeskWhite,
      matDeskWalnut,
      matTrimWhite,
      matDarkReveal,
      matBrushedMetal,
      matGunmetal,
      matWoodWarm,
      matGold,
      matPinkDeep,
    },
  });
  deskGroup.add(deskDrawers.pedestalGroup);

  // Right leg pedestal panel (dark walnut wood matching tabletop & drawer pedestal)
  const rightPanel = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.11, pedH, deskD - 0.12)),
    matDeskWalnut
  );
  rightPanel.position.set(deskW / 2 - 0.14, pedH / 2, 0);
  deskGroup.add(rightPanel);

  // Stitched soft fabric desk mat
  const deskMatShape = createRoundedRectShape(1.58, 0.64, 0.03);
  const deskMatGeo = track(
    new THREE.ExtrudeGeometry(deskMatShape, {
      depth: 0.01,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  deskMatGeo.rotateX(Math.PI / 2);
  const deskMat = new THREE.Mesh(deskMatGeo, matDeskMat);
  deskMat.position.set(-0.04, deskTopY + 0.058, 0.18);
  deskGroup.add(deskMat);

  addShadows(deskGroup);
  root.add(deskGroup);

  const surfaceY = deskTopY + 0.048;

  // ------------------------------------------------------------------
  // 3. INTERACTIVE #1: SLIM BEVELED MONITOR (Dual-layer IPS + Clearcoat Glass)
  // ------------------------------------------------------------------
  const monitorGroup = new THREE.Group();
  monitorGroup.position.set(-0.18 + DESK_SHIFT_X, surfaceY, -1.56);

  // V-shaped brushed metal base
  [-0.22, 0.22].forEach((sideSign) => {
    const leg = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.055, 0.02, 0.34)),
      matGunmetal
    );
    leg.position.set(sideSign * 0.48, 0.01, 0.03);
    leg.rotation.y = sideSign > 0 ? -0.46 : 0.46;
    monitorGroup.add(leg);
  });

  const monStandNeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.088, 0.44, 0.048)),
    matGunmetal
  );
  monStandNeck.position.set(0, 0.22, -0.08);
  monStandNeck.rotation.x = -0.08;
  monitorGroup.add(monStandNeck);

  const monRearBracket = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.2, 0.04)),
    matGunmetal
  );
  monRearBracket.position.set(0, 0.65, -0.02);
  monitorGroup.add(monRearBracket);

  // Chamfered monitor housing
  const monHousingShape = createRoundedRectShape(1.64, 0.94, 0.026);
  const monHousingGeo = track(
    new THREE.ExtrudeGeometry(monHousingShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    })
  );
  const monBody = new THREE.Mesh(monHousingGeo, matMonitorFrame);
  monBody.position.set(0, 0.665, 0);
  monitorGroup.add(monBody);

  // Subtle lower chin accent
  const monChin = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.16, 0.014, 0.01)),
    matBrushedMetal
  );
  monChin.position.set(0, 0.215, 0.055);
  monitorGroup.add(monChin);

  // IPS panel
  const monScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.56, 0.86)),
    matMonitorScreen
  );
  monScreen.position.set(0, 0.67, 0.056);
  monitorGroup.add(monScreen);

  // Glossy anti-glare clearcoat front glass layer
  if (!isSoftwareGl) {
    const monGlass = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.56, 0.86)),
      track(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.06,
          metalness: 0.05,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
        })
      )
    );
    monGlass.position.set(0, 0.67, 0.059);
    monitorGroup.add(monGlass);
  }

  // Rear ambient pink LED bias bar on monitor back
  const monBiasBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.05, 0.06, 0.016)),
    matPinkNeon
  );
  monBiasBar.position.set(0, 0.68, -0.016);
  monitorGroup.add(monBiasBar);

  tagInteractive(monitorGroup, 'monitor');

  const monHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.66, 0.94, 0.2)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  monHitbox.position.set(0, 0.67, 0.02);
  monHitbox.userData.interactiveId = 'monitor' satisfies InteractiveTargetId;
  monitorGroup.add(monHitbox);

  addShadows(monitorGroup);
  root.add(monitorGroup);

  // ------------------------------------------------------------------
  // 4. REALISTIC TEMPERED-GLASS GAMING PC TOWER (Internal GPU, AIO Cooler, Coolant Tubes, RAM)
  // ------------------------------------------------------------------
  const pcGroup = new THREE.Group();
  pcGroup.position.set(1.2 + DESK_SHIFT_X, surfaceY, -1.42);
  pcGroup.rotation.y = -0.22;

  const pcFootGeo = track(new THREE.CylinderGeometry(0.028, 0.032, 0.026, 12));
  [
    [-0.18, -0.32],
    [0.18, -0.32],
    [-0.18, 0.32],
    [0.18, 0.32],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(pcFootGeo, matBrushedMetal);
    foot.position.set(fx, 0.013, fz);
    pcGroup.add(foot);
  });

  // Hollow white ATX frame so dark interior + AIO + GPU + RAM show clearly through tempered glass
  const pcTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.055, 0.78)), matDeskWhite);
  pcTop.position.set(0, 0.805, 0);
  pcGroup.add(pcTop);

  const pcBottom = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.14, 0.78)), matDeskWhite);
  pcBottom.position.set(0, 0.095, 0);
  pcGroup.add(pcBottom);

  const pcRightPanel = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.68, 0.78)), matDeskWhite);
  pcRightPanel.position.set(0.205, 0.44, 0);
  pcGroup.add(pcRightPanel);

  const pcBackPanel = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.68, 0.05)), matDeskWhite);
  pcBackPanel.position.set(0, 0.44, -0.365);
  pcGroup.add(pcBackPanel);

  const pcFrontBezel = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.68, 0.055)), matDeskWhite);
  pcFrontBezel.position.set(0, 0.44, 0.362);
  pcGroup.add(pcFrontBezel);

  // Dark perforated front intake mesh
  const pcFrontMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.4, 0.68, 0.036)),
    matCharcoal
  );
  pcFrontMesh.position.set(0, 0.44, 0.388);
  pcGroup.add(pcFrontMesh);

  // Dark interior cavity backplate
  const pcInterior = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.04, 0.62, 0.66)),
    matDarkReveal
  );
  pcInterior.position.set(0.14, 0.46, 0);
  pcGroup.add(pcInterior);

  // Motherboard + GPU + AIO pump + coolant tubes + RAM sticks
  const mobo = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.025, 0.5, 0.44)),
    matGunmetal
  );
  mobo.position.set(0.11, 0.47, -0.04);
  pcGroup.add(mobo);

  const gpuShroud = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.14, 0.068, 0.38)),
    matDeskWhite
  );
  gpuShroud.position.set(-0.02, 0.35, 0.02);
  pcGroup.add(gpuShroud);

  const gpuLightStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.015, 0.022, 0.34)),
    matPinkNeon
  );
  gpuLightStrip.position.set(-0.095, 0.35, 0.02);
  pcGroup.add(gpuLightStrip);

  const sageFanMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4e8d0,
      emissive: 0xa3b18a,
      emissiveIntensity: 1.05,
      roughness: 0.26,
    })
  );
  const aioRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.092, 0.02, 12, 24)),
    sageFanMat
  );
  aioRing.rotation.y = -Math.PI / 2;
  aioRing.position.set(-0.06, 0.57, -0.19);
  pcGroup.add(aioRing);

  const cpuPump = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.056, 0.056, 0.045, 18)),
    sageFanMat
  );
  cpuPump.rotation.z = Math.PI / 2;
  cpuPump.position.set(0.04, 0.54, -0.02);
  pcGroup.add(cpuPump);

  // Braided curved AIO coolant tubes
  const tubeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, 0.54, 0.01),
    new THREE.Vector3(-0.06, 0.48, 0.14),
    new THREE.Vector3(0.02, 0.64, 0.25),
  ]);
  const coolantTube = new THREE.Mesh(
    track(new THREE.TubeGeometry(tubeCurve, 14, 0.014, 8, false)),
    matCharcoal
  );
  pcGroup.add(coolantTube);

  for (let r = 0; r < 2; r++) {
    const ramStick = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.036, 0.16, 0.018)),
      matPinkNeon
    );
    ramStick.position.set(0.04, 0.56, 0.08 + r * 0.035);
    pcGroup.add(ramStick);
  }

  // Tempered glass panel on left face
  const pcGlass = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.68, 0.64)),
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf7efe5,
        roughness: 0.08,
        metalness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: isSoftwareGl ? 0.18 : 0.24,
      })
    )
  );
  pcGlass.rotation.y = -Math.PI / 2;
  pcGlass.position.set(-0.228, 0.45, 0);
  pcGroup.add(pcGlass);

  addShadows(pcGroup);
  root.add(pcGroup);

  // ------------------------------------------------------------------
  // 5. INTERACTIVE #3: CUSTOM 75% MECHANICAL KEYBOARD + WIRELESS MOUSE + COILED CABLE
  // ------------------------------------------------------------------
  const keyboardGroup = new THREE.Group();
  keyboardGroup.position.set(-0.22 + DESK_SHIFT_X, surfaceY + 0.012, -1.06);

  const kbCaseShape = createRoundedRectShape(0.84, 0.295, 0.022);
  const kbCaseGeo = track(
    new THREE.ExtrudeGeometry(kbCaseShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    })
  );
  kbCaseGeo.rotateX(Math.PI / 2);
  const kbChassis = new THREE.Mesh(kbCaseGeo, matKeyboardBase);
  kbChassis.position.set(0, 0.032, 0);
  kbChassis.rotation.x = 0.06;
  keyboardGroup.add(kbChassis);

  const kbPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.78, 0.012, 0.24)),
    matDarkReveal
  );
  kbPlate.position.set(0, 0.034, 0);
  kbPlate.rotation.x = 0.06;
  keyboardGroup.add(kbPlate);

  // Tapered sculpted keycap geometry (truncated 4-sided pyramid via rotated CylinderGeometry)
  const keyGeo = track(new THREE.CylinderGeometry(0.019, 0.027, 0.021, 4));
  keyGeo.rotateY(Math.PI / 4);
  const keyMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.04 })
  );
  const kbRows = 5;
  const kbCols = 14;
  const keysInstanced = new THREE.InstancedMesh(keyGeo, keyMat, kbRows * kbCols);
  const dummy = new THREE.Object3D();
  const keyDeep = new THREE.Color(0xb76e79);
  const keySoft = new THREE.Color(0xe8bfc5);
  const keyBright = new THREE.Color(0xfffdf9);

  let kIdx = 0;
  for (let r = 0; r < kbRows; r++) {
    for (let c = 0; c < kbCols; c++) {
      dummy.position.set(-0.345 + c * 0.053, 0.046 + (4 - r) * 0.002, -0.092 + r * 0.046);
      dummy.rotation.set(0.06, 0, 0);
      dummy.scale.set(r === 4 && c >= 4 && c <= 8 ? 1.25 : 1, 1, 1);
      dummy.updateMatrix();
      keysInstanced.setMatrixAt(kIdx, dummy.matrix);
      const isEdge = c === 0 || c === kbCols - 1 || (r === 4 && c >= 4 && c <= 8);
      keysInstanced.setColorAt(kIdx, isEdge ? keyDeep : r % 2 === 0 ? keyBright : keySoft);
      kIdx++;
    }
  }
  keysInstanced.instanceMatrix.needsUpdate = true;
  if (keysInstanced.instanceColor) keysInstanced.instanceColor.needsUpdate = true;
  keysInstanced.computeBoundingSphere();
  keyboardGroup.add(keysInstanced);

  // Coiled pink aviator cable exiting rear-left of keyboard
  const coilPts: THREE.Vector3[] = [new THREE.Vector3(-0.3, 0.025, -0.15)];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = -0.3 + t * 0.24;
    const ang = t * Math.PI * 10;
    coilPts.push(new THREE.Vector3(x, 0.018 + Math.sin(ang) * 0.012, -0.18 + Math.cos(ang) * 0.012));
  }
  coilPts.push(new THREE.Vector3(-0.04, 0.014, -0.36));
  const cableMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 36, 0.007, 6, false)),
    matPinkDeep
  );
  keyboardGroup.add(cableMesh);

  const aviatorPlug = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.014, 0.014, 0.055, 10)),
    matBrushedMetal
  );
  aviatorPlug.rotation.z = Math.PI / 2;
  aviatorPlug.position.set(-0.04, 0.016, -0.2);
  keyboardGroup.add(aviatorPlug);

  tagInteractive(keyboardGroup, 'keyboard');

  const kbHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 0.14, 0.34)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  kbHitbox.position.set(0, 0.05, 0.01);
  kbHitbox.userData.interactiveId = 'keyboard' satisfies InteractiveTargetId;
  keyboardGroup.add(kbHitbox);

  addShadows(keyboardGroup);
  root.add(keyboardGroup);

  // Sculpted Wireless Ergonomic Gaming Mouse + Scroll Wheel
  const mouseGroup = new THREE.Group();
  mouseGroup.position.set(0.38 + DESK_SHIFT_X, surfaceY + 0.012, -1.04);
  const mouseShell = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.068, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    matPinkDeep
  );
  mouseShell.scale.set(0.76, 0.68, 1.32);
  mouseShell.position.set(0, 0.008, 0);
  mouseGroup.add(mouseShell);

  const mouseWheel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 12)),
    matTrimWhite
  );
  mouseWheel.rotation.z = Math.PI / 2;
  mouseWheel.position.set(0, 0.044, -0.042);
  mouseGroup.add(mouseWheel);

  addShadows(mouseGroup);
  root.add(mouseGroup);

  // ------------------------------------------------------------------
  // 6. REALISTIC ERGONOMIC GAMING CHAIR + INTERACTIVE #2: GEETHA
  // Facing straight toward the monitor (-Z)
  // ------------------------------------------------------------------
  const occupantX = -0.18 + DESK_SHIFT_X;
  const occupantZ = -0.14;

  const chairGroup = new THREE.Group();
  chairGroup.position.set(occupantX, 0, occupantZ);
  // Full-sized ergonomic gaming chair calibrated on pneumatic cylinder (seat top = 0.657m so Geetha's feet rest flat on rug)
  chairGroup.scale.set(1.5, 1.35, 1.48);

  const chairShadow = new THREE.Mesh(track(new THREE.CircleGeometry(0.58, 32)), shadowDiscMat);
  chairShadow.rotation.x = -Math.PI / 2;
  chairShadow.position.set(0, 0.025, 0);
  chairGroup.add(chairShadow);

  // Brushed chrome gas-lift piston + telescoping shroud
  const gasCylinder = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.032, 0.038, 0.34, 16)),
    matBrushedMetal
  );
  gasCylinder.position.set(0, 0.22, 0);
  chairGroup.add(gasCylinder);

  const pistonHub = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.058, 0.068, 0.09, 16)),
    matTrimWhite
  );
  pistonHub.position.set(0, 0.1, 0);
  chairGroup.add(pistonHub);

  // Flared 5-spoke base + hooded twin-wheel casters
  const spokeGeo = track(new THREE.BoxGeometry(0.048, 0.036, 0.4));
  const casterWheelGeo = track(new THREE.CylinderGeometry(0.034, 0.034, 0.018, 14));
  const casterHoodGeo = track(new THREE.BoxGeometry(0.056, 0.04, 0.068));

  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    const arm = new THREE.Mesh(spokeGeo, matTrimWhite);
    arm.position.set(Math.sin(ang) * 0.2, 0.088, Math.cos(ang) * 0.2);
    arm.rotation.set(0.06, ang, 0);
    chairGroup.add(arm);

    const cx = Math.sin(ang) * 0.39;
    const cz = Math.cos(ang) * 0.39;

    const hood = new THREE.Mesh(casterHoodGeo, matTrimWhite);
    hood.position.set(cx, 0.062, cz);
    hood.rotation.y = ang;
    chairGroup.add(hood);

    [-0.018, 0.018].forEach((offset) => {
      const wheel = new THREE.Mesh(casterWheelGeo, matPinkDeep);
      wheel.rotation.z = Math.PI / 2;
      wheel.rotation.y = ang;
      wheel.position.set(cx + Math.cos(ang) * offset, 0.034, cz - Math.sin(ang) * offset);
      chairGroup.add(wheel);
    });
  }

  // Sculpted bucket seat cushion + side racing bolsters
  const seatShape = createRoundedRectShape(0.56, 0.52, 0.07);
  const seatGeo = track(
    new THREE.ExtrudeGeometry(seatShape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.02,
      bevelSegments: 3,
    })
  );
  seatGeo.rotateX(Math.PI / 2);

  const seatShell = new THREE.Mesh(seatGeo, matTrimWhite);
  seatShell.position.set(0, 0.415, 0);
  chairGroup.add(seatShell);

  const seatCushion = new THREE.Mesh(seatGeo, matPinkChairLeather);
  seatCushion.scale.set(0.92, 0.92, 0.92);
  seatCushion.position.set(0, 0.47, -0.01);
  chairGroup.add(seatCushion);

  [-0.25, 0.25].forEach((bx) => {
    const bolster = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.045, 0.36, 6, 12)),
      matPinkChairLeather
    );
    bolster.rotation.x = Math.PI / 2;
    bolster.position.set(bx, 0.46, 0);
    chairGroup.add(bolster);
  });

  // L-shaped steel backrest spine
  const spineMount = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.095, 0.32, 0.04)),
    matTrimWhite
  );
  spineMount.position.set(0, 0.54, 0.27);
  spineMount.rotation.x = -0.14;
  chairGroup.add(spineMount);

  // Broad contoured ergonomic racing backrest (supports upper shoulders/neck while keeping seated head clearly visible)
  const backProfile = new THREE.Shape();
  backProfile.moveTo(-0.24, -0.32);
  backProfile.quadraticCurveTo(-0.30, -0.02, -0.28, 0.16);
  backProfile.quadraticCurveTo(-0.23, 0.30, -0.14, 0.34);
  backProfile.quadraticCurveTo(0, 0.37, 0.14, 0.34);
  backProfile.quadraticCurveTo(0.23, 0.30, 0.28, 0.16);
  backProfile.quadraticCurveTo(0.30, -0.02, 0.24, -0.32);
  backProfile.closePath();

  const backOuterGeo = track(
    new THREE.ExtrudeGeometry(backProfile, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    })
  );
  const backFrame = new THREE.Mesh(backOuterGeo, matTrimWhite);
  backFrame.position.set(0, 0.84, 0.265);
  backFrame.rotation.x = -0.06;
  chairGroup.add(backFrame);

  const backInsert = new THREE.Mesh(backOuterGeo, matPinkChairMesh);
  backInsert.scale.set(0.84, 0.85, 0.72);
  backInsert.position.set(0, 0.84, 0.24);
  backInsert.rotation.x = -0.06;
  chairGroup.add(backInsert);

  // Tailored ergonomic vertical stitching seams along backrest (front & rear panels) & seat cushion
  [-0.12, 0.12].forEach((sx) => {
    const backStitch = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.008, 0.54, 0.01)),
      matTrimWhite
    );
    backStitch.position.set(sx, 0.83, 0.28);
    backStitch.rotation.x = -0.06;
    chairGroup.add(backStitch);

    const rearStitch = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.008, 0.5, 0.008)),
      matPinkDeep
    );
    rearStitch.position.set(sx, 0.83, 0.322);
    rearStitch.rotation.x = -0.06;
    chairGroup.add(rearStitch);
  });
  [-0.12, 0.12].forEach((sx) => {
    const seatStitch = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.008, 0.008, 0.34)),
      matTrimWhite
    );
    seatStitch.position.set(sx, 0.506, -0.01);
    chairGroup.add(seatStitch);
  });

  // Subtle headrest & lumbar pillows
  const lumbarPillow = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.044, 0.24, 6, 12)),
    matPinkChairLeather
  );
  lumbarPillow.rotation.z = Math.PI / 2;
  lumbarPillow.position.set(0, 0.58, 0.215);
  chairGroup.add(lumbarPillow);

  const headPillow = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.036, 0.15, 6, 12)),
    matPinkChairLeather
  );
  headPillow.rotation.z = Math.PI / 2;
  headPillow.position.set(0, 1.13, 0.215);
  chairGroup.add(headPillow);

  // 4D Adjustable T-Armrests
  [-0.335, 0.335].forEach((ax) => {
    const post = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.036, 0.21, 0.048)),
      matBrushedMetal
    );
    post.position.set(ax, 0.54, 0.01);
    chairGroup.add(post);

    const padShape = createRoundedRectShape(0.082, 0.34, 0.022);
    const padGeo = track(
      new THREE.ExtrudeGeometry(padShape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2,
      })
    );
    padGeo.rotateX(Math.PI / 2);
    const pad = new THREE.Mesh(padGeo, matPinkChairLeather);
    pad.position.set(ax, 0.65, -0.02);
    chairGroup.add(pad);
  });

  addShadows(chairGroup);
  root.add(chairGroup);

  // ------------------------------------------------------------------
  // INTERACTIVE #2: GEETHA — PREMIUM ANIME-INSPIRED 3D CHARACTER REDESIGN
  // Identity preserved from reference photo: warm golden-olive skin, expressive dark almond eyes,
  // forehead bindi, gold stud earrings, oval gold pendant, jet-black side-parted half-up hair.
  // Designer outfit: cream ribbed square-neck cami, cropped cocoa cardigan w/ sage lapels & gold
  // buttons, blush velvet hair bow & waist belt, tailored dark trousers, cream/blush/sage sneakers.
  // ------------------------------------------------------------------
  const animeMats = createGeethaAnimeMaterials({
    maxAnisotropy,
    ribbedBumpTex,
    fabricBumpTex,
    track,
  });

  const PERSON_BASE_SCALE = RIG_PERSON_BASE_SCALE;
  const personGroup = new THREE.Group();
  // Exact IK-solved seated height (thighs flush on 0.657m chair cushion, soles flat on 0.036m rug)
  const chairFloorY = getFloorHeightAtWorld(occupantX, occupantZ);
  const seatedChairLegIK = solveSeatedFootIK({
    hipWorldY: PERSON_WORLD_POS.y,
    targetFloorY: chairFloorY,
    personScale: PERSON_BASE_SCALE,
    thighPitchRad: 1.54,
  });
  personGroup.position.set(occupantX, PERSON_WORLD_POS.y, occupantZ);
  personGroup.scale.setScalar(PERSON_BASE_SCALE);

  // Anatomically contoured articulated legs & bespoke ivory/walnut/sage Oxford-Loafers
  const leftLegRig = buildArticulatedLeg({
    side: -1,
    matTrousers: animeMats.matTrousers,
    matSkin: animeMats.matSkin,
    matSneakerWhite: animeMats.matSneakerCream,
    matSneakerSole: animeMats.matSneakerSole,
    matAccentBlush: animeMats.matBlushAccent,
    matStripeSage: animeMats.matSageTrim,
    matWalnutLeather: animeMats.matWalnutLeather,
    matGold: animeMats.matGold,
    track,
  });
  const rightLegRig = buildArticulatedLeg({
    side: 1,
    matTrousers: animeMats.matTrousers,
    matSkin: animeMats.matSkin,
    matSneakerWhite: animeMats.matSneakerCream,
    matSneakerSole: animeMats.matSneakerSole,
    matAccentBlush: animeMats.matBlushAccent,
    matStripeSage: animeMats.matSageTrim,
    matWalnutLeather: animeMats.matWalnutLeather,
    matGold: animeMats.matGold,
    track,
  });
  applyLegPose(leftLegRig, seatedChairLegIK);
  applyLegPose(rightLegRig, seatedChairLegIK);
  personGroup.add(leftLegRig.hipPivot, rightLegRig.hipPivot);

  // Articulated torso pivot at waist/hips (preserves exact resting geometry coordinates)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, TORSO_PIVOT_LOCAL_Y, 0);
  personGroup.add(torsoPivot);

  // Designer layered cardigan + cream square-neck cami + sage lapels + blush belt + oval gold pendant
  const { shoulderCaps } = buildGeethaAnimeTorso({
    torsoPivot,
    mats: animeMats,
    track,
  });

  // Sculpted anime head with hand-painted dual-catchlight eyes, winged lashes, arched brows,
  // forehead bindi, delicate nose/lips, soft feathered blush, gold studs, and multi-strand hair
  const {
    headGroup,
    eyeMeshes,
    eyelidMeshes,
    closedLashMeshes,
    browMeshes,
    smile,
    hairTresses,
    hairRibbonTails,
  } = buildGeethaAnimeHead({
    mats: animeMats,
    maxAnisotropy,
    track,
  });

  // Authentic Apple AirPods Max (Starlight / Silver) mounted directly on headGroup
  // so they stay rigidly aligned through all head turns, blinks, stretching & petting.
  const airPodsMax = buildAirPodsMax({ maxAnisotropy, track });
  headGroup.add(airPodsMax.group);

  torsoPivot.add(headGroup);

  // Articulated 2-bone IK arm rig with seamless cardigan sleeve, rolled cream cuff,
  // forearm, delicate smartwatch/bangle accessory, wrist & sculpted 5-finger hand
  interface ArticulatedArmRig {
    shoulderTorso: THREE.Vector3;
    upperArmMesh: THREE.Mesh;
    sleeveCuff: THREE.Mesh;
    elbowCap: THREE.Mesh;
    forearmMesh: THREE.Mesh;
    wristPivot: THREE.Group;
    hand: ArticulatedHandRig;
  }

  const createArmRig = (side: -1 | 1): ArticulatedArmRig => {
    const shoulder = side < 0 ? SHOULDER_LEFT_TORSO : SHOULDER_RIGHT_TORSO;
    // Cozy dark espresso-chocolate drop-shoulder cap bridging seamlessly into half-zip sweater body
    const shoulderJoint = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.052, 14, 12)),
      animeMats.matCardiganBrown
    );
    shoulderJoint.position.set(shoulder.x, shoulder.y, shoulder.z);
    torsoPivot.add(shoulderJoint);

    // Full-length chunky dark espresso ribbed knit upper sleeve
    const upperArmMesh = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.052, Math.max(0.08, UPPER_ARM_LEN - 0.094), 14, 18)),
      animeMats.matCardiganBrown
    );
    torsoPivot.add(upperArmMesh);

    // Chunky ribbed dark espresso knit wrist cuff ring (baked in XZ plane)
    const cuffGroupGeo = new THREE.TorusGeometry(0.036, 0.011, 10, 22);
    cuffGroupGeo.rotateX(Math.PI / 2);
    const sleeveCuff = new THREE.Mesh(track(cuffGroupGeo), animeMats.matCardiganBrown);
    torsoPivot.add(sleeveCuff);

    const elbowCap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.049, 14, 12)),
      animeMats.matCardiganBrown
    );
    torsoPivot.add(elbowCap);

    // Relaxed blouson dark espresso ribbed knit forearm tapering cleanly into wrist cuff
    const forearmProfile = [
      new THREE.Vector2(0.002, -FOREARM_LEN * 0.5),
      new THREE.Vector2(0.049, -FOREARM_LEN * 0.49),
      new THREE.Vector2(0.053, -FOREARM_LEN * 0.2),
      new THREE.Vector2(0.048, FOREARM_LEN * 0.08),
      new THREE.Vector2(0.04, FOREARM_LEN * 0.3),
      new THREE.Vector2(0.034, FOREARM_LEN * 0.44),
      new THREE.Vector2(0.025, FOREARM_LEN * 0.5),
      new THREE.Vector2(0.002, FOREARM_LEN * 0.5),
    ];
    const forearmMesh = new THREE.Mesh(
      track(new THREE.LatheGeometry(forearmProfile, 16)),
      animeMats.matCardiganBrown
    );
    torsoPivot.add(forearmMesh);

    const hand = buildArticulatedHand({
      side,
      matSkin: animeMats.matSkin,
      matNail: animeMats.matNail,
      matGold: animeMats.matGold,
      track,
    });

    // Smooth wrist ball cap hiding any seam when bending the wrist
    const wristCap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0225, 12, 10)),
      animeMats.matSkin
    );
    wristCap.scale.set(1.06, 0.78, 1.0);
    wristCap.position.set(0, 0, 0.006);
    hand.wristPivot.add(wristCap);

    // Minimalist polished gold wrist accessories matching reference hoop earrings & nail bows
    if (side < 0) {
      const watchBand = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.029, 0.0044, 8, 16)),
        animeMats.matGold
      );
      watchBand.position.set(0, 0, 0.018);
      watchBand.scale.set(1.06, 0.72, 1.0);
      hand.wristPivot.add(watchBand);

      const watchBezel = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.022, 0.006, 0.024)),
        animeMats.matSneakerCream
      );
      watchBezel.position.set(0, 0.019, 0.018);
      hand.wristPivot.add(watchBezel);
    } else {
      const bangle = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.03, 0.0034, 8, 18)),
        animeMats.matGold
      );
      bangle.position.set(0, 0, 0.018);
      bangle.scale.set(1.06, 0.74, 1.0);
      hand.wristPivot.add(bangle);

      const bangleTwo = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.0308, 0.0024, 8, 18)),
        animeMats.matGold
      );
      bangleTwo.position.set(0, 0, 0.027);
      bangleTwo.scale.set(1.06, 0.74, 1.0);
      hand.wristPivot.add(bangleTwo);
    }

    torsoPivot.add(hand.wristPivot);

    return {
      shoulderTorso: new THREE.Vector3(shoulder.x, shoulder.y, shoulder.z),
      upperArmMesh,
      sleeveCuff,
      elbowCap,
      forearmMesh,
      wristPivot: hand.wristPivot,
      hand,
    };
  };

  const leftArmRig = createArmRig(-1);
  const rightArmRig = createArmRig(1);

  // Reusable zero-GC math scratch objects for per-frame IK updates
  const _armYAxis = new THREE.Vector3(0, 1, 0);
  const _armShoulder = new THREE.Vector3();
  const _armElbow = new THREE.Vector3();
  const _armHand = new THREE.Vector3();
  const _armDir = new THREE.Vector3();
  const _armTargetPerson = new THREE.Vector3();
  const _armTargetTorso = new THREE.Vector3();
  const _catHeadWorld = new THREE.Vector3();
  const _catBackWorld = new THREE.Vector3();
  const _personFaceWorld = new THREE.Vector3();
  const _torsoInvQuat = new THREE.Quaternion();

  const applyArmRig = (
    rig: ArticulatedArmRig,
    targetLocalPerson: { x: number; y: number; z: number },
    poleLocal: { x: number; y: number; z: number },
    wristPitch: number,
    wristRoll: number,
    fingerCurls: FiveFingerPose | readonly [number, number, number, number, number]
  ) => {
    // Convert hand target from personGroup local space into torsoPivot local space so hands stay pinned on keyboard/cat
    _armTargetPerson.set(
      targetLocalPerson.x - torsoPivot.position.x,
      targetLocalPerson.y - torsoPivot.position.y,
      targetLocalPerson.z - torsoPivot.position.z
    );
    _torsoInvQuat.copy(torsoPivot.quaternion).invert();
    _armTargetTorso.copy(_armTargetPerson).applyQuaternion(_torsoInvQuat);

    const ik = solveTwoBoneArmIK(
      { x: rig.shoulderTorso.x, y: rig.shoulderTorso.y, z: rig.shoulderTorso.z },
      { x: _armTargetTorso.x, y: _armTargetTorso.y, z: _armTargetTorso.z },
      poleLocal,
      UPPER_ARM_LEN,
      FOREARM_LEN
    );

    _armShoulder.copy(rig.shoulderTorso);
    _armElbow.set(ik.elbow.x, ik.elbow.y, ik.elbow.z);
    _armHand.set(ik.hand.x, ik.hand.y, ik.hand.z);

    // Orient full-length dark espresso ribbed knit upper sleeve from shoulder to elbow
    rig.upperArmMesh.position.lerpVectors(_armShoulder, _armElbow, 0.46);
    _armDir.subVectors(_armElbow, _armShoulder).normalize();
    rig.upperArmMesh.quaternion.setFromUnitVectors(_armYAxis, _armDir);

    // Smooth knit elbow joint cap
    rig.elbowCap.position.copy(_armElbow);

    // Orient blouson espresso knit forearm from elbow to wrist and seat ribbed wrist cuff cleanly above bare wrist
    rig.forearmMesh.position.lerpVectors(_armElbow, _armHand, 0.48);
    _armDir.subVectors(_armHand, _armElbow).normalize();
    rig.forearmMesh.quaternion.setFromUnitVectors(_armYAxis, _armDir);

    rig.sleeveCuff.position.lerpVectors(_armElbow, _armHand, 0.87);
    rig.sleeveCuff.quaternion.copy(rig.forearmMesh.quaternion);

    // Wrist & multi-jointed 5 fingers with oval nails
    rig.wristPivot.position.copy(_armHand);
    rig.wristPivot.rotation.set(wristPitch, 0, wristRoll);
    applyHandFingerPose(rig.hand, fingerCurls);
  };

  let introState: IntroSequenceState = createInitialIntroState(false);
  let dailyRoutineState: DailyRoutineState = createInitialDailyRoutineState(
    performance.now(),
    false
  );
  let lastRoutineFatigue = 0;
  let catComfortState: CatWindowComfortState = createInitialCatWindowComfortState();
  let lastThrowPhase = catComfortState.throwPhase;
  let lastThrowCover = 0;
  let lastComfortBreeze = 0;
  let personState: PersonState = createInitialPersonState();
  let lastPersonPettingContact = false;
  let lastPersonPettingAmount = 0;
  let lastActivityState: ActivityState = 'RELAXING_BY_WINDOW';
  let lastGeethaState: ActivityState = 'RELAXING_BY_WINDOW';
  let lastCatActivityState: 'CAT_MOVING' | 'CAT_SLEEPING' | 'PETTING_CAT' = 'PETTING_CAT';
  let introWasActive = !introState.hasCompleted;

  // Set initial resting pose right over the pink keyboard before first draw
  applyArmRig(leftArmRig, KEYBOARD_HAND_LEFT_LOCAL, ELBOW_POLE_LEFT, -0.06, 0.06, [0.22, 0.28, 0.32, 0.3, 0.26]);
  applyArmRig(rightArmRig, KEYBOARD_HAND_RIGHT_LOCAL, ELBOW_POLE_RIGHT, -0.06, -0.06, [0.22, 0.28, 0.32, 0.3, 0.26]);

  tagInteractive(personGroup, 'person');

  const personHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.54, 1.32, 0.54)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  personHitbox.position.set(0, 0.26, 0.02);
  personHitbox.userData.interactiveId = 'person' satisfies InteractiveTargetId;
  personGroup.add(personHitbox);

  addShadows(personGroup);
  root.add(personGroup);

  // ------------------------------------------------------------------
  // 7. STUDIO PROPS (Headphone Sound Toggle & Egg Stand, Teardrop Diffuser, Mug, Diary, Plants, Books, Framed Art)
  // ------------------------------------------------------------------
  // INTERACTIVE #7: Left Desk Egg Stand + Over-Ear Pink Headphones (Sound On/Off Toggle)
  const eggLampGroup = new THREE.Group();
  eggLampGroup.position.set(-1.58 + DESK_SHIFT_X, surfaceY, -1.24);

  const eggBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.135, 0.145, 0.036, 20)),
    matTrimWhite
  );
  eggBase.position.set(0, 0.018, 0);
  eggLampGroup.add(eggBase);

  const eggBulb = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.09, 18, 16)),
    matLampGlow
  );
  eggBulb.scale.set(0.9, 1.32, 0.9);
  eggBulb.position.set(0, 0.135, 0);
  eggLampGroup.add(eggBulb);

  const hpBand = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.135, 0.018, 12, 24, Math.PI)),
    matHeadphonesPink
  );
  hpBand.position.set(0, 0.22, 0);
  eggLampGroup.add(hpBand);
  [-0.135, 0.135].forEach((hx) => {
    const earcup = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 18)),
      matHeadphonesPink
    );
    earcup.rotation.z = Math.PI / 2;
    earcup.position.set(hx, 0.16, 0);
    eggLampGroup.add(earcup);
  });

  tagInteractive(eggLampGroup, 'headphones');

  const headphonesHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.36, 0.42, 0.32)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  headphonesHitbox.position.set(0, 0.2, 0);
  headphonesHitbox.userData.interactiveId = 'headphones' satisfies InteractiveTargetId;
  eggLampGroup.add(headphonesHitbox);

  addShadows(eggLampGroup);
  root.add(eggLampGroup);

  // INTERACTIVE #5: Wood-Base Teardrop Lamp beside the headphones (Day/Night toggle)
  const diffuserGroup = new THREE.Group();
  diffuserGroup.position.set(-1.24 + DESK_SHIFT_X, surfaceY, -1.32);

  const diffWood = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.105, 0.095, 0.048, 20)),
    matWoodWarm
  );
  diffWood.position.set(0, 0.024, 0);
  diffuserGroup.add(diffWood);

  const lathePts = [
    new THREE.Vector2(0.0, 0.045),
    new THREE.Vector2(0.105, 0.065),
    new THREE.Vector2(0.112, 0.12),
    new THREE.Vector2(0.088, 0.19),
    new THREE.Vector2(0.042, 0.26),
    new THREE.Vector2(0.012, 0.31),
    new THREE.Vector2(0.0, 0.32),
  ];
  const diffTeardrop = new THREE.Mesh(
    track(new THREE.LatheGeometry(lathePts, 20)),
    matTeardropLamp
  );
  diffuserGroup.add(diffTeardrop);

  tagInteractive(diffuserGroup, 'lamp');

  const lampHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.28, 0.38, 0.28)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  lampHitbox.position.set(0, 0.17, 0);
  lampHitbox.userData.interactiveId = 'lamp' satisfies InteractiveTargetId;
  diffuserGroup.add(lampHitbox);

  addShadows(diffuserGroup);
  root.add(diffuserGroup);

  // Ceramic Coffee Mug + Desk Notebook beside mouse/keyboard
  const mugGroup = new THREE.Group();
  mugGroup.position.set(0.68 + DESK_SHIFT_X, surfaceY, -0.94);
  const mugBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.052, 0.046, 0.11, 18)),
    matCeramicPot
  );
  mugBody.position.set(0, 0.055, 0);
  mugGroup.add(mugBody);
  const mugHandle = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.032, 0.008, 8, 14, Math.PI)),
    matCeramicPot
  );
  mugHandle.rotation.z = -Math.PI / 2;
  mugHandle.position.set(0.048, 0.058, 0);
  mugGroup.add(mugHandle);
  addShadows(mugGroup);
  root.add(mugGroup);

  // INTERACTIVE #4: GIGI'S PHYSICAL PINK DIARY + ROSE-GOLD PEN (Clear on bare ivory desk left of mat)
  const diaryGroup = new THREE.Group();
  diaryGroup.position.set(-1.14 + DESK_SHIFT_X, surfaceY, -0.92);
  diaryGroup.rotation.y = 0.24;

  const diaryContactShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.36, 0.44)),
    shadowDiscMat
  );
  diaryContactShadow.rotation.x = -Math.PI / 2;
  diaryContactShadow.position.set(0.01, 0.002, 0.01);
  diaryGroup.add(diaryContactShadow);

  // Hardcover back board
  const diaryBackCover = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.246, 0.008, 0.326)),
    matDiaryBackCover
  );
  diaryBackCover.position.set(0, 0.005, 0);
  diaryGroup.add(diaryBackCover);

  // Rounded pink leather spine along the left binding edge
  const diarySpine = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.018, 0.018, 0.326, 14)),
    matPinkDeep
  );
  diarySpine.rotation.x = Math.PI / 2;
  diarySpine.position.set(-0.123, 0.018, 0);
  diaryGroup.add(diarySpine);

  // Cream stacked paper pages block
  const diaryPageBlock = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.228, 0.022, 0.308)),
    matDiaryPaperEdge
  );
  diaryPageBlock.position.set(0.004, 0.02, 0);
  diaryGroup.add(diaryPageBlock);

  // Top ruled paper sheet visible inside the slightly opened cover
  const diaryTopSheet = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.224, 0.304)),
    matDiaryOpenPage
  );
  diaryTopSheet.rotation.x = -Math.PI / 2;
  diaryTopSheet.position.set(0.004, 0.0315, 0);
  diaryGroup.add(diaryTopSheet);

  // Silk dusty-rose bookmark ribbon peeking gracefully below the pages
  const diaryRibbon = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.018, 0.0025, 0.072)),
    matPinkDeep
  );
  diaryRibbon.position.set(0.032, 0.007, 0.178);
  diaryRibbon.rotation.y = -0.14;
  diaryGroup.add(diaryRibbon);

  // Gently lifted front hardcover hinged at left spine so cover title stays visible and pages peek out
  const diaryFrontPivot = new THREE.Group();
  diaryFrontPivot.position.set(-0.121, 0.031, 0);
  diaryFrontPivot.rotation.z = 0.095;

  const diaryFrontCover = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.244, 0.008, 0.326)),
    matDiaryCover
  );
  diaryFrontCover.position.set(0.122, 0.004, 0);
  diaryFrontPivot.add(diaryFrontCover);

  // Rose-gold magnetic clasp tab on right edge
  const diaryClasp = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.024, 0.012, 0.046)),
    matGold
  );
  diaryClasp.position.set(0.242, -0.001, 0);
  diaryFrontPivot.add(diaryClasp);

  diaryGroup.add(diaryFrontPivot);

  // Sleek matching pink & gold pen resting right beside the diary on the desk
  const penGroup = new THREE.Group();
  penGroup.position.set(0.158, 0.009, 0.015);
  penGroup.rotation.y = -0.14;

  const penBarrel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0075, 0.0075, 0.21, 12)),
    matPinkDeep
  );
  penBarrel.rotation.x = Math.PI / 2;
  penGroup.add(penBarrel);

  const penTip = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.0075, 0.028, 12)),
    matGold
  );
  penTip.rotation.x = Math.PI / 2;
  penTip.position.set(0, 0, 0.119);
  penGroup.add(penTip);

  const penCapRing = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0084, 0.0084, 0.014, 12)),
    matGold
  );
  penCapRing.rotation.x = Math.PI / 2;
  penCapRing.position.set(0, 0, -0.068);
  penGroup.add(penCapRing);

  const penClip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.004, 0.006, 0.056)),
    matGold
  );
  penClip.position.set(0, 0.009, -0.068);
  penGroup.add(penClip);

  diaryGroup.add(penGroup);

  tagInteractive(diaryGroup, 'diary');

  const diaryHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.35, 0.08, 0.39)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  diaryHitbox.position.set(0.02, 0.03, 0);
  diaryHitbox.userData.interactiveId = 'diary' satisfies InteractiveTargetId;
  diaryGroup.add(diaryHitbox);

  addShadows(diaryGroup);
  root.add(diaryGroup);

  // Clean back wall: floating shelves, shelf decor, and extra frames removed so only
  // the Music Corner and Personal Vision Board anchor the gallery wall symmetrically.

  // INTERACTIVE SEASONAL DESK POT — Transforms by season, lights up with lamp, clicks to toggle particles
  const seasonalPot = buildSeasonalDeskPot({
    x: 1.48 + DESK_SHIFT_X,
    y: surfaceY,
    z: -0.82,
    track,
  });
  seasonalPot.setSeason(currentSeason);
  root.add(seasonalPot.group);

  // Dedicated indoor breeze airflow wisps & motes (strictly driven by shared windowOpenMix)
  const indoorBreeze = buildIndoorBreeze({ maxAnisotropy, track });
  indoorBreeze.setSeason(currentSeason);
  root.add(indoorBreeze.group);

  // REAL-TIME VISITOR LOCAL DIGITAL DESK CLOCK — Grounded neatly on open front-right desk surface
  const deskClock = buildDeskClock({
    x: 1.07 + DESK_SHIFT_X,
    y: surfaceY,
    z: -0.78,
    rotationY: -0.34,
    maxAnisotropy,
    track,
  });
  root.add(deskClock.group);

  // PHYSICAL FLIP DESK CALENDAR — Grounded in open front-left view beside the diary, angled to camera
  const deskCalendar = buildDeskCalendar({
    x: -0.84 + DESK_SHIFT_X,
    y: surfaceY,
    z: -0.79,
    rotationY: 0.34,
    maxAnisotropy,
    track,
  });
  root.add(deskCalendar.group);

  // MUSIC CORNER — Wall-mounted spinning blush-pink turntable/CD display replacing the white photo frame
  const musicCorner = buildMusicCorner({
    backWallInnerZ: -roomD / 2 + wallT,
    shiftX: DESK_SHIFT_X,
    maxAnisotropy,
    isSoftwareGl,
    track,
  });
  root.add(musicCorner.group);

  // PERSONAL VISION BOARD — Cozy Pinterest-inspired corkboard mounted on right back wall
  const visionBoard = buildVisionBoard({
    backWallInnerZ: -roomD / 2 + wallT,
    shiftX: DESK_SHIFT_X,
    maxAnisotropy,
    track,
    onTextureLoaded,
  });
  root.add(visionBoard.group);

  // SLEEPING DESK CAT — Larger fluffy White Maine Coon roaming all 7 invisible surfaces
  const sleepingCat = buildSleepingCat({
    maxAnisotropy,
    shadowDiscMat,
    track,
  });
  root.add(sleepingCat.propsGroup);
  root.add(sleepingCat.catRoot);

  // ------------------------------------------------------------------
  // 8. IN-CUBE SEASONAL ENVIRONMENT CONTROLLER (Strict Room Boundary)
  // ------------------------------------------------------------------
  const seasonalEffects = track(new SeasonalEffectsController(maxAnisotropy));
  seasonalEffects.setSeason(currentSeason);
  root.add(seasonalEffects.group);

  // ------------------------------------------------------------------
  // 8b. FOUR SUBTLE HIDDEN EASTER EGGS (Sticky Note, Bookmark, Crochet Friend, Polaroid)
  // ------------------------------------------------------------------
  const easterEggs = buildEasterEggs({
    root,
    monitorWorldPos: monitorGroup.position,
    drawer1Group: deskDrawers.drawerGroups[0],
    drawer3Group: deskDrawers.drawerGroups[2],
    drawerInnerFloorY: deskDrawers.innerFloorY,
    backWallInnerZ: -roomD / 2 + wallT,
    shiftX: DESK_SHIFT_X,
    maxAnisotropy,
    track,
    onTextureLoaded,
  });

  // ------------------------------------------------------------------
  // 9. HOVER GLOW HIGHLIGHT + 3-STATE DAY/EVENING/NIGHT LAMP + SEASONAL SKY BLENDING
  // ------------------------------------------------------------------
  const dayTeardropColor = new THREE.Color(DAY_LIGHTING_PRESET.teardropColorHex);
  const eveningTeardropColor = new THREE.Color(EVENING_LIGHTING_PRESET.teardropColorHex);
  const nightTeardropColor = new THREE.Color(NIGHT_LIGHTING_PRESET.teardropColorHex);
  const dayTeardropEmissive = new THREE.Color(DAY_LIGHTING_PRESET.teardropEmissiveHex);
  const eveningTeardropEmissive = new THREE.Color(EVENING_LIGHTING_PRESET.teardropEmissiveHex);
  const nightTeardropEmissive = new THREE.Color(NIGHT_LIGHTING_PRESET.teardropEmissiveHex);
  const dayCurtainEmissive = new THREE.Color(DAY_LIGHTING_PRESET.curtainEmissiveHex);
  const eveningCurtainEmissive = new THREE.Color(EVENING_LIGHTING_PRESET.curtainEmissiveHex);
  const nightCurtainEmissive = new THREE.Color(NIGHT_LIGHTING_PRESET.curtainEmissiveHex);

  const blendThreeColors = (
    out: THREE.Color,
    cDay: THREE.Color,
    cEvening: THREE.Color,
    cNight: THREE.Color,
    w: LightingWeights
  ) => {
    out.setRGB(
      cDay.r * w.day + cEvening.r * w.evening + cNight.r * w.night,
      cDay.g * w.day + cEvening.g * w.evening + cNight.g * w.night,
      cDay.b * w.day + cEvening.b * w.evening + cNight.b * w.night
    );
  };

  let currentLightingWeights: LightingWeights = { day: 0, evening: 0, night: 1 };
  let currentCurtainMix = 1;
  let currentSoundOn = true;
  let currentHoveredId: InteractiveTargetId | null = null;

  const syncInteractiveAndLighting = () => {
    const id = currentHoveredId;
    const w = currentLightingWeights;
    const cMix = currentCurtainMix;

    const monHot = id === 'monitor';
    matMonitorFrame.emissive.setHex(monHot ? 0xa3b18a : 0x000000);
    matMonitorFrame.emissiveIntensity = monHot ? 0.55 : 0;
    const baseMonitorEmissive = blendLightingScalar(
      DAY_LIGHTING_PRESET.monitorScreenEmissiveIntensity,
      EVENING_LIGHTING_PRESET.monitorScreenEmissiveIntensity,
      NIGHT_LIGHTING_PRESET.monitorScreenEmissiveIntensity,
      w
    );
    matMonitorScreen.emissiveIntensity = monHot
      ? Math.max(0.56, baseMonitorEmissive + 0.22)
      : baseMonitorEmissive;
    monitorGroup.scale.setScalar(monHot ? 1.022 : 1.0);

    const kbHot = id === 'keyboard';
    matKeyboardBase.emissive.setHex(kbHot ? 0xb76e79 : 0x000000);
    matKeyboardBase.emissiveIntensity = kbHot ? 0.58 : 0;
    keyboardGroup.scale.setScalar(kbHot ? 1.035 : 1.0);

    const perHot = id === 'person';
    animeMats.matCardiganBrown.emissive.setHex(perHot ? 0xe8bfc5 : 0x000000);
    animeMats.matCardiganBrown.emissiveIntensity = perHot ? 0.3 : 0;
    animeMats.matCreamKnit.emissive.setHex(perHot ? 0xf3dde0 : 0x000000);
    animeMats.matCreamKnit.emissiveIntensity = perHot ? 0.18 : 0;
    animeMats.matTrousers.emissive.setHex(perHot ? 0xe8bfc5 : 0x000000);
    animeMats.matTrousers.emissiveIntensity = perHot ? 0.16 : 0;
    animeMats.matHair.emissive.setHex(perHot ? 0xb76e79 : 0x161022);
    animeMats.matHair.emissiveIntensity = perHot ? 0.28 : 0.2;
    personGroup.scale.setScalar(PERSON_BASE_SCALE * (perHot ? 1.022 : 1.0));

    const diaryHot = id === 'diary';
    matDiaryCover.emissive.setHex(diaryHot ? 0xe8bfc5 : 0x000000);
    matDiaryCover.emissiveIntensity = diaryHot ? 0.42 : 0;
    matDiaryBackCover.emissive.setHex(diaryHot ? 0xe8bfc5 : 0x000000);
    matDiaryBackCover.emissiveIntensity = diaryHot ? 0.35 : 0;
    matDiaryOpenPage.emissive.setHex(diaryHot ? 0xf3dde0 : 0x000000);
    matDiaryOpenPage.emissiveIntensity = diaryHot ? 0.26 : 0;
    diaryGroup.scale.setScalar(diaryHot ? 1.055 : 1.0);

    const lampHot = id === 'lamp';
    blendThreeColors(
      matTeardropLamp.color,
      dayTeardropColor,
      eveningTeardropColor,
      nightTeardropColor,
      w
    );
    blendThreeColors(
      matTeardropLamp.emissive,
      dayTeardropEmissive,
      eveningTeardropEmissive,
      nightTeardropEmissive,
      w
    );
    matTeardropLamp.emissiveIntensity =
      blendLightingScalar(
        DAY_LIGHTING_PRESET.teardropEmissiveIntensity,
        EVENING_LIGHTING_PRESET.teardropEmissiveIntensity,
        NIGHT_LIGHTING_PRESET.teardropEmissiveIntensity,
        w
      ) + (lampHot ? 0.28 : 0);
    diffuserGroup.scale.setScalar(lampHot ? 1.06 : 1.0);

    const hpHot = id === 'headphones';
    const eggAppearance = getEggStandAppearance(currentSoundOn, w);
    matLampGlow.color.setHex(eggAppearance.colorHex);
    matLampGlow.emissive.setHex(eggAppearance.emissiveHex);
    matLampGlow.emissiveIntensity = eggAppearance.emissiveIntensity + (hpHot ? 0.22 : 0);
    matHeadphonesPink.emissive.setHex(hpHot ? 0xb76e79 : 0x000000);
    matHeadphonesPink.emissiveIntensity = hpHot ? 0.34 : 0;
    eggLampGroup.scale.setScalar(hpHot ? 1.065 : 1.0);

    const curtainsHot = id === 'curtains';
    blendThreeColors(
      matPinkCurtain.emissive,
      dayCurtainEmissive,
      eveningCurtainEmissive,
      nightCurtainEmissive,
      w
    );
    matPinkCurtain.emissiveIntensity =
      blendLightingScalar(
        DAY_LIGHTING_PRESET.curtainEmissiveIntensity,
        EVENING_LIGHTING_PRESET.curtainEmissiveIntensity,
        NIGHT_LIGHTING_PRESET.curtainEmissiveIntensity,
        w
      ) + (curtainsHot ? 0.16 : 0);

    const gatheredScaleZ = lerpScalar(1.0, 0.24, cMix);
    const breezeDrapeExpand = smoothCurtainBreezeAmp * 0.14 * cMix;
    const hoverScaleY = curtainsHot ? 1.012 : 1.0;
    curtainBackPivot.scale.set(1, hoverScaleY, Math.min(1.0, gatheredScaleZ + breezeDrapeExpand));
    curtainFrontPivot.scale.set(1, hoverScaleY, Math.min(1.0, gatheredScaleZ + breezeDrapeExpand * 0.85));
    curtainClosedHitbox.visible = cMix < 0.25;

    const showWindow = cMix > 0.01;
    windowViewGroup.visible = showWindow;

    // Exact 3-layer alpha blend: Morning (opaque base) -> Evening (e / (d + e)) -> Night (n)
    const dayPlusEvening = w.day + w.evening;
    const eveningLayerOpacity = dayPlusEvening > 0.001 ? w.evening / dayPlusEvening : 0;
    const nightLayerOpacity = w.night;

    windowMorningMesh.visible = showWindow;
    windowEveningMesh.visible = showWindow && eveningLayerOpacity > 0.005;
    windowNightMesh.visible = showWindow && nightLayerOpacity > 0.005;

    matWindowEvening.opacity = eveningLayerOpacity;
    matWindowNight.opacity = nightLayerOpacity;

    matWindowMorning.emissiveIntensity = 0.56;
    matWindowEvening.emissiveIntensity = 0.72;
    matWindowNight.emissiveIntensity = 0.88;

    matPinkNeon.emissiveIntensity = blendLightingScalar(
      DAY_LIGHTING_PRESET.pinkNeonEmissiveIntensity,
      EVENING_LIGHTING_PRESET.pinkNeonEmissiveIntensity,
      NIGHT_LIGHTING_PRESET.pinkNeonEmissiveIntensity,
      w
    );

    const windowHandleHot = id === 'window-handle' || id === 'window-sash';
    matWindowHandleBrass.emissive.setHex(windowHandleHot ? 0xffd27a : 0x6e511e);
    matWindowHandleBrass.emissiveIntensity = windowHandleHot ? 0.78 : 0.34;
    matSashEdge.emissive.setHex(windowHandleHot ? 0xb76e79 : 0x000000);
    matSashEdge.emissiveIntensity = windowHandleHot ? 0.16 : 0;
    windowHandleGroup.scale.setScalar(id === 'window-handle' ? 1.14 : 1.0);

    // Physical sliding window sash & rotating brass handle driven strictly by shared windowOpenMix
    // Slide 0.62 of sash width so opening looks clearly wide while keeping the brass handle visible & clickable
    const sashSlideZ = -currentWindowOpenMix * (sashHalfW * 0.62);
    operableSashGroup.position.set(
      -0.032 + currentWindowOpenMix * 0.008,
      0,
      sashHalfW / 2 + sashSlideZ
    );
    handleLeverPivot.rotation.x = currentWindowOpenMix * (Math.PI / 2);

    const drawerHoverId =
      id === 'drawer-1' || id === 'drawer-2' || id === 'drawer-3' || id === 'drawer-4'
        ? id
        : null;
    deskDrawers.setHoveredDrawer(drawerHoverId);
    easterEggs.setHovered(id ? parseEasterEggId(id) : null);
    visionBoard.setHovered(id === 'vision-board');
    musicCorner.setHovered(id === 'music-player');
    sleepingCat.setHovered(id === 'desk-cat');
    seasonalPot.setHovered(id === 'seasonal-pot');
    windowLibrary.setHoveredBook(id === 'shelf-book');
    windowLibrary.setHoveredBookmark(id === 'falling-bookmark');
    seasonalPot.applyLightingWeights(w);
    windowLibrary.applyLightingWeights(w);
    deskClock.applyLightingWeights(w);
    deskCalendar.applyLightingWeights(w);

    seasonalEffects.setLightingAndCurtains(w, cMix);
    indoorBreeze.applyLightingWeights(w);
  };

  let currentWindowOpenMix = 0;
  let smoothCurtainBreezeAmp = 0;
  let smoothCurtainTouchAmp = 0;
  let curtainNormalsDirty = false;
  let lastBreezeStrength = 0;
  let lastBreezeAudio = 0;

  const setHovered = (id: InteractiveTargetId | null) => {
    currentHoveredId = id;
    syncInteractiveAndLighting();
  };

  const applyLightingWeights = (weights: LightingWeights) => {
    currentLightingWeights = weights;
    syncInteractiveAndLighting();
  };

  const applyCurtainMix = (mix: number) => {
    currentCurtainMix = Math.max(0, Math.min(1, mix));
    syncInteractiveAndLighting();
  };

  const applyWindowOpenMix = (mix: number) => {
    currentWindowOpenMix = Math.max(0, Math.min(1, mix));
    syncInteractiveAndLighting();
  };

  const applySoundOn = (isSoundOn: boolean) => {
    currentSoundOn = isSoundOn;
    syncInteractiveAndLighting();
  };

  const applyDrawerMixes = (mixes: DrawerMixes) => {
    deskDrawers.applyDrawerMixes(mixes);
    easterEggs.applyDrawerMixes(mixes);
  };

  const triggerCrochetFriend = (reducedMotion = false) => {
    easterEggs.triggerCrochetFriend(reducedMotion);
  };

  const disturbCat = () => sleepingCat.disturb();
  const petCat = () => sleepingCat.pet();
  const getCatState = () => sleepingCat.getState();
  const interactShelfBook = () => windowLibrary.interactBook();
  const pickupFallingBookmark = () => windowLibrary.pickupBookmark();
  const getBookmarkState = () => windowLibrary.getBookmarkState();
  const setCalendarDate = (date: Date, reducedMotion = false) =>
    deskCalendar.setDate(date, reducedMotion);
  const getCalendarState = () => ({
    dateKey: deskCalendar.getDateKey(),
    flipsCompleted: deskCalendar.getFlipsCompleted(),
    flipping: deskCalendar.isFlipping(),
  });
  const getBreezeState = () => {
    const air = indoorBreeze.getDebugState();
    return {
      strength: lastBreezeStrength,
      audioLevel: lastBreezeAudio,
      activeWisps: air.activeWisps,
      activeMotes: air.activeMotes,
      emissionActive: air.emissionActive,
    };
  };

  const toggleSeasonParticles = () => {
    const active = seasonalEffects.toggleParticlesEnabled();
    seasonalPot.setParticlesActive(active);
    return active;
  };
  const isSeasonParticlesEnabled = () => seasonalEffects.isParticlesEnabled();

  const setSeason = (season: SeasonId) => {
    currentSeason = season;
    const morningTex = seasonalWindowTextures.morning[season];
    const nightTex = seasonalWindowTextures.night[season];
    matWindowMorning.map = morningTex;
    matWindowMorning.emissiveMap = morningTex;
    matWindowMorning.needsUpdate = true;

    matWindowNight.map = nightTex;
    matWindowNight.emissiveMap = nightTex;
    matWindowNight.needsUpdate = true;

    seasonalEffects.setSeason(season);
    indoorBreeze.setSeason(season);
    seasonalPot.setSeason(season);
    syncInteractiveAndLighting();
  };

  const handlePointerRay = (ray: THREE.Ray, isTouch = false) => {
    seasonalEffects.handlePointerRay(ray, isTouch);
  };

  const getPersonState = () => ({
    phase: personState.phase,
    pettingContact: lastPersonPettingContact,
    pettingAmount: lastPersonPettingAmount,
    headphoneAdjustSide: personState.headphoneAdjustSide,
    headphoneAdjustAmount: personState.smoothHeadphoneAdjust,
    totalPetsInitiated: personState.totalPetsInitiated,
    totalStretches: personState.totalStretches,
    totalHeadphoneAdjustsLeft: personState.totalHeadphoneAdjustsLeft,
    totalHeadphoneAdjustsRight: personState.totalHeadphoneAdjustsRight,
  });

  const getIntroState = () => ({
    phase: introState.phase,
    active: !introState.hasCompleted,
    elapsed: introState.elapsed,
    personYaw: personGroup.rotation.y,
    headTotalYaw: personGroup.rotation.y + torsoPivot.rotation.y + headGroup.rotation.y,
  });

  const getComfortState = () => ({
    throwPhase: lastThrowPhase,
    throwCover: lastThrowCover,
    breezeEnjoy: lastComfortBreeze,
    deskVisitsTriggered: catComfortState.deskVisitsTriggered,
    throwGesturesCompleted: catComfortState.throwGesturesCompleted,
  });

  const getActivityState = () => {
    const mon = monitorDisplay.getState();
    const tabNames = [
      'wiser_quantum.py',
      'redflag_ai.py',
      'spixa_iot.py',
      'novapass_band.ino',
      'graph_router.py',
    ];
    return {
      activityState: lastActivityState,
      geethaState: lastGeethaState,
      catState: lastCatActivityState,
      monitorMode: mon.mode,
      monitorBlend: mon.workspaceBlend,
      monitorTab: tabNames[mon.activeTabIndex] ?? tabNames[0],
      monitorCharsTyped: mon.totalCharsTyped,
      monitorTabSwitches: mon.totalTabSwitches,
      monitorPaused: mon.isPaused,
    };
  };

  const getRoutineState = () => ({
    phase: dailyRoutineState.phase,
    cyclesCompleted: dailyRoutineState.cyclesCompleted,
    windowOpensByGeetha: dailyRoutineState.windowOpensByGeetha,
    windowClosesByGeetha: dailyRoutineState.windowClosesByGeetha,
    curtainOpensByGeetha: dailyRoutineState.curtainOpensByGeetha,
    curtainClosesByGeetha: dailyRoutineState.curtainClosesByGeetha,
    lastCurtainDecision: dailyRoutineState.lastCurtainDecision,
    timerElapsedMs: dailyRoutineState.timerElapsedMs,
    pausedByUser: dailyRoutineState.pausedByUser,
    fatigueAmount: lastRoutineFatigue,
  });

  const updateCurtainCloth = (
    half: typeof curtainBackHalf,
    phaseOffset: number,
    elapsed: number,
    breezeAmp: number,
    dirSign: number
  ) => {
    const posAttr = half.geo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const rest = half.restPositions;
    // After geo.rotateX(PI/2), top rail sits at y ≈ 0 and bottom hem hangs at y ≈ -curtainH
    for (let i = 0; i < arr.length; i += 3) {
      const rx = rest[i];
      const ry = rest[i + 1];
      const rz = rest[i + 2];
      if (breezeAmp <= 0.002) {
        arr[i] = rx;
        arr[i + 1] = ry;
        arr[i + 2] = rz;
        continue;
      }
      const drop = Math.max(0, Math.min(1, -ry / curtainH));
      const w = Math.pow(drop, 0.88); // top rail pinned 100%, visible upper-to-hem fabric breathes smoothly
      const waveA = Math.sin(elapsed * 1.38 + phaseOffset + rz * 2.8 - drop * 2.1);
      const waveB = Math.sin(elapsed * 2.42 + phaseOffset * 1.7 + drop * 3.4);
      const breath = Math.sin(elapsed * 0.67 + phaseOffset * 0.8);
      // Organic inward (-X into room) AND gentle outward breathing cloth sway with non-repeating flutter
      const billowX =
        -(0.52 + 0.48 * waveA) * 0.46 * breezeAmp * w -
        waveB * 0.13 * breezeAmp * w +
        breath * 0.08 * breezeAmp * w;
      const clampedX = Math.max(-0.68, Math.min(0.085, billowX));
      const rippleZ =
        dirSign *
        (Math.sin(elapsed * 1.56 + drop * 2.4 + phaseOffset) * 0.095 +
          Math.cos(elapsed * 0.92 + rz * 3.1) * 0.032) *
        breezeAmp *
        w;
      arr[i] = rx + clampedX;
      arr[i + 1] = ry + Math.abs(billowX) * 0.075;
      arr[i + 2] = rz + rippleZ;
    }
    posAttr.needsUpdate = true;
    half.geo.computeVertexNormals();
  };

  const updateSeasonAnimation = (dt: number, elapsed: number, reducedMotion: boolean) => {
    const breeze = reducedMotion
      ? { strength: 0, gust: 0, sway: 0, paperFlutter: 0, audioLevel: 0 }
      : computeIndoorBreeze(currentWindowOpenMix, currentSeason, elapsed);
    lastBreezeStrength = breeze.strength;
    lastBreezeAudio = breeze.audioLevel;

    // Smoothly damp curtain cloth energy toward breeze strength (settles quietly when window closes)
    const targetClothAmp = breeze.strength;
    const dampRate = targetClothAmp > smoothCurtainBreezeAmp ? 3.8 : 1.75;
    smoothCurtainBreezeAmp +=
      (targetClothAmp - smoothCurtainBreezeAmp) * (1 - Math.exp(-dampRate * Math.min(0.1, dt)));
    if (smoothCurtainBreezeAmp < 0.002 && targetClothAmp === 0) {
      smoothCurtainBreezeAmp = 0;
    }

    // Keep open curtain drape gathering breathing gently with the breeze
    const gatheredScaleZ = lerpScalar(1.0, 0.24, currentCurtainMix);
    const breezeDrapeExpand = smoothCurtainBreezeAmp * 0.14 * currentCurtainMix;
    const hoverScaleY = currentHoveredId === 'curtains' ? 1.012 : 1.0;
    curtainBackPivot.scale.set(1, hoverScaleY, Math.min(1.0, gatheredScaleZ + breezeDrapeExpand));
    curtainFrontPivot.scale.set(1, hoverScaleY, Math.min(1.0, gatheredScaleZ + breezeDrapeExpand * 0.85));

    // Outdoor seasonal effects remain completely independent of window open/closed state
    seasonalEffects.update(dt, elapsed, reducedMotion);
    // Dedicated indoor breeze wisps & motes enter strictly when window is open & fade cleanly when closed
    indoorBreeze.update(dt, elapsed, currentWindowOpenMix, breeze.strength, reducedMotion);
    easterEggs.update(dt, reducedMotion);
    musicCorner.update(dt, reducedMotion);
    seasonalPot.update(dt, elapsed, reducedMotion, breeze.strength);
    deskClock.update(dt, reducedMotion);
    deskCalendar.update(dt, breeze.paperFlutter, reducedMotion);
    windowLibrary.update(dt, breeze.strength, reducedMotion);

    // Subtle open-window breeze flutter on the pink diary silk ribbon
    if (!reducedMotion && breeze.paperFlutter > 0.01) {
      diaryRibbon.rotation.z = Math.sin(elapsed * 2.8) * breeze.paperFlutter * 0.16;
      diaryRibbon.rotation.x = Math.cos(elapsed * 2.2 + 0.6) * breeze.paperFlutter * 0.07;
    } else {
      diaryRibbon.rotation.z = 0;
      diaryRibbon.rotation.x = 0;
    }

    // Subtle open-window breeze sway on Geetha's layered anime hair locks & velvet ribbon tails
    const hairBreeze = !reducedMotion ? breeze.strength : 0;
    for (let i = 0; i < hairTresses.length; i++) {
      const tress = hairTresses[i];
      tress.rotation.z =
        hairBreeze > 0.01 ? Math.sin(elapsed * 1.45 + i * 0.45) * 0.068 * hairBreeze : 0;
      tress.rotation.x =
        hairBreeze > 0.01 ? Math.sin(elapsed * 1.15 + i * 0.35) * 0.04 * hairBreeze : 0;
    }
    for (let i = 0; i < hairRibbonTails.length; i++) {
      const tail = hairRibbonTails[i];
      tail.rotation.z =
        hairBreeze > 0.01 ? Math.sin(elapsed * 1.9 + i * 1.2) * 0.095 * hairBreeze : 0;
    }

    // One-time cinematic opening sequence (plays once on fresh load, skips cleanly under reduced motion)
    const { state: nextIntroState, pose: introPose } = stepIntroSequence(
      introState,
      dt,
      reducedMotion
    );
    introState = nextIntroState;

    const nowMs = performance.now();
    if (!introPose.active && introWasActive) {
      introWasActive = false;
      personState = {
        ...personState,
        phase: 'typing',
        phaseElapsed: 0,
        phaseDuration: 9.5,
        typingBurstActive: true,
        typingBurstTimer: 3.8,
      };
      dailyRoutineState = notifyArrivalComplete(dailyRoutineState, nowMs);
    }

    const currentLightingMode: 'day' | 'evening' | 'night' =
      currentLightingWeights.day >= currentLightingWeights.evening &&
      currentLightingWeights.day >= currentLightingWeights.night
        ? 'day'
        : currentLightingWeights.evening >= currentLightingWeights.night
          ? 'evening'
          : 'night';

    const preCat = sleepingCat.getState();
    const preCatWorld = sleepingCat.getWorldPose();
    const {
      state: nextRoutineState,
      pose: routinePose,
      events: routineEvents,
    } = stepDailyRoutine(dailyRoutineState, {
      nowMs,
      dtSeconds: dt,
      catWorldPos: preCatWorld.pos,
      catYaw: preCatWorld.yaw,
      catSpot: preCat.spot,
      catPhase: preCat.phase,
      windowIsOpen: currentWindowOpenMix > 0.5,
      curtainsAreOpen: currentCurtainMix > 0.5,
      lightingMode: currentLightingMode,
      season: currentSeason,
      userInteracting: preCat.phase === 'happy',
      reducedMotion,
    });
    dailyRoutineState = nextRoutineState;
    lastRoutineFatigue = routinePose.fatigueAmount;

    // Smoothly damp tactile cloth ripple from Geetha's hand sweep on the curtains
    const targetTouchAmp = reducedMotion ? 0 : routinePose.curtainTouchStrength;
    const touchDamp = targetTouchAmp > smoothCurtainTouchAmp ? 8.5 : 3.2;
    smoothCurtainTouchAmp +=
      (targetTouchAmp - smoothCurtainTouchAmp) * (1 - Math.exp(-touchDamp * Math.min(0.1, dt)));
    if (smoothCurtainTouchAmp < 0.002 && targetTouchAmp === 0) {
      smoothCurtainTouchAmp = 0;
    }

    if (routineEvents.requestWakeCat) {
      sleepingCat.wakeForCarry();
    }
    if (routineEvents.requestOpenWindow) {
      onRequestOpenWindow?.();
    }
    if (routineEvents.requestCloseWindow) {
      onRequestCloseWindow?.();
    }
    if (routineEvents.requestOpenCurtains) {
      onRequestSetCurtains?.('open');
    }
    if (routineEvents.requestCloseCurtains) {
      onRequestSetCurtains?.('closed');
    }
    if (routineEvents.requestSettleCatOnWindow) {
      sleepingCat.settleOnSpot(5);
    }
    if (routineEvents.requestResumeDeskWork) {
      personState = {
        ...personState,
        phase: 'typing',
        phaseElapsed: 0,
        phaseDuration: 9.5,
        typingBurstActive: true,
        typingBurstTimer: 4.2,
      };
    }

    const geethaAtWindow =
      (introPose.active &&
        (introPose.phase === 'window_relax' || introPose.phase === 'notice_visitor')) ||
      routinePose.atWindowRelaxing;
    const geethaAtDesk = !introPose.active && routinePose.atDeskWorking;
    const catInLapForComfort = introPose.active
      ? introPose.controllingCat
      : routinePose.atWindowRelaxing && dailyRoutineState.catOnLapThisRelax;
    const { state: nextComfortState, frame: comfortFrame } = stepCatWindowComfort(
      catComfortState,
      {
        dtSeconds: dt,
        windowOpenMix: currentWindowOpenMix,
        catSpot: preCat.spot,
        catPhase: preCat.phase,
        geethaAtWindow,
        geethaAtDesk,
        interactionLocked:
          preCat.phase === 'happy' || preCat.calling || routinePose.controlsLapThrow,
        reducedMotion,
        catInLap: catInLapForComfort,
      }
    );
    catComfortState = nextComfortState;
    const activeThrowPos = routinePose.controlsLapThrow
      ? routinePose.throwPos
      : comfortFrame.throwPos;
    const activeThrowYaw = routinePose.controlsLapThrow
      ? routinePose.throwYaw
      : comfortFrame.throwYaw;
    const activeThrowCover = routinePose.controlsLapThrow
      ? routinePose.throwCoverMix
      : comfortFrame.throwCoverMix;
    lastThrowPhase = routinePose.controlsLapThrow
      ? activeThrowCover > 0.92
        ? 'cozy_covered'
        : activeThrowCover > 0.05
          ? 'geetha_draping'
          : 'folded'
      : comfortFrame.throwPhase;
    lastThrowCover = activeThrowCover;
    lastComfortBreeze = comfortFrame.breezeEnjoyAmount;
    windowLibrary.setLapThrowPose(
      activeThrowPos,
      activeThrowYaw,
      activeThrowCover,
      breeze.paperFlutter,
      elapsed
    );
    if (comfortFrame.shouldWalkToGeethaDesk && !routinePose.pauseAutonomousCat) {
      sleepingCat.walkToSpot(6);
    }

    const applyDirectedPose = (
      p: {
        personWorldPos: { x: number; y: number; z: number };
        personYaw: number;
        leftLeg: Parameters<typeof applyLegPose>[1];
        rightLeg: Parameters<typeof applyLegPose>[1];
        breathY: number;
        torsoPitch: number;
        torsoYaw: number;
        torsoRoll: number;
        headPitch: number;
        headYaw: number;
        headRoll: number;
        smileBoost: number;
        blinkAmount: number;
        leftHandTarget: { x: number; y: number; z: number };
        rightHandTarget: { x: number; y: number; z: number };
        leftElbowPole: { x: number; y: number; z: number };
        rightElbowPole: { x: number; y: number; z: number };
        leftWristPitch: number;
        leftWristRoll: number;
        rightWristPitch: number;
        rightWristRoll: number;
        leftFingers: FiveFingerPose;
        rightFingers: FiveFingerPose;
      },
      shoulderDrop = 0
    ) => {
      personGroup.position.set(p.personWorldPos.x, p.personWorldPos.y, p.personWorldPos.z);
      personGroup.rotation.y = p.personYaw;
      applyLegPose(leftLegRig, p.leftLeg);
      applyLegPose(rightLegRig, p.rightLeg);

      torsoPivot.position.y = TORSO_PIVOT_LOCAL_Y + p.breathY;
      torsoPivot.rotation.set(p.torsoPitch, p.torsoYaw, p.torsoRoll);
      shoulderCaps[0].position.y = 0.32 - shoulderDrop;
      shoulderCaps[1].position.y = 0.32 - shoulderDrop;
      shoulderCaps[0].rotation.x = 0;
      shoulderCaps[1].rotation.x = 0;

      headGroup.rotation.set(p.headPitch, p.headYaw, p.headRoll);
      airPodsMax.setAdjustAmount(0, 1);
      const smileB = p.smileBoost;
      smile.scale.set(1 + smileB * 0.16, 1 + smileB * 0.2, 1);
      smile.position.y = -0.072 + smileB * 0.002;
      const blink = p.blinkAmount;
      for (let i = 0; i < 2; i++) {
        const ex = i === 0 ? -0.055 : 0.055;
        eyeMeshes[i].position.set(ex, -0.008, -0.155);
        eyeMeshes[i].visible = blink < 0.7;
        const showLid = blink > 0.06;
        eyelidMeshes[i].visible = showLid;
        if (showLid) {
          eyelidMeshes[i].scale.y = 0.06 + blink * 0.96;
          eyelidMeshes[i].position.y = 0.022 - blink * 0.026;
        }
        closedLashMeshes[i].visible = blink >= 0.55;
        browMeshes[i].position.y = 0.046 + smileB * 0.004;
      }

      applyArmRig(
        leftArmRig,
        p.leftHandTarget,
        p.leftElbowPole,
        p.leftWristPitch,
        p.leftWristRoll,
        p.leftFingers
      );
      applyArmRig(
        rightArmRig,
        p.rightHandTarget,
        p.rightElbowPole,
        p.rightWristPitch,
        p.rightWristRoll,
        p.rightFingers
      );
    };

    if (introPose.active) {
      applyDirectedPose(introPose);

      lastPersonPettingContact = introPose.controllingCat && introPose.catPetAmount > 0.4;
      lastPersonPettingAmount = introPose.catPetAmount;

      headGroup.updateMatrixWorld(true);
      headGroup.getWorldPosition(_personFaceWorld);
      const useComfortCat = comfortFrame.guidingCatForThrow && comfortFrame.catNudgePos !== null;
      const overrideCatPos = useComfortCat && comfortFrame.catNudgePos ? comfortFrame.catNudgePos : introPose.catWorldPos;
      const overrideCatYaw = useComfortCat ? comfortFrame.catNudgeYaw : introPose.catYaw;
      sleepingCat.update(dt, elapsed, reducedMotion, {
        personPettingAmount: introPose.catPetAmount,
        lookAtPersonAmount: 0,
        personFaceWorld: {
          x: _personFaceWorld.x,
          y: _personFaceWorld.y,
          z: _personFaceWorld.z,
        },
        slowBlinkAmount: Math.max(introPose.catSlowBlinkAmount, comfortFrame.relaxBlinkAmount),
        windowOpenMix: currentWindowOpenMix,
        breezeStrength: breeze.strength,
        interactionLocked: true,
        introOverride: introPose.controllingCat || useComfortCat
          ? {
              pos: overrideCatPos,
              yaw: overrideCatYaw,
              petAmount: introPose.catPetAmount,
              slowBlinkAmount: Math.max(introPose.catSlowBlinkAmount, comfortFrame.relaxBlinkAmount),
              heldAmount: useComfortCat ? 0 : introPose.catHeldAmount,
            }
          : undefined,
      });

      const introCoord = resolveCoordinatedActivityState({
        introPhase: introPose.phase,
        introActive: true,
        personPhase: personState.phase,
        typingBurstActive: false,
        catPhase: sleepingCat.getState().phase,
        controllingCat: introPose.controllingCat,
        personPettingContact: lastPersonPettingContact,
        personPettingAmount: lastPersonPettingAmount,
        lookingAtCatAmount: introPose.controllingCat ? 1 : 0,
        catInterruptActive: false,
      });
      lastActivityState = introCoord.activityState;
      lastGeethaState = introCoord.geethaState;
      lastCatActivityState = introCoord.catState;
      monitorDisplay.update(dt, introCoord.geethaState, reducedMotion);
    } else if (routinePose.overridePerson) {
      // Autonomous continuous work-and-rest routine drives Geetha smoothly through fatigue,
      // finding/waking/picking up the cat, opening the window handle, relaxing, and returning!
      applyDirectedPose(routinePose, routinePose.fatigueAmount * 0.018);

      lastPersonPettingContact = routinePose.controllingCat && routinePose.catPetAmount > 0.35;
      lastPersonPettingAmount = routinePose.catPetAmount;

      headGroup.updateMatrixWorld(true);
      headGroup.getWorldPosition(_personFaceWorld);
      const useComfortCat =
        routinePose.atWindowRelaxing &&
        !dailyRoutineState.catOnLapThisRelax &&
        comfortFrame.guidingCatForThrow &&
        comfortFrame.catNudgePos !== null;
      const overrideCatPos =
        useComfortCat && comfortFrame.catNudgePos
          ? comfortFrame.catNudgePos
          : routinePose.catWorldPos;
      const overrideCatYaw = useComfortCat ? comfortFrame.catNudgeYaw : routinePose.catYaw;

      sleepingCat.update(dt, elapsed, reducedMotion, {
        personPettingAmount: routinePose.catPetAmount,
        lookAtPersonAmount: routinePose.atWindowRelaxing ? 0.25 : 0,
        personFaceWorld: {
          x: _personFaceWorld.x,
          y: _personFaceWorld.y,
          z: _personFaceWorld.z,
        },
        slowBlinkAmount: Math.max(routinePose.catSlowBlinkAmount, comfortFrame.relaxBlinkAmount),
        windowOpenMix: currentWindowOpenMix,
        breezeStrength: breeze.strength,
        interactionLocked: routinePose.pauseAutonomousCat,
        introOverride:
          routinePose.controllingCat || useComfortCat
            ? {
                pos: overrideCatPos,
                yaw: overrideCatYaw,
                petAmount: routinePose.catPetAmount,
                slowBlinkAmount: Math.max(
                  routinePose.catSlowBlinkAmount,
                  comfortFrame.relaxBlinkAmount
                ),
                heldAmount: useComfortCat ? 0 : routinePose.catHeldAmount,
              }
            : undefined,
      });

      lastActivityState = routinePose.atWindowRelaxing ? 'RELAXING_BY_WINDOW' : 'TAKING_BREAK';
      // Always pass TAKING_BREAK so the monitor preserves the exact saved code session paused!
      lastGeethaState = 'TAKING_BREAK';
      lastCatActivityState = routinePose.controllingCat
        ? 'PETTING_CAT'
        : preCat.phase === 'walking' || preCat.phase === 'jumping'
          ? 'CAT_MOVING'
          : 'CAT_SLEEPING';
      monitorDisplay.update(dt, 'TAKING_BREAK', reducedMotion);
    } else {
      // Seamless handoff to seated workstation position & autonomous room behaviors (exact Foot IK grounding!)
      personGroup.position.set(occupantX, PERSON_WORLD_POS.y, occupantZ);
      personGroup.rotation.y = 0;
      applyLegPose(leftLegRig, seatedChairLegIK);
      applyLegPose(rightLegRig, seatedChairLegIK);

      // Synchronize seated person skeletal animation with live cat head/back touch targets
      const catMetaBefore = sleepingCat.getState();
      sleepingCat.getPetTargetsWorld(_catHeadWorld, _catBackWorld);
      const { state: nextPersonState, pose: personPose } = stepPersonBehavior(
        personState,
        dt,
        elapsed,
        {
          spot: catMetaBefore.spot,
          phase: catMetaBefore.phase,
          headWorldPos: { x: _catHeadWorld.x, y: _catHeadWorld.y, z: _catHeadWorld.z },
          backWorldPos: { x: _catBackWorld.x, y: _catBackWorld.y, z: _catBackWorld.z },
        },
        reducedMotion
      );
      personState = nextPersonState;
      lastPersonPettingContact = personPose.pettingContact;
      lastPersonPettingAmount = personPose.pettingAmount;

      // Apply torso breathing, posture sway, gentle lean & subtle break shoulder rolls
      torsoPivot.position.y = TORSO_PIVOT_LOCAL_Y + personPose.breathY;
      torsoPivot.rotation.set(personPose.torsoPitch, personPose.torsoYaw, personPose.torsoRoll);
      shoulderCaps[0].position.y = 0.32 + personPose.shoulderLift;
      shoulderCaps[1].position.y = 0.32 + personPose.shoulderLift;
      shoulderCaps[0].rotation.x = personPose.shoulderRollL;
      shoulderCaps[1].rotation.x = personPose.shoulderRollR;

      // Apply head gaze, blinking eyelids, eye micro-saccades, brow lift, smile & subtle headphone adjust
      headGroup.rotation.set(personPose.headPitch, personPose.headYaw, personPose.headRoll);
      airPodsMax.setAdjustAmount(personPose.headphoneAdjustAmount, personPose.headphoneAdjustSide);
      const smileB = personPose.smileBoost;
      smile.scale.set(1 + smileB * 0.16, 1 + smileB * 0.2, 1);
      smile.position.y = -0.072 + smileB * 0.002;
      const blink = personPose.blinkAmount;
      for (let i = 0; i < 2; i++) {
        const ex = i === 0 ? -0.055 : 0.055;
        eyeMeshes[i].position.set(
          ex + personPose.eyeOffsetX,
          -0.008 + personPose.eyeOffsetY,
          -0.155
        );
        eyeMeshes[i].visible = blink < 0.7;
        const showLid = blink > 0.06;
        eyelidMeshes[i].visible = showLid;
        if (showLid) {
          eyelidMeshes[i].scale.y = 0.06 + blink * 0.96;
          eyelidMeshes[i].position.y = 0.022 - blink * 0.026;
        }
        closedLashMeshes[i].visible = blink >= 0.55;
        browMeshes[i].position.y = 0.046 + personPose.browLift;
      }

      // Apply analytic 2-bone IK arms + wrist orientation + articulated fingers
      applyArmRig(
        leftArmRig,
        personPose.leftHandTarget,
        personPose.leftElbowPole,
        personPose.leftWristPitch,
        personPose.leftWristRoll,
        personPose.leftFingers
      );
      applyArmRig(
        rightArmRig,
        personPose.rightHandTarget,
        personPose.rightElbowPole,
        personPose.rightWristPitch,
        personPose.rightWristRoll,
        personPose.rightFingers
      );

      // Loosely synchronized stretch when Geetha stretches
      if (personPose.requestCatStretch) {
        sleepingCat.triggerStretch();
      }

      // Resolve single coordinated activity state before updating cat & monitor
      const seatedCoord = resolveCoordinatedActivityState({
        introPhase: introPose.phase,
        introActive: false,
        personPhase: personState.phase,
        typingBurstActive: personState.typingBurstActive,
        catPhase: catMetaBefore.phase,
        controllingCat: false,
        personPettingContact: personPose.pettingContact,
        personPettingAmount: personPose.pettingAmount,
        lookingAtCatAmount: personPose.lookingAtCatAmount,
        catInterruptActive: personPose.interruptOffset.active,
      });
      lastActivityState = seatedCoord.activityState;
      lastGeethaState = seatedCoord.geethaState;
      lastCatActivityState = seatedCoord.catState;

      // Pass live face world coordinates + petting/gaze/slow-blink/interrupt sync + lock directly into the cat
      headGroup.updateMatrixWorld(true);
      headGroup.getWorldPosition(_personFaceWorld);
      sleepingCat.update(dt, elapsed, reducedMotion, {
        personPettingAmount: personPose.pettingAmount,
        lookAtPersonAmount: personPose.lookingAtCatAmount,
        personFaceWorld: {
          x: _personFaceWorld.x,
          y: _personFaceWorld.y,
          z: _personFaceWorld.z,
        },
        slowBlinkAmount: personPose.catSlowBlinkAmount,
        interruptOffset: personPose.interruptOffset,
        windowOpenMix: currentWindowOpenMix,
        breezeStrength: breeze.strength,
        interactionLocked: seatedCoord.catInteractionLocked,
      });

      monitorDisplay.update(
        dt,
        routinePose.pauseMonitorWork ? 'TAKING_BREAK' : seatedCoord.geethaState,
        reducedMotion
      );
    }

    // Keep curtain rod pivots vertical (zero rigid board swing); deform cloth vertices smoothly instead
    curtainBackPivot.rotation.z = 0;
    curtainFrontPivot.rotation.z = 0;
    const totalCurtainClothAmp = Math.max(smoothCurtainBreezeAmp, smoothCurtainTouchAmp);
    if (reducedMotion || totalCurtainClothAmp <= 0.002) {
      if (curtainNormalsDirty) {
        updateCurtainCloth(curtainBackHalf, 0, elapsed, 0, 1);
        updateCurtainCloth(curtainFrontHalf, 1.4, elapsed, 0, -1);
        curtainNormalsDirty = false;
      }
    } else {
      updateCurtainCloth(curtainBackHalf, 0.2, elapsed, totalCurtainClothAmp, 1);
      updateCurtainCloth(curtainFrontHalf, 1.65, elapsed, totalCurtainClothAmp * 0.92, -1);
      curtainNormalsDirty = true;
    }
  };

  return {
    root,
    interactables: [
      monHitbox,
      personHitbox,
      kbHitbox,
      diaryHitbox,
      lampHitbox,
      curtainClosedHitbox,
      curtainBackHalf.mesh,
      curtainFrontHalf.mesh,
      windowHandleHitbox,
      windowOpeningHitbox,
      windowSashHitbox,
      headphonesHitbox,
      ...deskDrawers.drawerHitboxes,
      ...easterEggs.hitboxes,
      ...windowLibrary.hitboxes,
      visionBoard.hitbox,
      musicCorner.hitbox,
      sleepingCat.hitbox,
      seasonalPot.hitbox,
    ],
    monitorFocusPos: new THREE.Vector3(-0.18 + DESK_SHIFT_X, surfaceY + 0.68, -0.22),
    monitorLookAt: new THREE.Vector3(-0.18 + DESK_SHIFT_X, surfaceY + 0.66, -1.52),
    visionBoardFocusPos: visionBoard.focusPos,
    visionBoardLookAt: visionBoard.lookAt,
    musicCornerFocusPos: musicCorner.focusPos,
    musicCornerLookAt: musicCorner.lookAt,
    monitorWorldCenter: new THREE.Vector3(-0.18 + DESK_SHIFT_X, surfaceY + 0.66, -1.5),
    personWorldCenter: new THREE.Vector3(occupantX, 1.05, occupantZ),
    keyboardWorldCenter: new THREE.Vector3(-0.22 + DESK_SHIFT_X, surfaceY + 0.04, -1.06),
    diaryWorldCenter: new THREE.Vector3(-1.14 + DESK_SHIFT_X, surfaceY + 0.04, -0.92),
    lampWorldCenter: new THREE.Vector3(-1.24 + DESK_SHIFT_X, surfaceY + 0.18, -1.32),
    studyShiftX: DESK_SHIFT_X,
    setHovered,
    applyLightingWeights,
    applyCurtainMix,
    applyWindowOpenMix,
    applySoundOn,
    applyDrawerMixes,
    setSeason,
    toggleSeasonParticles,
    isSeasonParticlesEnabled,
    triggerCrochetFriend,
    disturbCat,
    petCat,
    interactShelfBook,
    pickupFallingBookmark,
    getBookmarkState,
    setCalendarDate,
    getCalendarState,
    getBreezeState,
    getCatState,
    getPersonState,
    getIntroState,
    getComfortState,
    getActivityState,
    getRoutineState,
    handlePointerRay,
    updateSeasonAnimation,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
