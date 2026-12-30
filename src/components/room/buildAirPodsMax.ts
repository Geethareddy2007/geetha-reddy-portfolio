import * as THREE from 'three';

export interface AirPodsMaxBundle {
  group: THREE.Group;
  setAdjustAmount: (amount: number, side?: -1 | 1) => void;
}

interface BuildAirPodsMaxParams {
  maxAnisotropy: number;
  track: <T extends { dispose: () => void }>(res: T) => T;
}

/**
 * Generates an authentic woven knit-mesh canopy texture + bump map matching
 * Apple AirPods Max's breathable canopy and acoustic memory-foam ear cushions.
 */
function createKnitMeshMaps(maxAnisotropy: number): {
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

  // Soft warm Starlight/Silver base tone complementing the cream/blush/cocoa room palette
  aCtx.fillStyle = '#e7e2da';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  const step = 8;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const offset = ((y / step) % 2) * (step / 2);
      const px = (x + offset) % size;

      // Subtle dark woven mesh aperture
      aCtx.fillStyle = 'rgba(130, 124, 118, 0.32)';
      aCtx.beginPath();
      aCtx.ellipse(px + 2, y + 3, 1.8, 2.6, 0, 0, Math.PI * 2);
      aCtx.fill();

      // Highlighted knit thread strand
      aCtx.fillStyle = 'rgba(255, 253, 249, 0.55)';
      aCtx.fillRect(px, y, step * 0.55, 1.6);

      bCtx.fillStyle = '#383838';
      bCtx.beginPath();
      bCtx.ellipse(px + 2, y + 3, 1.8, 2.6, 0, 0, Math.PI * 2);
      bCtx.fill();

      bCtx.fillStyle = '#d4d4d4';
      bCtx.fillRect(px, y, step * 0.55, 1.8);
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Builds an oval-cross-section rounded ear cup shell geometry matching AirPods Max's
 * iconic sculpted anodized aluminum pillow-oval silhouette.
 */
function createOvalCupShellGeometry(): THREE.ExtrudeGeometry {
  const w = 0.068; // Z half-axis (front-to-back)
  const h = 0.088; // Y half-axis (vertical over-ear oval)
  const shape = new THREE.Shape();
  const segs = 48;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    // Slight squircle-oval exponent for unmistakable AirPods Max silhouette
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    const px = Math.sign(cx) * Math.pow(Math.abs(cx), 0.86) * w;
    const py = Math.sign(cy) * Math.pow(Math.abs(cy), 0.86) * h;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.008,
    bevelSegments: 5,
    curveSegments: 24,
  });
  geo.center();
  return geo;
}

/**
 * Builds a plush oval memory-foam cushion torus matching the cup rim cleanly.
 */
