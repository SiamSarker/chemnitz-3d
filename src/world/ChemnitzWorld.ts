import * as THREE from 'three';
import type { AABB, CollectibleCup, CollectibleKind, NightGlowRef, WorldData } from '../types';
import { createCrosswalkTexture } from '../utils/textures';
import {
  buildCampusZone,
  buildCityPlazaZone,
  buildHomeZone,
  buildKioskZone,
  makeBox,
  makeCoffeeCupMesh,
  makeGlowMat,
  makeStylizedTree,
  stdMat,
} from './Landmarks';

const SIDEWALK_Y = 0.16;

function getGroundHeight(x: number, z: number): number {
  if (x >= -9 && x <= 9 && z < -345) {
    const t = Math.max(0, Math.min(1, (-345 - z) / 4.5));
    return SIDEWALK_Y + t * 1.0;
  }
  if (z <= -272 || Math.abs(x) >= 7.5) {
    return SIDEWALK_Y;
  }
  return 0;
}

function makeRoadSurface(): THREE.Group {
  const g = new THREE.Group();

  // Main asphalt road from z=+24 to z=-272 (transitions into stone promenade at TU archway)
  const roadLen = 296;
  const roadCenterZ = -124; // (24 + -272) / 2
  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(15.0, roadLen),
    stdMat(0x363b43, 0.92, 0.02)
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.set(0, 0, roadCenterZ);
  asphalt.receiveShadow = true;
  g.add(asphalt);

  // Subtle transition stone threshold ramp at z=-272
  const threshold = makeBox(15.2, 0.16, 1.4, stdMat(0xb6b9bc, 0.88, 0.02), false, true);
  threshold.position.set(0, 0.08, -272.1);
  g.add(threshold);

  // White edge shoulder lines
  const lineMat = stdMat(0xe5e9ee, 0.84, 0.02);
  for (const lx of [-7.12, 7.12]) {
    const edge = makeBox(0.18, 0.02, roadLen - 2, lineMat, false, true);
    edge.position.set(lx, 0.012, roadCenterZ);
    g.add(edge);
  }

  // Instanced dashed lane lines separating tramway and vehicle/bike lanes
  const dashGeo = new THREE.BoxGeometry(0.16, 0.02, 2.8);
  const zPositions: number[] = [];
  for (let z = 20; z >= -266; z -= 6.5) {
    zPositions.push(z);
  }
  const dashInst = new THREE.InstancedMesh(
    dashGeo,
    lineMat,
    zPositions.length * 2
  );
  dashInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const z of zPositions) {
    for (const dx of [-4.65, 4.65]) {
      dummy.position.set(dx, 0.012, z);
      dummy.updateMatrix();
      dashInst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  dashInst.instanceMatrix.needsUpdate = true;
  g.add(dashInst);

  // Zebra crosswalks at key boulevard intersections
  const crosswalkTex = createCrosswalkTexture();
  const cwMat = new THREE.MeshStandardMaterial({
    map: crosswalkTex,
    roughness: 0.9,
    metalness: 0.02,
  });
  const crosswalkZs = [-38, -105, -175, -238];
  for (const cz of crosswalkZs) {
    const cwL = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 4.2), cwMat);
    cwL.rotation.x = -Math.PI / 2;
    cwL.position.set(-4.75, 0.022, cz);
    cwL.receiveShadow = true;
    g.add(cwL);

    const cwR = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 4.2), cwMat);
    cwR.rotation.x = -Math.PI / 2;
    cwR.position.set(4.75, 0.022, cz);
    cwR.receiveShadow = true;
    g.add(cwR);
  }

  return g;
}

