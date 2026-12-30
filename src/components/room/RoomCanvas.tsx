import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { ArrowRight } from 'lucide-react';
import { buildRoomScene, type InteractiveTargetId, type RoomSceneBundle } from './buildRoomScene';
import { EasterEggOverlays } from './EasterEggOverlays';
import { VisionBoardOverlay } from './VisionBoardOverlay';
import { MusicCornerOverlay } from './MusicCornerOverlay';
import { isClickInteraction } from '../../utils/portfolioLogic';
import {
  parseDrawerInteractiveId,
  stepDrawerOpenMixes,
  toggleDrawerSelection,
  type DrawerId,
  type DrawerMixes,
} from '../../utils/drawerLogic';
import {
  parseEasterEggId,
  resolveEasterEggOverlay,
  selectInteractiveHit,
  type EasterEggOverlayId,
} from '../../utils/easterEggLogic';
import {
  DAY_LIGHTING_PRESET,
  DEFAULT_CURTAIN_STATE,
  DEFAULT_LIGHTING_MODE,
  EVENING_LIGHTING_PRESET,
  NIGHT_LIGHTING_PRESET,
  areLightingWeightsEqual,
  blendLightingScalar,
  computeResponsiveCameraFrame,
  getCurtainTargetMix,
  getLightingTargetWeights,
  lerpScalar,
  resolveLightingModeOnDoubleClick,
  resolveNextLightingModeOnSingleClick,
  stepLightingMix,
  stepLightingWeights,
  toggleCurtainState,
  type CurtainState,
  type LightingMode,
  type LightingWeights,
} from '../../utils/roomLightingLogic';
import {
  detectSeasonFromDate,
  detectVisitorHemisphere,
  type Hemisphere,
  type SeasonId,
} from '../../utils/seasonalEnvironmentLogic';
import {
  DEFAULT_WINDOW_OPEN_STATE,
  getWindowOpenTargetMix,
  stepWindowSashMix,
  toggleWindowOpenState,
  type WindowOpenState,
} from '../../utils/roomInteractionsLogic';
import { soundEngine } from '../../utils/soundEngine';
import {
  catAudioEngine,
} from '../../utils/catAudioEngine';