function createOvalCushionGeometry(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = 36;
  const w = 0.056;
  const h = 0.075;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    pts.push(
      new THREE.Vector3(
        Math.sign(cx) * Math.pow(Math.abs(cx), 0.86) * w,
        Math.sign(cy) * Math.pow(Math.abs(cy), 0.86) * h,
        0
      )
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.TubeGeometry(curve, 48, 0.019, 14, true);
}

/**
 * Builds authentic Apple AirPods Max (Starlight / Silver finish) scaled to fit
 * directly inside Geetha's `headGroup` so they stay rigidly attached through all
 * blinking, head turns, stretching, petting, and subtle ear-cup adjustments.
 */
export function buildAirPodsMax({
  maxAnisotropy,
  track,
}: BuildAirPodsMaxParams): AirPodsMaxBundle {
  const group = new THREE.Group();
  group.name = 'geetha-airpods-max';

  const knitMaps = createKnitMeshMaps(maxAnisotropy);
  track(knitMaps.map);
  track(knitMaps.bumpMap);

  // Authentic Starlight / Silver PBR materials
  const matAluminum = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6e2db,
      metalness: 0.86,
      roughness: 0.22,
    })
  );
  const matStainlessSteel = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f0ed,
      metalness: 0.96,
      roughness: 0.12,
    })
  );
  const matHeadbandSilicone = track(
    new THREE.MeshStandardMaterial({
      color: 0xe4dfd6,
      metalness: 0.08,
      roughness: 0.48,
    })
  );
  const matKnitCanopy = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: knitMaps.map,
      bumpMap: knitMaps.bumpMap,
      bumpScale: 0.0045,
      metalness: 0.03,
      roughness: 0.84,
      side: THREE.DoubleSide,
    })
  );
  const matCushionMesh = track(
    new THREE.MeshStandardMaterial({
      color: 0xded9d0,
      map: knitMaps.map,
      bumpMap: knitMaps.bumpMap,
      bumpScale: 0.005,
      metalness: 0.02,
      roughness: 0.9,
    })
  );
  const matAcousticWell = track(
    new THREE.MeshStandardMaterial({
      color: 0x3a3738,
      roughness: 0.95,
      metalness: 0.02,
    })
  );
  const matPortDetail = track(
    new THREE.MeshStandardMaterial({
      color: 0x8b8681,
      metalness: 0.55,
      roughness: 0.38,
    })
  );

  // Shared sculpted ear-cup geometries
  const cupShellGeo = track(createOvalCupShellGeometry());
  const cushionGeo = track(createOvalCushionGeometry());
  const innerWellGeo = track(new THREE.CylinderGeometry(0.056, 0.056, 0.012, 24));
  const collarGeo = track(new THREE.CylinderGeometry(0.013, 0.015, 0.022, 16));
  const ferruleGeo = track(new THREE.CapsuleGeometry(0.0115, 0.026, 6, 12));

  // Build twin silicone headband arch rails with breathable knit-mesh canopy stretched cleanly between them
  // Positioned carefully to hug smoothly just over hairCrown (crest ~ y=0.214, z=0.018)
  const makeArchCurve = (zOffset: number) =>
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.162, 0.13, 0.008 + zOffset),
      new THREE.Vector3(-0.128, 0.186, 0.014 + zOffset),
      new THREE.Vector3(-0.068, 0.214, 0.018 + zOffset),
      new THREE.Vector3(0, 0.222, 0.019 + zOffset),
      new THREE.Vector3(0.068, 0.214, 0.018 + zOffset),
      new THREE.Vector3(0.128, 0.186, 0.014 + zOffset),
      new THREE.Vector3(0.162, 0.13, 0.008 + zOffset),
    ]);

  const frontArchCurve = makeArchCurve(-0.022);
  const backArchCurve = makeArchCurve(0.022);

  const frontArchMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(frontArchCurve, 36, 0.011, 12, false)),
    matHeadbandSilicone
  );
  frontArchMesh.castShadow = true;
  group.add(frontArchMesh);

  const backArchMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(backArchCurve, 36, 0.011, 12, false)),
    matHeadbandSilicone
  );
  backArchMesh.castShadow = true;
  group.add(backArchMesh);

  // Breathable knit-mesh canopy ribbon smoothly lofted between the front and back arch rails
  const uSegs = 36;
  const vSegs = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pF = new THREE.Vector3();
  const pB = new THREE.Vector3();
  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    frontArchCurve.getPointAt(u, pF);
    backArchCurve.getPointAt(u, pB);
    // Slight inward hammock sag at mid-arch matching AirPods Max tensioned canopy
    const sag = Math.sin(u * Math.PI) * 0.006;
    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      const x = THREE.MathUtils.lerp(pF.x, pB.x, v);
      const y = THREE.MathUtils.lerp(pF.y, pB.y, v) - sag * Math.sin(v * Math.PI);
      const z = THREE.MathUtils.lerp(pF.z, pB.z, v);
      positions.push(x, y, z);
      uvs.push(u * 2.5, v);
    }
  }
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * (vSegs + 1) + j;
      const b = a + 1;
      const c = a + (vSegs + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const canopyGeo = track(new THREE.BufferGeometry());
  canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  canopyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  canopyGeo.setIndex(indices);
  canopyGeo.computeVertexNormals();
  const canopyMesh = new THREE.Mesh(canopyGeo, matKnitCanopy);
  canopyMesh.castShadow = true;
  group.add(canopyMesh);

  // Left & Right telescoping stainless-steel yoke arms + end ferrules + articulated ear-cup pivots
  const cupPivots: THREE.Group[] = [];
  [-1, 1].forEach((side) => {
    // Sleek matte-silver yoke bridge block where twin arch tubes converge into the steel rod
    const bridgeCap = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.022, 0.026, 0.06)),
      matHeadbandSilicone
    );
    bridgeCap.position.set(side * 0.162, 0.128, 0.008);
    bridgeCap.rotation.z = side * -0.22;
    group.add(bridgeCap);

    // Mirror-polished single telescoping stainless-steel arm sweeping cleanly into top cup pivot
    const rodCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.162, 0.128, 0.008),
      new THREE.Vector3(side * 0.17, 0.098, 0.008),
      new THREE.Vector3(side * 0.172, 0.074, 0.008),
    ]);
    const rodMesh = new THREE.Mesh(
      track(new THREE.TubeGeometry(rodCurve, 14, 0.0068, 12, false)),
      matStainlessSteel
    );
    rodMesh.castShadow = true;
    group.add(rodMesh);

    const rodFerrule = new THREE.Mesh(ferruleGeo, matAluminum);
    rodFerrule.position.set(side * 0.166, 0.116, 0.008);
    rodFerrule.rotation.z = side * -0.22;
    group.add(rodFerrule);

    // Ear cup pivot centered over each ear (head X half-width = 0.157, earStud at ±0.158, y=-0.022, z=0.008)
    const cupPivot = new THREE.Group();
    cupPivot.position.set(side * 0.178, -0.012, 0.008);
    cupPivot.rotation.z = side * 0.07; // hugs skull taper naturally without clipping or floating

    // Stainless-steel hinge collar entering the top of the anodized ear cup
    const hingeCollar = new THREE.Mesh(collarGeo, matStainlessSteel);
    hingeCollar.position.set(0, 0.088, 0);
    cupPivot.add(hingeCollar);

    // Iconic anodized aluminum over-ear cup shell (rotate Y=90deg so oval faces outward ±X)
    const cupShell = new THREE.Mesh(cupShellGeo, matAluminum);
    cupShell.rotation.y = Math.PI / 2;
    cupShell.position.set(side * 0.009, 0, 0);
    cupShell.castShadow = true;
    cupPivot.add(cupShell);

    // Soft bevel highlight trim cap on outer face of cup for authentic light reflection
    const outerFacePlate = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.056, 0.058, 0.006, 28)),
      matAluminum
    );
    outerFacePlate.rotation.z = Math.PI / 2;
    outerFacePlate.scale.set(1.0, 1.0, 0.8);
    outerFacePlate.position.set(side * 0.032, 0, 0);
    cupPivot.add(outerFacePlate);

    // Plush oval memory-foam ear cushion sitting snugly around the ear against the head
    const cushion = new THREE.Mesh(cushionGeo, matCushionMesh);
    cushion.rotation.y = Math.PI / 2;
    cushion.position.set(side * -0.016, 0, 0);
    cushion.castShadow = true;
    cupPivot.add(cushion);

    // Dark recessed inner acoustic mesh well
    const innerWell = new THREE.Mesh(innerWellGeo, matAcousticWell);
    innerWell.rotation.z = Math.PI / 2;
    innerWell.scale.set(1.26, 1.0, 0.92);
    innerWell.position.set(side * -0.011, 0, 0);
    cupPivot.add(innerWell);

    // Subtle bottom acoustic mic/charging port detail
    const portPill = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.009, 0.004, 0.016)),
      matPortDetail
    );
    portPill.position.set(side * 0.012, -0.094, 0.006);
    cupPivot.add(portPill);

    // Authentic right ear-cup (+X, Geetha faces -Z) hardware: Digital Crown + Noise Control button
    if (side === 1) {
      const crownStem = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0085, 0.0085, 0.013, 18)),
        matStainlessSteel
      );
      crownStem.position.set(0.012, 0.094, -0.022);
      crownStem.rotation.x = -0.35;
      cupPivot.add(crownStem);

      const crownCap = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0115, 0.0115, 0.007, 20)),
        matAluminum
      );
      crownCap.position.set(0.012, 0.099, -0.024);
      crownCap.rotation.x = -0.35;
      cupPivot.add(crownCap);

      // Flush elongated Noise Control button next to Digital Crown
      const noiseBtn = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.0038, 0.016, 4, 8)),
        matStainlessSteel
      );
      noiseBtn.position.set(0.012, 0.095, 0.018);
      noiseBtn.rotation.x = Math.PI / 2 - 0.16;
      cupPivot.add(noiseBtn);
    }

    group.add(cupPivot);
    cupPivots.push(cupPivot);
  });

  const leftCupPivot = cupPivots[0];
  const rightCupPivot = cupPivots[1];
  const cupBases = [
    {
      x: leftCupPivot.position.x,
      y: leftCupPivot.position.y,
      rotZ: leftCupPivot.rotation.z,
      rotX: leftCupPivot.rotation.x,
    },
    {
      x: rightCupPivot.position.x,
      y: rightCupPivot.position.y,
      rotZ: rightCupPivot.rotation.z,
      rotX: rightCupPivot.rotation.x,
    },
  ];

  const setAdjustAmount = (amount: number, side: -1 | 1 = 1) => {
    const a = Math.max(0, Math.min(1, amount));
    const activeIdx = side > 0 ? 1 : 0;
    const inactiveIdx = side > 0 ? 0 : 1;

    // Keep the inactive ear cup securely seated at its exact base placement
    const inactiveCup = cupPivots[inactiveIdx];
    const inactiveBase = cupBases[inactiveIdx];
    inactiveCup.position.x = inactiveBase.x;
    inactiveCup.position.y = inactiveBase.y;
    inactiveCup.rotation.z = inactiveBase.rotZ;
    inactiveCup.rotation.x = inactiveBase.rotX;

    // Gentle comfort micro-shift simulating Geetha settling the active ear cup seal
    const activeCup = cupPivots[activeIdx];
    const activeBase = cupBases[activeIdx];
    activeCup.position.x = activeBase.x - side * a * 0.003;
    activeCup.position.y = activeBase.y + a * 0.004;
    activeCup.rotation.z = activeBase.rotZ - side * a * 0.038;
    activeCup.rotation.x = activeBase.rotX + a * 0.02;
  };

  return { group, setAdjustAmount };
}