function makeSidewalksAndCurbs(): THREE.Group {
  const g = new THREE.Group();
  const sidewalkLen = 296;
  const sidewalkCenterZ = -124;

  const walkMat = stdMat(0xcac4b9, 0.9, 0.02);
  const curbMat = stdMat(0xa8a39a, 0.88, 0.03);

  for (const side of [-1, 1]) {
    // Wide sidewalk base strip covering |x| in [7.5, 36]
    const sw = makeBox(28.5, SIDEWALK_Y, sidewalkLen, walkMat, false, true);
    sw.position.set(side * 21.75, SIDEWALK_Y / 2, sidewalkCenterZ);
    g.add(sw);

    // Crisp raised granite curb lip
    const curb = makeBox(0.32, SIDEWALK_Y + 0.03, sidewalkLen, curbMat, false, true);
    curb.position.set(side * 7.66, (SIDEWALK_Y + 0.03) / 2, sidewalkCenterZ);
    g.add(curb);
  }

  // Southern cap behind Dr.-Salvador-Allende-Str. 4
  const southCap = makeBox(80, SIDEWALK_Y, 14, stdMat(0x7c9364, 0.94, 0.01), false, true);
  southCap.position.set(0, SIDEWALK_Y / 2 - 0.04, 31);
  g.add(southCap);

  return g;
}

function makeTramway(): THREE.Group {
  const g = new THREE.Group();
  const tramStart = 22;
  const roadEnd = -272;
  const campusTramEnd = -302;

  const bedMat = stdMat(0x5b5e63, 0.92, 0.02);
  const borderMat = stdMat(0x7f8288, 0.88, 0.04);
  const sleeperGeo = new THREE.BoxGeometry(2.55, 0.032, 0.24);
  const sleeperMat = stdMat(0x4c443d, 0.92, 0.02);
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xaab2bc,
    roughness: 0.28,
    metalness: 0.78,
    flatShading: true,
  });

  // Helper to lay a flush tramway segment at base elevation y0
  const addSegment = (zFrom: number, zTo: number, y0: number) => {
    const len = zFrom - zTo;
    const cz = (zFrom + zTo) / 2;

    const bed = makeBox(4.2, 0.024, len, bedMat, false, true);
    bed.position.set(0, y0 + 0.012, cz);
    g.add(bed);

    for (const bx of [-2.05, 2.05]) {
      const b = makeBox(0.14, 0.035, len, borderMat, false, true);
      b.position.set(bx, y0 + 0.018, cz);
      g.add(b);
    }

    const zs: number[] = [];
    for (let z = zFrom - 0.8; z >= zTo + 0.8; z -= 1.4) {
      zs.push(z);
    }
    const inst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, zs.length);
    inst.receiveShadow = true;
    const d = new THREE.Object3D();
    for (let i = 0; i < zs.length; i++) {
      d.position.set(0, y0 + 0.022, zs[i]);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    g.add(inst);

    for (const rx of [-0.85, 0.85]) {
      const rail = makeBox(0.09, 0.06, len, railMat, false, true);
      rail.position.set(rx, y0 + 0.045, cz);
      g.add(rail);
    }
  };

  // Main boulevard tramway at y=0, continuing seamlessly at y=0.16 through campus archway to Haltestelle TU Chemnitz
  addSegment(tramStart, roadEnd, 0);
  addSegment(roadEnd, campusTramEnd, SIDEWALK_Y);

  // Subtle low flush stop markers at Haltestelle TU Chemnitz (z=-290)
  const stopBarMat = stdMat(0xf5c518, 0.72, 0.1);
  for (const sx of [-2.35, 2.35]) {
    const marker = makeBox(0.28, 0.08, 12, stopBarMat, false, true);
    marker.position.set(sx, SIDEWALK_Y + 0.04, -290);
    g.add(marker);
  }

  // Overhead catenary masts every 32m along curb + cross-arm + contact wire
  const mastMat = stdMat(0x3a434d, 0.55, 0.45);
  const wireMat = stdMat(0x23272c, 0.5, 0.5);
  const wireLen = tramStart - campusTramEnd;
  const wireCenterZ = (tramStart + campusTramEnd) / 2;

  for (let z = 14; z >= -260; z -= 32) {
    for (const side of [-1, 1]) {
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.13, 6.2, 7),
        mastMat
      );
      mast.position.set(side * 7.85, SIDEWALK_Y + 3.1, z);
      mast.castShadow = true;
      g.add(mast);

      const arm = makeBox(7.9, 0.09, 0.09, mastMat, false, false);
      arm.position.set(side * 3.95, 5.95, z);
      g.add(arm);
    }
    const hanger = makeBox(0.06, 0.45, 0.06, wireMat, false, false);
    hanger.position.set(0, 5.75, z);
    g.add(hanger);
  }

  // Longitudinal overhead contact wire above tram tracks
  const wire = makeBox(0.045, 0.045, wireLen, wireMat, false, false);
  wire.position.set(0, 5.52, wireCenterZ);
  g.add(wire);

  return g;
}

