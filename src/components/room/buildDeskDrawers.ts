import * as THREE from 'three';
import { DRAWER_PULL_DISTANCE, type DrawerId, type DrawerMixes } from '../../utils/drawerLogic';

export type DrawerInteractiveId = 'drawer-1' | 'drawer-2' | 'drawer-3' | 'drawer-4';

export interface DeskDrawersBundle {
  pedestalGroup: THREE.Group;
  drawerGroups: THREE.Group[];
  innerFloorY: number;
  drawerHitboxes: THREE.Mesh[];
  applyDrawerMixes: (mixes: DrawerMixes) => void;
  setHoveredDrawer: (id: DrawerInteractiveId | null) => void;
}

export interface DeskDrawerSharedMaterials {
  matDeskWhite: THREE.MeshStandardMaterial;
  matDeskWalnut?: THREE.MeshStandardMaterial;
  matTrimWhite: THREE.MeshStandardMaterial;
  matDarkReveal: THREE.MeshStandardMaterial;
  matBrushedMetal: THREE.MeshStandardMaterial;
  matGunmetal: THREE.MeshStandardMaterial;
  matWoodWarm: THREE.MeshStandardMaterial;
  matGold: THREE.MeshStandardMaterial;
  matPinkDeep: THREE.MeshStandardMaterial;
}

interface BuildDeskDrawersParams {
  pedW: number;
  pedH: number;
  pedX: number;
  pedD: number;
  track: <T extends { dispose: () => void }>(res: T) => T;
  createRoundedRectShape: (w: number, h: number, r: number) => THREE.Shape;
  sharedMats: DeskDrawerSharedMaterials;
}

