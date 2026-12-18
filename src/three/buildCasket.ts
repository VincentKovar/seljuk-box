import * as THREE from 'three';
import type { MetalFinish } from '../types/puzzle';
import {
  FINISH_PALETTES,
  createBossCapTexture,
  createCasketSideTextures,
  createContactShadowTexture,
  createDialRingTexture,
  createInteriorTileTexture,
  createPedestalTexture,
  createSeljukLidTextures,
} from './textures';

export interface RingMeshRef {
  dialIndex: number;
  ringType: 'outer' | 'inner';
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  bevelMat: THREE.MeshPhysicalMaterial;
  faceMat: THREE.MeshStandardMaterial;
}

export interface DialPodRef {
  dialIndex: number;
  bezelMat: THREE.MeshPhysicalMaterial;
  pointerMat: THREE.MeshPhysicalMaterial;
  outer: RingMeshRef;
  inner: RingMeshRef;
}

export interface CasketRig {
  root: THREE.Group;
  lidHingePivot: THREE.Group;
  lidGroup: THREE.Group;
  centerGem: THREE.Mesh;
  centerGemMat: THREE.MeshPhysicalMaterial;
  centerGemLight: THREE.PointLight;
  centerGemHaloMat: THREE.MeshBasicMaterial;
  bolts: THREE.Mesh[];
  gears: THREE.Mesh[];
  portalCoreMat: THREE.MeshStandardMaterial;
  portalRingGroup: THREE.Group;
  portalLight: THREE.PointLight;
  dials: DialPodRef[];
  hitTargets: THREE.Mesh[];
  applyFinish: (finish: MetalFinish) => void;
  dispose: () => void;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function createGearGeometry(teeth: number, outerR: number, innerR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.72;
    if (i === 0) shape.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else shape.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    shape.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR * 0.38, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012,
  });
  geo.center();
  return geo;
}

function createPointerGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(-0.085, 0.165);
  shape.lineTo(0.085, 0.165);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.01,
    bevelThickness: 0.01,
  });
  geo.center();
  return geo;
}

/** Normalize UV coordinates of an extruded rounded rect face to [0..1] */
function normalizeTopUVs(geo: THREE.BufferGeometry, width: number, height: number) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, x / width + 0.5, y / height + 0.5);
  }
  uv.needsUpdate = true;
}