function makeStreetlamps(nightGlows: NightGlowRef[]): THREE.Group {
  const g = new THREE.Group();
  const poleMat = stdMat(0x2e353d, 0.58, 0.48);
  const bulbMat = makeGlowMat(
    nightGlows,
    0xfff3d4,
    0xffd17d,
    2.5,
    0.25,
    0.22
  );

  for (let z = 10; z >= -264; z -= 24) {
    for (const side of [-1, 1]) {
      const lx = side * 8.35;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.105, 5.2, 6),
        poleMat
      );
      pole.position.set(lx, SIDEWALK_Y + 2.6, z);
      pole.castShadow = true;
      g.add(pole);

      const arm = makeBox(1.25, 0.08, 0.08, poleMat, false, false);
      arm.position.set(lx - side * 0.58, SIDEWALK_Y + 5.18, z);
      g.add(arm);

      const hood = makeBox(0.56, 0.12, 0.34, poleMat, false, false);
      hood.position.set(lx - side * 1.05, SIDEWALK_Y + 5.12, z);
      g.add(hood);

      const bulb = makeBox(0.42, 0.1, 0.24, bulbMat, false, false);
      bulb.position.set(lx - side * 1.05, SIDEWALK_Y + 5.02, z);
      g.add(bulb);
    }
  }
  return g;
}

function makeBoulevardTrees(colliders: AABB[]): THREE.Group {
  const g = new THREE.Group();
  // Curated positions avoiding signs, ALDI pylon/entrance, Kiosk patio, Haltestelle Zentrum, Nischel/Roter Turm
  const specs: [number, number, number, number, boolean][] = [
    [-11.8, -19.5, 1.0, 0, false],
    [-9.8, -56, 1.08, 1, false],
    [9.8, -58, 1.05, 2, false],
    [-9.8, -78, 0.96, 0, false],
    [-9.8, -110, 1.04, 2, true],
    [-9.8, -142, 1.08, 1, false],
    [9.8, -74, 1.02, 1, false],
    [9.8, -128, 1.05, 0, false],
    [9.8, -152, 1.1, 2, true],
    [-9.8, -158, 1.02, 3, false],
    [-11.2, -258, 1.12, 0, false],
    [11.2, -258, 1.08, 1, false],
  ];

  for (const [x, z, scale, variant, birch] of specs) {
    g.add(makeStylizedTree(x, SIDEWALK_Y, z, scale, variant, birch));
    colliders.push({
      minX: x - 0.35,
      maxX: x + 0.35,
      minZ: z - 0.35,
      maxZ: z + 0.35,
      maxY: 4.5,
    });
  }
  return g;
}

