export type LightingMode = 'day' | 'evening' | 'night';

export interface LightingWeights {
  day: number;
  evening: number;
  night: number;
}

export interface SceneLightingSnapshot {
  backgroundHex: number;
  fogHex: number;
  sectionBgHex: string;
  environmentIntensity: number;
  toneMappingExposure: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  keyHex: number;
  keyIntensity: number;
  softboxIntensity: number;
  pinkShelfHex: number;
  pinkShelfIntensity: number;
  pinkCurtainHex: number;
  pinkCurtainIntensity: number;
  lampLightHex: number;
  lampLightIntensity: number;
  lampLightDistance: number;
  lampLightDecay: number;
  lampLightPos: [number, number, number];
  teardropColorHex: number;
  teardropEmissiveHex: number;
  teardropEmissiveIntensity: number;
  eggBulbEmissiveIntensity: number;
  curtainEmissiveHex: number;
  curtainEmissiveIntensity: number;
  monitorScreenEmissiveIntensity: number;
  pinkNeonEmissiveIntensity: number;
}

export const DAY_LIGHTING_PRESET: SceneLightingSnapshot = {
  backgroundHex: 0xf7efe5,
  fogHex: 0xf7efe5,
  sectionBgHex: '#F7EFE5',
  environmentIntensity: 0.58,
  toneMappingExposure: 0.84,
  hemiSkyHex: 0xfffdf9,
  hemiGroundHex: 0xe8ded2,
  hemiIntensity: 0.52,
  keyHex: 0xfffdf9,
  keyIntensity: 0.92,
  softboxIntensity: 0.9,
  pinkShelfHex: 0xe8bfc5,
  pinkShelfIntensity: 0.82,
  pinkCurtainHex: 0xe8bfc5,
  pinkCurtainIntensity: 0.76,
  lampLightHex: 0xf7efe5,
  lampLightIntensity: 0,
  lampLightDistance: 3.4,
  lampLightDecay: 1.65,
  lampLightPos: [-1.24, 1.38, -1.3],
  teardropColorHex: 0xf7efe5,
  teardropEmissiveHex: 0xf7efe5,
  teardropEmissiveIntensity: 0.06,
  eggBulbEmissiveIntensity: 0.88,
  curtainEmissiveHex: 0xb76e79,
  curtainEmissiveIntensity: 0.08,
  monitorScreenEmissiveIntensity: 0.28,
  pinkNeonEmissiveIntensity: 0.95,
};

export const EVENING_LIGHTING_PRESET: SceneLightingSnapshot = {
  backgroundHex: 0x2a1d29,
  fogHex: 0x2a1d29,
  sectionBgHex: '#2A1D29',
  environmentIntensity: 0.3,
  toneMappingExposure: 0.9,
  hemiSkyHex: 0xffb996,
  hemiGroundHex: 0x33222b,
  hemiIntensity: 0.38,
  keyHex: 0xffa776,
  keyIntensity: 0.5,
  softboxIntensity: 0.26,
  pinkShelfHex: 0xf0bcc5,
  pinkShelfIntensity: 0.64,
  pinkCurtainHex: 0xffb080,
  pinkCurtainIntensity: 0.56,
  lampLightHex: 0xffc16e,
  lampLightIntensity: 1.95,
  lampLightDistance: 5.2,
  lampLightDecay: 1.5,
  lampLightPos: [-1.24, 1.38, -1.3],
  teardropColorHex: 0xffd79d,
  teardropEmissiveHex: 0xffaa56,
  teardropEmissiveIntensity: 1.15,
  eggBulbEmissiveIntensity: 0.42,
  curtainEmissiveHex: 0x6e3f4b,
  curtainEmissiveIntensity: 0.07,
  monitorScreenEmissiveIntensity: 0.4,
  pinkNeonEmissiveIntensity: 1.08,
};

export const NIGHT_LIGHTING_PRESET: SceneLightingSnapshot = {
  backgroundHex: 0x13101a,
  fogHex: 0x13101a,
  sectionBgHex: '#13101A',
  environmentIntensity: 0.16,
  toneMappingExposure: 0.94,
  hemiSkyHex: 0x4b4875,
  hemiGroundHex: 0x1c1518,
  hemiIntensity: 0.25,
  keyHex: 0x8ea4d8,
  keyIntensity: 0.22,
  softboxIntensity: 0.08,
  pinkShelfHex: 0xe8bfc5,
  pinkShelfIntensity: 0.38,
  pinkCurtainHex: 0x7a8ec4,
  pinkCurtainIntensity: 0.26,
  lampLightHex: 0xffd078,
  lampLightIntensity: 2.95,
  lampLightDistance: 5.6,
  lampLightDecay: 1.52,
  lampLightPos: [-1.24, 1.38, -1.3],
  teardropColorHex: 0xffe4a0,
  teardropEmissiveHex: 0xffc45c,
  teardropEmissiveIntensity: 1.65,
  eggBulbEmissiveIntensity: 0.16,
  curtainEmissiveHex: 0x261f33,
  curtainEmissiveIntensity: 0.04,
  monitorScreenEmissiveIntensity: 0.48,
  pinkNeonEmissiveIntensity: 1.18,
};