export function buildSeljukCasket(
  initialFinish: MetalFinish,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): CasketRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  let pal = FINISH_PALETTES[initialFinish];

  // Shared PBR Materials (dynamically updated on finish change)
  const bodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: pal.bodyColor,
      metalness: pal.metalnessBase,
      roughness: pal.roughnessBase + 0.06,
      clearcoat: 0.25,
      clearcoatRoughness: 0.35,
    }),
  );

  let sideTex = createCasketSideTextures(initialFinish, maxAnisotropy);
  const sidePanelMat = track(
    new THREE.MeshStandardMaterial({
      map: sideTex.map,
      bumpMap: sideTex.bumpMap,
      bumpScale: 0.025,
      roughnessMap: sideTex.roughnessMap,
      roughness: 0.55,
      metalness: 0.88,
    }),
  );

  let lidTex = createSeljukLidTextures(initialFinish, maxAnisotropy);
  const lidFaceMat = track(
    new THREE.MeshPhysicalMaterial({
      map: lidTex.map,
      bumpMap: lidTex.bumpMap,
      bumpScale: 0.028,
      roughnessMap: lidTex.roughnessMap,
      roughness: 0.45,
      metalness: 0.9,
      clearcoat: 0.2,
      clearcoatRoughness: 0.32,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const trimMat = track(
    new THREE.MeshPhysicalMaterial({
      color: pal.trimColor,
      metalness: 0.94,
      roughness: 0.22,
    }),
  );

  const rivetMat = track(
    new THREE.MeshPhysicalMaterial({
      color: pal.rivetColor,
      metalness: 0.95,
      roughness: 0.2,
    }),
  );

  const goldAccentMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6be68,
      metalness: 0.96,
      roughness: 0.18,
    }),
  );

  const darkCavityMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x160f09,
      metalness: 0.35,
      roughness: 0.82,
    }),
  );

  // ---------- 1. MUSEUM DISPLAY PLINTH & CONTACT SHADOW ----------
  const shadowTex = track(createContactShadowTexture());
  const shadowPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(8.6, 8.6)),
    track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    ),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.005;
  root.add(shadowPlane);

  const plinthTex = track(createPedestalTexture(maxAnisotropy));
  const plinthMat = track(
    new THREE.MeshStandardMaterial({
      map: plinthTex,
      roughness: 0.72,
      metalness: 0.1,
    }),
  );
  const plinthGeo = track(new THREE.CylinderGeometry(4.35, 4.65, 0.24, 64));
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = -0.12;
  plinth.receiveShadow = !isSoftwareGl;
  root.add(plinth);

  const plinthTrim = new THREE.Mesh(
    track(new THREE.TorusGeometry(4.34, 0.032, 12, 64)),
    goldAccentMat,
  );
  plinthTrim.rotation.x = Math.PI / 2;
  plinthTrim.position.y = 0;
  root.add(plinthTrim);

  // ---------- 2. CASKET LOWER BODY ----------
  const BOX_W = 4.4;
  const BOX_D = 4.4;
  const BOX_H = 1.48;
  const BASE_Y = 0.24; // sits cleanly on 4 turned corner feet

  const casketBody = new THREE.Group();
  root.add(casketBody);

  // 4 Turned Corner Bun Feet (LatheGeometry grounded at y = 0)
  const footPoints = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.29, 0.06),
    new THREE.Vector2(0.28, 0.14),
    new THREE.Vector2(0.19, 0.22),
    new THREE.Vector2(0.25, 0.26),
    new THREE.Vector2(0.01, 0.26),
  ];
  const footGeo = track(new THREE.LatheGeometry(footPoints, 24));
  const footPositions: [number, number][] = [
    [-1.78, -1.78],
    [1.78, -1.78],
    [-1.78, 1.78],
    [1.78, 1.78],
  ];
  footPositions.forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(footGeo, bodyMat);
    foot.position.set(fx, 0, fz);
    foot.castShadow = !isSoftwareGl;
    foot.receiveShadow = !isSoftwareGl;
    casketBody.add(foot);
  });

  // Lower stepped molding collar
  const skirtShape = createRoundedRectShape(BOX_W + 0.18, BOX_D + 0.18, 0.34);
  const skirtGeo = track(
    new THREE.ExtrudeGeometry(skirtShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    }),
  );
  skirtGeo.rotateX(Math.PI / 2);
  const skirt = new THREE.Mesh(skirtGeo, bodyMat);
  skirt.position.y = BASE_Y + 0.18;
  skirt.castShadow = !isSoftwareGl;
  skirt.receiveShadow = !isSoftwareGl;
  casketBody.add(skirt);

  // Main chassis floor
  const floorMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(BOX_W - 0.12, 0.28, BOX_D - 0.12)),
    darkCavityMat,
  );
  floorMesh.position.y = BASE_Y + 0.16;
  floorMesh.receiveShadow = !isSoftwareGl;
  casketBody.add(floorMesh);

  // 4 Perimeter Hollow Walls (forming recessed interior chamber)
  const wallThick = 0.28;
  const wallH = BOX_H - 0.18;
  const wallY = BASE_Y + 0.16 + wallH / 2;

  const frontBackGeo = track(new THREE.BoxGeometry(BOX_W, wallH, wallThick));
  const leftRightGeo = track(new THREE.BoxGeometry(wallThick, wallH, BOX_D - wallThick * 2));

  const frontWall = new THREE.Mesh(frontBackGeo, bodyMat);
  frontWall.position.set(0, wallY, BOX_D / 2 - wallThick / 2);
  const backWall = new THREE.Mesh(frontBackGeo, bodyMat);
  backWall.position.set(0, wallY, -BOX_D / 2 + wallThick / 2);
  const leftWall = new THREE.Mesh(leftRightGeo, bodyMat);
  leftWall.position.set(-BOX_W / 2 + wallThick / 2, wallY, 0);
  const rightWall = new THREE.Mesh(leftRightGeo, bodyMat);
  rightWall.position.set(BOX_W / 2 - wallThick / 2, wallY, 0);
  [frontWall, backWall, leftWall, rightWall].forEach((w) => {
    w.castShadow = !isSoftwareGl;
    w.receiveShadow = !isSoftwareGl;
    casketBody.add(w);
  });

  // Engraved metallic side relief plaques on all 4 sides
  const sidePanelGeo = track(new THREE.PlaneGeometry(BOX_W - 0.52, wallH - 0.16));
  const sidePlacements: Array<{ pos: [number, number, number]; rotY: number }> = [
    { pos: [0, wallY, BOX_D / 2 + 0.012], rotY: 0 },
    { pos: [0, wallY, -BOX_D / 2 - 0.012], rotY: Math.PI },
    { pos: [-BOX_W / 2 - 0.012, wallY, 0], rotY: -Math.PI / 2 },
    { pos: [BOX_W / 2 + 0.012, wallY, 0], rotY: Math.PI / 2 },
  ];
  sidePlacements.forEach(({ pos, rotY }) => {
    const panel = new THREE.Mesh(sidePanelGeo, sidePanelMat);
    panel.position.set(pos[0], pos[1], pos[2]);
    panel.rotation.y = rotY;
    casketBody.add(panel);
  });

  // Upper bronze lip trim frame around cavity
  const lipY = BASE_Y + BOX_H - 0.02;
  const lipBarFB = track(new THREE.BoxGeometry(BOX_W + 0.06, 0.08, 0.12));
  const lipBarLR = track(new THREE.BoxGeometry(0.12, 0.08, BOX_D + 0.06));
  const lipConfigs: Array<[THREE.BufferGeometry, number, number]> = [
    [lipBarFB, 0, BOX_D / 2],
    [lipBarFB, 0, -BOX_D / 2],
    [lipBarLR, -BOX_W / 2, 0],
    [lipBarLR, BOX_W / 2, 0],
  ];
  lipConfigs.forEach(([g, x, z]) => {
    const bar = new THREE.Mesh(g, trimMat);
    bar.position.set(x, lipY, z);
    casketBody.add(bar);
  });

  // Ornate Corner Brass Strap Brackets
  const strapGeo = track(new THREE.BoxGeometry(0.28, BOX_H - 0.04, 0.28));
  [
    [-BOX_W / 2, -BOX_D / 2],
    [BOX_W / 2, -BOX_D / 2],
    [-BOX_W / 2, BOX_D / 2],
    [BOX_W / 2, BOX_D / 2],
  ].forEach(([cx, cz]) => {
    const strap = new THREE.Mesh(strapGeo, trimMat);
    strap.position.set(cx * 0.99, wallY + 0.02, cz * 0.99);
    casketBody.add(strap);
  });

  // Front Brass Latch Escutcheon
  const haspPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.56, 0.62, 0.07)),
    goldAccentMat,
  );
  haspPlate.position.set(0, wallY + 0.18, BOX_D / 2 + 0.036);
  casketBody.add(haspPlate);
  const keyholeRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.12, 0.024, 10, 24)),
    trimMat,
  );
  keyholeRing.position.set(0, wallY + 0.16, BOX_D / 2 + 0.08);
  casketBody.add(keyholeRing);

  // Side Bail Drop Handles
  const handleGeo = track(new THREE.TorusGeometry(0.28, 0.038, 12, 24, Math.PI));
  [-1, 1].forEach((side) => {
    const mount = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.16, 0.19, 0.08, 24)),
      goldAccentMat,
    );
    mount.rotation.z = Math.PI / 2;
    mount.position.set(side * (BOX_W / 2 + 0.02), wallY + 0.08, 0);
    casketBody.add(mount);

    const bail = new THREE.Mesh(handleGeo, trimMat);
    bail.rotation.set(0, side * (Math.PI / 2), Math.PI);
    bail.position.set(side * (BOX_W / 2 + 0.09), wallY + 0.06, 0);
    casketBody.add(bail);
  });

  // Rear Barrel Hinges
  [-1.2, 1.2].forEach((hx) => {
    const hinge = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.085, 0.085, 0.56, 18)),
      goldAccentMat,
    );
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(hx, lipY + 0.08, -BOX_D / 2 - 0.04);
    casketBody.add(hinge);
  });

  // ---------- 3. INTERIOR CHAMBER (Revealed on Unlock) ----------
  const interiorTileTex = track(createInteriorTileTexture(maxAnisotropy));
  const interiorFloor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(BOX_W - 0.54, BOX_D - 0.54)),
    track(
      new THREE.MeshStandardMaterial({
        map: interiorTileTex,
        roughness: 0.32,
        metalness: 0.35,
      }),
    ),
  );
  interiorFloor.rotation.x = -Math.PI / 2;
  interiorFloor.position.y = BASE_Y + 0.33;
  casketBody.add(interiorFloor);

  // Glowing Astrolabe Portal Core & Rotating Rings
  const portalCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a0,
      emissive: 0xd98a2b,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.65,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const portalCore = new THREE.Mesh(
    track(new THREE.CircleGeometry(1.02, 48)),
    portalCoreMat,
  );
  portalCore.rotation.x = -Math.PI / 2;
  portalCore.position.y = BASE_Y + 0.36;
  casketBody.add(portalCore);

  const portalRingGroup = new THREE.Group();
  portalRingGroup.position.y = BASE_Y + 0.42;
  casketBody.add(portalRingGroup);

  const pRing1 = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.95, 0.025, 10, 48)),
    goldAccentMat,
  );
  pRing1.rotation.x = Math.PI / 2;
  portalRingGroup.add(pRing1);

  const pRing2 = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.68, 0.018, 10, 8)),
    trimMat,
  );
  pRing2.rotation.x = Math.PI / 2;
  portalRingGroup.add(pRing2);

  // Interior Warm Portal Point Light (softly rises on unlock)
  const portalLight = new THREE.PointLight(0xffcb66, 0.2, 8, 1.5);
  portalLight.position.set(0, BASE_Y + 1.15, 0);
  casketBody.add(portalLight);

  // 4 Internal Clockwork Brass Gears (spin when rings turn!)
  const gears: THREE.Mesh[] = [];
  const gearConfigs: Array<[number, number, number, number, number]> = [
    [-1.12, -1.12, 14, 0.44, 0.34],
    [1.12, -1.12, 12, 0.4, 0.3],
    [-1.12, 1.12, 12, 0.4, 0.3],
    [1.12, 1.12, 16, 0.46, 0.36],
  ];
  gearConfigs.forEach(([gx, gz, teeth, oR, iR]) => {
    const gGeo = track(createGearGeometry(teeth, oR, iR, 0.09));
    gGeo.rotateX(Math.PI / 2);
    const gear = new THREE.Mesh(gGeo, goldAccentMat);
    gear.position.set(gx, BASE_Y + 0.56, gz);
    casketBody.add(gear);
    gears.push(gear);
  });

  // 4 Spring-Loaded Retracting Brass Locking Bolts
  const bolts: THREE.Mesh[] = [];
  const boltGeo = track(new THREE.BoxGeometry(0.24, 0.14, 0.62));
  const boltSpecs: Array<{ x: number; z: number; rotY: number }> = [
    { x: -1.1, z: BOX_D / 2 - 0.58, rotY: 0 },
    { x: 1.1, z: BOX_D / 2 - 0.58, rotY: 0 },
    { x: -1.1, z: -BOX_D / 2 + 0.58, rotY: 0 },
    { x: 1.1, z: -BOX_D / 2 + 0.58, rotY: 0 },
  ];
  boltSpecs.forEach((b) => {
    const bolt = new THREE.Mesh(boltGeo, goldAccentMat);
    bolt.position.set(b.x, BASE_Y + 1.04, b.z);
    bolt.rotation.y = b.rotY;
    casketBody.add(bolt);
    bolts.push(bolt);
  });

  // ---------- 4. HINGED INLAID BRASS LID (pivots cleanly on rear barrel hinges) ----------
  const HINGE_Y = lipY + 0.08;
  const HINGE_Z = -BOX_D / 2 - 0.04;

  const lidHingePivot = new THREE.Group();
  lidHingePivot.position.set(0, HINGE_Y, HINGE_Z);
  root.add(lidHingePivot);

  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, BASE_Y + BOX_H + 0.02 - HINGE_Y, -HINGE_Z);
  lidHingePivot.add(lidGroup);

  const LID_W = BOX_W + 0.14;
  const LID_D = BOX_D + 0.14;
  const LID_THICK = 0.22;

  const lidShape = createRoundedRectShape(LID_W, LID_D, 0.3);
  const lidGeo = track(
    new THREE.ExtrudeGeometry(lidShape, {
      depth: LID_THICK,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.055,
      bevelThickness: 0.045,
    }),
  );
  lidGeo.rotateX(-Math.PI / 2);
  const lidBaseMesh = new THREE.Mesh(lidGeo, bodyMat);
  lidBaseMesh.castShadow = !isSoftwareGl;
  lidBaseMesh.receiveShadow = !isSoftwareGl;
  lidGroup.add(lidBaseMesh);

  // Rear lid hinge knuckles & brass strap leaves so the top visibly grips the barrel hinge pins
  const hingeStrapGeo = track(new THREE.BoxGeometry(0.42, 0.045, 0.28));
  const lidKnuckleGeo = track(new THREE.CylinderGeometry(0.098, 0.098, 0.2, 18));
  [-1.2, 1.2].forEach((hx) => {
    const strap = new THREE.Mesh(hingeStrapGeo, goldAccentMat);
    strap.position.set(hx, 0.05, HINGE_Z - 0.02 + 0.16);
    lidGroup.add(strap);

    [-0.22, 0.22].forEach((offset) => {
      const knuckle = new THREE.Mesh(lidKnuckleGeo, trimMat);
      knuckle.rotation.z = Math.PI / 2;
      knuckle.position.set(hx + offset, 0.04, HINGE_Z);
      lidGroup.add(knuckle);
    });
  });

  // Engraved Lid Top Face Plate
  const lidTopPlaneGeo = track(new THREE.ShapeGeometry(createRoundedRectShape(LID_W - 0.08, LID_D - 0.08, 0.26)));
  normalizeTopUVs(lidTopPlaneGeo, LID_W - 0.08, LID_D - 0.08);
  const lidTopPlate = new THREE.Mesh(lidTopPlaneGeo, lidFaceMat);
  lidTopPlate.rotation.x = -Math.PI / 2;
  lidTopPlate.position.y = LID_THICK + 0.048;
  lidTopPlate.receiveShadow = !isSoftwareGl;
  lidGroup.add(lidTopPlate);

  // Raised Central Astrolabe Rosette Bezel & Clickable Blue Gem Release Button
  const centerRosette = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.28, 0.38, 0.1, 8)),
    goldAccentMat,
  );
  centerRosette.position.set(0, LID_THICK + 0.09, 0);
  centerRosette.rotation.y = Math.PI / 8;
  lidGroup.add(centerRosette);

  const gemCollar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.185, 0.028, 12, 32)),
    trimMat,
  );
  gemCollar.rotation.x = Math.PI / 2;
  gemCollar.position.set(0, LID_THICK + 0.145, 0);
  lidGroup.add(gemCollar);

  const centerGemMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e6ea8,
      emissive: 0x1da1ff,
      emissiveIntensity: 0.08,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  const centerGem = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.175, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2)),
    centerGemMat,
  );
  centerGem.position.set(0, LID_THICK + 0.14, 0);
  lidGroup.add(centerGem);

  const centerGemHaloMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x56cbff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const gemHalo = new THREE.Mesh(
    track(new THREE.RingGeometry(0.19, 0.34, 36)),
    centerGemHaloMat,
  );
  gemHalo.rotation.x = -Math.PI / 2;
  gemHalo.position.set(0, LID_THICK + 0.15, 0);
  lidGroup.add(gemHalo);

  const centerGemLight = new THREE.PointLight(0x3cbdff, 0, 3.6, 1.8);
  centerGemLight.position.set(0, LID_THICK + 0.42, 0);
  lidGroup.add(centerGemLight);

  // Instanced Perimeter Brass Dome Rivets on Lid Edge
  const rivetPositions: Array<[number, number]> = [];
  const halfR = LID_W / 2 - 0.16;
  for (let i = -3; i <= 3; i++) {
    const t = i * (halfR / 3.5);
    rivetPositions.push([t, -halfR], [t, halfR]);
    if (i !== -3 && i !== 3) {
      rivetPositions.push([-halfR, t], [halfR, t]);
    }
  }
  const rivetGeo = track(new THREE.SphereGeometry(0.042, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2));
  const rivetMesh = new THREE.InstancedMesh(rivetGeo, rivetMat, rivetPositions.length);
  const dummy = new THREE.Object3D();
  rivetPositions.forEach(([rx, rz], idx) => {
    dummy.position.set(rx, LID_THICK + 0.048, rz);
    dummy.scale.set(1, 0.85, 1);
    dummy.updateMatrix();
    rivetMesh.setMatrixAt(idx, dummy.matrix);
  });
  rivetMesh.instanceMatrix.needsUpdate = true;
  rivetMesh.computeBoundingSphere();
  lidGroup.add(rivetMesh);

  // 4 Prominent Turned Corner Bosses
  const bossGeo = track(new THREE.CylinderGeometry(0.11, 0.15, 0.1, 20));
  [
    [-1.92, -1.92],
    [1.92, -1.92],
    [-1.92, 1.92],
    [1.92, 1.92],
  ].forEach(([bx, bz]) => {
    const boss = new THREE.Mesh(bossGeo, goldAccentMat);
    boss.position.set(bx, LID_THICK + 0.09, bz);
    lidGroup.add(boss);
  });

  // ---------- 5. FOUR CONCENTRIC DOUBLE-RING ABJAD DIAL PODS ----------
  const dialOffsets: Array<[number, number]> = [
    [-0.96, -0.96], // Dial I: Top-Left
    [0.96, -0.96],  // Dial II: Top-Right
    [-0.96, 0.96],  // Dial III: Bottom-Left
    [0.96, 0.96],   // Dial IV: Bottom-Right
  ];

  const outerRingTex = createDialRingTexture(initialFinish, 'outer', maxAnisotropy);
  const innerRingTex = createDialRingTexture(initialFinish, 'inner', maxAnisotropy);

  const outerFaceGeo = track(new THREE.RingGeometry(0.49, 0.82, 48));
  const outerBodyGeo = track(new THREE.CylinderGeometry(0.835, 0.85, 0.08, 48));
  const innerFaceGeo = track(new THREE.RingGeometry(0.21, 0.48, 48));
  const innerBodyGeo = track(new THREE.CylinderGeometry(0.49, 0.5, 0.125, 48));
  const notchGeo = track(new THREE.BoxGeometry(0.036, 0.075, 0.045));
  const pointerGeo = track(createPointerGeometry());
  const bossCapGeo = track(new THREE.CircleGeometry(0.2, 32));
  const bossRimGeo = track(new THREE.TorusGeometry(0.205, 0.022, 10, 32));

  const dials: DialPodRef[] = [];
  const hitTargets: THREE.Mesh[] = [];

  // Invisible enlarged hit sphere over the center blue gem for reliable desktop & mobile tap targeting
  const gemHitMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 24)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  gemHitMesh.position.set(0, LID_THICK + 0.2, 0);
  gemHitMesh.userData = { isCenterGem: true };
  lidGroup.add(gemHitMesh);
  hitTargets.push(gemHitMesh);

  dialOffsets.forEach(([dx, dz], dIdx) => {
    const podGroup = new THREE.Group();
    podGroup.position.set(dx, LID_THICK + 0.052, dz);
    lidGroup.add(podGroup);

    // Outer recessed bezel collar
    const bezelMat = track(
      new THREE.MeshPhysicalMaterial({
        color: pal.trimColor,
        metalness: 0.94,
        roughness: 0.24,
        emissive: 0xd49b38,
        emissiveIntensity: 0,
      }),
    );
    const bezel = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.855, 0.034, 14, 48)),
      bezelMat,
    );
    bezel.rotation.x = Math.PI / 2;
    bezel.position.y = 0.028;
    podGroup.add(bezel);

    // Fixed 12 o'clock brass index pointer needle (points toward -Z on dial)
    const pointerMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf4cf76,
        metalness: 0.95,
        roughness: 0.16,
        emissive: 0xe6a62e,
        emissiveIntensity: 0.15,
      }),
    );
    const pointer = new THREE.Mesh(pointerGeo, pointerMat);
    pointer.rotation.x = -Math.PI / 2;
    pointer.rotation.z = Math.PI; // tip pointing inward (+Z towards dial center)
    pointer.position.set(0, 0.145, -0.855);
    podGroup.add(pointer);

    // --- Outer Rotating Ring ---
    const outerGroup = new THREE.Group();
    podGroup.add(outerGroup);

    const outerBevelMat = track(
      new THREE.MeshPhysicalMaterial({
        color: pal.outerRingColor,
        metalness: 0.9,
        roughness: 0.3,
        emissive: 0xd99e32,
        emissiveIntensity: 0,
      }),
    );
    const outerCyl = new THREE.Mesh(outerBodyGeo, outerBevelMat);
    outerCyl.position.y = 0.04;
    outerCyl.castShadow = !isSoftwareGl;
    outerCyl.receiveShadow = !isSoftwareGl;
    outerGroup.add(outerCyl);

    const outerFaceMat = track(
      new THREE.MeshStandardMaterial({
        map: outerRingTex,
        roughness: 0.34,
        metalness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const outerFace = new THREE.Mesh(outerFaceGeo, outerFaceMat);
    outerFace.rotation.x = -Math.PI / 2;
    outerFace.position.y = 0.082;
    // Rotate UVs of RingGeometry so index 0 (Alif at 12 o'clock) maps cleanly to -Z
    outerGroup.add(outerFace);

    // 16 Knurled Perimeter Grip Notches on Outer Ring
    const notches = new THREE.InstancedMesh(notchGeo, rivetMat, 16);
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI * 2) / 16;
      dummy.position.set(Math.sin(angle) * 0.835, 0.04, -Math.cos(angle) * 0.835);
      dummy.rotation.set(0, -angle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      notches.setMatrixAt(i, dummy.matrix);
    }
    notches.instanceMatrix.needsUpdate = true;
    notches.computeBoundingSphere();
    outerGroup.add(notches);

    // Dedicated Invisible Raycast Hit Ring (Outer)
    const outerHitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const outerHit = new THREE.Mesh(
      track(new THREE.RingGeometry(0.495, 0.86, 32)),
      outerHitMat,
    );
    outerHit.rotation.x = -Math.PI / 2;
    outerHit.position.y = 0.095;
    outerHit.userData = { dialIndex: dIdx, ringType: 'outer' };
    outerGroup.add(outerHit);
    hitTargets.push(outerHit);

    // --- Inner Rotating Ring ---
    const innerGroup = new THREE.Group();
    podGroup.add(innerGroup);

    const innerBevelMat = track(
      new THREE.MeshPhysicalMaterial({
        color: pal.innerRingColor,
        metalness: 0.92,
        roughness: 0.25,
        emissive: 0xe6af3c,
        emissiveIntensity: 0,
      }),
    );
    const innerCyl = new THREE.Mesh(innerBodyGeo, innerBevelMat);
    innerCyl.position.y = 0.062;
    innerCyl.castShadow = !isSoftwareGl;
    innerCyl.receiveShadow = !isSoftwareGl;
    innerGroup.add(innerCyl);

    const innerFaceMat = track(
      new THREE.MeshStandardMaterial({
        map: innerRingTex,
        roughness: 0.28,
        metalness: 0.88,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
    const innerFace = new THREE.Mesh(innerFaceGeo, innerFaceMat);
    innerFace.rotation.x = -Math.PI / 2;
    innerFace.position.y = 0.127;
    innerGroup.add(innerFace);

    // Small raised inner divider collar
    const innerCollar = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.485, 0.014, 10, 48)),
      goldAccentMat,
    );
    innerCollar.rotation.x = Math.PI / 2;
    innerCollar.position.y = 0.126;
    innerGroup.add(innerCollar);

    // Dedicated Invisible Raycast Hit Ring (Inner)
    const innerHitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const innerHit = new THREE.Mesh(
      track(new THREE.RingGeometry(0.18, 0.495, 32)),
      innerHitMat,
    );
    innerHit.rotation.x = -Math.PI / 2;
    innerHit.position.y = 0.145;
    innerHit.userData = { dialIndex: dIdx, ringType: 'inner' };
    innerGroup.add(innerHit);
    hitTargets.push(innerHit);

    // Fixed Center Astrolabe Boss Pin with Arabic Dial Numeral
    const bossStem = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.19, 0.22, 0.175, 32)),
      goldAccentMat,
    );
    bossStem.position.y = 0.088;
    podGroup.add(bossStem);

    const bossRim = new THREE.Mesh(bossRimGeo, trimMat);
    bossRim.rotation.x = Math.PI / 2;
    bossRim.position.y = 0.176;
    podGroup.add(bossRim);

    const bossCapTex = track(createBossCapTexture(dIdx, maxAnisotropy));
    const bossCap = new THREE.Mesh(
      bossCapGeo,
      track(
        new THREE.MeshStandardMaterial({
          map: bossCapTex,
          roughness: 0.25,
          metalness: 0.88,
        }),
      ),
    );
    bossCap.rotation.x = -Math.PI / 2;
    bossCap.position.y = 0.178;
    podGroup.add(bossCap);

    dials.push({
      dialIndex: dIdx,
      bezelMat,
      pointerMat,
      outer: {
        dialIndex: dIdx,
        ringType: 'outer',
        group: outerGroup,
        hitMesh: outerHit,
        bevelMat: outerBevelMat,
        faceMat: outerFaceMat,
      },
      inner: {
        dialIndex: dIdx,
        ringType: 'inner',
        group: innerGroup,
        hitMesh: innerHit,
        bevelMat: innerBevelMat,
        faceMat: innerFaceMat,
      },
    });
  });

  // Track initial shared dial textures for cleanup/swap
  let activeOuterTex = outerRingTex;
  let activeInnerTex = innerRingTex;

  const applyFinish = (finish: MetalFinish) => {
    pal = FINISH_PALETTES[finish];

    bodyMat.color.setHex(pal.bodyColor);
    bodyMat.metalness = pal.metalnessBase;
    bodyMat.roughness = pal.roughnessBase + 0.06;

    trimMat.color.setHex(pal.trimColor);
    rivetMat.color.setHex(pal.rivetColor);

    // Swap lid textures safely
    const nextLid = createSeljukLidTextures(finish, maxAnisotropy);
    lidFaceMat.map = nextLid.map;
    lidFaceMat.bumpMap = nextLid.bumpMap;
    lidFaceMat.roughnessMap = nextLid.roughnessMap;
    lidFaceMat.needsUpdate = true;
    lidTex.map.dispose();
    lidTex.bumpMap.dispose();
    lidTex.roughnessMap.dispose();
    lidTex = nextLid;

    // Swap side textures safely
    const nextSide = createCasketSideTextures(finish, maxAnisotropy);
    sidePanelMat.map = nextSide.map;
    sidePanelMat.bumpMap = nextSide.bumpMap;
    sidePanelMat.roughnessMap = nextSide.roughnessMap;
    sidePanelMat.needsUpdate = true;
    sideTex.map.dispose();
    sideTex.bumpMap.dispose();
    sideTex.roughnessMap.dispose();
    sideTex = nextSide;

    // Swap dial ring textures
    const nextOuter = createDialRingTexture(finish, 'outer', maxAnisotropy);
    const nextInner = createDialRingTexture(finish, 'inner', maxAnisotropy);
    dials.forEach((d) => {
      d.bezelMat.color.setHex(pal.trimColor);
      d.outer.bevelMat.color.setHex(pal.outerRingColor);
      d.inner.bevelMat.color.setHex(pal.innerRingColor);
      d.outer.faceMat.map = nextOuter;
      d.inner.faceMat.map = nextInner;
      d.outer.faceMat.needsUpdate = true;
      d.inner.faceMat.needsUpdate = true;
    });
    activeOuterTex.dispose();
    activeInnerTex.dispose();
    activeOuterTex = nextOuter;
    activeInnerTex = nextInner;
  };

  const dispose = () => {
    lidTex.map.dispose();
    lidTex.bumpMap.dispose();
    lidTex.roughnessMap.dispose();
    sideTex.map.dispose();
    sideTex.bumpMap.dispose();
    sideTex.roughnessMap.dispose();
    activeOuterTex.dispose();
    activeInnerTex.dispose();
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    lidHingePivot,
    lidGroup,
    centerGem,
    centerGemMat,
    centerGemLight,
    centerGemHaloMat,
    bolts,
    gears,
    portalCoreMat,
    portalRingGroup,
    portalLight,
    dials,
    hitTargets,
    applyFinish,
    dispose,
  };
}