function makeBackdropTerrainAndHills(): THREE.Group {
  const g = new THREE.Group();

  // Wide muted-sage base terrain beneath everything
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 620),
    stdMat(0x7c9368, 0.95, 0.01)
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.08, -175);
  ground.receiveShadow = true;
  g.add(ground);

  const hillPalettes = [0x6f895c, 0x7d9462, 0x9b8f5c, 0x627c54];

  const addHill = (
    x: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    colorIdx: number
  ) => {
    const hill = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1, 0),
      stdMat(hillPalettes[colorIdx % hillPalettes.length], 0.94, 0.01)
    );
    hill.position.set(x, -ry * 0.12, z);
    hill.scale.set(rx, ry, rz);
    hill.rotation.y = (x * 0.13 + z * 0.07) % Math.PI;
    hill.receiveShadow = true;
    g.add(hill);
  };

  // Rolling stylized Erzgebirge foothills flanking |x| > 34
  // Keep west corridor open for Theaterplatz square & connecting promenade (z in [-385, -285])
  for (let i = 0; i < 16; i++) {
    const z = 18 - i * 27;
    const hW = 14 + (i % 4) * 5;
    const hE = 12 + ((i + 2) % 4) * 5;
    const westX = z <= -280 && z >= -390 ? -136 - (i % 3) * 14 : -66 - (i % 3) * 14;
    addHill(westX, z, 28 + (i % 3) * 6, hW, 24, i);
    addHill(66 + ((i + 1) % 3) * 14, z, 28 + ((i + 1) % 3) * 6, hE, 24, i + 1);
  }

  // Far backdrop hills beyond campus (z < -375) and behind home (z > +25)
  for (let i = -3; i <= 3; i++) {
    addHill(i * 34, -422 - Math.abs(i) * 8, 30, 18 + ((i + 4) % 3) * 6, 22, i + 4);
    addHill(i * 34, 62 + Math.abs(i) * 6, 30, 14 + (Math.abs(i) % 3) * 4, 22, i + 2);
  }

  // Distant low-poly pine/autumn tree line framing outer edges
  const pineMatA = stdMat(0x4f6e49, 0.92, 0.01);
  const pineMatB = stdMat(0x627c4f, 0.92, 0.01);
  const trunkMat = stdMat(0x5e4633, 0.92, 0.01);
  const coneGeo = new THREE.ConeGeometry(2.6, 7.2, 6);
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.45, 2.4, 5);

  const treeCoords: [number, number, number][] = [];
  for (let z = 20; z >= -370; z -= 18) {
    // Keep west opening clear between campus and Theaterplatz (x in [-112, -25], z in [-382, -286])
    if (!(z <= -286 && z >= -382)) {
      treeCoords.push([-46 - (Math.abs(z) % 12), z, 0.9 + ((z + 400) % 5) * 0.14]);
    } else {
      treeCoords.push([-118 - (Math.abs(z) % 10), z, 1.05]);
    }
    treeCoords.push([46 + (Math.abs(z + 7) % 12), z, 0.95 + ((z + 403) % 4) * 0.15]);
  }
  for (let x = -40; x <= 40; x += 12) {
    if (!(x < -25)) {
      treeCoords.push([x, -382 - (Math.abs(x) % 8), 1.15]);
    }
    treeCoords.push([x, 42 + (Math.abs(x) % 8), 1.0]);
  }

  const pineInst = new THREE.InstancedMesh(coneGeo, pineMatA, treeCoords.length);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, tz, sc] = treeCoords[i];
    dummy.position.set(tx, 1.2 * sc, tz);
    dummy.scale.setScalar(sc);
    dummy.rotation.y = i * 0.9;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 5.2 * sc, tz);
    dummy.scale.setScalar(sc);
    dummy.rotation.y = i * 0.9;
    dummy.updateMatrix();
    pineInst.setMatrixAt(i, dummy.matrix);
  }
  pineInst.instanceMatrix.needsUpdate = true;
  trunkInst.instanceMatrix.needsUpdate = true;
  g.add(trunkInst, pineInst);

  // Subtle accent autumn ridge trees
  const accentInst = new THREE.InstancedMesh(coneGeo, pineMatB, 8);
  const accents: [number, number][] = [
    [-42, -90],
    [-42, -230],
    [42, -110],
    [42, -250],
    [-114, -374],
    [34, -374],
    [-20, 38],
    [20, 38],
  ];
  for (let i = 0; i < accents.length; i++) {
    dummy.position.set(accents[i][0], 5.6, accents[i][1]);
    dummy.scale.setScalar(1.25);
    dummy.rotation.y = i * 1.1;
    dummy.updateMatrix();
    accentInst.setMatrixAt(i, dummy.matrix);
  }
  accentInst.instanceMatrix.needsUpdate = true;
  g.add(accentInst);

  return g;
}