export interface ResponsiveCameraFrame {
  fov: number;
  position: [number, number, number];
  target: [number, number, number];
  maxDistance: number;
}

/**
 * Computes balanced perspective framing so the entire miniature room reads cleanly
 * on desktop, laptop, tablet, and narrow portrait phone screens without cropping.
 */
export function computeResponsiveCameraFrame(aspect: number): ResponsiveCameraFrame {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
  if (safeAspect < 0.65) {
    // Narrow portrait phones: pull back gracefully & widen slightly so desk + window fit cleanly
    return {
      fov: 52,
      position: [-6.15, 4.35, 10.65],
      target: [-0.36, 1.56, -0.42],
      maxDistance: 16.5,
    };
  }
  if (safeAspect < 0.92) {
    // Tablets / large phones in portrait
    return {
      fov: 46,
      position: [-5.15, 3.72, 8.75],
      target: [-0.42, 1.54, -0.42],
      maxDistance: 14.5,
    };
  }
  if (safeAspect < 1.2) {
    // Square / compact landscape tablets
    return {
      fov: 44,
      position: [-4.55, 3.35, 7.25],
      target: [-0.45, 1.52, -0.42],
      maxDistance: 13.0,
    };
  }
  // Standard desktop / laptop widescreen composition
  return {
    fov: 40,
    position: [-4.12, 3.08, 6.28],
    target: [-0.46, 1.52, -0.42],
    maxDistance: 12.0,
  };
}

export type CurtainState = 'closed' | 'open';

export const DEFAULT_LIGHTING_MODE: LightingMode = 'night';
export const DEFAULT_CURTAIN_STATE: CurtainState = 'open';

export function toggleCurtainState(current: CurtainState): CurtainState {
  return current === 'closed' ? 'open' : 'closed';
}

export function getCurtainTargetMix(state: CurtainState): number {
  return state === 'open' ? 1 : 0;
}

/**
 * Single click on the desk lamp toggles cleanly between Day (OFF) and Night (ON);
 * if currently in Evening sunset mode, a single click turns the lamp OFF into Day mode.
 */
export function resolveNextLightingModeOnSingleClick(current: LightingMode): LightingMode {
  if (current === 'day') return 'night';
  return 'day';
}

/**
 * Double-click / double-tap on the desk lamp activates Evening sunset mode directly.
 */
export function resolveLightingModeOnDoubleClick(): LightingMode {
  return 'evening';
}

export function getLightingTargetWeights(mode: LightingMode): LightingWeights {
  if (mode === 'day') return { day: 1, evening: 0, night: 0 };
  if (mode === 'evening') return { day: 0, evening: 1, night: 0 };
  return { day: 0, evening: 0, night: 1 };
}

export function areLightingWeightsEqual(a: LightingWeights, b: LightingWeights): boolean {
  return a.day === b.day && a.evening === b.evening && a.night === b.night;
}

export function stepLightingWeights(
  current: LightingWeights,
  target: LightingWeights,
  dtSeconds: number,
  speed = 7.5
): { weights: LightingWeights; settled: boolean } {
  const clampedDt = Math.max(0, Math.min(0.2, dtSeconds));
  const alpha = 1 - Math.exp(-speed * clampedDt);
  let day = current.day + (target.day - current.day) * alpha;
  let evening = current.evening + (target.evening - current.evening) * alpha;
  let night = current.night + (target.night - current.night) * alpha;

  const err =
    Math.abs(target.day - day) +
    Math.abs(target.evening - evening) +
    Math.abs(target.night - night);

  if (err < 0.01) {
    return { weights: { ...target }, settled: true };
  }

  const sum = day + evening + night;
  if (sum > 0) {
    day /= sum;
    evening /= sum;
    night /= sum;
  }
  return { weights: { day, evening, night }, settled: false };
}

export function blendLightingScalar(
  dayVal: number,
  eveningVal: number,
  nightVal: number,
  w: LightingWeights
): number {
  return dayVal * w.day + eveningVal * w.evening + nightVal * w.night;
}

export function lerpScalar(a: number, b: number, t: number): number {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return a + (b - a) * t;
}

export function stepLightingMix(
  currentMix: number,
  targetMix: number,
  dtSeconds: number,
  speed = 7.0
): { mix: number; settled: boolean } {
  const clampedDt = Math.max(0, Math.min(0.2, dtSeconds));
  const alpha = 1 - Math.exp(-speed * clampedDt);
  const next = currentMix + (targetMix - currentMix) * alpha;
  if (Math.abs(targetMix - next) < 0.006) {
    return { mix: targetMix, settled: true };
  }
  return { mix: next, settled: false };
}

export interface EggStandAppearance {
  colorHex: number;
  emissiveHex: number;
  emissiveIntensity: number;
}

export function getEggStandAppearance(
  isSoundOn: boolean,
  weights: LightingWeights
): EggStandAppearance {
  if (!isSoundOn) {
    return {
      colorHex: 0xffffff,
      emissiveHex: 0xf7efe5,
      emissiveIntensity: blendLightingScalar(0.85, 0.45, 0.28, weights),
    };
  }
  return {
    colorHex: 0xffaec7,
    emissiveHex: 0xff6b9d,
    emissiveIntensity: blendLightingScalar(0.95, 1.18, 1.45, weights),
  };
}