interface RoomCanvasProps {
  onOpenMonitor: () => void;
  onOpenPerson: () => void;
  onOpenKeyboard: () => void;
  onOpenDiary: () => void;
  onOpenPortfolio: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

const LAMP_DOUBLE_CLICK_WINDOW_MS = 300;

export const RoomCanvas: React.FC<RoomCanvasProps> = ({
  onOpenMonitor,
  onOpenPerson,
  onOpenKeyboard,
  onOpenDiary,
  onOpenPortfolio,
  isMuted,
  onToggleMute,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [lightingMode, setLightingMode] = useState<LightingMode>(DEFAULT_LIGHTING_MODE);
  const lightingModeRef = useRef<LightingMode>(DEFAULT_LIGHTING_MODE);
  const [curtainState, setCurtainState] = useState<CurtainState>(DEFAULT_CURTAIN_STATE);
  const curtainStateRef = useRef<CurtainState>(DEFAULT_CURTAIN_STATE);
  const [windowOpenState, setWindowOpenState] = useState<WindowOpenState>(
    DEFAULT_WINDOW_OPEN_STATE
  );
  const windowOpenStateRef = useRef<WindowOpenState>(DEFAULT_WINDOW_OPEN_STATE);

  const [activeDrawer, setActiveDrawer] = useState<DrawerId | null>(null);
  const activeDrawerRef = useRef<DrawerId | null>(null);
  const [activeEasterEgg, setActiveEasterEgg] = useState<EasterEggOverlayId | null>(null);
  const activeEasterEggRef = useRef<EasterEggOverlayId | null>(null);
  activeEasterEggRef.current = activeEasterEgg;
  const [activeRoomPanel, setActiveRoomPanel] = useState<'vision-board' | 'music-player' | null>(null);
  const activeRoomPanelRef = useRef<'vision-board' | 'music-player' | null>(null);
  activeRoomPanelRef.current = activeRoomPanel;
  const [crochetBounces, setCrochetBounces] = useState(0);
  const [seasonParticlesOn, setSeasonParticlesOn] = useState(true);
  const [catMeta, setCatMeta] = useState<{ spot: number; phase: string; visits: number; pets: number }>({
    spot: 5,
    phase: 'sleeping',
    visits: 0,
    pets: 0,
  });
  const returnToRoomRef = useRef<(() => void) | null>(null);

  const [hemisphere] = useState<Hemisphere>(() => detectVisitorHemisphere());
  const [calendarDate, setCalendarDate] = useState<Date>(() => new Date());

  const activeSeason = detectSeasonFromDate(calendarDate, hemisphere);
  const activeSeasonRef = useRef<SeasonId>(activeSeason);
  activeSeasonRef.current = activeSeason;

  const callbacksRef = useRef({
    onOpenMonitor,
    onOpenPerson,
    onOpenKeyboard,
    onOpenDiary,
    onToggleMute,
  });
  callbacksRef.current = {
    onOpenMonitor,
    onOpenPerson,
    onOpenKeyboard,
    onOpenDiary,
    onToggleMute,
  };
  const isMutedRef = useRef<boolean>(isMuted);
  isMutedRef.current = isMuted;
  const roomBundleRef = useRef<RoomSceneBundle | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.86;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';
    canvas.setAttribute('data-testid', 'room-webgl-canvas');
    container.appendChild(canvas);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const handleContextRestored = () => {
      setWebglUnavailable(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(NIGHT_LIGHTING_PRESET.backgroundHex);
    scene.background = bgColor;
    scene.fog = new THREE.Fog(NIGHT_LIGHTING_PRESET.fogHex, 12, 24);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = NIGHT_LIGHTING_PRESET.environmentIntensity;
    pmremGenerator.dispose();

    const initAspect = width / height;
    const initFrame = computeResponsiveCameraFrame(initAspect);
    const defaultCamPos = new THREE.Vector3(...initFrame.position);
    const defaultTarget = new THREE.Vector3(...initFrame.target);
    let lastFrameFov = initFrame.fov;

    const camera = new THREE.PerspectiveCamera(initFrame.fov, initAspect, 0.1, 60);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.autoRotate = false;
    controls.enablePan = false;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI / 2.12;
    controls.minAzimuthAngle = -Math.PI / 2.2;
    controls.maxAzimuthAngle = Math.PI / 3.2;
    controls.minDistance = 4.0;
    controls.maxDistance = initFrame.maxDistance;
    controls.update();

    const hemiLight = new THREE.HemisphereLight(
      NIGHT_LIGHTING_PRESET.hemiSkyHex,
      NIGHT_LIGHTING_PRESET.hemiGroundHex,
      NIGHT_LIGHTING_PRESET.hemiIntensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      NIGHT_LIGHTING_PRESET.keyHex,
      NIGHT_LIGHTING_PRESET.keyIntensity
    );
    keyLight.position.set(-4.5, 7.5, 5.5);
    let studioSoftbox: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -5.5;
      keyLight.shadow.camera.right = 4.8;
      keyLight.shadow.camera.top = 4.8;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.bias = -0.00035;
      keyLight.shadow.normalBias = 0.025;
      keyLight.shadow.radius = 3.5;

      RectAreaLightUniformsLib.init();
      studioSoftbox = new THREE.RectAreaLight(
        0xfffdf9,
        NIGHT_LIGHTING_PRESET.softboxIntensity,
        3.6,
        2.2
      );
      studioSoftbox.position.set(-0.5, 3.55, 0.6);
      studioSoftbox.lookAt(-0.1, 1.1, -1.2);
      scene.add(studioSoftbox);
    }
    scene.add(keyLight);

    const pinkShelfGlow = new THREE.PointLight(
      NIGHT_LIGHTING_PRESET.pinkShelfHex,
      NIGHT_LIGHTING_PRESET.pinkShelfIntensity,
      6.5,
      1.5
    );
    pinkShelfGlow.position.set(-1.1, 2.55, -1.7);
    scene.add(pinkShelfGlow);

    const pinkCurtainGlow = new THREE.PointLight(
      NIGHT_LIGHTING_PRESET.pinkCurtainHex,
      NIGHT_LIGHTING_PRESET.pinkCurtainIntensity,
      6.5,
      1.5
    );
    pinkCurtainGlow.position.set(2.1, 2.1, -0.5);
    scene.add(pinkCurtainGlow);

    const warmLampGlow = new THREE.PointLight(
      NIGHT_LIGHTING_PRESET.lampLightHex,
      NIGHT_LIGHTING_PRESET.lampLightIntensity,
      NIGHT_LIGHTING_PRESET.lampLightDistance,
      NIGHT_LIGHTING_PRESET.lampLightDecay
    );
    warmLampGlow.position.set(...NIGHT_LIGHTING_PRESET.lampLightPos);
    scene.add(warmLampGlow);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let sceneReady = false;

    let onRoutineOpenWindow = () => {};
    let onRoutineCloseWindow = () => {};
    let onRoutineSetCurtains = (_nextState: CurtainState) => {};
    const roomBundle = buildRoomScene(
      renderer,
      isSoftwareGl,
      () => requestRender(),
      () => onRoutineOpenWindow(),
      (nextState) => onRoutineSetCurtains(nextState),
      () => onRoutineCloseWindow()
    );
    roomBundleRef.current = roomBundle;
    catAudioEngine.bindMuteCheck(() => isMutedRef.current);
    pinkShelfGlow.position.x = -1.1 + roomBundle.studyShiftX;
    warmLampGlow.position.x = NIGHT_LIGHTING_PRESET.lampLightPos[0] + roomBundle.studyShiftX;
    if (studioSoftbox) {
      studioSoftbox.position.x = -0.5 + roomBundle.studyShiftX;
      studioSoftbox.lookAt(-0.1 + roomBundle.studyShiftX, 1.1, -1.2);
    }
    roomBundle.applySoundOn(!isMutedRef.current);
    roomBundle.setSeason(activeSeasonRef.current);
    scene.add(roomBundle.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let monitorSafetyTimer: number | null = null;
    let lampClickTimer: number | null = null;
    let monitorPortalStarted = false;
    let lastAnimTime = performance.now();
    let lastCatPetCall = 0;
    let lastCatPhase = roomBundle.getCatState().phase;
    let elapsedAnim = 0;

    // Smooth one-shot camera glide (ONLY on monitor click)
    let glideActive = false;
    let glideOnComplete: (() => void) | null = null;
    const glideCamTarget = new THREE.Vector3();
    const glideLookTarget = new THREE.Vector3();
    let lastGlideTime = performance.now();

    // Smooth 3-state Day / Evening / Night lighting transition (pre-allocated colors, zero GC)
    const dayBgCol = new THREE.Color(DAY_LIGHTING_PRESET.backgroundHex);
    const eveningBgCol = new THREE.Color(EVENING_LIGHTING_PRESET.backgroundHex);
    const nightBgCol = new THREE.Color(NIGHT_LIGHTING_PRESET.backgroundHex);

    const dayHemiSkyCol = new THREE.Color(DAY_LIGHTING_PRESET.hemiSkyHex);
    const eveningHemiSkyCol = new THREE.Color(EVENING_LIGHTING_PRESET.hemiSkyHex);
    const nightHemiSkyCol = new THREE.Color(NIGHT_LIGHTING_PRESET.hemiSkyHex);

    const dayHemiGroundCol = new THREE.Color(DAY_LIGHTING_PRESET.hemiGroundHex);
    const eveningHemiGroundCol = new THREE.Color(EVENING_LIGHTING_PRESET.hemiGroundHex);
    const nightHemiGroundCol = new THREE.Color(NIGHT_LIGHTING_PRESET.hemiGroundHex);

    const dayKeyCol = new THREE.Color(DAY_LIGHTING_PRESET.keyHex);
    const eveningKeyCol = new THREE.Color(EVENING_LIGHTING_PRESET.keyHex);
    const nightKeyCol = new THREE.Color(NIGHT_LIGHTING_PRESET.keyHex);

    const dayShelfCol = new THREE.Color(DAY_LIGHTING_PRESET.pinkShelfHex);
    const eveningShelfCol = new THREE.Color(EVENING_LIGHTING_PRESET.pinkShelfHex);
    const nightShelfCol = new THREE.Color(NIGHT_LIGHTING_PRESET.pinkShelfHex);

    const dayCurtainCol = new THREE.Color(DAY_LIGHTING_PRESET.pinkCurtainHex);
    const eveningCurtainCol = new THREE.Color(EVENING_LIGHTING_PRESET.pinkCurtainHex);
    const nightCurtainCol = new THREE.Color(NIGHT_LIGHTING_PRESET.pinkCurtainHex);

    const dayLampLightCol = new THREE.Color(DAY_LIGHTING_PRESET.lampLightHex);
    const eveningLampLightCol = new THREE.Color(EVENING_LIGHTING_PRESET.lampLightHex);
    const nightLampLightCol = new THREE.Color(NIGHT_LIGHTING_PRESET.lampLightHex);

    const dayCurtainOpenCol = new THREE.Color(0xfff6ea);
    const eveningCurtainOpenCol = new THREE.Color(0xffbd8a);
    const nightCurtainOpenCol = new THREE.Color(0xb584c4);

    const closedCurtainScratchCol = new THREE.Color();
    const openCurtainScratchCol = new THREE.Color();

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

    let lightingWeights: LightingWeights = getLightingTargetWeights(lightingModeRef.current);
    let targetLightingWeights: LightingWeights = { ...lightingWeights };
    let lastLightingTime = performance.now();

    let curtainMix = getCurtainTargetMix(curtainStateRef.current);
    let targetCurtainMix = curtainMix;
    let lastCurtainTime = performance.now();
    let curtainTransitionSpeed = 7.5;

    let windowOpenMix = getWindowOpenTargetMix(windowOpenStateRef.current);
    let targetWindowOpenMix = windowOpenMix;
    let lastWindowTime = performance.now();
    let windowTransitionSpeed = 6.2;

    let drawerMixes: DrawerMixes = [0, 0, 0, 0];
    let lastDrawerTime = performance.now();

    const applySceneLighting = (w: LightingWeights, cMix: number) => {
      blendThreeColors(bgColor, dayBgCol, eveningBgCol, nightBgCol, w);
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(bgColor);
      }
      scene.environmentIntensity = blendLightingScalar(
        DAY_LIGHTING_PRESET.environmentIntensity,
        EVENING_LIGHTING_PRESET.environmentIntensity,
        NIGHT_LIGHTING_PRESET.environmentIntensity,
        w
      );
      renderer.toneMappingExposure = blendLightingScalar(
        DAY_LIGHTING_PRESET.toneMappingExposure,
        EVENING_LIGHTING_PRESET.toneMappingExposure,
        NIGHT_LIGHTING_PRESET.toneMappingExposure,
        w
      );

      blendThreeColors(hemiLight.color, dayHemiSkyCol, eveningHemiSkyCol, nightHemiSkyCol, w);
      blendThreeColors(
        hemiLight.groundColor,
        dayHemiGroundCol,
        eveningHemiGroundCol,
        nightHemiGroundCol,
        w
      );
      hemiLight.intensity = blendLightingScalar(
        DAY_LIGHTING_PRESET.hemiIntensity,
        EVENING_LIGHTING_PRESET.hemiIntensity,
        NIGHT_LIGHTING_PRESET.hemiIntensity,
        w
      );

      blendThreeColors(keyLight.color, dayKeyCol, eveningKeyCol, nightKeyCol, w);
      keyLight.intensity = blendLightingScalar(
        DAY_LIGHTING_PRESET.keyIntensity,
        EVENING_LIGHTING_PRESET.keyIntensity,
        NIGHT_LIGHTING_PRESET.keyIntensity,
        w
      );

      if (studioSoftbox) {
        studioSoftbox.intensity = blendLightingScalar(
          DAY_LIGHTING_PRESET.softboxIntensity,
          EVENING_LIGHTING_PRESET.softboxIntensity,
          NIGHT_LIGHTING_PRESET.softboxIntensity,
          w
        );
      }

      blendThreeColors(pinkShelfGlow.color, dayShelfCol, eveningShelfCol, nightShelfCol, w);
      pinkShelfGlow.intensity = blendLightingScalar(
        DAY_LIGHTING_PRESET.pinkShelfIntensity,
        EVENING_LIGHTING_PRESET.pinkShelfIntensity,
        NIGHT_LIGHTING_PRESET.pinkShelfIntensity,
        w
      );

      blendThreeColors(
        closedCurtainScratchCol,
        dayCurtainCol,
        eveningCurtainCol,
        nightCurtainCol,
        w
      );
      blendThreeColors(
        openCurtainScratchCol,
        dayCurtainOpenCol,
        eveningCurtainOpenCol,
        nightCurtainOpenCol,
        w
      );
      pinkCurtainGlow.color.copy(closedCurtainScratchCol).lerp(openCurtainScratchCol, cMix);

      const closedCurtainIntensity = blendLightingScalar(
        DAY_LIGHTING_PRESET.pinkCurtainIntensity,
        EVENING_LIGHTING_PRESET.pinkCurtainIntensity,
        NIGHT_LIGHTING_PRESET.pinkCurtainIntensity,
        w
      );
      const openCurtainIntensity = blendLightingScalar(0.95, 0.72, 0.42, w);
      pinkCurtainGlow.intensity = lerpScalar(closedCurtainIntensity, openCurtainIntensity, cMix);

      blendThreeColors(
        warmLampGlow.color,
        dayLampLightCol,
        eveningLampLightCol,
        nightLampLightCol,
        w
      );
      warmLampGlow.intensity = blendLightingScalar(
        DAY_LIGHTING_PRESET.lampLightIntensity,
        EVENING_LIGHTING_PRESET.lampLightIntensity,
        NIGHT_LIGHTING_PRESET.lampLightIntensity,
        w
      );
      warmLampGlow.distance = blendLightingScalar(
        DAY_LIGHTING_PRESET.lampLightDistance,
        EVENING_LIGHTING_PRESET.lampLightDistance,
        NIGHT_LIGHTING_PRESET.lampLightDistance,
        w
      );
      warmLampGlow.decay = blendLightingScalar(
        DAY_LIGHTING_PRESET.lampLightDecay,
        EVENING_LIGHTING_PRESET.lampLightDecay,
        NIGHT_LIGHTING_PRESET.lampLightDecay,
        w
      );

      roomBundle.applyLightingWeights(w);
      roomBundle.applyCurtainMix(cMix);
    };
    applySceneLighting(lightingWeights, curtainMix);
    roomBundle.applyWindowOpenMix(windowOpenMix);
    roomBundle.applyDrawerMixes(drawerMixes);

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function requestRender() {
      if (disposed) return;
      if (!sceneReady) {
        renderDirty = true;
        return;
      }
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        let sceneNeedsUpdate = false;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const maxDt = isSoftwareGl ? 0.16 : 0.05;

        if (!areLightingWeightsEqual(lightingWeights, targetLightingWeights)) {
          const now = performance.now();
          const dt = Math.min(maxDt, Math.max(0.001, (now - lastLightingTime) / 1000));
          lastLightingTime = now;
          if (reducedMotion) {
            lightingWeights = { ...targetLightingWeights };
            sceneNeedsUpdate = true;
          } else {
            const stepped = stepLightingWeights(
              lightingWeights,
              targetLightingWeights,
              dt,
              isSoftwareGl ? 22 : 7.5
            );
            lightingWeights = stepped.weights;
            sceneNeedsUpdate = true;
            if (!stepped.settled) {
              renderDirty = true;
            }
          }
        }

        if (curtainMix !== targetCurtainMix) {
          const now = performance.now();
          const dt = Math.min(maxDt, Math.max(0.001, (now - lastCurtainTime) / 1000));
          lastCurtainTime = now;
          if (reducedMotion) {
            curtainMix = targetCurtainMix;
            sceneNeedsUpdate = true;
          } else {
            const stepped = stepLightingMix(
              curtainMix,
              targetCurtainMix,
              dt,
              isSoftwareGl ? 22 : curtainTransitionSpeed
            );
            curtainMix = stepped.mix;
            sceneNeedsUpdate = true;
            if (!stepped.settled) {
              renderDirty = true;
            }
          }
        }

        if (windowOpenMix !== targetWindowOpenMix) {
          const now = performance.now();
          const dt = Math.min(maxDt, Math.max(0.001, (now - lastWindowTime) / 1000));
          lastWindowTime = now;
          if (reducedMotion) {
            windowOpenMix = targetWindowOpenMix;
            roomBundle.applyWindowOpenMix(windowOpenMix);
          } else {
            const stepped = stepWindowSashMix(
              windowOpenMix,
              targetWindowOpenMix,
              dt,
              isSoftwareGl ? 20 : windowTransitionSpeed
            );
            windowOpenMix = stepped.mix;
            roomBundle.applyWindowOpenMix(windowOpenMix);
            if (!stepped.settled) {
              renderDirty = true;
            }
          }
        }

        if (sceneNeedsUpdate) {
          applySceneLighting(lightingWeights, curtainMix);
        }

        // Smooth desk drawer slide animation
        const drawerNeedsStep = drawerMixes.some((m, idx) => m !== (activeDrawerRef.current === idx ? 1 : 0));
        if (drawerNeedsStep) {
          const now = performance.now();
          const dt = Math.min(maxDt, Math.max(0.001, (now - lastDrawerTime) / 1000));
          lastDrawerTime = now;
          if (reducedMotion) {
            drawerMixes = [
              activeDrawerRef.current === 0 ? 1 : 0,
              activeDrawerRef.current === 1 ? 1 : 0,
              activeDrawerRef.current === 2 ? 1 : 0,
              activeDrawerRef.current === 3 ? 1 : 0,
            ];
            roomBundle.applyDrawerMixes(drawerMixes);
          } else {
            const stepped = stepDrawerOpenMixes(
              drawerMixes,
              activeDrawerRef.current,
              dt,
              isSoftwareGl ? 24 : 9.5
            );
            drawerMixes = stepped.mixes;
            roomBundle.applyDrawerMixes(drawerMixes);
            if (!stepped.settled) {
              renderDirty = true;
            }
          }
        }

        const nowAnim = performance.now();
        const animDt = Math.min(0.1, Math.max(0.001, (nowAnim - lastAnimTime) / 1000));
        lastAnimTime = nowAnim;
        if (document.hidden) {
          renderBusy = false;
          return;
        }
        if (!reducedMotion) {
          elapsedAnim += animDt;
          renderDirty = true;
        }
        roomBundle.updateSeasonAnimation(animDt, elapsedAnim, reducedMotion);
        const liveCat = roomBundle.getCatState();
        if (
          liveCat.phase === 'waking' &&
          (lastCatPhase === 'sleeping' || lastCatPhase === 'sleeping_stretch')
        ) {
          catAudioEngine.playWake();
        }
        lastCatPhase = liveCat.phase;
        if (liveCat.wantsPetCalls > lastCatPetCall) {
          lastCatPetCall = liveCat.wantsPetCalls;
          catAudioEngine.playIgnored();
        }
        const livePerson = roomBundle.getPersonState();
        const liveIntro = roomBundle.getIntroState();
        const liveBreeze = roomBundle.getBreezeState();
        const liveCalendar = roomBundle.getCalendarState();
        const liveBookmark = roomBundle.getBookmarkState();
        // Smooth gentle wind ambience only when window is open & sound is enabled
        soundEngine.setWindowBreezeLevel(
          !isMutedRef.current && !reducedMotion && windowOpenMix > 0.05 ? liveBreeze.audioLevel : 0
        );
        const shouldPurr =
          !isMutedRef.current &&
          !reducedMotion &&
          (livePerson.pettingContact || liveCat.phase === 'happy');
        catAudioEngine.setPurring(shouldPurr);
        const catAttrEl = container?.closest('section');
        if (catAttrEl) {
          catAttrEl.setAttribute('data-cat-spot', String(liveCat.spot));
          catAttrEl.setAttribute('data-cat-phase', liveCat.phase);
          catAttrEl.setAttribute('data-cat-visits', String(liveCat.visits));
          catAttrEl.setAttribute('data-cat-pet-count', String(liveCat.pets));
          catAttrEl.setAttribute('data-cat-pet-calls', String(liveCat.wantsPetCalls));
          catAttrEl.setAttribute('data-cat-wants-pet', liveCat.calling ? 'true' : 'false');
          catAttrEl.setAttribute('data-person-phase', livePerson.phase);
          catAttrEl.setAttribute('data-person-petting', livePerson.pettingContact ? 'true' : 'false');
          const liveComfort = roomBundle.getComfortState();
          catAttrEl.setAttribute('data-intro-phase', liveIntro.phase);
          catAttrEl.setAttribute('data-intro-active', liveIntro.active ? 'true' : 'false');
          catAttrEl.setAttribute('data-person-yaw', liveIntro.personYaw.toFixed(3));
          catAttrEl.setAttribute('data-person-head-yaw', liveIntro.headTotalYaw.toFixed(3));
          catAttrEl.setAttribute('data-throw-state', liveComfort.throwPhase);
          catAttrEl.setAttribute('data-throw-cover', liveComfort.throwCover.toFixed(3));
          catAttrEl.setAttribute('data-cat-comfort-breeze', liveComfort.breezeEnjoy.toFixed(3));
          catAttrEl.setAttribute('data-cat-desk-visits', String(liveComfort.deskVisitsTriggered));
          catAttrEl.setAttribute('data-breeze-strength', liveBreeze.strength.toFixed(3));
          catAttrEl.setAttribute('data-breeze-wisps', String(liveBreeze.activeWisps));
          catAttrEl.setAttribute('data-breeze-motes', String(liveBreeze.activeMotes));
          catAttrEl.setAttribute('data-breeze-emitting', liveBreeze.emissionActive ? 'true' : 'false');
          catAttrEl.setAttribute('data-calendar-date', liveCalendar.dateKey);
          catAttrEl.setAttribute('data-calendar-flips', String(liveCalendar.flipsCompleted));
          catAttrEl.setAttribute('data-bookmark-phase', liveBookmark.phase);
          catAttrEl.setAttribute('data-bookmark-falls', String(liveBookmark.fallCount));
          catAttrEl.setAttribute(
            'data-headphone-adjust-side',
            livePerson.headphoneAdjustSide > 0 ? 'right' : 'left'
          );
          catAttrEl.setAttribute(
            'data-headphone-adjust-amount',
            livePerson.headphoneAdjustAmount.toFixed(3)
          );
          const liveActivity = roomBundle.getActivityState();
          catAttrEl.setAttribute('data-activity-state', liveActivity.activityState);
          catAttrEl.setAttribute('data-cat-activity-state', liveActivity.catState);
          catAttrEl.setAttribute('data-monitor-mode', liveActivity.monitorMode);
          catAttrEl.setAttribute('data-monitor-blend', liveActivity.monitorBlend.toFixed(2));
          catAttrEl.setAttribute('data-monitor-tab', liveActivity.monitorTab);
          catAttrEl.setAttribute('data-monitor-chars', String(liveActivity.monitorCharsTyped));
          catAttrEl.setAttribute('data-monitor-switches', String(liveActivity.monitorTabSwitches));
          catAttrEl.setAttribute('data-monitor-paused', liveActivity.monitorPaused ? 'true' : 'false');
          const liveRoutine = roomBundle.getRoutineState();
          catAttrEl.setAttribute('data-routine-phase', liveRoutine.phase);
          catAttrEl.setAttribute('data-routine-cycles', String(liveRoutine.cyclesCompleted));
          catAttrEl.setAttribute('data-routine-timer-ms', String(Math.round(liveRoutine.timerElapsedMs)));
          catAttrEl.setAttribute('data-routine-window-opens', String(liveRoutine.windowOpensByGeetha));
          catAttrEl.setAttribute('data-routine-window-closes', String(liveRoutine.windowClosesByGeetha));
          catAttrEl.setAttribute('data-routine-curtain-opens', String(liveRoutine.curtainOpensByGeetha));
          catAttrEl.setAttribute('data-routine-curtain-closes', String(liveRoutine.curtainClosesByGeetha));
          catAttrEl.setAttribute('data-routine-curtain-decision', liveRoutine.lastCurtainDecision ?? 'none');
          catAttrEl.setAttribute('data-routine-paused', liveRoutine.pausedByUser ? 'true' : 'false');
        }

        if (glideActive) {
          const now = performance.now();
          const dt = Math.min(0.05, (now - lastGlideTime) / 1000);
          lastGlideTime = now;
          const alpha = 1 - Math.exp(-8.5 * dt);
          camera.position.lerp(glideCamTarget, alpha);
          controls.target.lerp(glideLookTarget, alpha);
          camera.lookAt(controls.target);

          const arrived =
            camera.position.distanceTo(glideCamTarget) < 0.08 &&
            controls.target.distanceTo(glideLookTarget) < 0.08;

          if (arrived) {
            camera.position.copy(glideCamTarget);
            controls.target.copy(glideLookTarget);
            camera.lookAt(controls.target);
            glideActive = false;
            const cb = glideOnComplete;
            glideOnComplete = null;
            if (cb) cb();
          } else {
            renderDirty = true;
          }
        } else {
          const needsMoreDamping = controls.update();
          if (needsMoreDamping && controls.enableDamping) {
            renderDirty = true;
          }
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }
    requestRenderRef.current = requestRender;

    const startGlide = (
      camPos: THREE.Vector3,
      lookPos: THREE.Vector3,
      onComplete?: () => void
    ) => {
      glideCamTarget.copy(camPos);
      glideLookTarget.copy(lookPos);
      glideOnComplete = onComplete ?? null;
      glideActive = true;
      lastGlideTime = performance.now();
      requestRender();
    };

    returnToRoomRef.current = () => {
      if (disposed || monitorPortalStarted) return;
      controls.minDistance = 4.0;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (isSoftwareGl || reducedMotion) {
        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultTarget);
        camera.lookAt(controls.target);
        requestRender();
      } else {
        startGlide(defaultCamPos, defaultTarget);
      }
    };

    const completeMonitorTransition = () => {
      if (disposed) return;
      if (monitorSafetyTimer !== null) {
        clearTimeout(monitorSafetyTimer);
        monitorSafetyTimer = null;
      }
      callbacksRef.current.onOpenMonitor();
    };

    const triggerMonitorPortal = () => {
      if (monitorPortalStarted || disposed) return;
      monitorPortalStarted = true;
      soundEngine.playTransition();
      controls.enabled = false;
      controls.minDistance = 0.25;

      monitorSafetyTimer = window.setTimeout(() => {
        completeMonitorTransition();
      }, 1150);

      if (isSoftwareGl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        camera.position.copy(roomBundle.monitorFocusPos);
        controls.target.copy(roomBundle.monitorLookAt);
        camera.lookAt(controls.target);
        requestRender();
        window.setTimeout(() => {
          completeMonitorTransition();
        }, 260);
        return;
      }

      startGlide(roomBundle.monitorFocusPos, roomBundle.monitorLookAt, () => {
        completeMonitorTransition();
      });
    };

    const applyLightingMode = (nextMode: LightingMode) => {
      lightingModeRef.current = nextMode;
      targetLightingWeights = getLightingTargetWeights(nextMode);
      lastLightingTime = performance.now();
      setLightingMode(nextMode);
      soundEngine.playClick();
      requestRender();
    };

    const handleLampClick = () => {
      if (lampClickTimer !== null) {
        clearTimeout(lampClickTimer);
        lampClickTimer = null;
        applyLightingMode(resolveLightingModeOnDoubleClick());
        return;
      }
      lampClickTimer = window.setTimeout(() => {
        lampClickTimer = null;
        if (disposed) return;
        applyLightingMode(resolveNextLightingModeOnSingleClick(lightingModeRef.current));
      }, LAMP_DOUBLE_CLICK_WINDOW_MS);
    };

    const toggleCurtains = () => {
      const nextState = toggleCurtainState(curtainStateRef.current);
      curtainStateRef.current = nextState;
      targetCurtainMix = getCurtainTargetMix(nextState);
      curtainTransitionSpeed = 7.5;
      lastCurtainTime = performance.now();
      setCurtainState(nextState);
      soundEngine.playClick();
      requestRender();
    };

    const toggleWindowOpen = () => {
      const nextState = toggleWindowOpenState(windowOpenStateRef.current);
      windowOpenStateRef.current = nextState;
      targetWindowOpenMix = getWindowOpenTargetMix(nextState);
      windowTransitionSpeed = 6.2;
      lastWindowTime = performance.now();
      setWindowOpenState(nextState);
      if (nextState === 'closed') {
        soundEngine.setWindowBreezeLevel(0);
      }
      soundEngine.playClick();
      requestRender();
    };

    onRoutineOpenWindow = () => {
      if (disposed || windowOpenStateRef.current === 'open') return;
      windowOpenStateRef.current = 'open';
      targetWindowOpenMix = getWindowOpenTargetMix('open');
      windowTransitionSpeed = 2.65;
      lastWindowTime = performance.now();
      setWindowOpenState('open');
      requestRender();
    };

    onRoutineCloseWindow = () => {
      // Strictly idempotent: never fights or duplicates a visitor's manual window state
      if (disposed || windowOpenStateRef.current === 'closed') return;
      windowOpenStateRef.current = 'closed';
      targetWindowOpenMix = getWindowOpenTargetMix('closed');
      windowTransitionSpeed = 2.55; // gentle pace synchronized to Geetha's hand sweep
      lastWindowTime = performance.now();
      setWindowOpenState('closed');
      requestRender();
    };

    onRoutineSetCurtains = (nextState: CurtainState) => {
      // Strictly idempotent: never fights or duplicates a visitor's manual curtain state
      if (disposed || curtainStateRef.current === nextState) return;
      curtainStateRef.current = nextState;
      targetCurtainMix = getCurtainTargetMix(nextState);
      curtainTransitionSpeed = 2.35; // gentle pace synchronized to Geetha's hand sweep
      lastCurtainTime = performance.now();
      setCurtainState(nextState);
      requestRender();
    };

    const handleDrawerClick = (drawerId: DrawerId) => {
      const nextDrawer = toggleDrawerSelection(activeDrawerRef.current, drawerId);
      activeDrawerRef.current = nextDrawer;
      lastDrawerTime = performance.now();
      setActiveDrawer(nextDrawer);
      soundEngine.playClick();
      requestRender();
    };

    const onControlStart = () => {
      glideActive = false;
      glideOnComplete = null;
    };
    const onControlChange = () => {
      soundEngine.playSwoosh();
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Accurate raycasting with drag guard and throttled hover (object highlight only — no popups)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    let downPointerId: number | null = null;
    let currentHovered: InteractiveTargetId | null = null;
    let lastHoverCheck = 0;

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    let controlsPausedForEgg = false;
    let pointerDownOnCat = false;
    let swipedCatThisPress = false;
    let catClickTimer: number | null = null;

    const triggerCatPet = () => {
      if (catClickTimer !== null) {
        clearTimeout(catClickTimer);
        catClickTimer = null;
      }
      roomBundle.petCat();
      const st = roomBundle.getCatState();
      catAudioEngine.playPetReaction(st.pets);
      setCatMeta({ spot: st.spot, phase: st.phase, visits: st.visits, pets: st.pets });
      requestRender();
    };

    const getResolvedInteractiveId = (): InteractiveTargetId | null => {
      const hits = raycaster
        .intersectObjects(roomBundle.interactables, false)
        .filter((h) => h.object.visible);
      if (hits.length === 0) return null;
      const orderedIds = hits.map((h) => String(h.object.userData.interactiveId ?? ''));
      return selectInteractiveHit(orderedIds) as InteractiveTargetId | null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (activeEasterEggRef.current || activeRoomPanelRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      downPos = { x: e.clientX, y: e.clientY };
      downPointerId = e.pointerId;
      pointerDownOnCat = false;
      swipedCatThisPress = false;

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      roomBundle.handlePointerRay(raycaster.ray, e.pointerType === 'touch');

      // Prevent accidental room rotation when interacting with controls, Easter eggs, window, bookmark, cat, or panels
      const hitId = getResolvedInteractiveId();
      if (
        hitId &&
        (parseEasterEggId(hitId) !== null ||
          hitId === 'vision-board' ||
          hitId === 'music-player' ||
          hitId === 'desk-cat' ||
          hitId === 'seasonal-pot' ||
          hitId === 'window-handle' ||
          hitId === 'shelf-book' ||
          hitId === 'falling-bookmark')
      ) {
        controlsPausedForEgg = true;
        controls.enabled = false;
        if (hitId === 'desk-cat') {
          pointerDownOnCat = true;
        }
      }
      requestRender();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (monitorPortalStarted || activeEasterEggRef.current || activeRoomPanelRef.current) return;

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      roomBundle.handlePointerRay(raycaster.ray, e.pointerType === 'touch');

      // Touch/pointer swipe over the cat = gentle petting!
      if (pointerDownOnCat && !swipedCatThisPress && downPointerId === e.pointerId) {
        const swipeDist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
        if (swipeDist >= 16) {
          swipedCatThisPress = true;
          triggerCatPet();
        }
      }

      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      const nextId = getResolvedInteractiveId();

      if (nextId !== currentHovered) {
        currentHovered = nextId;
        roomBundle.setHovered(nextId);
        canvas.style.cursor = nextId ? 'pointer' : 'grab';
        requestRender();
      }
    };

    const releaseEggPause = () => {
      if (controlsPausedForEgg) {
        controlsPausedForEgg = false;
        if (!monitorPortalStarted) {
          controls.enabled = true;
        }
      }
    };

    const onPointerCancel = () => {
      downPointerId = null;
      pointerDownOnCat = false;
      swipedCatThisPress = false;
      releaseEggPause();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (monitorPortalStarted) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (downPointerId !== null && e.pointerId !== downPointerId) return;
      downPointerId = null;
      const wasSwipedCat = swipedCatThisPress;
      pointerDownOnCat = false;
      swipedCatThisPress = false;
      releaseEggPause();
      if (activeEasterEggRef.current || activeRoomPanelRef.current) return;
      if (wasSwipedCat) return;

      const dragThreshold = e.pointerType === 'touch' ? 14 : 10;
      if (!isClickInteraction(downPos, { x: e.clientX, y: e.clientY }, dragThreshold)) {
        return;
      }

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hitId = getResolvedInteractiveId();
      if (!hitId) return;

      const eggId = parseEasterEggId(hitId);
      if (eggId !== null) {
        if (eggId === 'crochet-friend') {
          const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          roomBundle.triggerCrochetFriend(reducedMotion);
          setCrochetBounces((c) => c + 1);
          soundEngine.playClick();
          requestRender();
          return;
        }
        const overlayId = resolveEasterEggOverlay(eggId);
        if (overlayId) {
          soundEngine.playClick();
          setActiveEasterEgg(overlayId);
        }
        return;
      }

      const drawerId = parseDrawerInteractiveId(hitId);
      if (drawerId !== null) {
        handleDrawerClick(drawerId);
      } else if (hitId === 'monitor') {
        triggerMonitorPortal();
      } else if (hitId === 'person') {
        soundEngine.playTransition();
        callbacksRef.current.onOpenPerson();
      } else if (hitId === 'keyboard') {
        soundEngine.playTransition();
        callbacksRef.current.onOpenKeyboard();
      } else if (hitId === 'diary') {
        soundEngine.playTransition();
        callbacksRef.current.onOpenDiary();
      } else if (hitId === 'lamp') {
        handleLampClick();
      } else if (hitId === 'curtains') {
        toggleCurtains();
      } else if (hitId === 'window-handle' || hitId === 'window-sash') {
        toggleWindowOpen();
      } else if (hitId === 'shelf-book') {
        roomBundle.interactShelfBook();
        soundEngine.playClick();
        requestRender();
      } else if (hitId === 'falling-bookmark') {
        roomBundle.pickupFallingBookmark();
        soundEngine.playClick();
        requestRender();
      } else if (hitId === 'headphones') {
        callbacksRef.current.onToggleMute();
      } else if (hitId === 'vision-board') {
        soundEngine.playTransition();
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        controls.minDistance = 1.1;
        if (isSoftwareGl || reducedMotion) {
          camera.position.copy(roomBundle.visionBoardFocusPos);
          controls.target.copy(roomBundle.visionBoardLookAt);
          camera.lookAt(controls.target);
          setActiveRoomPanel('vision-board');
          requestRender();
        } else {
          startGlide(roomBundle.visionBoardFocusPos, roomBundle.visionBoardLookAt, () => {
            setActiveRoomPanel('vision-board');
          });
        }
      } else if (hitId === 'music-player') {
        soundEngine.playTransition();
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        controls.minDistance = 1.1;
        if (isSoftwareGl || reducedMotion) {
          camera.position.copy(roomBundle.musicCornerFocusPos);
          controls.target.copy(roomBundle.musicCornerLookAt);
          camera.lookAt(controls.target);
          setActiveRoomPanel('music-player');
          requestRender();
        } else {
          startGlide(roomBundle.musicCornerFocusPos, roomBundle.musicCornerLookAt, () => {
            setActiveRoomPanel('music-player');
          });
        }
      } else if (hitId === 'desk-cat') {
        if (catClickTimer !== null || (e.pointerType === 'mouse' && e.detail >= 2)) {
          triggerCatPet();
          return;
        }
        catClickTimer = window.setTimeout(() => {
          catClickTimer = null;
          if (disposed) return;
          if (roomBundle.disturbCat()) {
            const st = roomBundle.getCatState();
            lastCatPhase = st.phase;
            catAudioEngine.playWake();
            setCatMeta({ spot: st.spot, phase: st.phase, visits: st.visits, pets: st.pets });
            requestRender();
          }
        }, 420);
      } else if (hitId === 'seasonal-pot') {
        const active = roomBundle.toggleSeasonParticles();
        setSeasonParticlesOn(active);
        soundEngine.playClick();
        requestRender();
      }
    };

    const onVisibilityChange = () => {
      if (!document.hidden && !disposed) {
        lastAnimTime = performance.now();
        requestRender();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    document.addEventListener('visibilitychange', onVisibilityChange);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const aspect = w / h;
      const frame = computeResponsiveCameraFrame(aspect);
      defaultCamPos.set(...frame.position);
      defaultTarget.set(...frame.target);
      camera.fov = frame.fov;
      camera.aspect = aspect;
      controls.maxDistance = frame.maxDistance;
      // Gracefully re-frame across desktop/tablet/mobile orientation breakpoints
      if (frame.fov !== lastFrameFov && !monitorPortalStarted && !activeRoomPanelRef.current) {
        lastFrameFov = frame.fov;
        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultTarget);
        controls.update();
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    // Initial draw
    sceneReady = true;
    requestRender();

    return () => {
      disposed = true;
      roomBundleRef.current = null;
      requestRenderRef.current = null;
      returnToRoomRef.current = null;
      if (monitorSafetyTimer !== null) clearTimeout(monitorSafetyTimer);
      if (lampClickTimer !== null) clearTimeout(lampClickTimer);
      if (catClickTimer !== null) clearTimeout(catClickTimer);
      soundEngine.setWindowBreezeLevel(0);
      catAudioEngine.stopPending();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      roomBundle.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  // Automatic date check every 60s so midnight or month rollovers update season without page reload
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setCalendarDate((prev) =>
        prev.getFullYear() === now.getFullYear() &&
        prev.getMonth() === now.getMonth() &&
        prev.getDate() === now.getDate()
          ? prev
          : now
      );
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    roomBundleRef.current?.applySoundOn(!isMuted);
    if (isMuted) {
      catAudioEngine.setPurring(false);
      catAudioEngine.stopPending();
    }
    requestRenderRef.current?.();
  }, [isMuted]);

  useEffect(() => {
    roomBundleRef.current?.setSeason(activeSeason);
    roomBundleRef.current?.setCalendarDate(calendarDate);
    requestRenderRef.current?.();
  }, [activeSeason, calendarDate]);

  if (webglUnavailable) {
    return (
      <div className="min-h-screen bg-[#F7EFE5] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-lg rounded-2xl bg-[#FFFDF9] p-8 shadow-sm border border-[#E8DED2]">
          <p className="text-sm font-medium text-[#B76E79] mb-2">K. Geetha Reddy – Portfolio</p>
          <h1 className="text-3xl font-bold text-[#49372D] mb-3">K. Geetha Reddy</h1>
          <p className="text-[#795548] mb-6">
            Student by day. Builder by night. Choose an interactive experience below.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenMonitor}
              className="px-5 py-2.5 rounded-xl bg-[#344E41] text-[#F7EFE5] font-medium hover:bg-[#B76E79] transition-colors cursor-pointer"
            >
              Open Monitor
            </button>
            <button
              type="button"
              onClick={onOpenPerson}
              className="px-5 py-2.5 rounded-xl bg-[#E8BFC5] text-[#49372D] font-medium hover:bg-[#F3DDE0] transition-colors cursor-pointer"
            >
              ASCII Portrait
            </button>
            <button
              type="button"
              onClick={onOpenKeyboard}
              className="px-5 py-2.5 rounded-xl bg-[#FFFDF9] border border-[#E8DED2] text-[#49372D] font-medium hover:bg-[#D4E8D0]/45 transition-colors cursor-pointer"
            >
              3D Social Keys
            </button>
            <button
              type="button"
              onClick={onOpenDiary}
              className="px-5 py-2.5 rounded-xl bg-[#F3DDE0] border border-[#B76E79]/40 text-[#49372D] font-medium hover:bg-[#E8BFC5] transition-colors cursor-pointer"
            >
              Guestbook
            </button>
          </div>
        </div>
      </div>
    );
  }

  const sectionBgClass =
    lightingMode === 'day'
      ? 'bg-[#F7EFE5]'
      : lightingMode === 'evening'
        ? 'bg-[#2A1D29]'
        : 'bg-[#13101A]';

  return (
    <section
      className={`relative w-full h-[100dvh] overflow-hidden transition-colors duration-500 ${sectionBgClass}`}
      aria-label="Interactive 3D Miniature Room"
      data-scene-ready="true"
      data-lighting-mode={lightingMode}
      data-curtains={curtainState}
      data-window-open={windowOpenState}
      data-sound-on={String(!isMuted)}
      data-season={activeSeason}
      data-season-particles={seasonParticlesOn ? 'on' : 'off'}
      data-hemisphere={hemisphere}
      data-open-drawer={activeDrawer === null ? 'none' : String(activeDrawer + 1)}
      data-easter-egg={activeEasterEgg ?? 'none'}
      data-room-panel={activeRoomPanel ?? 'none'}
      data-cat-spot={String(catMeta.spot)}
      data-cat-phase={catMeta.phase}
      data-cat-visits={String(catMeta.visits)}
      data-cat-pet-count={String(catMeta.pets)}
      data-crochet-bounces={String(crochetBounces)}
    >
      {/* Dedicated empty mount container for WebGL canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Minimal Top Bar Overlay (Clean Room-only Portfolio action) */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-center justify-end px-4 py-3.5 sm:px-8 sm:py-4">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            data-testid="room-portfolio-link"
            onClick={() => {
              soundEngine.playTransition();
              onOpenPortfolio();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-4 rounded-xl bg-[#344E41] text-[#F7EFE5] text-xs font-semibold border border-[#F7EFE5]/15 shadow-sm hover:bg-[#B76E79] hover:shadow-md active:scale-[0.98] transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Portfolio</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <EasterEggOverlays
        activeOverlay={activeEasterEgg}
        onClose={() => {
          soundEngine.playClick();
          setActiveEasterEgg(null);
        }}
      />

      <VisionBoardOverlay
        isOpen={activeRoomPanel === 'vision-board'}
        onClose={() => {
          soundEngine.playClick();
          setActiveRoomPanel(null);
          returnToRoomRef.current?.();
        }}
      />

      <MusicCornerOverlay
        isOpen={activeRoomPanel === 'music-player'}
        onClose={() => {
          soundEngine.playClick();
          setActiveRoomPanel(null);
          returnToRoomRef.current?.();
        }}
      />
    </section>
  );
};