function makeBrezelMesh(): THREE.Group {
  const g = new THREE.Group();
  const doughMat = stdMat(0x9a5520, 0.62, 0.04);
  const saltMat = stdMat(0xf8fafc, 0.5, 0.05);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 8, 16), doughMat);
  ring.castShadow = true;
  g.add(ring);

  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.44, 7), doughMat);
  armL.position.set(0, -0.02, 0.03);
  armL.rotation.z = 0.72;
  armL.castShadow = true;
  const armR = armL.clone();
  armR.rotation.z = -0.72;
  g.add(armL, armR);

  const saltGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
  for (const [sx, sy, sz] of [
    [-0.18, 0.2, 0.07],
    [0.14, 0.22, 0.07],
    [0.0, 0.02, 0.09],
    [-0.22, -0.14, 0.07],
    [0.2, -0.12, 0.07],
  ]) {
    const s = new THREE.Mesh(saltGeo, saltMat);
    s.position.set(sx, sy, sz);
    g.add(s);
  }
  return g;
}

function makeDonerMesh(): THREE.Group {
  const g = new THREE.Group();
  const foilMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.28,
    metalness: 0.72,
    flatShading: true,
  });
  const breadMat = stdMat(0xc98a4a, 0.76, 0.02);
  const meatMat = stdMat(0x6d3b22, 0.85, 0.02);
  const lettuceMat = stdMat(0x4ade80, 0.8, 0.02);
  const tomatoMat = stdMat(0xef4444, 0.7, 0.02);

  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.11, 0.46, 9), foilMat);
  wrap.position.y = -0.08;
  wrap.castShadow = true;
  g.add(wrap);

  const bread = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.22, 9), breadMat);
  bread.position.y = 0.2;
  bread.castShadow = true;
  g.add(bread);

  const meat = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), meatMat);
  meat.position.set(-0.04, 0.34, 0.02);
  g.add(meat);

  const lettuce = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), lettuceMat);
  lettuce.position.set(0.08, 0.36, 0.06);
  g.add(lettuce);

  const tomato = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 6), tomatoMat);
  tomato.position.set(0.02, 0.37, -0.09);
  g.add(tomato);

  g.rotation.z = -0.18;
  return g;
}

function makeSingaraMesh(): THREE.Group {
  const g = new THREE.Group();
  const crustMat = stdMat(0xd99b26, 0.68, 0.03);
  const seamMat = stdMat(0xa16207, 0.78, 0.02);

  const body = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.46, 3), crustMat);
  body.castShadow = true;
  body.rotation.y = 0.4;
  g.add(body);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.08, 3), seamMat);
  base.position.y = -0.22;
  base.rotation.y = 0.4;
  g.add(base);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.05), seamMat);
  ridge.position.set(0, -0.16, 0.14);
  g.add(ridge);

  g.rotation.z = 0.15;
  return g;
}