export function buildDeskDrawers({
  pedW,
  pedH,
  pedX,
  pedD,
  track,
  createRoundedRectShape,
  sharedMats,
}: BuildDeskDrawersParams): DeskDrawersBundle {
  const {
    matDeskWhite,
    matDeskWalnut,
    matTrimWhite,
    matDarkReveal,
    matBrushedMetal,
    matGunmetal,
    matWoodWarm,
    matGold,
    matPinkDeep,
  } = sharedMats;
  const matCabinetWood = matDeskWalnut ?? matTrimWhite;
  const matFrontWood = matDeskWalnut ?? matDeskWhite;

  const pedestalGroup = new THREE.Group();
  pedestalGroup.position.set(pedX, 0, 0);

  // ------------------------------------------------------------------
  // 1. RECESSED 4-COMPARTMENT CABINET SHELL (Hollow front + dark bay shadow)
  // ------------------------------------------------------------------
  const sideWallT = 0.036;
  const backWallT = 0.03;
  const bottomT = 0.03;
  const topT = 0.056;
  const bayInnerW = pedW - sideWallT * 2;
  const bayInnerD = pedD - backWallT;

  const leftWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(sideWallT, pedH, pedD)),
    matCabinetWood
  );
  leftWall.position.set(-pedW / 2 + sideWallT / 2, pedH / 2, 0);
  pedestalGroup.add(leftWall);

  const rightWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(sideWallT, pedH, pedD)),
    matCabinetWood
  );
  rightWall.position.set(pedW / 2 - sideWallT / 2, pedH / 2, 0);
  pedestalGroup.add(rightWall);

  const backWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(bayInnerW, pedH, backWallT)),
    matCabinetWood
  );
  backWall.position.set(0, pedH / 2, -pedD / 2 + backWallT / 2);
  pedestalGroup.add(backWall);

  const bottomDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(bayInnerW, bottomT, bayInnerD)),
    matCabinetWood
  );
  bottomDeck.position.set(0, bottomT / 2, backWallT / 2);
  pedestalGroup.add(bottomDeck);

  // Flush thickened top deck + front apron rail eliminate any gap above closed Drawer 1
  const topDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(bayInnerW, topT, bayInnerD)),
    matCabinetWood
  );
  topDeck.position.set(0, pedH - topT / 2, backWallT / 2);
  pedestalGroup.add(topDeck);

  const topFrontReveal = new THREE.Mesh(
    track(new THREE.BoxGeometry(bayInnerW, 0.022, 0.018)),
    matDarkReveal
  );
  topFrontReveal.position.set(0, pedH - topT + 0.008, pedD / 2 - 0.012);
  pedestalGroup.add(topFrontReveal);

  // Dark inner cabinet reveal lining so recessed compartments read deeply behind open drawers
  const matBayShadow = track(
    new THREE.MeshStandardMaterial({
      color: 0x2c221d,
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  const bayBackLining = new THREE.Mesh(
    track(new THREE.BoxGeometry(bayInnerW - 0.008, pedH - bottomT - topT, 0.012)),
    matBayShadow
  );
  bayBackLining.position.set(0, (pedH + bottomT - topT) / 2, -pedD / 2 + backWallT + 0.006);
  pedestalGroup.add(bayBackLining);

  // 3 horizontal compartment divider shelves between the 4 drawer bays
  [0.258, 0.504, 0.75].forEach((shelfY) => {
    const divider = new THREE.Mesh(
      track(new THREE.BoxGeometry(bayInnerW, 0.016, bayInnerD - 0.01)),
      matDarkReveal
    );
    divider.position.set(0, shelfY, backWallT / 2 - 0.005);
    pedestalGroup.add(divider);
  });

  // ------------------------------------------------------------------
  // 2. FOUR SLIDING DRAWER GROUPS (Ordered Top #1 -> Bottom #4)
  // ------------------------------------------------------------------
  const slotYs = [0.873, 0.627, 0.381, 0.135];
  const closedDrawerZ = 0.05;

  const boxW = 0.742;
  const boxD = 1.06;
  const wallT = 0.02;
  const innerW = boxW - wallT * 2;
  const innerFloorY = -0.054;
  const boxWallH = 0.098;
  const frontLocalZ = 0.56;

  const matDrawerInnerWall = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbf5ec,
      roughness: 0.58,
      metalness: 0.02,
    })
  );
  const matDrawerLiner = track(
    new THREE.MeshStandardMaterial({
      color: 0xf9f1e6,
      roughness: 0.82,
      metalness: 0.01,
    })
  );

  const drawerFaceShape = createRoundedRectShape(pedW - 0.055, 0.218, 0.012);
  const drawerFaceGeo = track(
    new THREE.ExtrudeGeometry(drawerFaceShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    })
  );
  const sideRailGeo = track(new THREE.BoxGeometry(wallT, boxWallH, boxD));
  const rearWallGeo = track(new THREE.BoxGeometry(innerW, boxWallH, wallT));
  const bottomTrayGeo = track(new THREE.BoxGeometry(boxW, 0.018, boxD));
  const innerLinerGeo = track(new THREE.PlaneGeometry(innerW - 0.006, boxD - wallT * 2));
  const cutoutGeo = track(new THREE.BoxGeometry(0.24, 0.026, 0.026));
  const handlePullGeo = track(new THREE.BoxGeometry(0.21, 0.009, 0.012));
  const hitboxGeo = track(new THREE.BoxGeometry(pedW - 0.03, 0.228, 0.68));
  const invisibleHitMat = track(new THREE.MeshBasicMaterial({ visible: false }));

  const drawerGroups: THREE.Group[] = [];
  const drawerFrontMats: THREE.MeshStandardMaterial[] = [];
  const drawerHitboxes: THREE.Mesh[] = [];
  const drawerInteractiveIds: DrawerInteractiveId[] = [
    'drawer-1',
    'drawer-2',
    'drawer-3',
    'drawer-4',
  ];

  const createBaseDrawerShell = (idx: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(0, slotYs[idx], closedDrawerZ);

    const frontMat = track(matFrontWood.clone());
    drawerFrontMats.push(frontMat);

    // Outer beveled drawer face
    const face = new THREE.Mesh(drawerFaceGeo, frontMat);
    face.position.set(0, 0, frontLocalZ);
    g.add(face);

    // Recessed grip cutout + brushed metallic trim handle
    const cutout = new THREE.Mesh(cutoutGeo, matDarkReveal);
    cutout.position.set(0, 0.086, frontLocalZ + 0.016);
    g.add(cutout);

    const handleTrim = new THREE.Mesh(handlePullGeo, matBrushedMetal);
    handleTrim.position.set(0, 0.075, frontLocalZ + 0.024);
    g.add(handleTrim);

    // Tray floor + warm linen bottom mat
    const bottomBoard = new THREE.Mesh(bottomTrayGeo, matDrawerInnerWall);
    bottomBoard.position.set(0, innerFloorY - 0.009, 0.03);
    g.add(bottomBoard);

    const liner = new THREE.Mesh(innerLinerGeo, matDrawerLiner);
    liner.rotation.x = -Math.PI / 2;
    liner.position.set(0, innerFloorY + 0.001, 0.03);
    g.add(liner);

    // Left, right, and rear drawer walls (left/right lower than front face so contents show clearly!)
    [-boxW / 2 + wallT / 2, boxW / 2 - wallT / 2].forEach((wx) => {
      const side = new THREE.Mesh(sideRailGeo, matDrawerInnerWall);
      side.position.set(wx, innerFloorY + boxWallH / 2 - 0.009, 0.03);
      g.add(side);
    });

    const rear = new THREE.Mesh(rearWallGeo, matDrawerInnerWall);
    rear.position.set(0, innerFloorY + boxWallH / 2 - 0.009, 0.03 - boxD / 2 + wallT / 2);
    g.add(rear);

    // Dedicated hitbox moving with the drawer so clicking closed face OR open tray works cleanly
    const targetId = drawerInteractiveIds[idx];
    const hitbox = new THREE.Mesh(hitboxGeo, invisibleHitMat);
    hitbox.position.set(0, 0, 0.27);
    hitbox.userData.interactiveId = targetId;
    g.add(hitbox);
    drawerHitboxes.push(hitbox);

    pedestalGroup.add(g);
    drawerGroups.push(g);
    return g;
  };

  // ==================================================================
  // DRAWER 1 (TOP) — MY READING CORNER
  // ==================================================================
  const d1 = createBaseDrawerShell(0);
  const matPageCream = track(
    new THREE.MeshStandardMaterial({ color: 0xf6eedf, roughness: 0.88, metalness: 0.01 })
  );

  const addBook = (
    parent: THREE.Group,
    opts: {
      w: number;
      h: number;
      d: number;
      x: number;
      y: number;
      z: number;
      coverHex: number;
      rotX?: number;
      rotY?: number;
      rotZ?: number;
      ribbonHex?: number;
    }
  ) => {
    const book = new THREE.Group();
    book.position.set(opts.x, opts.y, opts.z);
    book.rotation.set(opts.rotX ?? 0, opts.rotY ?? 0, opts.rotZ ?? 0);

    const coverMat = track(
      new THREE.MeshStandardMaterial({
        color: opts.coverHex,
        roughness: 0.56,
        metalness: 0.04,
      })
    );
    const boardT = 0.0055;
    // Bottom & top cover boards overhang slightly past cream pages block
    const coverGeo = track(new THREE.BoxGeometry(opts.w, boardT, opts.d));
    const botCover = new THREE.Mesh(coverGeo, coverMat);
    botCover.position.set(0, boardT / 2, 0);
    book.add(botCover);

    const topCover = new THREE.Mesh(coverGeo, coverMat);
    topCover.position.set(0, opts.h - boardT / 2, 0);
    book.add(topCover);

    const spineMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(opts.h * 0.5, opts.h * 0.5, opts.d, 10)),
      coverMat
    );
    spineMesh.rotation.x = Math.PI / 2;
    spineMesh.scale.set(0.55, 1, 1);
    spineMesh.position.set(-opts.w / 2 + 0.002, opts.h / 2, 0);
    book.add(spineMesh);

    const pages = new THREE.Mesh(
      track(new THREE.BoxGeometry(opts.w - 0.01, opts.h - boardT * 2 + 0.001, opts.d - 0.01)),
      matPageCream
    );
    pages.position.set(0.004, opts.h / 2, 0);
    book.add(pages);

    // Gold spine band accent
    const foilBand = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.004, opts.h * 0.65, 0.014)),
      matGold
    );
    foilBand.position.set(-opts.w / 2 - opts.h * 0.2, opts.h / 2, opts.d * 0.18);
    book.add(foilBand);

    if (opts.ribbonHex !== undefined) {
      const ribbonMat = track(
        new THREE.MeshStandardMaterial({ color: opts.ribbonHex, roughness: 0.65 })
      );
      const ribbon = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.012, 0.0025, 0.048)),
        ribbonMat
      );
      ribbon.position.set(0.015, opts.h * 0.45, opts.d / 2 + 0.018);
      ribbon.rotation.y = 0.16;
      book.add(ribbon);
    }

    parent.add(book);
  };

  // Left half: tilted upright books leaning cozy-library style + walnut bookend
  const standingBooks: Array<{
    thick: number;
    width: number;
    depth: number;
    x: number;
    z: number;
    color: number;
    tilt: number;
    ribbon?: number;
  }> = [
    { thick: 0.036, width: 0.122, depth: 0.195, x: -0.275, z: 0.37, color: 0x344e41, tilt: 1.24, ribbon: 0xebc36b },
    { thick: 0.04, width: 0.128, depth: 0.21, x: -0.224, z: 0.36, color: 0xb76e79, tilt: 1.21, ribbon: 0xf7efe5 },
    { thick: 0.032, width: 0.118, depth: 0.19, x: -0.172, z: 0.372, color: 0xa3b18a, tilt: 1.18 },
    { thick: 0.044, width: 0.13, depth: 0.215, x: -0.116, z: 0.36, color: 0x795548, tilt: 1.14, ribbon: 0xe8bfc5 },
    { thick: 0.034, width: 0.12, depth: 0.195, x: -0.058, z: 0.37, color: 0x3f4e68, tilt: 1.08 },
    // Mid-back upright mini paperbacks
    { thick: 0.034, width: 0.118, depth: 0.185, x: -0.255, z: 0.14, color: 0xd69f7e, tilt: 1.22 },
    { thick: 0.038, width: 0.125, depth: 0.195, x: -0.196, z: 0.14, color: 0x5c7460, tilt: 1.18 },
    { thick: 0.034, width: 0.118, depth: 0.185, x: -0.14, z: 0.145, color: 0xe8bfc5, tilt: 1.12 },
  ];
  standingBooks.forEach((b) => {
    addBook(d1, {
      w: b.width,
      h: b.thick,
      d: b.depth,
      x: b.x,
      y: innerFloorY + 0.005,
      z: b.z,
      coverHex: b.color,
      rotZ: b.tilt,
      rotY: 0.04,
      ribbonHex: b.ribbon,
    });
  });

  // Mini wooden L-bookend supporting the front row of leaning books
  const bookendBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.075, 0.008, 0.11)),
    matWoodWarm
  );
  bookendBase.position.set(-0.305, innerFloorY + 0.004, 0.37);
  d1.add(bookendBase);
  const bookendWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.012, 0.092, 0.11)),
    matWoodWarm
  );
  bookendWall.position.set(-0.335, innerFloorY + 0.048, 0.37);
  d1.add(bookendWall);

  // Right front stack: 3 varied stacked hardcovers + protruding fabric bookmark
  addBook(d1, {
    w: 0.22,
    h: 0.034,
    d: 0.26,
    x: 0.18,
    y: innerFloorY + 0.001,
    z: 0.37,
    coverHex: 0x49372d,
    rotY: -0.06,
    ribbonHex: 0xb76e79,
  });
  addBook(d1, {
    w: 0.195,
    h: 0.028,
    d: 0.235,
    x: 0.175,
    y: innerFloorY + 0.035,
    z: 0.375,
    coverHex: 0xe8bfc5,
    rotY: 0.09,
    ribbonHex: 0x344e41,
  });
  addBook(d1, {
    w: 0.17,
    h: 0.026,
    d: 0.21,
    x: 0.182,
    y: innerFloorY + 0.063,
    z: 0.365,
    coverHex: 0xd4e8d0,
    rotY: -0.14,
  });

  // Mid-back right stack: 2 cozy novels + gold bookmark ribbon
  addBook(d1, {
    w: 0.21,
    h: 0.034,
    d: 0.23,
    x: 0.16,
    y: innerFloorY + 0.001,
    z: 0.13,
    coverHex: 0xb76e79,
    rotY: 0.08,
  });
  addBook(d1, {
    w: 0.185,
    h: 0.028,
    d: 0.205,
    x: 0.165,
    y: innerFloorY + 0.035,
    z: 0.132,
    coverHex: 0xa68a78,
    rotY: -0.05,
    ribbonHex: 0xebc36b,
  });

  // ==================================================================
  // DRAWER 2 (2ND FROM TOP) — IOT WORKSHOP
  // ==================================================================
  const d2 = createBaseDrawerShell(1);

  const matPcbDark = track(
    new THREE.MeshStandardMaterial({ color: 0x1b2838, roughness: 0.42, metalness: 0.18 })
  );
  const matPcbBlue = track(
    new THREE.MeshStandardMaterial({ color: 0x245c9e, roughness: 0.44, metalness: 0.14 })
  );
  const matBreadboard = track(
    new THREE.MeshStandardMaterial({ color: 0xfbf8f1, roughness: 0.45, metalness: 0.02 })
  );
  const matServoBlue = track(
    new THREE.MeshStandardMaterial({
      color: 0x2e82d4,
      roughness: 0.32,
      metalness: 0.06,
      transparent: true,
      opacity: 0.88,
    })
  );

  // 2× ESP32 Dev Boards (front-left)
  const addEsp32Board = (x: number, z: number, rotY: number) => {
    const esp = new THREE.Group();
    esp.position.set(x, innerFloorY + 0.002, z);
    esp.rotation.y = rotY;

    const pcb = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.072, 0.007, 0.155)),
      matPcbDark
    );
    pcb.position.set(0, 0.004, 0);
    esp.add(pcb);

    // Metallic ESP-WROOM-32 RF shield
    const shield = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.048, 0.012, 0.056)),
      matBrushedMetal
    );
    shield.position.set(0, 0.013, -0.028);
    esp.add(shield);

    // Micro-USB connector at front edge
    const usb = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.024, 0.009, 0.018)),
      matBrushedMetal
    );
    usb.position.set(0, 0.011, 0.072);
    esp.add(usb);

    // Twin side gold header pin strips
    [-0.029, 0.029].forEach((px) => {
      const strip = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.006, 0.006, 0.125)),
        matGold
      );
      strip.position.set(px, 0.009, 0.004);
      esp.add(strip);
    });

    // Tiny status LED
    const pwrLed = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.006, 0.004, 0.006)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0xff4d4d,
          emissive: 0xff2b2b,
          emissiveIntensity: 0.75,
        })
      )
    );
    pwrLed.position.set(-0.016, 0.009, 0.042);
    esp.add(pwrLed);

    d2.add(esp);
  };
  addEsp32Board(-0.26, 0.38, 0.06);
  addEsp32Board(-0.15, 0.39, -0.08);

  // Solderless Breadboard (front-center)
  const bbGroup = new THREE.Group();
  bbGroup.position.set(0.02, innerFloorY + 0.002, 0.38);
  bbGroup.rotation.y = 0.02;

  const bbBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.142, 0.022, 0.215)),
    matBreadboard
  );
  bbBody.position.set(0, 0.011, 0);
  bbGroup.add(bbBody);

  // Center trench + red/blue power stripes
  const bbTrench = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.012, 0.003, 0.195)),
    matTrimWhite
  );
  bbTrench.position.set(0, 0.022, 0);
  bbGroup.add(bbTrench);

  const railRed = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.005, 0.002, 0.19)),
    track(new THREE.MeshStandardMaterial({ color: 0xd94343, roughness: 0.5 }))
  );
  railRed.position.set(-0.058, 0.0225, 0);
  bbGroup.add(railRed);

  const railBlue = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.005, 0.002, 0.19)),
    track(new THREE.MeshStandardMaterial({ color: 0x3576cc, roughness: 0.5 }))
  );
  railBlue.position.set(0.058, 0.0225, 0);
  bbGroup.add(railBlue);

  // Tiny grid hole rows via compact InstancedMesh
  const holeGeo = track(new THREE.BoxGeometry(0.0038, 0.002, 0.0038));
  const holeMat = track(new THREE.MeshStandardMaterial({ color: 0x332b27, roughness: 0.8 }));
  const holeInst = new THREE.InstancedMesh(holeGeo, holeMat, 60);
  const bbDummy = new THREE.Object3D();
  let hIdx = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 6; c++) {
      const hx = (c < 3 ? -0.036 + c * 0.011 : 0.014 + (c - 3) * 0.011);
      const hz = -0.08 + r * 0.018;
      bbDummy.position.set(hx, 0.0225, hz);
      bbDummy.updateMatrix();
      holeInst.setMatrixAt(hIdx++, bbDummy.matrix);
    }
  }
  holeInst.instanceMatrix.needsUpdate = true;
  bbGroup.add(holeInst);

  // Arched jumper wires plugged right into the breadboard!
  const addJumperArc = (
    parent: THREE.Group,
    p0: [number, number, number],
    peak: [number, number, number],
    p1: [number, number, number],
    hex: number
  ) => {
    const wireMat = track(
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.48, metalness: 0.05 })
    );
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...p0),
      new THREE.Vector3(...peak),
      new THREE.Vector3(...p1),
    ]);
    parent.add(
      new THREE.Mesh(track(new THREE.TubeGeometry(curve, 12, 0.004, 6, false)), wireMat)
    );
  };
  addJumperArc(bbGroup, [-0.03, 0.022, -0.04], [-0.01, 0.068, 0.0], [0.024, 0.022, 0.03], 0xe05252);
  addJumperArc(bbGroup, [-0.02, 0.022, 0.01], [0.01, 0.062, 0.035], [0.035, 0.022, 0.055], 0x4ca866);
  addJumperArc(bbGroup, [0.015, 0.022, -0.05], [0.04, 0.064, -0.01], [0.054, 0.022, 0.02], 0xf0b43c);

  d2.add(bbGroup);

  // Ultrasonic HC-SR04 Sensor Module + DHT11 Module (center-left mid)
  const ultraGroup = new THREE.Group();
  ultraGroup.position.set(-0.22, innerFloorY + 0.002, 0.19);
  ultraGroup.rotation.y = 0.22;
  const ultraPcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.118, 0.009, 0.054)),
    matPcbBlue
  );
  ultraPcb.position.set(0, 0.0045, 0);
  ultraGroup.add(ultraPcb);
  [-0.032, 0.032].forEach((ux) => {
    const can = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.021, 0.021, 0.034, 14)),
      matBrushedMetal
    );
    can.position.set(ux, 0.024, 0);
    ultraGroup.add(can);
    const meshCore = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.015, 0.015, 0.004, 12)),
      matGunmetal
    );
    meshCore.position.set(ux, 0.04, 0);
    ultraGroup.add(meshCore);
  });
  d2.add(ultraGroup);

  // Small blue DHT11 temperature/humidity module
  const dhtPcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.05, 0.008, 0.07)),
    matPcbDark
  );
  dhtPcb.position.set(-0.08, innerFloorY + 0.006, 0.18);
  d2.add(dhtPcb);
  const dhtCage = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.038, 0.02, 0.042)),
    track(new THREE.MeshStandardMaterial({ color: 0x3b8fd9, roughness: 0.4 }))
  );
  dhtCage.position.set(-0.08, innerFloorY + 0.018, 0.175);
  d2.add(dhtCage);

  // Mini DC Motor & Micro SG90 Servo (front-right)
  const motorGroup = new THREE.Group();
  motorGroup.position.set(0.18, innerFloorY + 0.026, 0.43);
  motorGroup.rotation.y = -0.35;
  const motorCan = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.026, 0.026, 0.076, 16)),
    matBrushedMetal
  );
  motorCan.rotation.z = Math.PI / 2;
  motorGroup.add(motorCan);
  const motorCap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.025, 0.025, 0.016, 14)),
    matGunmetal
  );
  motorCap.rotation.z = Math.PI / 2;
  motorCap.position.set(-0.042, 0, 0);
  motorGroup.add(motorCap);
  const motorShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0045, 0.0045, 0.03, 8)),
    matGold
  );
  motorShaft.rotation.z = Math.PI / 2;
  motorShaft.position.set(0.05, 0, 0);
  motorGroup.add(motorShaft);
  d2.add(motorGroup);

  const servoGroup = new THREE.Group();
  servoGroup.position.set(0.28, innerFloorY + 0.024, 0.36);
  servoGroup.rotation.y = 0.25;
  const servoBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.042, 0.046, 0.07)),
    matServoBlue
  );
  servoGroup.add(servoBody);
  const servoHorn = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.015, 0.008, 0.044)),
    matBreadboard
  );
  servoHorn.position.set(0, 0.028, -0.012);
  servoHorn.rotation.y = 0.4;
  servoGroup.add(servoHorn);
  d2.add(servoGroup);

  // Small Components Organizer Strip: LEDs, Striped Resistors & Loose Jumper Bundle
  const trayDiv = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.18, 0.02, 0.145)),
    track(new THREE.MeshStandardMaterial({ color: 0xe3d6c5, roughness: 0.72 }))
  );
  trayDiv.position.set(0.21, innerFloorY + 0.01, 0.18);
  d2.add(trayDiv);

  const ledColors = [0xff4444, 0x39d96b, 0xffcc33, 0x45a3ff];
  ledColors.forEach((lHex, li) => {
    const ledMat = track(
      new THREE.MeshStandardMaterial({
        color: lHex,
        emissive: lHex,
        emissiveIntensity: 0.36,
        roughness: 0.22,
      })
    );
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.01, 10, 8)), ledMat);
    bulb.position.set(0.15 + li * 0.034, innerFloorY + 0.028, 0.14);
    d2.add(bulb);

    // Mini resistor body + color stripe
    const resBody = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.005, 0.005, 0.024, 8)),
      track(new THREE.MeshStandardMaterial({ color: 0xd9b88c, roughness: 0.5 }))
    );
    resBody.rotation.z = Math.PI / 2;
    resBody.position.set(0.155 + li * 0.034, innerFloorY + 0.024, 0.205);
    d2.add(resBody);
  });

  // Loose curved jumper wire bundle tucked in mid-back
  [0xd94848, 0xf2b749, 0x469d69, 0x4984c9, 0x9b5de5].forEach((jHex, ji) => {
    addJumperArc(
      d2,
      [-0.24 + ji * 0.04, innerFloorY + 0.008, 0.09],
      [-0.18 + ji * 0.045, innerFloorY + 0.034, 0.04],
      [-0.08 + ji * 0.045, innerFloorY + 0.008, 0.1],
      jHex
    );
  });

  // Precision Electronics Screwdriver (right edge)
  const screwGroup = new THREE.Group();
  screwGroup.position.set(0.31, innerFloorY + 0.015, 0.24);
  screwGroup.rotation.y = -0.18;
  const sdHandle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.015, 0.013, 0.11, 10)),
    matPinkDeep
  );
  sdHandle.rotation.x = Math.PI / 2;
  sdHandle.position.set(0, 0, 0.055);
  screwGroup.add(sdHandle);
  const sdShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0038, 0.0038, 0.12, 8)),
    matBrushedMetal
  );
  sdShaft.rotation.x = Math.PI / 2;
  sdShaft.position.set(0, 0, -0.055);
  screwGroup.add(sdShaft);
  d2.add(screwGroup);

  // ==================================================================
  // DRAWER 3 (3RD FROM TOP) — CROCHET CORNER
  // ==================================================================
  const d3 = createBaseDrawerShell(2);

  const addYarnBall = (x: number, z: number, r: number, hex: number) => {
    const ballGroup = new THREE.Group();
    ballGroup.position.set(x, innerFloorY + r * 0.92, z);

    const yarnMat = track(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.92,
        metalness: 0.01,
      })
    );
    const core = new THREE.Mesh(track(new THREE.SphereGeometry(r, 16, 12)), yarnMat);
    ballGroup.add(core);

    // Crossed wound yarn ridge rings for tactile skein texture
    const wrapGeo = track(new THREE.TorusGeometry(r * 0.96, r * 0.12, 6, 18));
    [
      [0.3, 0.4, 0],
      [-0.6, 1.1, 0.5],
      [1.1, -0.5, 0.8],
    ].forEach(([rx, ry, rz]) => {
      const wrap = new THREE.Mesh(wrapGeo, yarnMat);
      wrap.rotation.set(rx, ry, rz);
      ballGroup.add(wrap);
    });

    d3.add(ballGroup);
  };

  // Pastel & earthy cozy yarn balls
  addYarnBall(-0.26, 0.39, 0.064, 0xe8bfc5); // Blush pink
  addYarnBall(-0.12, 0.42, 0.058, 0xa3b18a); // Sage green
  addYarnBall(-0.25, 0.22, 0.056, 0xf7efe5); // Warm cream
  addYarnBall(-0.1, 0.24, 0.06, 0xb76e79); // Dusty rose
  addYarnBall(-0.21, 0.08, 0.056, 0xd8c6e0); // Soft lavender

  // Folded mini yarn bundles / skeins on right side with kraft paper belly-bands
  const addYarnSkein = (x: number, z: number, hex: number, rotY: number) => {
    const skein = new THREE.Group();
    skein.position.set(x, innerFloorY + 0.032, z);
    skein.rotation.y = rotY;
    const yarnMat = track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9 }));
    const body = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.032, 0.11, 8, 12)),
      yarnMat
    );
    body.rotation.x = Math.PI / 2;
    skein.add(body);
    const band = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0345, 0.0345, 0.04, 14)),
      matPageCream
    );
    band.rotation.x = Math.PI / 2;
    skein.add(band);
    d3.add(skein);
  };
  addYarnSkein(0.24, 0.19, 0xf2d59b, 0.12);
  addYarnSkein(0.13, 0.14, 0xd4e8d0, -0.18);
  addYarnSkein(0.25, 0.08, 0xe8bfc5, 0.06);

  // Partially completed layered granny square in front-center
  const grannyGroup = new THREE.Group();
  grannyGroup.position.set(0.08, innerFloorY + 0.01, 0.38);
  grannyGroup.rotation.y = 0.22;

  const gOuter = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.15, 0.014, 0.15)),
    track(new THREE.MeshStandardMaterial({ color: 0xa3b18a, roughness: 0.92 }))
  );
  grannyGroup.add(gOuter);
  const gMid = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.1, 0.016, 0.1)),
    track(new THREE.MeshStandardMaterial({ color: 0xf7efe5, roughness: 0.92 }))
  );
  grannyGroup.add(gMid);
  const gCore = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.034, 0.034, 0.018, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0xb76e79, roughness: 0.92 }))
  );
  grannyGroup.add(gCore);
  d3.add(grannyGroup);

  // Trailing active yarn strand connecting the dusty-rose ball to the half-finished square
  addJumperArc(
    d3,
    [-0.1, innerFloorY + 0.038, 0.27],
    [-0.01, innerFloorY + 0.022, 0.34],
    [0.06, innerFloorY + 0.016, 0.37],
    0xb76e79
  );

  // 3× Ergonomic Crochet Hooks of varied sizes (front-right & tucked into project)
  const addCrochetHook = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    gripHex: number,
    scale = 1
  ) => {
    const hook = new THREE.Group();
    hook.position.set(x, y, z);
    hook.rotation.y = rotY;
    hook.scale.setScalar(scale);

    const grip = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.011, 0.105, 6, 10)),
      track(new THREE.MeshStandardMaterial({ color: gripHex, roughness: 0.45 }))
    );
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0, 0, 0.045);
    hook.add(grip);

    const shaft = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0042, 0.0048, 0.11, 8)),
      matBrushedMetal
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, -0.055);
    hook.add(shaft);

    const hookTip = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0065, 0.003, 6, 10, Math.PI * 1.1)),
      matGold
    );
    hookTip.position.set(0, 0.003, -0.112);
    hookTip.rotation.y = Math.PI / 2;
    hook.add(hookTip);

    d3.add(hook);
  };
  addCrochetHook(0.24, innerFloorY + 0.014, 0.38, 0.18, 0xe8bfc5, 1.0);
  addCrochetHook(0.29, innerFloorY + 0.013, 0.37, 0.08, 0x344e41, 0.92);
  addCrochetHook(0.11, innerFloorY + 0.024, 0.4, -0.68, 0xb76e79, 0.88);

  // Cute mini colorful stitch markers scattered near the crochet hooks
  const markerGeo = track(new THREE.TorusGeometry(0.013, 0.0035, 6, 12));
  [
    [0.19, 0.47, 0xff8fab],
    [0.23, 0.49, 0x80ed99],
    [0.27, 0.48, 0xffd166],
    [0.21, 0.51, 0x72efdd],
  ].forEach(([mx, mz, mHex], idx) => {
    const marker = new THREE.Mesh(
      markerGeo,
      track(new THREE.MeshStandardMaterial({ color: mHex, roughness: 0.35 }))
    );
    marker.rotation.set(Math.PI / 2, 0, idx * 0.7);
    marker.position.set(mx, innerFloorY + 0.005, mz);
    d3.add(marker);
  });

  // ==================================================================
  // DRAWER 4 (BOTTOM) — BEADS & LITTLE CREATIONS
  // ==================================================================
  const d4 = createBaseDrawerShell(3);

  // Multi-Compartment Bead Organizer Box (left half)
  const beadBoxGroup = new THREE.Group();
  beadBoxGroup.position.set(-0.15, innerFloorY + 0.004, 0.33);
  beadBoxGroup.rotation.y = 0.04;

  const matBoxPlastic = track(
    new THREE.MeshStandardMaterial({ color: 0xfefcf8, roughness: 0.32, metalness: 0.04 })
  );
  const boxFloor = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.01, 0.3)),
    matBoxPlastic
  );
  boxFloor.position.set(0, 0.005, 0);
  beadBoxGroup.add(boxFloor);

  // Outer perimeter & internal divider walls (3x2 = 6 colorful bead compartments)
  const divOuterZ = track(new THREE.BoxGeometry(0.32, 0.042, 0.011));
  [-0.145, 0, 0.145].forEach((dz) => {
    const bar = new THREE.Mesh(divOuterZ, matBoxPlastic);
    bar.position.set(0, 0.021, dz);
    beadBoxGroup.add(bar);
  });
  const divOuterX = track(new THREE.BoxGeometry(0.011, 0.042, 0.3));
  [-0.155, -0.052, 0.052, 0.155].forEach((dx) => {
    const bar = new THREE.Mesh(divOuterX, matBoxPlastic);
    bar.position.set(dx, 0.021, 0);
    beadBoxGroup.add(bar);
  });

  // Fill the 6 organizer compartments with colorful round, pearl & star-toned beads (single InstancedMesh)
  const beadPalette = [
    0xf4a9bc, // Blush pink
    0xfff8ee, // Cream pearl
    0x9fd8cb, // Mint
    0xcfb8e6, // Lavender
    0xf7cf7c, // Butter gold
    0xf08a7e, // Coral peach
  ];
  const compCenters: [number, number][] = [
    [-0.103, -0.072],
    [0.0, -0.072],
    [0.103, -0.072],
    [-0.103, 0.072],
    [0.0, 0.072],
    [0.103, 0.072],
  ];
  const beadGeo = track(new THREE.SphereGeometry(0.012, 10, 8));
  const beadMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.08 })
  );
  const beadsPerComp = 16;
  const boxBeadsInst = new THREE.InstancedMesh(beadGeo, beadMat, compCenters.length * beadsPerComp);
  const bDummy = new THREE.Object3D();
  const bCol = new THREE.Color();
  let bIdx = 0;

  compCenters.forEach(([cx, cz], cIdx) => {
    bCol.setHex(beadPalette[cIdx]);
    for (let j = 0; j < beadsPerComp; j++) {
      const colJ = j % 4;
      const rowJ = Math.floor(j / 4);
      const layer = j >= 12 ? 1 : 0;
      const ox = (colJ - 1.5) * 0.02 + ((j * 7) % 5 - 2) * 0.002;
      const oz = (rowJ - 1.5) * 0.024 + ((j * 3) % 5 - 2) * 0.002;
      bDummy.position.set(cx + ox, 0.021 + layer * 0.012, cz + oz);
      bDummy.scale.setScalar(0.88 + ((j + cIdx) % 3) * 0.14);
      bDummy.updateMatrix();
      boxBeadsInst.setMatrixAt(bIdx, bDummy.matrix);
      boxBeadsInst.setColorAt(bIdx, bCol);
      bIdx++;
    }
  });
  boxBeadsInst.instanceMatrix.needsUpdate = true;
  if (boxBeadsInst.instanceColor) boxBeadsInst.instanceColor.needsUpdate = true;
  beadBoxGroup.add(boxBeadsInst);
  d4.add(beadBoxGroup);

  // Velvet Jewelry Display Mat + Finished & In-Progress Bracelets (right half)
  const feltMatMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.28, 0.01, 0.36)),
    track(new THREE.MeshStandardMaterial({ color: 0xf3dde0, roughness: 0.92 }))
  );
  feltMatMesh.position.set(0.18, innerFloorY + 0.005, 0.32);
  d4.add(feltMatMesh);

  // Helper to construct a beaded bracelet loop with tiny metal charm
  const addBeadedBracelet = (
    x: number,
    z: number,
    radius: number,
    beadColors: number[],
    complete: boolean,
    charmHex?: number
  ) => {
    const brGroup = new THREE.Group();
    brGroup.position.set(x, innerFloorY + 0.02, z);

    const count = complete ? 16 : 10;
    const stepMax = complete ? Math.PI * 2 : Math.PI * 1.35;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * stepMax;
      const sphere = new THREE.Mesh(
        beadGeo,
        track(
          new THREE.MeshStandardMaterial({
            color: beadColors[i % beadColors.length],
            roughness: 0.24,
            metalness: beadColors[i % beadColors.length] === 0xebc36b ? 0.8 : 0.05,
          })
        )
      );
      sphere.scale.setScalar(0.98);
      sphere.position.set(Math.cos(ang) * radius, 0, Math.sin(ang) * radius);
      brGroup.add(sphere);
    }

    if (!complete) {
      // Elastic cord extending outward from incomplete bead strand
      const tailMat = track(
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, transparent: true, opacity: 0.85 })
      );
      const cordCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(stepMax) * radius, 0, Math.sin(stepMax) * radius),
        new THREE.Vector3(radius * 1.15, 0.004, -radius * 0.4),
        new THREE.Vector3(radius * 1.55, 0, 0.02),
      ]);
      brGroup.add(
        new THREE.Mesh(track(new THREE.TubeGeometry(cordCurve, 10, 0.0024, 6, false)), tailMat)
      );
    }

    if (charmHex !== undefined) {
      const charm = new THREE.Mesh(
        track(new THREE.OctahedronGeometry(0.015, 0)),
        track(
          new THREE.MeshStandardMaterial({
            color: charmHex,
            roughness: 0.2,
            metalness: 0.82,
          })
        )
      );
      charm.scale.set(1, 0.55, 1);
      charm.position.set(radius + 0.019, 0, 0);
      brGroup.add(charm);
    }

    d4.add(brGroup);
  };

  addBeadedBracelet(0.11, 0.41, 0.054, [0xe8bfc5, 0xfff8ee, 0xebc36b], true, 0xebc36b);
  addBeadedBracelet(0.24, 0.4, 0.05, [0x9fd8cb, 0xf4a9bc, 0xfff8ee], true, 0xe8bfc5);
  addBeadedBracelet(0.16, 0.25, 0.055, [0xcfb8e6, 0xfff8ee, 0xf7cf7c], false);

  // Coiled elastic bracelet string spool + small storage jars in mid-back
  const spoolGroup = new THREE.Group();
  spoolGroup.position.set(0.26, innerFloorY + 0.026, 0.14);
  const spoolCore = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.032, 0.032, 0.042, 14)),
    matPageCream
  );
  spoolGroup.add(spoolCore);
  [-0.021, 0.021].forEach((sy) => {
    const flange = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.042, 0.042, 0.005, 14)),
      matWoodWarm
    );
    flange.position.set(0, sy, 0);
    spoolGroup.add(flange);
  });
  d4.add(spoolGroup);

  // 2× Mini round storage bead jars with brass lids
  [
    [-0.18, 0.11, 0xf4a9bc],
    [-0.08, 0.1, 0x9fd8cb],
  ].forEach(([jx, jz, jHex]) => {
    const jar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.033, 0.033, 0.04, 14)),
      track(new THREE.MeshStandardMaterial({ color: jHex as number, roughness: 0.28 }))
    );
    jar.position.set(jx as number, innerFloorY + 0.02, jz as number);
    d4.add(jar);
    const lid = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 14)),
      matGold
    );
    lid.position.set(jx as number, innerFloorY + 0.043, jz as number);
    d4.add(lid);
  });

  // ------------------------------------------------------------------
  // 3. RUNTIME DRAWER SLIDING & HOVER FEEDBACK
  // ------------------------------------------------------------------
  const applyDrawerMixes = (mixes: DrawerMixes) => {
    for (let i = 0; i < 4; i++) {
      const m = Math.max(0, Math.min(1, mixes[i]));
      drawerGroups[i].position.z = closedDrawerZ + m * DRAWER_PULL_DISTANCE;
    }
  };

  const setHoveredDrawer = (id: DrawerInteractiveId | null) => {
    for (let i = 0; i < 4; i++) {
      const hot = drawerInteractiveIds[i] === id;
      drawerFrontMats[i].emissive.setHex(hot ? 0xe8bfc5 : 0x000000);
      drawerFrontMats[i].emissiveIntensity = hot ? 0.34 : 0;
    }
  };

  return {
    pedestalGroup,
    drawerGroups,
    innerFloorY,
    drawerHitboxes,
    applyDrawerMixes,
    setHoveredDrawer,
  };
}
