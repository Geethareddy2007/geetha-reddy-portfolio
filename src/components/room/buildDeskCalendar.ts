import * as THREE from 'three';
import {
  createCalendarFlipState,
  formatVisitorLocalCalendarDate,
  stepCalendarFlip,
  type CalendarFlipState,
  type FormattedCalendarDate,
} from '../../utils/roomInteractionsLogic';
import {
  detectVisitorLocale,
  detectVisitorTimezone,
} from '../../utils/deskClockLogic';
import { blendLightingScalar, type LightingWeights } from '../../utils/roomLightingLogic';

export interface DeskCalendarBundle {
  group: THREE.Group;
  applyLightingWeights: (weights: LightingWeights) => void;
  update: (dt: number, breezePaperFlutter: number, reducedMotion: boolean) => void;
  /** Advances the calendar to a specific date (triggers a realistic page-flip animation). */
  setDate: (date: Date, reducedMotion?: boolean) => void;
  getDateKey: () => string;
  getFlipsCompleted: () => number;
  isFlipping: () => boolean;
}

interface BuildDeskCalendarParams {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  maxAnisotropy: number;
  track: <T extends { dispose: () => void }>(res: T) => T;
}

function drawCalendarPageCanvas(
  canvas: HTMLCanvasElement,
  data: FormattedCalendarDate
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  // Warm cream cardstock background
  ctx.fillStyle = '#FBF7F0';
  ctx.fillRect(0, 0, w, h);

  // Subtle paper fiber shading
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, 'rgba(255, 253, 249, 0.5)');
  bgGrad.addColorStop(1, 'rgba(232, 218, 200, 0.25)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Blush-pink top header band
  const headerH = Math.round(h * 0.29);
  ctx.fillStyle = '#E8BFC5';
  ctx.fillRect(0, 0, w, headerH);

  // Crisp dusty-rose hairline border under header
  ctx.fillStyle = '#B76E79';
  ctx.fillRect(0, headerH - 4, w, 4);

  // Twin punch holes near top for brass binding rings
  ctx.fillStyle = '#795548';
  [w * 0.28, w * 0.72].forEach((hx) => {
    ctx.beginPath();
    ctx.arc(hx, h * 0.065, 11, 0, Math.PI * 2);
    ctx.fill();
  });

  // Month label (e.g. "DEC")
  ctx.fillStyle = '#49372D';
  ctx.font = `700 ${Math.round(h * 0.13)}px "Inter", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(data.monthShort, w / 2, headerH * 0.62);

  // Bold readable day numeral (e.g. "24")
  ctx.fillStyle = '#49372D';
  ctx.font = `800 ${Math.round(h * 0.41)}px "Inter", system-ui, sans-serif`;
  ctx.fillText(data.dayNumber, w / 2, h * 0.59);

  // Subtle decorative divider dot
  ctx.fillStyle = '#E8BFC5';
  ctx.fillRect(w * 0.28, h * 0.815, w * 0.44, 3);

  // Weekday + year footer (e.g. "THU · 2026")
  ctx.fillStyle = '#B76E79';
  ctx.font = `700 ${Math.round(h * 0.082)}px "Inter", system-ui, sans-serif`;
  ctx.fillText(`${data.weekdayShort}  ·  ${data.year}`, w / 2, h * 0.9);
}

/**
 * Physical premium flip desk calendar sitting flush on GIGI's study desk.
 * Automatically tracks visitor local date and performs a realistic page-flip on rollover.
 */
export function buildDeskCalendar({
  x,
  y,
  z,
  rotationY,
  maxAnisotropy,
  track,
}: BuildDeskCalendarParams): DeskCalendarBundle {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotationY;

  const timezone = detectVisitorTimezone();
  const locale = detectVisitorLocale();
  const initialFormatted = formatVisitorLocalCalendarDate(new Date(), timezone, locale);
  let flipState: CalendarFlipState = createCalendarFlipState(initialFormatted);
  let targetFormatted: FormattedCalendarDate = initialFormatted;
  let lastDatePollAccum = 0;

  // Materials matching established cream / blush / walnut palette
  const matWoodStand = track(
    new THREE.MeshStandardMaterial({
      color: 0x6b4f41,
      roughness: 0.62,
      metalness: 0.04,
    })
  );
  const matWoodDark = track(
    new THREE.MeshStandardMaterial({
      color: 0x49372d,
      roughness: 0.6,
      metalness: 0.05,
    })
  );
  const matBrassRing = track(
    new THREE.MeshStandardMaterial({
      color: 0xdab473,
      roughness: 0.28,
      metalness: 0.82,
    })
  );
  const matPageEdge = track(
    new THREE.MeshStandardMaterial({
      color: 0xefe5d8,
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  // Soft contact shadow directly underneath stand base
  const shadowGeo = track(new THREE.PlaneGeometry(0.27, 0.17));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x2c1e16,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.0018, 0.006);
  group.add(shadow);

  // Dimensions (compact, crisp, readable from the normal room camera view)
  const standW = 0.242;
  const pageW = 0.22;
  const pageH = 0.25;
  const baseH = 0.02;
  const baseD = 0.12;

  // Solid wooden plinth base resting flush at local y = 0
  const baseMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(standW, baseH, baseD)),
    matWoodStand
  );
  baseMesh.position.set(0, baseH / 2, 0);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Subtle blush trim strip on the wooden base front edge
  const trimMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(standW - 0.02, 0.004, 0.005)),
    track(new THREE.MeshStandardMaterial({ color: 0xe8bfc5, roughness: 0.6 }))
  );
  trimMesh.position.set(0, baseH * 0.52, baseD / 2 + 0.0015);
  group.add(trimMesh);

  // Angled tent A-frame backing board
  const tiltRad = 0.26; // leans back naturally toward -Z so camera reads face clearly
  const backTiltGroup = new THREE.Group();
  backTiltGroup.position.set(0, baseH, 0.018);
  backTiltGroup.rotation.x = -tiltRad;
  group.add(backTiltGroup);

  const backboard = new THREE.Mesh(
    track(new THREE.BoxGeometry(standW - 0.012, pageH + 0.02, 0.012)),
    matWoodDark
  );
  backboard.position.set(0, (pageH + 0.02) / 2 - 0.004, -0.008);
  backboard.castShadow = true;
  backboard.receiveShadow = true;
  backTiltGroup.add(backboard);

  // Rear wooden A-frame support strut bridging cleanly behind backboard into the plinth base
  const strut = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.12, 0.14, 0.01)),
    matWoodDark
  );
  strut.position.set(0, 0.086, -0.044);
  strut.rotation.x = 0.18;
  strut.castShadow = true;
  group.add(strut);

  // Stack of cream cardstock sheets behind the active front page
  const stackBlock = new THREE.Mesh(
    track(new THREE.BoxGeometry(pageW, pageH - 0.004, 0.014)),
    matPageEdge
  );
  stackBlock.position.set(0, pageH / 2 + 0.004, 0.004);
  stackBlock.castShadow = true;
  stackBlock.receiveShadow = true;
  backTiltGroup.add(stackBlock);

  // Twin brushed-brass spiral binding rings along top header
  const ringPivotY = pageH + 0.012;
  [-pageW * 0.22, pageW * 0.22].forEach((rx) => {
    const ring = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.016, 0.0036, 8, 18)),
      matBrassRing
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.set(rx, ringPivotY, 0.006);
    backTiltGroup.add(ring);
  });

  // Back/current page canvas texture (revealed cleanly as the front sheet flips over!)
  const currentCanvas = document.createElement('canvas');
  currentCanvas.width = 512;
  currentCanvas.height = 512;
  drawCalendarPageCanvas(currentCanvas, initialFormatted);
  const currentTex = track(new THREE.CanvasTexture(currentCanvas));
  currentTex.colorSpace = THREE.SRGBColorSpace;
  currentTex.anisotropy = maxAnisotropy;

  const matCurrentPage = track(
    new THREE.MeshStandardMaterial({
      map: currentTex,
      roughness: 0.78,
      metalness: 0.0,
      emissive: new THREE.Color(0xf7efe5),
      emissiveMap: currentTex,
      emissiveIntensity: 0.08,
    })
  );

  const staticPageMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(pageW, pageH)),
    matCurrentPage
  );
  staticPageMesh.position.set(0, pageH / 2 + 0.004, 0.012);
  backTiltGroup.add(staticPageMesh);

  // Hinged flipping page (visible during page-flip animation & gently flutters in open-window breeze)
  const flipCanvas = document.createElement('canvas');
  flipCanvas.width = 512;
  flipCanvas.height = 512;
  drawCalendarPageCanvas(flipCanvas, initialFormatted);
  const flipTex = track(new THREE.CanvasTexture(flipCanvas));
  flipTex.colorSpace = THREE.SRGBColorSpace;
  flipTex.anisotropy = maxAnisotropy;

  const matFlipPage = track(
    new THREE.MeshStandardMaterial({
      map: flipTex,
      roughness: 0.8,
      metalness: 0.0,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0xf7efe5),
      emissiveMap: flipTex,
      emissiveIntensity: 0.08,
    })
  );

  const flipPivot = new THREE.Group();
  flipPivot.position.set(0, ringPivotY, 0.0135);
  const flipSheet = new THREE.Mesh(
    track(new THREE.PlaneGeometry(pageW, pageH)),
    matFlipPage
  );
  flipSheet.position.set(0, -pageH / 2 - 0.008, 0);
  flipSheet.castShadow = true;
  flipPivot.add(flipSheet);
  flipPivot.visible = false;
  backTiltGroup.add(flipPivot);

  let lastDrawnKey = initialFormatted.dateKey;
  let lastFlipKey = '';

  const applyLightingWeights = (weights: LightingWeights) => {
    const emissiveBoost = blendLightingScalar(0.05, 0.14, 0.22, weights);
    matCurrentPage.emissiveIntensity = emissiveBoost;
    matFlipPage.emissiveIntensity = emissiveBoost;
    shadowMat.opacity = blendLightingScalar(0.24, 0.19, 0.16, weights);
  };

  const setDate = (date: Date, reducedMotion = false) => {
    targetFormatted = formatVisitorLocalCalendarDate(date, timezone, locale);
    if (reducedMotion) {
      flipState = stepCalendarFlip(flipState, targetFormatted, 0, true);
      if (flipState.displayed.dateKey !== lastDrawnKey) {
        drawCalendarPageCanvas(currentCanvas, flipState.displayed);
        currentTex.needsUpdate = true;
        lastDrawnKey = flipState.displayed.dateKey;
      }
      flipPivot.visible = false;
      flipPivot.rotation.x = 0;
    }
  };

  const update = (dt: number, breezePaperFlutter: number, reducedMotion: boolean) => {
    // Poll visitor local date every 30s so midnight rollover triggers a flip automatically
    lastDatePollAccum += dt;
    if (lastDatePollAccum >= 30) {
      lastDatePollAccum = 0;
      targetFormatted = formatVisitorLocalCalendarDate(new Date(), timezone, locale);
    }

    flipState = stepCalendarFlip(flipState, targetFormatted, dt, reducedMotion);

    if (flipState.displayed.dateKey !== lastDrawnKey) {
      drawCalendarPageCanvas(currentCanvas, flipState.displayed);
      currentTex.needsUpdate = true;
      lastDrawnKey = flipState.displayed.dateKey;
    }

    if (flipState.flippingFrom !== null) {
      if (flipState.flippingFrom.dateKey !== lastFlipKey) {
        drawCalendarPageCanvas(flipCanvas, flipState.flippingFrom);
        flipTex.needsUpdate = true;
        lastFlipKey = flipState.flippingFrom.dateKey;
      }
      flipPivot.visible = true;
      // Realistic gravity-accelerated flip arching over the top brass rings
      const p = flipState.flipProgress;
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      flipPivot.rotation.x = -eased * Math.PI * 0.94;
      flipPivot.position.z = 0.0135 + Math.sin(eased * Math.PI) * 0.008;
    } else if (!reducedMotion && breezePaperFlutter > 0.01) {
      // Very subtle gentle lift of the cream front sheet when the window is open
      if (lastFlipKey !== lastDrawnKey) {
        drawCalendarPageCanvas(flipCanvas, flipState.displayed);
        flipTex.needsUpdate = true;
        lastFlipKey = lastDrawnKey;
      }
      flipPivot.visible = true;
      flipPivot.rotation.x = -breezePaperFlutter * 0.095;
      flipPivot.position.z = 0.0135;
    } else {
      flipPivot.visible = false;
      flipPivot.rotation.x = 0;
      flipPivot.position.z = 0.0135;
    }
  };

  return {
    group,
    applyLightingWeights,
    update,
    setDate,
    getDateKey: () => flipState.displayed.dateKey,
    getFlipsCompleted: () => flipState.flipsCompleted,
    isFlipping: () => flipState.flippingFrom !== null,
  };
}