function buildCollectibles(): CollectibleCup[] {
  const spots: { id: string; x: number; z: number; kind: CollectibleKind; label: string }[] = [
    // 8 Coffee Cups
    { id: 'cup-1-courtyard', x: -9.8, z: -8.5, kind: 'coffee', label: 'Chemnitz Coffee' },
    { id: 'cup-2-aldi', x: 9.1, z: -36.5, kind: 'coffee', label: 'Chemnitz Coffee' },
    { id: 'cup-3-kiosk-approach', x: 9.4, z: -78.0, kind: 'coffee', label: 'Chemnitz Coffee' },
    { id: 'cup-4-crosswalk', x: 0.0, z: -135.0, kind: 'coffee', label: 'Chemnitz Coffee' },
    { id: 'cup-5-nischel', x: -13.2, z: -205.0, kind: 'coffee', label: 'Chemnitz Coffee' },
    { id: 'cup-6-roter-turm', x: 13.8, z: -228.0, kind: 'coffee', label: 'Chemnitz Coffee' },
    { id: 'cup-7-mensa', x: -11.2, z: -296.0, kind: 'coffee', label: 'Chemnitz Coffee' },
    { id: 'cup-8-campus', x: 0.0, z: -310.0, kind: 'coffee', label: 'Chemnitz Coffee' },

    // 6 Street Food Collectibles (Laugenbrezel, Döner, Hot Singara)
    { id: 'food-brezel-aldi', x: 8.4, z: -44.2, kind: 'brezel', label: 'ALDI Laugenbrezel' },
    { id: 'food-brezel-theaterplatz', x: -54.5, z: -322.0, kind: 'brezel', label: 'Theaterplatz Pretzel' },
    { id: 'food-doner-kiosk', x: 8.9, z: -98.8, kind: 'doner', label: 'Chemnitz Döner' },
    { id: 'food-doner-tram', x: -9.4, z: -178.5, kind: 'doner', label: 'Zentrum Döner' },
    { id: 'food-singara-squad', x: 16.5, z: -326.0, kind: 'singara', label: 'Hot Singara' },
    { id: 'food-singara-plaza', x: -66.5, z: -332.0, kind: 'singara', label: 'Reunion Singara' },
  ];

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xf7c948,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });

  const foodHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });

  return spots.map(({ id, x, z, kind, label }) => {
    const baseY = getGroundHeight(x, z) + (kind === 'coffee' ? 1.18 : 1.15);
    const holder = new THREE.Group();
    holder.position.set(x, baseY, z);

    if (kind === 'coffee') {
      const cup = makeCoffeeCupMesh(1.12, false);
      cup.rotation.z = 0.14;
      holder.add(cup);
    } else if (kind === 'brezel') {
      holder.add(makeBrezelMesh());
    } else if (kind === 'doner') {
      holder.add(makeDonerMesh());
    } else {
      holder.add(makeSingaraMesh());
    }

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 18),
      kind === 'coffee' ? haloMat : foodHaloMat
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.58;
    holder.add(halo);

    return {
      id,
      mesh: holder,
      position: new THREE.Vector3(x, baseY, z),
      collected: false,
      baseY,
      kind,
      label,
    };
  });
}

export function buildChemnitzWorld(): WorldData {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const nightGlows: NightGlowRef[] = [];

  // Base terrain, hills, road, sidewalks, tramway, lamps, boulevard trees
  group.add(makeBackdropTerrainAndHills());
  group.add(makeRoadSurface());
  group.add(makeSidewalksAndCurbs());
  group.add(makeTramway());
  group.add(makeStreetlamps(nightGlows));
  group.add(makeBoulevardTrees(colliders));

  // 4 signature landmark zones
  const home = buildHomeZone();
  group.add(home.group);
  colliders.push(...home.colliders);
  nightGlows.push(...home.nightGlows);

  const kiosk = buildKioskZone();
  group.add(kiosk.group);
  colliders.push(...kiosk.colliders);
  nightGlows.push(...kiosk.nightGlows);

  const plaza = buildCityPlazaZone();
  group.add(plaza.group);
  colliders.push(...plaza.colliders);
  nightGlows.push(...plaza.nightGlows);

  const campus = buildCampusZone();
  group.add(campus.group);
  colliders.push(...campus.colliders);
  nightGlows.push(...campus.nightGlows);

  // 8 collectible floating coffee cups along the route
  const collectibles = buildCollectibles();
  for (const cup of collectibles) {
    group.add(cup.mesh);
  }

  const update = (_dt: number, elapsed: number) => {
    kiosk.animate(elapsed);
    plaza.animate(elapsed);
    campus.animate(elapsed);

    for (let i = 0; i < collectibles.length; i++) {
      const c = collectibles[i];
      if (c.collected) {
        c.mesh.visible = false;
        continue;
      }
      c.mesh.visible = true;
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 2.8 + i * 0.9) * 0.18;
      c.mesh.rotation.y = elapsed * 1.9 + i * 0.6;
    }
  };

  const resetCollectibles = () => {
    for (const c of collectibles) {
      c.collected = false;
      c.mesh.visible = true;
      c.mesh.position.set(c.position.x, c.baseY, c.position.z);
    }
  };

  return {
    group,
    colliders,
    nightGlows,
    collectibles,
    kioskPos: kiosk.kioskPos,
    tramStopPos: plaza.tramStopPos,
    campusGoalPos: campus.campusGoalPos,
    kioskRing: kiosk.kioskRing,
    tramRing: plaza.tramRing,
    goalPortal: campus.goalPortal,
    getGroundHeight,
    update,
    resetCollectibles,
  };
}
