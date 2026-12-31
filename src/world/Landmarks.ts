import * as THREE from 'three';
import type { AABB, NightGlowRef } from '../types';
import { createAldiSignTexture, createSignTexture } from '../utils/textures';

export interface ZoneBuildResult {
  group: THREE.Group;
  colliders: AABB[];
  nightGlows: NightGlowRef[];
}

export interface KioskZoneResult extends ZoneBuildResult {
  kioskPos: THREE.Vector3;
  kioskRing: THREE.Group;
  animate: (elapsed: number) => void;
}

export interface CityPlazaZoneResult extends ZoneBuildResult {
  tramStopPos: THREE.Vector3;
  tramRing: THREE.Group;
  animate: (elapsed: number) => void;
}

export interface CampusZoneResult extends ZoneBuildResult {
  campusGoalPos: THREE.Vector3;
  goalPortal: THREE.Group;
  animate: (elapsed: number) => void;
}

const TU_TEAL = 0x005f50;
const SIDEWALK_Y = 0.16;

export function stdMat(
  color: number,
  roughness = 0.86,
  metalness = 0.04
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
}

export function makeGlowMat(
  nightGlows: NightGlowRef[],
  color: number,
  emissive: number,
  nightEmissive: number,
  dayEmissive = 0.05,
  roughness = 0.45
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: dayEmissive,
    roughness,
    metalness: 0.06,
    flatShading: true,
  });
  nightGlows.push({ material: mat, nightEmissive, dayEmissive });
  return mat;
}

export function makeBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

export function addCollider(
  colliders: AABB[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  maxY?: number
): void {
  colliders.push({
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    ...(maxY !== undefined ? { maxY } : {}),
  });
}

export function makeSignMesh(
  tex: THREE.CanvasTexture,
  w: number,
  h: number,
  nightGlows?: NightGlowRef[],
  nightBoost = 0.72
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 0.24,
    roughness: 0.55,
    metalness: 0.05,
  });
  if (nightGlows) {
    nightGlows.push({
      material: mat,
      nightEmissive: nightBoost,
      dayEmissive: 0.2,
    });
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

const TREE_PALETTES = [
  [0xd99b38, 0xc77d2c, 0xe8b54f], // autumn ochre / golden
  [0x729356, 0x5d7c46, 0x88ab66], // sage green
  [0xcf6a3f, 0xb85232, 0xe0844e], // warm amber / rust
  [0x8ca653, 0x6f8c42, 0xa8be64], // sunlit olive
];

export function makeStylizedTree(
  x: number,
  y: number,
  z: number,
  scale = 1,
  variant = 0,
  birch = false
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const trunkMat = stdMat(birch ? 0xe6e0d6 : 0x6d523e, 0.9, 0.02);
  const trunkH = 2.4 * scale;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * scale, 0.22 * scale, trunkH, 6),
    trunkMat
  );
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  if (birch) {
    const bandMat = stdMat(0x3a3734, 0.88, 0.02);
    for (let i = 0; i < 3; i++) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(
          (0.19 - i * 0.02) * scale,
          (0.2 - i * 0.02) * scale,
          0.11 * scale,
          6
        ),
        bandMat
      );
      band.position.y = (0.55 + i * 0.62) * scale;
      g.add(band);
    }
  }

  const palette = TREE_PALETTES[Math.abs(variant) % TREE_PALETTES.length];
  const c0 = stdMat(palette[0], 0.88, 0.02);
  const c1 = stdMat(palette[1], 0.9, 0.02);
  const c2 = stdMat(palette[2], 0.86, 0.02);

  const mainCrown = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.38 * scale, 0),
    c0
  );
  mainCrown.position.set(0, 3.25 * scale, 0);
  mainCrown.scale.set(1.0, 1.12, 0.96);
  mainCrown.rotation.set(variant * 0.7, variant * 1.1, 0.12);
  mainCrown.castShadow = true;
  mainCrown.receiveShadow = true;
  g.add(mainCrown);

  const puff1 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.88 * scale, 0),
    c1
  );
  puff1.position.set(0.68 * scale, 2.75 * scale, 0.42 * scale);
  puff1.castShadow = true;
  g.add(puff1);

  const puff2 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.76 * scale, 0),
    c2
  );
  puff2.position.set(-0.62 * scale, 3.5 * scale, -0.35 * scale);
  puff2.castShadow = true;
  g.add(puff2);

  return g;
}

export function makeBench(
  x: number,
  y: number,
  z: number,
  rotY = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const wood = stdMat(0x9c6d42, 0.86, 0.02);
  const iron = stdMat(0x2f353d, 0.65, 0.45);

  const seat = makeBox(1.9, 0.1, 0.56, wood);
  seat.position.y = 0.46;
  g.add(seat);

  const back = makeBox(1.9, 0.42, 0.09, wood);
  back.position.set(0, 0.78, -0.24);
  back.rotation.x = -0.14;
  g.add(back);

  for (const sx of [-0.72, 0.72]) {
    const legF = makeBox(0.08, 0.46, 0.08, iron);
    legF.position.set(sx, 0.23, 0.19);
    g.add(legF);

    const legB = makeBox(0.08, 0.9, 0.08, iron);
    legB.position.set(sx, 0.45, -0.22);
    g.add(legB);
  }

  return g;
}

export function makeLowPolyCar(
  color: number,
  x: number,
  y: number,
  z: number,
  rotY = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const bodyMat = stdMat(color, 0.62, 0.22);
  const cabinMat = stdMat(0xdce6f0, 0.4, 0.35);
  const wheelMat = stdMat(0x23262b, 0.85, 0.05);
  const lightF = stdMat(0xfff1c9, 0.4, 0.1);
  const lightR = stdMat(0xc93b3b, 0.45, 0.1);

  const base = makeBox(1.82, 0.58, 3.9, bodyMat);
  base.position.y = 0.54;
  g.add(base);

  const cabin = makeBox(1.56, 0.54, 2.0, bodyMat);
  cabin.position.set(0, 1.06, -0.18);
  g.add(cabin);

  const windshield = makeBox(1.48, 0.4, 2.06, cabinMat);
  windshield.position.set(0, 1.04, -0.18);
  g.add(windshield);

  for (const wx of [-0.88, 0.88]) {
    for (const wz of [-1.22, 1.22]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.22, 8),
        wheelMat
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.32, wz);
      wheel.castShadow = true;
      g.add(wheel);
    }
  }

  for (const lx of [-0.62, 0.62]) {
    const hl = makeBox(0.3, 0.14, 0.08, lightF, false, false);
    hl.position.set(lx, 0.6, 1.96);
    g.add(hl);
    const tl = makeBox(0.3, 0.14, 0.08, lightR, false, false);
    tl.position.set(lx, 0.6, -1.96);
    g.add(tl);
  }

  return g;
}

export function makeLowPolyBike(
  color: number,
  x: number,
  y: number,
  z: number,
  rotY = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const frameMat = stdMat(color, 0.65, 0.3);
  const tireMat = stdMat(0x23262b, 0.88, 0.05);
  const metalMat = stdMat(0xb8c0c8, 0.45, 0.6);

  for (const wz of [-0.48, 0.48]) {
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.045, 6, 10),
      tireMat
    );
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0.32, wz);
    wheel.castShadow = true;
    g.add(wheel);
  }

  const topTube = makeBox(0.05, 0.05, 0.82, frameMat);
  topTube.position.set(0, 0.68, 0.02);
  g.add(topTube);

  const seatPost = makeBox(0.05, 0.46, 0.05, frameMat);
  seatPost.position.set(0, 0.62, -0.22);
  seatPost.rotation.x = -0.2;
  g.add(seatPost);

  const saddle = makeBox(0.14, 0.06, 0.24, tireMat);
  saddle.position.set(0, 0.86, -0.26);
  g.add(saddle);

  const fork = makeBox(0.05, 0.56, 0.05, metalMat);
  fork.position.set(0, 0.62, 0.38);
  fork.rotation.x = 0.2;
  g.add(fork);

  const handlebar = makeBox(0.46, 0.045, 0.045, metalMat);
  handlebar.position.set(0, 0.88, 0.32);
  g.add(handlebar);

  return g;
}

export function makeCoffeeCupMesh(scale = 1, golden = false): THREE.Group {
  const g = new THREE.Group();
  const cupMat = golden
    ? new THREE.MeshStandardMaterial({
        color: 0xf7c948,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.55,
        flatShading: true,
      })
    : stdMat(0xf8f3e8, 0.72, 0.04);
  const sleeveMat = golden
    ? stdMat(0x005f50, 0.6, 0.15)
    : stdMat(0x005f50, 0.78, 0.05);
  const lidMat = golden
    ? stdMat(0xfff5d6, 0.5, 0.2)
    : stdMat(0xffffff, 0.7, 0.04);

  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24 * scale, 0.17 * scale, 0.52 * scale, 8),
    cupMat
  );
  cup.castShadow = true;
  g.add(cup);

  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.228 * scale, 0.205 * scale, 0.2 * scale, 8),
    sleeveMat
  );
  sleeve.position.y = -0.02 * scale;
  g.add(sleeve);

  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26 * scale, 0.265 * scale, 0.08 * scale, 8),
    lidMat
  );
  lid.position.y = 0.28 * scale;
  g.add(lid);

  const lip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21 * scale, 0.23 * scale, 0.06 * scale, 8),
    lidMat
  );
  lip.position.y = 0.34 * scale;
  g.add(lip);

  return g;
}

function makeGlowRing(color: number, radius: number): THREE.Group {
  const g = new THREE.Group();
  const outerMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.85,
    roughness: 0.3,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const outer = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.16, radius, 28),
    outerMat
  );
  outer.rotation.x = -Math.PI / 2;
  g.add(outer);

  const innerMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.75,
    transparent: true,
    opacity: 0.26,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const inner = new THREE.Mesh(
    new THREE.CircleGeometry(radius - 0.16, 28),
    innerMat
  );
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = -0.004;
  g.add(inner);

  return g;
}

function makeWindowGrid(
  parent: THREE.Group,
  nightGlows: NightGlowRef[],
  opts: {
    rows: number;
    cols: number;
    startY: number;
    stepY: number;
    span: number;
    winW: number;
    winH: number;
    offsetX?: number;
    offsetZ?: number;
    facing: '+X' | '-X' | '+Z' | '-Z';
    seed?: number;
  }
): void {
  const frameMat = stdMat(0xf1ece3, 0.82, 0.04);
  const darkGlass = makeGlowMat(nightGlows, 0x3f5469, 0x26384d, 0.18, 0.02, 0.3);
  const warmGlassA = makeGlowMat(nightGlows, 0x627382, 0xffc970, 1.35, 0.05, 0.35);
  const warmGlassB = makeGlowMat(nightGlows, 0x566b7d, 0xffe3a3, 1.1, 0.04, 0.35);
  const seedBase = opts.seed ?? 7;

  for (let r = 0; r < opts.rows; r++) {
    for (let c = 0; c < opts.cols; c++) {
      const h = (r * 17 + c * 31 + seedBase * 13) % 10;
      const gMat = h < 4 ? warmGlassA : h < 6 ? warmGlassB : darkGlass;
      const u =
        opts.cols === 1
          ? 0
          : -opts.span / 2 + (c / (opts.cols - 1)) * opts.span;
      const y = opts.startY + r * opts.stepY;

      const isXFace = opts.facing === '+X' || opts.facing === '-X';
      const pane = isXFace
        ? makeBox(0.08, opts.winH, opts.winW, gMat, false, false)
        : makeBox(opts.winW, opts.winH, 0.08, gMat, false, false);
      const sill = isXFace
        ? makeBox(0.16, 0.09, opts.winW + 0.14, frameMat, false, false)
        : makeBox(opts.winW + 0.14, 0.09, 0.16, frameMat, false, false);

      if (opts.facing === '+X' || opts.facing === '-X') {
        const sign = opts.facing === '+X' ? 1 : -1;
        const x = opts.offsetX ?? 0;
        pane.position.set(x, y, (opts.offsetZ ?? 0) + u);
        sill.position.set(
          x + sign * 0.04,
          y - opts.winH / 2 - 0.04,
          (opts.offsetZ ?? 0) + u
        );
      } else {
        const sign = opts.facing === '+Z' ? 1 : -1;
        const z = opts.offsetZ ?? 0;
        pane.position.set((opts.offsetX ?? 0) + u, y, z);
        sill.position.set(
          (opts.offsetX ?? 0) + u,
          y - opts.winH / 2 - 0.04,
          z + sign * 0.04
        );
      }
      parent.add(pane, sill);
    }
  }
}

function makePlattenbau(
  nightGlows: NightGlowRef[],
  opts: {
    w: number;
    d: number;
    floors: number;
    bodyColor: number;
    accentColor: number;
    facing: '+X' | '-X';
    hasEntrance?: boolean;
    houseNumber?: string;
    seed?: number;
  }
): THREE.Group {
  const g = new THREE.Group();
  const floorH = 3.0;
  const h = opts.floors * floorH + 0.8;
  const dir = opts.facing === '+X' ? 1 : -1;

  const plinthMat = stdMat(0x88817a, 0.9, 0.02);
  const bodyMat = stdMat(opts.bodyColor, 0.88, 0.02);
  const accentMat = stdMat(opts.accentColor, 0.86, 0.03);
  const railMat = stdMat(0xf0ebe3, 0.82, 0.05);
  const roofMat = stdMat(0x4c5157, 0.9, 0.05);

  // Base plinth
  const plinth = makeBox(opts.w + 0.25, 0.9, opts.d + 0.25, plinthMat);
  plinth.position.y = 0.45;
  g.add(plinth);

  // Main concrete block
  const body = makeBox(opts.w, h, opts.d, bodyMat);
  body.position.y = h / 2;
  g.add(body);

  // Vertical terracotta/accent bands
  for (const bz of [-opts.d * 0.34, opts.d * 0.34]) {
    const band = makeBox(opts.w + 0.14, h - 0.9, 2.2, accentMat);
    band.position.set(0, h / 2 + 0.35, bz);
    g.add(band);
  }

  // Horizontal cornice band + roof parapet
  const cornice = makeBox(opts.w + 0.55, 0.45, opts.d + 0.55, accentMat);
  cornice.position.y = h + 0.05;
  g.add(cornice);

  const roofCap = makeBox(opts.w - 0.2, 0.28, opts.d - 0.2, roofMat);
  roofCap.position.y = h + 0.36;
  g.add(roofCap);

  // Elevator penthouse & vent stacks
  const penthouse = makeBox(3.4, 2.2, 3.8, bodyMat);
  penthouse.position.set(-dir * 1.4, h + 1.4, 0);
  g.add(penthouse);
  const vent = makeBox(1.1, 0.85, 1.1, accentMat);
  vent.position.set(dir * 2.1, h + 0.72, -opts.d * 0.24);
  g.add(vent);

  // Inset / protruding balconies along facing facade
  const faceX = dir * (opts.w / 2);
  const balcCols = [-opts.d * 0.26, opts.d * 0.26];
  for (let f = 1; f < opts.floors; f++) {
    const y = 0.8 + f * floorH;
    for (const bz of balcCols) {
      const slab = makeBox(1.15, 0.18, 4.1, railMat);
      slab.position.set(faceX + dir * 0.5, y + 0.08, bz);
      g.add(slab);
      const frontRail = makeBox(0.14, 0.96, 4.1, accentMat);
      frontRail.position.set(faceX + dir * 1.0, y + 0.62, bz);
      g.add(frontRail);
      const sideA = makeBox(1.05, 0.96, 0.14, railMat);
      sideA.position.set(faceX + dir * 0.5, y + 0.62, bz - 1.98);
      g.add(sideA);
      const sideB = makeBox(1.05, 0.96, 0.14, railMat);
      sideB.position.set(faceX + dir * 0.5, y + 0.62, bz + 1.98);
      g.add(sideB);
    }
  }

  // Windows facing boulevard + end gables
  makeWindowGrid(g, nightGlows, {
    rows: opts.floors - (opts.hasEntrance ? 1 : 0),
    cols: 6,
    startY: opts.hasEntrance ? 4.4 : 1.9,
    stepY: floorH,
    span: opts.d - 4.4,
    winW: 1.55,
    winH: 1.35,
    offsetX: faceX + dir * 0.02,
    facing: opts.facing,
    seed: opts.seed ?? 3,
  });

  makeWindowGrid(g, nightGlows, {
    rows: opts.floors,
    cols: 2,
    startY: 1.9,
    stepY: floorH,
    span: opts.w - 5.2,
    winW: 1.4,
    winH: 1.3,
    offsetZ: opts.d / 2 + 0.02,
    facing: '+Z',
    seed: (opts.seed ?? 3) + 11,
  });

  makeWindowGrid(g, nightGlows, {
    rows: opts.floors,
    cols: 2,
    startY: 1.9,
    stepY: floorH,
    span: opts.w - 5.2,
    winW: 1.4,
    winH: 1.3,
    offsetZ: -opts.d / 2 - 0.02,
    facing: '-Z',
    seed: (opts.seed ?? 3) + 19,
  });

  if (opts.hasEntrance) {
    // Ground-floor entrance lobby with awning + glowing doorway + house plaque
    const lobby = makeBox(1.9, 3.2, 4.6, accentMat);
    lobby.position.set(faceX + dir * 0.78, 1.6, 0);
    g.add(lobby);

    const doorGlow = makeGlowMat(
      nightGlows,
      0xffe7ba,
      0xffcc6e,
      1.75,
      0.35,
      0.32
    );
    const door = makeBox(0.14, 2.35, 1.9, doorGlow, false, false);
    door.position.set(faceX + dir * 1.72, 1.25, 0);
    g.add(door);

    const awning = makeBox(2.05, 0.24, 5.2, stdMat(TU_TEAL, 0.76, 0.1));
    awning.position.set(faceX + dir * 1.65, 3.05, 0);
    g.add(awning);

    const lampStrip = makeGlowMat(
      nightGlows,
      0xfff3cf,
      0xffd680,
      2.1,
      0.4,
      0.25
    );
    const strip = makeBox(0.65, 0.08, 2.8, lampStrip, false, false);
    strip.position.set(faceX + dir * 1.95, 2.9, 0);
    g.add(strip);

    if (opts.houseNumber) {
      const plaqueTex = createSignTexture([opts.houseNumber], {
        width: 160,
        height: 160,
        bg: '#163c66',
        fg: '#ffffff',
        border: '#f8fafc',
        fontSize: 96,
      });
      const plaque = makeSignMesh(plaqueTex, 0.92, 0.92, nightGlows, 0.8);
      plaque.position.set(faceX + dir * 1.76, 2.1, 1.65);
      plaque.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      g.add(plaque);
    }

    // Classic German yellow mailbox beside the door
    const postBox = makeBox(0.45, 0.56, 0.55, stdMat(0xf2c12e, 0.65, 0.15));
    postBox.position.set(faceX + dir * 2.0, 1.35, -2.9);
    g.add(postBox);
    const postStem = makeBox(0.1, 1.1, 0.1, stdMat(0x3a3f47, 0.7, 0.4));
    postStem.position.set(faceX + dir * 2.0, 0.55, -2.9);
    g.add(postStem);
  }

  return g;
}

export function buildHomeZone(): ZoneBuildResult {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const nightGlows: NightGlowRef[] = [];

  // 1) Dr.-Salvador-Allende-Str. 4 Plattenbau at (-22, 0.16, 4)
  const homeBlock = makePlattenbau(nightGlows, {
    w: 11.8,
    d: 26,
    floors: 6,
    bodyColor: 0xe8dfd1,
    accentColor: 0xb8634a,
    facing: '+X',
    hasEntrance: true,
    houseNumber: '4',
    seed: 2,
  });
  homeBlock.position.set(-22, SIDEWALK_Y, 4);
  group.add(homeBlock);
  addCollider(colliders, -22, 4, 12.2, 26.2);

  // Entrance courtyard walkway from door to boulevard sidewalk
  const walkPatch = makeBox(7.2, 0.03, 5.2, stdMat(0xcac3b7, 0.92, 0.01), false, true);
  walkPatch.position.set(-12.1, SIDEWALK_Y + 0.015, 4);
  group.add(walkPatch);

  // Courtyard birch & autumn trees
  group.add(makeStylizedTree(-12.5, SIDEWALK_Y, 12.8, 1.05, 0, true));
  group.add(makeStylizedTree(-13.8, SIDEWALK_Y, -6.5, 0.92, 2, true));
  group.add(makeStylizedTree(-14.2, SIDEWALK_Y, 16.5, 1.15, 1, false));
  group.add(makeStylizedTree(-11.8, SIDEWALK_Y, -13.0, 1.02, 0, false));

  // Courtyard bench
  group.add(makeBench(-12.6, SIDEWALK_Y, 9.2, Math.PI / 2));

  // Bike rack + 2 parked low-poly bikes
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-13.2, SIDEWALK_Y, -1.6);
  const rackMetal = stdMat(0x525a64, 0.55, 0.55);
  for (let i = 0; i < 4; i++) {
    const hoop = makeBox(0.8, 0.72, 0.07, rackMetal);
    hoop.position.set(0, 0.36, i * 0.9 - 1.35);
    rackGroup.add(hoop);
  }
  const rail = makeBox(0.08, 0.08, 3.1, rackMetal);
  rail.position.set(0, 0.06, 0);
  rackGroup.add(rail);
  group.add(rackGroup);
  group.add(makeLowPolyBike(0x005f50, -13.2, SIDEWALK_Y, -2.5, Math.PI / 2));
  group.add(makeLowPolyBike(0xd9534f, -13.2, SIDEWALK_Y, -0.7, Math.PI / 2 + 0.08));

  // 2) German Street Sign at (-8.1, 0.16, -2.5)
  const signPostGroup = new THREE.Group();
  signPostGroup.position.set(-8.1, SIDEWALK_Y, -2.5);
  const postMat = stdMat(0x9ca6b2, 0.45, 0.65);
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.065, 2.75, 8),
    postMat
  );
  post.position.y = 1.375;
  post.castShadow = true;
  signPostGroup.add(post);

  const streetTex = createSignTexture(['Dr.-Salvador-Allende-Str.'], {
    width: 640,
    height: 140,
    bg: '#f8fafc',
    fg: '#0f294a',
    border: '#1e3a5f',
    fontSize: 44,
  });
  const bladeHolder = makeBox(2.44, 0.56, 0.15, stdMat(0x1e3a5f, 0.6, 0.3));
  bladeHolder.position.set(0, 3.05, 0);
  signPostGroup.add(bladeHolder);
  const bladeFront = makeSignMesh(streetTex, 2.38, 0.52, nightGlows, 0.62);
  bladeFront.position.set(0, 3.05, 0.088);
  signPostGroup.add(bladeFront);
  const bladeBack = makeSignMesh(streetTex, 2.38, 0.52, nightGlows, 0.62);
  bladeBack.position.set(0, 3.05, -0.088);
  bladeBack.rotation.y = Math.PI;
  signPostGroup.add(bladeBack);

  const subTex = createSignTexture(['4'], {
    width: 140,
    height: 120,
    bg: '#103b66',
    fg: '#ffffff',
    border: '#e2e8f0',
    fontSize: 70,
  });
  const subBack = makeBox(0.64, 0.52, 0.15, stdMat(0x103b66, 0.6, 0.25));
  subBack.position.set(0, 2.48, 0);
  signPostGroup.add(subBack);
  const subF = makeSignMesh(subTex, 0.58, 0.48, nightGlows, 0.62);
  subF.position.set(0, 2.48, 0.088);
  signPostGroup.add(subF);
  const subB = makeSignMesh(subTex, 0.58, 0.48, nightGlows, 0.62);
  subB.position.set(0, 2.48, -0.088);
  subB.rotation.y = Math.PI;
  signPostGroup.add(subB);
  group.add(signPostGroup);

  // 3) Opposite Kappel apartment block (+23, 0.16, 2) + parked low-poly cars
  const oppBlock = makePlattenbau(nightGlows, {
    w: 11.4,
    d: 24,
    floors: 5,
    bodyColor: 0xdde3d7,
    accentColor: 0xc29855,
    facing: '-X',
    hasEntrance: false,
    seed: 9,
  });
  oppBlock.position.set(23, SIDEWALK_Y, 2);
  group.add(oppBlock);
  addCollider(colliders, 23, 2, 11.8, 24.4);

  const oppParking = makeBox(4.6, 0.03, 22, stdMat(0x434850, 0.9, 0.02), false, true);
  oppParking.position.set(11.1, SIDEWALK_Y + 0.015, 3);
  group.add(oppParking);
  group.add(makeLowPolyCar(0xc4493b, 10.9, SIDEWALK_Y + 0.02, 10.0, 0));
  group.add(makeLowPolyCar(0x3a6fa0, 10.9, SIDEWALK_Y + 0.02, 3.0, Math.PI));
  group.add(makeLowPolyCar(0xd9b343, 10.9, SIDEWALK_Y + 0.02, -4.0, 0));
  addCollider(colliders, 10.9, 10.0, 1.9, 4.0, 1.6);
  addCollider(colliders, 10.9, 3.0, 1.9, 4.0, 1.6);
  addCollider(colliders, 10.9, -4.0, 1.9, 4.0, 1.6);

  // 4) Tiny ALDI Shop at (+19, 0.16, -42)
  const aldiGroup = new THREE.Group();
  aldiGroup.position.set(19, SIDEWALK_Y, -42);

  const aldiW = 11.2;
  const aldiD = 16.4;
  const aldiH = 5.2;

  // Store body
  const aldiWall = makeBox(aldiW, aldiH, aldiD, stdMat(0xe7e9ed, 0.84, 0.04));
  aldiWall.position.y = aldiH / 2;
  aldiGroup.add(aldiWall);

  // Flat overhang roof + slate fascia
  const fascia = makeBox(aldiW + 1.5, 1.05, aldiD + 1.2, stdMat(0x2f3b4c, 0.72, 0.12));
  fascia.position.set(-0.35, aldiH + 0.45, 0);
  aldiGroup.add(fascia);

  // Iconic ALDI blue/orange/red/cyan stripe trim along front overhang
  const trimBlue = makeBox(0.16, 0.24, aldiD + 1.24, stdMat(0x002b8e, 0.55, 0.1));
  trimBlue.position.set(-aldiW / 2 - 1.08, aldiH + 0.78, 0);
  aldiGroup.add(trimBlue);
  const trimOrange = makeBox(0.16, 0.2, aldiD + 1.24, stdMat(0xff9800, 0.55, 0.1));
  trimOrange.position.set(-aldiW / 2 - 1.08, aldiH + 0.56, 0);
  aldiGroup.add(trimOrange);
  const trimRed = makeBox(0.16, 0.18, aldiD + 1.24, stdMat(0xe53935, 0.55, 0.1));
  trimRed.position.set(-aldiW / 2 - 1.08, aldiH + 0.37, 0);
  aldiGroup.add(trimRed);
  const trimCyan = makeBox(0.16, 0.16, aldiD + 1.24, stdMat(0x40c4ff, 0.55, 0.1));
  trimCyan.position.set(-aldiW / 2 - 1.08, aldiH + 0.2, 0);
  aldiGroup.add(trimCyan);

  // Crisp ALDI Nord facade sign facing boulevard (-X)
  const aldiTex = createAldiSignTexture();
  const aldiSign = makeSignMesh(aldiTex, 5.4, 2.7, nightGlows, 1.05);
  aldiSign.position.set(-aldiW / 2 - 1.2, aldiH + 1.05, 0);
  aldiSign.rotation.y = -Math.PI / 2;
  aldiGroup.add(aldiSign);
  const aldiSignBack = makeBox(0.18, 2.76, 5.48, stdMat(0x001e78, 0.6, 0.1));
  aldiSignBack.position.set(-aldiW / 2 - 1.08, aldiH + 1.05, 0);
  aldiGroup.add(aldiSignBack);

  // Warmly lit storefront glass windows + sliding entrance door frame
  const storeGlow = makeGlowMat(
    nightGlows,
    0xcbe6f2,
    0xffe3a8,
    1.5,
    0.18,
    0.25
  );
  const glassLeft = makeBox(0.12, 3.0, 4.6, storeGlow, false, false);
  glassLeft.position.set(-aldiW / 2 - 0.04, 1.75, 4.5);
  aldiGroup.add(glassLeft);

  const glassRight = makeBox(0.12, 3.0, 4.2, storeGlow, false, false);
  glassRight.position.set(-aldiW / 2 - 0.04, 1.75, -4.6);
  aldiGroup.add(glassRight);

  // Door frame & sliding doors
  const doorFrameMat = stdMat(0x283240, 0.55, 0.45);
  const doorFrame = makeBox(0.26, 2.95, 3.4, doorFrameMat);
  doorFrame.position.set(-aldiW / 2 - 0.08, 1.5, 0.1);
  aldiGroup.add(doorFrame);
  const doorGlass = makeBox(0.14, 2.55, 2.7, storeGlow, false, false);
  doorGlass.position.set(-aldiW / 2 - 0.18, 1.38, 0.1);
  aldiGroup.add(doorGlass);

  // Small awning light strip over entrance
  const entryLight = makeGlowMat(nightGlows, 0xffffff, 0xfff0c4, 1.9, 0.25, 0.2);
  const entryStrip = makeBox(0.65, 0.1, 4.2, entryLight, false, false);
  entryStrip.position.set(-aldiW / 2 - 0.65, aldiH - 0.06, 0.1);
  aldiGroup.add(entryStrip);

  group.add(aldiGroup);
  addCollider(colliders, 19, -42, aldiW + 0.4, aldiD + 0.4);

  // Shopping cart bay outside ALDI (-X, south-ish side)
  const cartBay = new THREE.Group();
  cartBay.position.set(12.2, SIDEWALK_Y, -48.6);
  const bayFrame = stdMat(0x8a95a3, 0.45, 0.65);
  for (const cx of [-1.05, 1.05]) {
    const legA = makeBox(0.08, 2.1, 0.08, bayFrame);
    legA.position.set(cx, 1.05, -1.25);
    cartBay.add(legA);
    const legB = makeBox(0.08, 2.1, 0.08, bayFrame);
    legB.position.set(cx, 1.05, 1.25);
    cartBay.add(legB);
  }
  const bayRoof = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.1, 2.9),
    new THREE.MeshStandardMaterial({
      color: 0xaedbf0,
      transparent: true,
      opacity: 0.52,
      roughness: 0.25,
      metalness: 0.1,
    })
  );
  bayRoof.position.y = 2.12;
  cartBay.add(bayRoof);

  // Nested low-poly shopping carts
  const cartWire = stdMat(0xbac4cf, 0.4, 0.72);
  const cartRed = stdMat(0xe53935, 0.6, 0.12);
  for (let i = 0; i < 4; i++) {
    const cz = -0.65 + i * 0.42;
    const basket = makeBox(0.65, 0.52, 0.85, cartWire);
    basket.position.set(0, 0.66, cz);
    cartBay.add(basket);
    const handle = makeBox(0.68, 0.08, 0.08, cartRed);
    handle.position.set(0, 0.98, cz + 0.44);
    cartBay.add(handle);
  }
  group.add(cartBay);
  addCollider(colliders, 12.2, -48.6, 2.3, 2.8, 2.2);

  // ALDI parking strip + painted lines + 2 parked cars + pylon sign
  const aldiLot = makeBox(5.2, 0.03, 22, stdMat(0x41464f, 0.9, 0.02), false, true);
  aldiLot.position.set(10.8, SIDEWALK_Y + 0.015, -40.5);
  group.add(aldiLot);

  const lineMat = stdMat(0xeef2f6, 0.85, 0.02);
  for (let i = 0; i < 5; i++) {
    const line = makeBox(4.2, 0.02, 0.12, lineMat, false, true);
    line.position.set(10.8, SIDEWALK_Y + 0.032, -31.5 - i * 3.4);
    group.add(line);
  }
  group.add(makeLowPolyCar(0xf0f2f5, 10.6, SIDEWALK_Y + 0.02, -33.2, Math.PI / 2));
  group.add(makeLowPolyCar(0x5f7a61, 10.6, SIDEWALK_Y + 0.02, -39.9, Math.PI / 2));
  addCollider(colliders, 10.6, -33.2, 4.0, 1.9, 1.6);
  addCollider(colliders, 10.6, -39.9, 4.0, 1.9, 1.6);

  // Small ALDI street pylon sign (aligned parallel to street cross-view, pole stops cleanly under box)
  const pylon = makeBox(0.28, 3.26, 0.28, stdMat(0x2f3b4c, 0.6, 0.3));
  pylon.position.set(9.1, SIDEWALK_Y + 1.63, -29.8);
  group.add(pylon);
  const pylonBox = makeBox(2.08, 1.16, 0.24, stdMat(0x001e78, 0.55, 0.1));
  pylonBox.position.set(9.1, SIDEWALK_Y + 3.8, -29.8);
  group.add(pylonBox);
  const pylonFaceA = makeSignMesh(aldiTex, 1.96, 1.06, nightGlows, 1.0);
  pylonFaceA.position.set(9.1, SIDEWALK_Y + 3.8, -29.8 + 0.14);
  group.add(pylonFaceA);
  const pylonFaceB = makeSignMesh(aldiTex, 1.96, 1.06, nightGlows, 1.0);
  pylonFaceB.position.set(9.1, SIDEWALK_Y + 3.8, -29.8 - 0.14);
  pylonFaceB.rotation.y = Math.PI;
  group.add(pylonFaceB);
  addCollider(colliders, 9.1, -29.8, 0.5, 0.5, 4.5);

  // West-side companion residential building opposite ALDI for visual balance
  const westCompanion = makePlattenbau(nightGlows, {
    w: 11.2,
    d: 22,
    floors: 4,
    bodyColor: 0xe9d8c6,
    accentColor: 0x8f6b56,
    facing: '+X',
    hasEntrance: false,
    seed: 15,
  });
  westCompanion.position.set(-22, SIDEWALK_Y, -41);
  group.add(westCompanion);
  addCollider(colliders, -22, -41, 11.6, 22.4);

  return { group, colliders, nightGlows };
}

function makeGruenderzeitBuilding(
  nightGlows: NightGlowRef[],
  opts: {
    w: number;
    d: number;
    floors: number;
    wallColor: number;
    roofColor: number;
    trimColor: number;
    facing: '+X' | '-X';
    seed: number;
  }
): THREE.Group {
  const g = new THREE.Group();
  const h = opts.floors * 3.15 + 1.2;
  const dir = opts.facing === '+X' ? 1 : -1;

  const wallMat = stdMat(opts.wallColor, 0.86, 0.02);
  const trimMat = stdMat(opts.trimColor, 0.82, 0.03);
  const roofMat = stdMat(opts.roofColor, 0.85, 0.04);

  const body = makeBox(opts.w, h, opts.d, wallMat);
  body.position.y = h / 2;
  g.add(body);

  // Ground-floor base molding
  const baseBand = makeBox(opts.w + 0.3, 0.34, opts.d + 0.25, trimMat);
  baseBand.position.y = 3.55;
  g.add(baseBand);

  // Upper cornice
  const cornice = makeBox(opts.w + 0.6, 0.42, opts.d + 0.45, trimMat);
  cornice.position.y = h + 0.08;
  g.add(cornice);

  // Pitched mansard / gabled roof
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(opts.w, opts.d) * 0.68, 3.8, 4),
    roofMat
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(
    (opts.w + 0.5) / Math.max(opts.w, opts.d),
    1,
    (opts.d + 0.5) / Math.max(opts.w, opts.d)
  );
  roof.position.y = h + 2.05;
  roof.castShadow = true;
  g.add(roof);

  // Warm ground-floor shopfront strip
  const shopGlow = makeGlowMat(
    nightGlows,
    0x6d7d8c,
    0xffc978,
    1.25,
    0.08,
    0.3
  );
  const shopWin = makeBox(0.12, 2.3, opts.d - 3.0, shopGlow, false, false);
  shopWin.position.set(dir * (opts.w / 2 + 0.04), 1.65, 0);
  g.add(shopWin);

  // Upper floor windows
  makeWindowGrid(g, nightGlows, {
    rows: opts.floors - 1,
    cols: Math.max(3, Math.floor(opts.d / 3.4)),
    startY: 5.2,
    stepY: 3.1,
    span: opts.d - 3.6,
    winW: 1.35,
    winH: 1.65,
    offsetX: dir * (opts.w / 2 + 0.03),
    facing: opts.facing,
    seed: opts.seed,
  });

  return g;
}

export function buildKioskZone(): KioskZoneResult {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const nightGlows: NightGlowRef[] = [];

  // 1) Chemnitz Döner & Café Kiosk at (+12.5, 0.16, -105)
  const kiosk = new THREE.Group();
  kiosk.position.set(12.5, SIDEWALK_Y, -105);

  const creamMat = stdMat(0xf0e5d2, 0.85, 0.02);
  const timberMat = stdMat(0x8e5d38, 0.84, 0.03);
  const darkRoofMat = stdMat(0x3a322f, 0.82, 0.08);
  const redStripe = stdMat(0xc93b32, 0.78, 0.04);
  const whiteStripe = stdMat(0xfaf6ee, 0.8, 0.03);

  const base = makeBox(5.2, 1.15, 7.6, timberMat);
  base.position.y = 0.575;
  kiosk.add(base);

  const upperBack = makeBox(3.4, 2.35, 7.4, creamMat);
  upperBack.position.set(0.85, 2.3, 0);
  kiosk.add(upperBack);

  // Corner timber posts framing the open serving counter
  for (const pz of [-3.5, 3.5]) {
    const post = makeBox(0.28, 2.45, 0.28, timberMat);
    post.position.set(-2.35, 2.3, pz);
    kiosk.add(post);
  }

  // Warm glowing counter interior
  const interiorGlow = makeGlowMat(
    nightGlows,
    0xffebd0,
    0xffc569,
    1.85,
    0.42,
    0.35
  );
  const backGlow = makeBox(0.18, 1.85, 6.4, interiorGlow, false, false);
  backGlow.position.set(-0.9, 2.15, 0);
  kiosk.add(backGlow);

  // Serving counter ledge facing boulevard
  const ledge = makeBox(0.95, 0.14, 7.8, stdMat(0x5d3d26, 0.78, 0.04));
  ledge.position.set(-2.55, 1.22, 0);
  kiosk.add(ledge);

  // Tiny espresso machine & menu board accents inside
  const espresso = makeBox(0.6, 0.55, 0.85, stdMat(0xb8c0c8, 0.35, 0.72));
  espresso.position.set(-1.7, 1.48, -1.6);
  kiosk.add(espresso);
  const donerCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.18, 0.78, 7),
    stdMat(0x9b5a34, 0.82, 0.04)
  );
  donerCone.position.set(-1.6, 1.65, 1.5);
  kiosk.add(donerCone);

  // Flat overhang roof
  const roof = makeBox(6.2, 0.45, 8.6, darkRoofMat);
  roof.position.set(-0.3, 3.65, 0);
  kiosk.add(roof);

  // Striped red-and-white angled awning over the counter
  const stripeCount = 10;
  const stripeDepth = 8.0 / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const sm = makeBox(
      1.85,
      0.16,
      stripeDepth - 0.02,
      i % 2 === 0 ? redStripe : whiteStripe
    );
    sm.position.set(
      -3.45,
      3.12,
      -4.0 + stripeDepth * (i + 0.5)
    );
    sm.rotation.z = 0.28;
    kiosk.add(sm);
  }

  // Warm fairy bulb string beneath awning
  const bulbMat = makeGlowMat(nightGlows, 0xfff3cc, 0xffd570, 2.5, 0.45, 0.2);
  for (let i = 0; i < 8; i++) {
    const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), bulbMat);
    bulb.position.set(-4.2, 2.82, -3.5 + i * 1.0);
    kiosk.add(bulb);
  }

  // Crisp "CHEMNITZ DÖNER & CAFÉ" sign (exact 4:1 aspect ratio)
  const kioskTex = createSignTexture(['CHEMNITZ DÖNER & CAFÉ', 'FRESH HOT COFFEE'], {
    width: 640,
    height: 160,
    bg: '#591c18',
    fg: '#fff7e6',
    border: '#f5b700',
    accentBar: '#c93b32',
    fontSize: 40,
  });
  const kioskSign = makeSignMesh(kioskTex, 7.2, 1.8, nightGlows, 0.92);
  kioskSign.position.set(-3.5, 4.55, 0);
  kioskSign.rotation.y = -Math.PI / 2;
  kiosk.add(kioskSign);
  const signBack = makeBox(0.18, 1.88, 7.3, darkRoofMat);
  signBack.position.set(-3.36, 4.55, 0);
  kiosk.add(signBack);

  // Subtle cozy courtyard paved patio under kiosk & bistro tables
  const patio = makeBox(9.2, 0.03, 19.5, stdMat(0xcbbca7, 0.92, 0.01), false, true);
  patio.position.set(-0.6, 0.015, 0);
  kiosk.add(patio);

  group.add(kiosk);
  addCollider(colliders, 12.5, -105, 5.4, 7.8);

  // 2 outdoor bistro tables with stools
  for (const tz of [-98.8, -111.2]) {
    const tGroup = new THREE.Group();
    tGroup.position.set(11.6, SIDEWALK_Y, tz);
    const poleMat = stdMat(0x2f353c, 0.55, 0.5);
    const topMat = stdMat(0xf4ede0, 0.78, 0.05);
    const tPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.09, 0.95, 7),
      poleMat
    );
    tPole.position.y = 0.475;
    tPole.castShadow = true;
    tGroup.add(tPole);
    const tTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 0.08, 10),
      topMat
    );
    tTop.position.y = 0.95;
    tTop.castShadow = true;
    tGroup.add(tTop);

    for (const ang of [0.3, Math.PI - 0.3]) {
      const sx = Math.cos(ang) * 0.98;
      const sz = Math.sin(ang) * 0.98;
      const sLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.06, 0.64, 6),
        poleMat
      );
      sLeg.position.set(sx, 0.32, sz);
      tGroup.add(sLeg);
      const seat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8),
        stdMat(0xc93b32, 0.75, 0.05)
      );
      seat.position.set(sx, 0.66, sz);
      tGroup.add(seat);
    }
    group.add(tGroup);
    addCollider(colliders, 11.6, tz, 1.4, 1.4, 1.1);
  }

  // Rotating floating golden coffee cup beacon + glowing ground ring at (+9.2, 0.18, -105)
  const kioskPos = new THREE.Vector3(9.2, 0.18, -105);
  const kioskRing = makeGlowRing(0xf5b700, 1.85);
  kioskRing.position.copy(kioskPos);
  group.add(kioskRing);

  const beaconCup = makeCoffeeCupMesh(1.45, true);
  beaconCup.position.set(9.2, 2.35, -105);
  group.add(beaconCup);

  // 2) Stylized Gründerzeit & pastel apartment facades lining both sides (|x| ~ 22)
  const westRow = [
    { z: -76, d: 16, f: 5, wall: 0xefe0bc, roof: 0x8f4e3c, trim: 0xf7f1e3 },
    { z: -96, d: 17, f: 4, wall: 0xdfa9a0, roof: 0x5c4c4b, trim: 0xf5ebe6 },
    { z: -117, d: 18, f: 5, wall: 0xbdd2c7, roof: 0x4b5c58, trim: 0xf2f4f0 },
    { z: -139, d: 18, f: 4, wall: 0xb8c8d8, roof: 0x4d5666, trim: 0xf0f4f8 },
  ];
  for (let i = 0; i < westRow.length; i++) {
    const b = westRow[i];
    const mesh = makeGruenderzeitBuilding(nightGlows, {
      w: 11.8,
      d: b.d,
      floors: b.f,
      wallColor: b.wall,
      roofColor: b.roof,
      trimColor: b.trim,
      facing: '+X',
      seed: 20 + i * 7,
    });
    mesh.position.set(-22, SIDEWALK_Y, b.z);
    group.add(mesh);
    addCollider(colliders, -22, b.z, 12.2, b.d + 0.4);
  }

  const eastRow = [
    { z: -76, d: 18, f: 4, wall: 0xe6d4b3, roof: 0x7b4e3c, trim: 0xf7f1e3 },
    { z: -135, d: 22, f: 5, wall: 0xd9b8b2, roof: 0x564c52, trim: 0xf5ecea },
  ];
  for (let i = 0; i < eastRow.length; i++) {
    const b = eastRow[i];
    const mesh = makeGruenderzeitBuilding(nightGlows, {
      w: 11.8,
      d: b.d,
      floors: b.f,
      wallColor: b.wall,
      roofColor: b.roof,
      trimColor: b.trim,
      facing: '-X',
      seed: 45 + i * 9,
    });
    mesh.position.set(22, SIDEWALK_Y, b.z);
    group.add(mesh);
    addCollider(colliders, 22, b.z, 12.2, b.d + 0.4);
  }

  // Kiosk courtyard autumn trees
  group.add(makeStylizedTree(15.5, SIDEWALK_Y, -92, 1.05, 2));
  group.add(makeStylizedTree(16.0, SIDEWALK_Y, -118, 1.0, 0));

  const animate = (elapsed: number) => {
    kioskRing.rotation.z = 0;
    const pulse = 1 + Math.sin(elapsed * 3.1) * 0.08;
    kioskRing.scale.set(pulse, 1, pulse);
    beaconCup.rotation.y = elapsed * 1.45;
    beaconCup.position.y = 2.35 + Math.sin(elapsed * 2.6) * 0.24;
  };

  return { group, colliders, nightGlows, kioskPos, kioskRing, animate };
}

function makePlanterBox(x: number, y: number, z: number, color = 0x889966): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const stone = makeBox(2.2, 0.58, 2.2, stdMat(0x9b958b, 0.88, 0.02));
  stone.position.y = 0.29;
  g.add(stone);

  const soil = makeBox(1.88, 0.08, 1.88, stdMat(0x524034, 0.94, 0.01), false, true);
  soil.position.y = 0.58;
  g.add(soil);

  const shrub = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.68, 0),
    stdMat(color, 0.88, 0.02)
  );
  shrub.position.set(0, 0.96, 0);
  shrub.scale.set(1.15, 0.82, 1.1);
  shrub.castShadow = true;
  g.add(shrub);

  const flowerMat = stdMat(0xe57c5e, 0.8, 0.03);
  for (const [fx, fz] of [
    [-0.58, 0.55],
    [0.52, -0.45],
    [0.35, 0.58],
  ]) {
    const f = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), flowerMat);
    f.position.set(fx, 0.72, fz);
    g.add(f);
  }
  return g;
}

function makeGlobeLamp(
  nightGlows: NightGlowRef[],
  x: number,
  y: number,
  z: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const poleMat = stdMat(0x2f363e, 0.55, 0.52);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.14, 4.1, 7),
    poleMat
  );
  pole.position.y = 2.05;
  pole.castShadow = true;
  g.add(pole);

  const globeMat = makeGlowMat(
    nightGlows,
    0xfff3d4,
    0xffcf7a,
    2.4,
    0.35,
    0.22
  );
  const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), globeMat);
  globe.position.y = 4.25;
  g.add(globe);

  return g;
}

function buildNischelMonument(nightGlows: NightGlowRef[]): THREE.Group {
  const g = new THREE.Group();

  const graniteDark = stdMat(0x4d4b4f, 0.88, 0.06);
  const graniteMid = stdMat(0x766c69, 0.86, 0.04);
  const porphyry = stdMat(0x8c7c77, 0.88, 0.03);
  const bronze = stdMat(0x3f332b, 0.54, 0.36);
  const bronzeHighlight = stdMat(0x524236, 0.48, 0.4);

  // Tiered granite plaza podium
  const step1 = makeBox(11.4, 0.45, 13.8, porphyry);
  step1.position.y = 0.225;
  g.add(step1);
  const step2 = makeBox(9.2, 0.65, 11.0, graniteMid);
  step2.position.y = 0.775;
  g.add(step2);

  // Main pedestal beneath the sculpted head
  const pedestal = makeBox(6.0, 3.8, 6.4, graniteDark);
  pedestal.position.set(0.6, 2.95, 0);
  g.add(pedestal);

  // Iconic modernist backdrop wall slab behind the monument
  const backdrop = makeBox(1.5, 11.8, 10.6, graniteMid);
  backdrop.position.set(-3.2, 6.2, 0);
  g.add(backdrop);
  const backdropTrim = makeBox(1.7, 0.38, 10.9, bronze);
  backdropTrim.position.set(-3.2, 12.15, 0);
  g.add(backdropTrim);

  // Subtle decorative engraved bands on backdrop slab
  const goldLine = stdMat(0x8e7246, 0.6, 0.35);
  for (let i = 0; i < 4; i++) {
    const line = makeBox(0.08, 0.14, 7.6, goldLine, false, false);
    line.position.set(-2.42, 9.8 - i * 0.55, 0);
    g.add(line);
  }

  // Iconic faceted dark-bronze sculpted head ("Der Nischel") facing +X
  const head = new THREE.Group();
  head.position.set(0.7, 8.2, 0);

  // Massive geometric cranium / skull mass
  const cranium = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.85, 0),
    bronze
  );
  cranium.scale.set(0.95, 1.16, 1.04);
  cranium.position.set(-0.2, 0.85, 0);
  cranium.castShadow = true;
  head.add(cranium);

  // Broad iconic brow & forehead slab
  const forehead = makeBox(1.8, 1.45, 3.5, bronzeHighlight);
  forehead.position.set(1.55, 1.55, 0);
  forehead.rotation.z = -0.14;
  head.add(forehead);

  const browRidge = makeBox(0.95, 0.52, 3.15, bronzeHighlight);
  browRidge.position.set(2.38, 0.78, 0);
  head.add(browRidge);

  // Deep recessed eye sockets for dramatic low-poly shadow read
  const socketMat = stdMat(0x211b17, 0.85, 0.1);
  for (const ez of [-0.72, 0.72]) {
    const socket = makeBox(0.45, 0.48, 0.82, socketMat, false, false);
    socket.position.set(2.26, 0.28, ez);
    head.add(socket);
  }

  // Prominent faceted nose bridge & cheekbones
  const nose = makeBox(1.1, 1.15, 0.68, bronzeHighlight);
  nose.position.set(2.55, -0.15, 0);
  nose.rotation.z = 0.22;
  head.add(nose);

  for (const cz of [-1.25, 1.25]) {
    const cheek = makeBox(1.25, 0.9, 1.05, bronzeHighlight);
    cheek.position.set(1.85, -0.35, cz);
    cheek.rotation.y = cz > 0 ? -0.25 : 0.25;
    head.add(cheek);
  }

  // Thick swept low-poly mustache
  for (const mz of [-0.75, 0.75]) {
    const stache = makeBox(0.85, 0.58, 1.45, bronze);
    stache.position.set(2.32, -0.95, mz);
    stache.rotation.x = mz > 0 ? 0.24 : -0.24;
    stache.rotation.y = mz > 0 ? -0.18 : 0.18;
    head.add(stache);
  }

  // Sweeping heroic low-poly beard cascading into the pedestal
  const beardMain = new THREE.Mesh(
    new THREE.ConeGeometry(2.65, 4.1, 7),
    bronze
  );
  beardMain.rotation.x = Math.PI;
  beardMain.rotation.y = 0.22;
  beardMain.scale.set(0.95, 1.0, 1.15);
  beardMain.position.set(0.95, -2.3, 0);
  beardMain.castShadow = true;
  head.add(beardMain);

  const beardFront = makeBox(1.6, 2.35, 2.65, bronzeHighlight);
  beardFront.position.set(1.75, -1.9, 0);
  beardFront.rotation.z = 0.24;
  head.add(beardFront);

  // Sweeping faceted hair crown & lion-like side locks
  for (const hz of [-2.25, 2.25]) {
    const sideHair = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.45, 0),
      bronze
    );
    sideHair.scale.set(1.1, 1.65, 0.78);
    sideHair.position.set(-0.1, -0.1, hz);
    sideHair.castShadow = true;
    head.add(sideHair);
  }
  const backHair = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.2, 0),
    bronze
  );
  backHair.scale.set(0.95, 1.25, 1.35);
  backHair.position.set(-1.35, 0.35, 0);
  head.add(backHair);

  g.add(head);

  // Warm uplights embedded at pedestal base
  const uplightMat = makeGlowMat(
    nightGlows,
    0xffe6b3,
    0xffbe5e,
    2.6,
    0.15,
    0.25
  );
  for (const uz of [-2.1, 0, 2.1]) {
    const ul = makeBox(0.55, 0.14, 0.65, uplightMat, false, false);
    ul.position.set(3.85, 1.14, uz);
    g.add(ul);
  }

  // Crisp "KARL-MARX-MONUMENT" plaque facing +X
  const plaqueTex = createSignTexture(['KARL-MARX-MONUMENT', '"DER NISCHEL" • CHEMNITZ'], {
    width: 640,
    height: 150,
    bg: '#2b2522',
    fg: '#f6e7c6',
    border: '#c29b59',
    fontSize: 42,
  });
  const plaque = makeSignMesh(plaqueTex, 4.4, 1.05, nightGlows, 0.65);
  plaque.position.set(3.64, 2.8, 0);
  plaque.rotation.y = Math.PI / 2;
  g.add(plaque);

  return g;
}

function buildRoterTurm(nightGlows: NightGlowRef[]): THREE.Group {
  const g = new THREE.Group();

  const porphyryBase = stdMat(0x6e4842, 0.9, 0.03);
  const redBrick = stdMat(0xa84b3a, 0.86, 0.03);
  const stoneTrim = stdMat(0xc8bfb2, 0.84, 0.02);
  const spireGreen = stdMat(0x2e6659, 0.72, 0.14);
  const darkMetal = stdMat(0x2b3036, 0.5, 0.55);

  // Octagonal stone plaza pad
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 5.9, 0.36, 8),
    stoneTrim
  );
  pad.position.y = 0.18;
  pad.receiveShadow = true;
  g.add(pad);

  // Darker porphyry rubble-stone lower base
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(4.15, 4.45, 5.2, 8),
    porphyryBase
  );
  base.position.y = 2.95;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Terracotta-red masonry shaft
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(3.85, 4.15, 11.4, 8),
    redBrick
  );
  shaft.position.y = 11.2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Decorative stone bands
  for (const by of [5.6, 11.2, 16.5]) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(4.32, 4.32, 0.42, 8),
      stoneTrim
    );
    band.position.y = by;
    band.castShadow = true;
    g.add(band);
  }

  // Projecting gallery cornice near top
  const cornice = new THREE.Mesh(
    new THREE.CylinderGeometry(4.65, 4.25, 0.95, 8),
    stoneTrim
  );
  cornice.position.y = 17.2;
  cornice.castShadow = true;
  g.add(cornice);

  // Tall green-slate pointed spire roof
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(4.55, 11.2, 8),
    spireGreen
  );
  spire.position.y = 23.2;
  spire.castShadow = true;
  g.add(spire);

  // Finial sphere + needle
  const finial = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    stdMat(0xd9a738, 0.42, 0.65)
  );
  finial.position.y = 29.0;
  g.add(finial);
  const needle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.12, 2.2, 6),
    darkMetal
  );
  needle.position.y = 30.1;
  g.add(needle);

  // Warm glowing narrow window slits around shaft
  const slitGlow = makeGlowMat(
    nightGlows,
    0xffe6b0,
    0xffb94f,
    2.2,
    0.25,
    0.3
  );
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3 + 0.35;
    const wy = 7.4 + (i % 3) * 3.1;
    const slit = makeBox(0.32, 1.35, 0.2, slitGlow, false, false);
    slit.position.set(Math.sin(ang) * 3.98, wy, Math.cos(ang) * 3.98);
    slit.rotation.y = ang;
    g.add(slit);
  }

  // Arched wooden doorway facing -X
  const door = makeBox(0.28, 2.4, 1.35, stdMat(0x523624, 0.85, 0.04));
  door.position.set(-4.32, 1.55, 0);
  g.add(door);

  // Crisp "ROTER TURM" plaque pedestal in front facing -X
  const plaquePed = makeBox(0.7, 1.6, 2.9, stoneTrim);
  plaquePed.position.set(-5.8, 0.8, 0);
  g.add(plaquePed);
  const plaqueTex = createSignTexture(['ROTER TURM', 'CHEMNITZ • EST. 1140'], {
    width: 512,
    height: 140,
    bg: '#5b221a',
    fg: '#fdf3e7',
    border: '#d6a45b',
    fontSize: 44,
  });
  const plaque = makeSignMesh(plaqueTex, 2.6, 0.72, nightGlows, 0.72);
  plaque.position.set(-6.2, 1.12, 0);
  plaque.rotation.y = -Math.PI / 2;
  g.add(plaque);

  return g;
}

export function buildCityPlazaZone(): CityPlazaZoneResult {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const nightGlows: NightGlowRef[] = [];

  // Widened warm cobblestone plazas (|x| up to 32) flanking boulevard
  const plazaCobble = stdMat(0xbeb2a2, 0.9, 0.02);
  const plazaWest = makeBox(24.5, 0.04, 108, plazaCobble, false, true);
  plazaWest.position.set(-19.75, SIDEWALK_Y + 0.01, -210);
  group.add(plazaWest);
  const plazaEast = makeBox(24.5, 0.04, 108, plazaCobble, false, true);
  plazaEast.position.set(19.75, SIDEWALK_Y + 0.01, -210);
  group.add(plazaEast);

  // Subtle decorative granite paving bands across the plazas
  const bandMat = stdMat(0xa19688, 0.9, 0.02);
  for (let z = -168; z >= -252; z -= 14) {
    const bw = makeBox(22, 0.05, 0.65, bandMat, false, true);
    bw.position.set(-20.2, SIDEWALK_Y + 0.012, z);
    group.add(bw);
    const be = makeBox(22, 0.05, 0.65, bandMat, false, true);
    be.position.set(20.2, SIDEWALK_Y + 0.012, z);
    group.add(be);
  }

  // 1) Karl-Marx-Monument ("Der Nischel") at (-21, 0.16, -205)
  const nischel = buildNischelMonument(nightGlows);
  nischel.position.set(-21, SIDEWALK_Y, -205);
  group.add(nischel);
  addCollider(colliders, -21, -205, 9.6, 11.4);

  // 2) Roter Turm at (+22, 0.16, -228)
  const tower = buildRoterTurm(nightGlows);
  tower.position.set(22, SIDEWALK_Y, -228);
  group.add(tower);
  addCollider(colliders, 22, -228, 9.0, 9.0);
  addCollider(colliders, 16.2, -228, 0.9, 3.0, 1.8);

  // 3) CVAG Haltestelle Zentrum at (-8.6, 0.16, -175)
  const tramStopPos = new THREE.Vector3(-8.6, SIDEWALK_Y, -175);
  const tramRing = makeGlowRing(0x38bdf8, 1.9);
  tramRing.position.set(-8.6, SIDEWALK_Y + 0.03, -175);
  group.add(tramRing);

  const shelter = new THREE.Group();
  shelter.position.set(-10.8, SIDEWALK_Y, -175);
  const cvagBlue = stdMat(0x0f5fa6, 0.62, 0.25);
  const steelDark = stdMat(0x2d3540, 0.52, 0.5);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xaedcf5,
    transparent: true,
    opacity: 0.4,
    roughness: 0.18,
    metalness: 0.1,
  });

  // Shelter frame + cantilevered blue-metal roof
  const sRoof = makeBox(2.4, 0.22, 6.2, cvagBlue);
  sRoof.position.set(0.15, 2.85, 0);
  shelter.add(sRoof);

  const sLight = makeGlowMat(nightGlows, 0xeef9ff, 0xbae6fd, 2.2, 0.35, 0.2);
  const sStrip = makeBox(0.45, 0.08, 4.8, sLight, false, false);
  sStrip.position.set(0.35, 2.71, 0);
  shelter.add(sStrip);

  for (const sz of [-2.8, 0, 2.8]) {
    const col = makeBox(0.14, 2.8, 0.14, steelDark);
    col.position.set(-0.75, 1.4, sz);
    shelter.add(col);
  }
  const backGlass = makeBox(0.08, 2.35, 5.4, glassMat, false, false);
  backGlass.position.set(-0.75, 1.42, 0);
  shelter.add(backGlass);

  // Shelter wooden bench
  shelter.add(makeBench(-0.22, 0, 0, Math.PI / 2));

  // Illuminated timetable panel on north end of shelter (matches CVAG C11!)
  const ttTex = createSignTexture(
    ['HALTESTELLE ZENTRUM', 'LINIE C11 → TU CHEMNITZ', 'ALLE 5 MIN'],
    {
      width: 420,
      height: 220,
      bg: '#0f2d4c',
      fg: '#f8fafc',
      border: '#38bdf8',
      accentBar: '#f5b700',
      fontSize: 30,
    }
  );
  const ttPanel = makeSignMesh(ttTex, 1.52, 0.8, nightGlows, 0.9);
  ttPanel.position.set(0.25, 1.65, 2.86);
  shelter.add(ttPanel);
  const ttFrame = makeBox(1.6, 0.88, 0.1, steelDark);
  ttFrame.position.set(0.25, 1.65, 2.79);
  shelter.add(ttFrame);

  group.add(shelter);
  addCollider(colliders, -11.5, -175, 0.6, 5.8, 2.9);

  // Iconic yellow German "H" tram stop sign near curb (pole stops cleanly under housing!)
  const hPost = new THREE.Group();
  hPost.position.set(-8.2, SIDEWALK_Y, -171.2);
  const hpStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.065, 2.72, 7),
    steelDark
  );
  hpStem.position.y = 1.36;
  hpStem.castShadow = true;
  hPost.add(hpStem);

  const hTex = createSignTexture(['H'], {
    width: 192,
    height: 192,
    bg: '#facc15',
    fg: '#15803d',
    border: '#15803d',
    fontSize: 124,
  });
  const hRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.08, 16),
    stdMat(0x15803d, 0.6, 0.1)
  );
  hRing.rotation.x = Math.PI / 2;
  hRing.position.y = 3.15;
  hPost.add(hRing);
  const hFaceF = makeSignMesh(hTex, 0.72, 0.72, nightGlows, 0.78);
  hFaceF.position.set(0, 3.15, 0.055);
  hPost.add(hFaceF);
  const hFaceB = makeSignMesh(hTex, 0.72, 0.72, nightGlows, 0.78);
  hFaceB.position.set(0, 3.15, -0.055);
  hFaceB.rotation.y = Math.PI;
  hPost.add(hFaceB);
  group.add(hPost);

  // Globe streetlamps, planter boxes & benches across both plazas
  const lampCoords: [number, number][] = [
    [-11.8, -186],
    [-11.8, -224],
    [-11.8, -248],
    [11.8, -186],
    [11.8, -210],
    [11.8, -248],
  ];
  for (const [lx, lz] of lampCoords) {
    group.add(makeGlobeLamp(nightGlows, lx, SIDEWALK_Y, lz));
  }

  const planters: [number, number, number][] = [
    [-13.5, -189, 0x7c9858],
    [-13.5, -221, 0xcf8d3e],
    [13.8, -182, 0x729356],
    [13.8, -206, 0xcf6a3f],
    [13.8, -248, 0x8ca653],
  ];
  for (const [px, pz, col] of planters) {
    group.add(makePlanterBox(px, SIDEWALK_Y, pz, col));
    addCollider(colliders, px, pz, 2.3, 2.3, 1.3);
  }

  group.add(makeBench(-13.2, SIDEWALK_Y, -195, Math.PI / 2));
  group.add(makeBench(-13.2, SIDEWALK_Y, -215, Math.PI / 2));
  group.add(makeBench(13.2, SIDEWALK_Y, -196, -Math.PI / 2));
  group.add(makeBench(13.2, SIDEWALK_Y, -238, -Math.PI / 2));

  // Decorative plaza trees
  group.add(makeStylizedTree(-25.5, SIDEWALK_Y, -172, 1.2, 0));
  group.add(makeStylizedTree(-25.5, SIDEWALK_Y, -240, 1.15, 2));
  group.add(makeStylizedTree(26.0, SIDEWALK_Y, -176, 1.18, 1));
  group.add(makeStylizedTree(26.0, SIDEWALK_Y, -252, 1.12, 0));

  // Distant framing buildings kept back behind the widened plazas (|x| ~ 37)
  const bgColors = [0xd8d3cb, 0xc8cfd6, 0xdfd0be];
  for (let i = 0; i < 3; i++) {
    const z = -176 - i * 34;
    const wb = makeGruenderzeitBuilding(nightGlows, {
      w: 11,
      d: 22,
      floors: 5,
      wallColor: bgColors[i],
      roofColor: 0x4f565e,
      trimColor: 0xf1ece4,
      facing: '+X',
      seed: 70 + i * 5,
    });
    wb.position.set(-37.5, SIDEWALK_Y, z);
    group.add(wb);

    const eb = makeGruenderzeitBuilding(nightGlows, {
      w: 11,
      d: 22,
      floors: 4 + (i % 2),
      wallColor: bgColors[(i + 1) % 3],
      roofColor: 0x5c4a46,
      trimColor: 0xf1ece4,
      facing: '-X',
      seed: 90 + i * 5,
    });
    eb.position.set(37.5, SIDEWALK_Y, z);
    group.add(eb);
  }

  const animate = (elapsed: number) => {
    const pulse = 1 + Math.sin(elapsed * 3.0) * 0.08;
    tramRing.scale.set(pulse, 1, pulse);
  };

  return { group, colliders, nightGlows, tramStopPos, tramRing, animate };
}

function makePatioUmbrella(
  x: number,
  y: number,
  z: number,
  color: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 2.75, 6),
    stdMat(0x3a4047, 0.55, 0.45)
  );
  pole.position.y = 1.375;
  pole.castShadow = true;
  g.add(pole);

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(2.05, 0.72, 8),
    stdMat(color, 0.78, 0.02)
  );
  canopy.position.y = 2.8;
  canopy.castShadow = true;
  g.add(canopy);

  // Picnic table underneath
  const wood = stdMat(0xa87a4a, 0.84, 0.02);
  const top = makeBox(1.8, 0.1, 1.0, wood);
  top.position.y = 0.76;
  g.add(top);
  for (const bz of [-0.72, 0.72]) {
    const bench = makeBox(1.8, 0.08, 0.3, wood);
    bench.position.set(0, 0.46, bz);
    g.add(bench);
  }
  return g;
}

export function buildCampusZone(): CampusZoneResult {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const nightGlows: NightGlowRef[] = [];

  // Lush campus courtyard lawn + central geometric stone promenade (z = -272 to -365)
  const lawnMat = stdMat(0x6d965c, 0.92, 0.01);
  const lawnW = makeBox(32, 0.04, 102, lawnMat, false, true);
  lawnW.position.set(-24.5, SIDEWALK_Y - 0.02, -322);
  group.add(lawnW);
  const lawnE = makeBox(32, 0.04, 102, lawnMat, false, true);
  lawnE.position.set(24.5, SIDEWALK_Y - 0.02, -322);
  group.add(lawnE);

  const promMat = stdMat(0xcfd1ce, 0.88, 0.02);
  const prom = makeBox(17.5, 0.04, 96, promMat, false, true);
  prom.position.set(0, SIDEWALK_Y - 0.02, -320);
  group.add(prom);

  // Crisp TU teal paving accent strips along promenade edges
  const promAccent = stdMat(TU_TEAL, 0.8, 0.05);
  for (const ax of [-8.4, 8.4]) {
    const strip = makeBox(0.55, 0.05, 76, promAccent, false, true);
    strip.position.set(ax, SIDEWALK_Y - 0.01, -310);
    group.add(strip);
  }

  // 1) TU Chemnitz Entrance Archway at z = -274
  const arch = new THREE.Group();
  arch.position.set(0, SIDEWALK_Y, -274);
  const charcoal = stdMat(0x2b3137, 0.65, 0.25);
  const teal = stdMat(TU_TEAL, 0.62, 0.14);

  for (const px of [-9.4, 9.4]) {
    const pillar = makeBox(1.6, 8.2, 1.8, charcoal);
    pillar.position.set(px, 4.1, 0);
    arch.add(pillar);
    const accentFin = makeBox(0.32, 7.2, 2.05, teal);
    accentFin.position.set(px + (px < 0 ? 0.82 : -0.82), 3.6, 0);
    arch.add(accentFin);
    addCollider(colliders, px, -274, 1.8, 2.0);
  }

  // Cantilevered lintel spanning cleanly overhead (inner clearance x in [-8.4, +8.4])
  const beam = makeBox(21.6, 2.3, 2.1, charcoal);
  beam.position.set(0, 7.75, 0);
  arch.add(beam);
  const tealBar = makeBox(21.8, 0.34, 2.24, teal);
  tealBar.position.set(0, 6.65, 0);
  arch.add(tealBar);

  const archGlow = makeGlowMat(nightGlows, 0xbcf5e6, 0x2dd4bf, 1.8, 0.25, 0.25);
  const archStrip = makeBox(17.2, 0.08, 0.35, archGlow, false, false);
  archStrip.position.set(0, 6.46, 0);
  arch.add(archStrip);

  const archTex = createSignTexture(
    ['TU CHEMNITZ', 'REICHENHAINER STR. 70'],
    {
      width: 1024,
      height: 160,
      bg: '#005f50',
      fg: '#ffffff',
      border: '#d1fae5',
      fontSize: 48,
    }
  );
  const archSignF = makeSignMesh(archTex, 12.8, 2.0, nightGlows, 0.92);
  archSignF.position.set(0, 7.72, 1.12);
  arch.add(archSignF);
  const archSignB = makeSignMesh(archTex, 12.8, 2.0, nightGlows, 0.92);
  archSignB.position.set(0, 7.72, -1.12);
  archSignB.rotation.y = Math.PI;
  arch.add(archSignB);

  group.add(arch);

  // 2) Mensa Patio at (-21, 0.16, -305)
  const mensa = new THREE.Group();
  mensa.position.set(-21, SIDEWALK_Y, -305);

  const concrete = stdMat(0xd4d7da, 0.86, 0.03);
  const mensaLower = makeBox(10.5, 4.0, 22, concrete);
  mensaLower.position.set(-1.2, 2.0, 0);
  mensa.add(mensaLower);

  // Cantilevered upper volume jutting toward the promenade
  const mensaUpper = makeBox(13.2, 4.2, 24.5, concrete);
  mensaUpper.position.set(0.2, 6.1, 0);
  mensa.add(mensaUpper);

  const mensaTealTrim = makeBox(13.5, 0.45, 24.8, teal);
  mensaTealTrim.position.set(0.2, 8.2, 0);
  mensa.add(mensaTealTrim);

  // Wide glass dining windows glowing warmly at night
  const mensaGlass = makeGlowMat(
    nightGlows,
    0x7c97aa,
    0xffd185,
    1.5,
    0.12,
    0.26
  );
  const glassLower = makeBox(0.14, 3.1, 18.4, mensaGlass, false, false);
  glassLower.position.set(4.1, 1.85, 0);
  mensa.add(glassLower);
  const glassUpper = makeBox(0.14, 2.9, 21.0, mensaGlass, false, false);
  glassUpper.position.set(6.82, 6.0, 0);
  mensa.add(glassUpper);

  // Bold "MENSA" sign (exact 560:128 = 4.375:1 aspect ratio)
  const mensaTex = createSignTexture(['MENSA • TU CHEMNITZ'], {
    width: 560,
    height: 128,
    bg: '#005f50',
    fg: '#ffffff',
    border: '#ffffff',
    fontSize: 44,
  });
  const mensaSign = makeSignMesh(mensaTex, 6.3, 1.44, nightGlows, 0.9);
  mensaSign.position.set(6.9, 7.55, 0);
  mensaSign.rotation.y = Math.PI / 2;
  mensa.add(mensaSign);

  // Wooden patio deck extending east toward promenade
  const deck = makeBox(6.8, 0.08, 22, stdMat(0xb08a60, 0.88, 0.02), false, true);
  deck.position.set(7.4, 0.04, 0);
  mensa.add(deck);

  group.add(mensa);
  addCollider(colliders, -22.2, -305, 11.0, 22.4);

  // Colorful patio umbrellas & picnic benches on Mensa patio
  const umbrellaColors = [0x005f50, 0xf5b700, 0xe05a47, 0x3b82f6];
  for (let i = 0; i < 4; i++) {
    const uz = -296.5 - i * 5.6;
    const ux = i % 2 === 0 ? -12.6 : -13.6;
    group.add(makePatioUmbrella(ux, SIDEWALK_Y + 0.08, uz, umbrellaColors[i]));
    addCollider(colliders, ux, uz, 1.6, 1.6, 1.2);
  }

  // 3) Universitätsbibliothek at (+21, 0.16, -305)
  const bib = new THREE.Group();
  bib.position.set(21, SIDEWALK_Y, -305);

  const brickMat = stdMat(0xa66249, 0.88, 0.02);
  const limeMat = stdMat(0xe5dfd3, 0.84, 0.02);

  const bibBody = makeBox(12.2, 11.4, 24.5, brickMat);
  bibBody.position.y = 5.7;
  bib.add(bibBody);

  // Limestone horizontal bands + wide ribbon glass bands
  const bibGlass = makeGlowMat(
    nightGlows,
    0x6e8599,
    0xffe0a3,
    1.35,
    0.08,
    0.26
  );
  for (const wy of [2.6, 5.8, 9.0]) {
    const band = makeBox(12.5, 0.38, 24.8, limeMat);
    band.position.y = wy - 1.05;
    bib.add(band);
    const ribbon = makeBox(0.14, 1.75, 21.8, bibGlass, false, false);
    ribbon.position.set(-6.12, wy, 0);
    bib.add(ribbon);
  }
  const bibRoof = makeBox(12.8, 0.55, 25.2, limeMat);
  bibRoof.position.y = 11.55;
  bib.add(bibRoof);

  const bibTex = createSignTexture(['BIBLIOTHEK'], {
    width: 512,
    height: 120,
    bg: '#1f2937',
    fg: '#ffffff',
    border: '#005f50',
    accentBar: '#005f50',
    fontSize: 56,
  });
  const bibSign = makeSignMesh(bibTex, 6.15, 1.44, nightGlows, 0.9);
  bibSign.position.set(-6.24, 10.65, 0);
  bibSign.rotation.y = -Math.PI / 2;
  bib.add(bibSign);

  // Small entrance canopy
  const bibCanopy = makeBox(2.2, 0.28, 6.2, teal);
  bibCanopy.position.set(-6.9, 3.6, 0);
  bib.add(bibCanopy);

  group.add(bib);
  addCollider(colliders, 21, -305, 12.6, 25.0);

  // Bike rack in front of library
  const bibBikes = new THREE.Group();
  bibBikes.position.set(11.6, SIDEWALK_Y, -310);
  bibBikes.add(makeLowPolyBike(0x2563eb, 0, 0, -1.2, 0.1));
  bibBikes.add(makeLowPolyBike(0xf59e0b, 0.4, 0, 0.6, -0.05));
  group.add(bibBikes);

  // 4) Zentrales Hörsaalgebäude (Grand Vista Goal!) at (0, 0.16, -356)
  const hall = new THREE.Group();
  hall.position.set(0, SIDEWALK_Y, -356);

  // Wide inviting stepped entrance ramp matching getGroundHeight()
  // World z = -345 .. -349.5 -> local z = +11 .. +6.5, rising from y=0 to +1.0
  const stairCount = 6;
  const stairMat = stdMat(0xcacbc8, 0.86, 0.02);
  for (let i = 0; i < stairCount; i++) {
    const t = (i + 1) / stairCount;
    const h = t * 1.0;
    const step = makeBox(18.4, h, 4.6 / stairCount + 0.08, stairMat);
    step.position.set(0, h / 2, 11.0 - (i + 0.5) * (4.5 / stairCount));
    hall.add(step);
  }

  // Elevated grand terrace deck
  const terrace = makeBox(34, 1.0, 14, stairMat);
  terrace.position.set(0, 0.5, 0);
  hall.add(terrace);

  // Main symmetrical lecture hall body
  const hallLight = stdMat(0xdce0e3, 0.84, 0.04);
  const hallMain = makeBox(31, 12.6, 13.5, hallLight);
  hallMain.position.set(0, 7.2, -0.5);
  hall.add(hallMain);

  // Central recessed glowing glass atrium
  const atriumGlow = makeGlowMat(
    nightGlows,
    0x78a0ad,
    0xffe19c,
    1.65,
    0.16,
    0.22
  );
  const atrium = makeBox(14.6, 9.2, 0.25, atriumGlow, false, false);
  atrium.position.set(0, 5.8, 6.28);
  hall.add(atrium);

  // Bold symmetrical TU Chemnitz green (#005F50) architectural fins
  for (let i = 0; i < 6; i++) {
    const lx = -13.6 + i * 1.5;
    const finL = makeBox(0.45, 11.4, 1.3, teal);
    finL.position.set(lx, 7.1, 6.6);
    hall.add(finL);
    const finR = makeBox(0.45, 11.4, 1.3, teal);
    finR.position.set(-lx, 7.1, 6.6);
    hall.add(finR);
  }

  // Entrance canopy + glowing soffit
  const canopy = makeBox(18.0, 0.55, 3.8, charcoal);
  canopy.position.set(0, 4.9, 7.9);
  hall.add(canopy);
  const soffit = makeGlowMat(nightGlows, 0xfff5db, 0xffd37a, 2.2, 0.35, 0.2);
  const soffitMesh = makeBox(15.2, 0.1, 2.4, soffit, false, false);
  soffitMesh.position.set(0, 4.6, 7.7);
  hall.add(soffitMesh);

  // Roofline TU teal band & parapet
  const roofBand = makeBox(32.2, 0.72, 14.4, teal);
  roofBand.position.set(0, 13.7, -0.5);
  hall.add(roofBand);

  // Bold "HÖRSAALGEBÄUDE • TU CHEMNITZ" crowning sign mounted cleanly in front of vertical fins
  const hallTex = createSignTexture(
    ['HÖRSAALGEBÄUDE • TU CHEMNITZ', 'ZENTRALES HÖRSAAL- & SEMINARGEBÄUDE'],
    {
      width: 1024,
      height: 160,
      bg: '#005f50',
      fg: '#ffffff',
      border: '#f5b700',
      fontSize: 42,
    }
  );
  const hallSignBacking = makeBox(16.3, 2.68, 0.18, charcoal);
  hallSignBacking.position.set(0, 12.0, 7.31);
  hall.add(hallSignBacking);
  const hallSign = makeSignMesh(hallTex, 16.0, 2.5, nightGlows, 0.96);
  hallSign.position.set(0, 12.0, 7.42);
  hall.add(hallSign);

  group.add(hall);
  // Keep front wall collider behind z = -349.5 so players can walk right up the stairs!
  addCollider(colliders, 0, -356.5, 31.4, 13.6);

  // Tall glowing golden beacon & animated finish portal ring at (0, 0.18, -337)
  const campusGoalPos = new THREE.Vector3(0, 0.18, -337);
  const goalPortal = new THREE.Group();
  goalPortal.position.copy(campusGoalPos);

  const groundRing = makeGlowRing(0xf5b700, 3.3);
  goalPortal.add(groundRing);

  const outerArchMat = new THREE.MeshStandardMaterial({
    color: 0xf7c948,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.65,
    flatShading: true,
  });
  const portalTorus = new THREE.Mesh(
    new THREE.TorusGeometry(2.85, 0.18, 8, 24),
    outerArchMat
  );
  portalTorus.position.y = 2.95;
  goalPortal.add(portalTorus);

  const innerRingMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.45,
    flatShading: true,
  });
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.1, 6, 20),
    innerRingMat
  );
  innerRing.position.y = 2.95;
  goalPortal.add(innerRing);

  // Soft tall vertical golden light pillar visible all the way down the boulevard
  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0xfdd868,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beaconPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 2.2, 26, 12, 1, true),
    pillarMat
  );
  beaconPillar.position.y = 13;
  goalPortal.add(beaconPillar);

  group.add(goalPortal);

  // Campus trees framing the lawn and behind the Hörsaalgebäude (with solid trunk colliders)
  const campusTrees: [number, number, number, number][] = [
    [-11.5, -284, 1.15, 1],
    [11.5, -284, 1.12, 0],
    [-11.5, -326, 1.25, 2],
    [10.5, -319, 1.15, 1],
    [-22, -338, 1.4, 3],
    [26.5, -343, 1.35, 0],
    [-28, -360, 1.5, 1],
    [28, -360, 1.45, 2],
  ];
  for (const [tx, tz, sc, v] of campusTrees) {
    group.add(makeStylizedTree(tx, SIDEWALK_Y, tz, sc, v));
    addCollider(colliders, tx, tz, 0.7, 0.7, 4.5);
  }

  // 5) Inlaid Campus Plaza Paving, Medallion & Branching Paths (keeps tramway & central walk open!)
  const borderStoneMat = stdMat(0x8e9996, 0.9, 0.02);
  const pathWarmMat = stdMat(0xcbbda5, 0.9, 0.02);
  const tealInlayMat = stdMat(TU_TEAL, 0.85, 0.04);

  for (const bx of [-5.4, 5.4]) {
    const strip = makeBox(0.36, 0.026, 62, borderStoneMat, false, true);
    strip.position.set(bx, SIDEWALK_Y + 0.013, -311);
    group.add(strip);
  }

  // Rich TU Chemnitz Campus Centerpiece at (0, -322): dark granite rings + water basin + emblem spire
  const graniteMat = stdMat(0x2b333d, 0.86, 0.08);
  const goldMat = stdMat(0xf5b700, 0.45, 0.45);
  const medallionOuter = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.65, 28), graniteMat);
  medallionOuter.rotation.x = -Math.PI / 2;
  medallionOuter.position.set(0, SIDEWALK_Y + 0.018, -322);
  medallionOuter.receiveShadow = true;
  group.add(medallionOuter);

  const medallionInner = new THREE.Mesh(new THREE.CircleGeometry(2.8, 28), tealInlayMat);
  medallionInner.rotation.x = -Math.PI / 2;
  medallionInner.position.set(0, SIDEWALK_Y + 0.015, -322);
  medallionInner.receiveShadow = true;
  group.add(medallionInner);

  const medallionAccent = new THREE.Mesh(new THREE.RingGeometry(1.95, 2.22, 24), goldMat);
  medallionAccent.rotation.x = -Math.PI / 2;
  medallionAccent.position.set(0, SIDEWALK_Y + 0.02, -322);
  medallionAccent.receiveShadow = true;
  group.add(medallionAccent);

  const centerMonument = new THREE.Group();
  centerMonument.position.set(0, SIDEWALK_Y, -322);
  const basinRim = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.78, 0.56, 16), graniteMat);
  basinRim.position.y = 0.28;
  basinRim.castShadow = true;
  basinRim.receiveShadow = true;
  centerMonument.add(basinRim);
  const basinWater = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 16),
    new THREE.MeshStandardMaterial({ color: 0x0ea5a5, roughness: 0.2, metalness: 0.35 })
  );
  basinWater.rotation.x = -Math.PI / 2;
  basinWater.position.y = 0.57;
  centerMonument.add(basinWater);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 0.9, 8), stdMat(0x7c5a2b, 0.5, 0.4));
  plinth.position.y = 0.85;
  plinth.castShadow = true;
  centerMonument.add(plinth);
  const spireGlow = makeGlowMat(nightGlows, 0x5eead4, 0x2dd4bf, 1.8, 0.28, 0.2);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), spireGlow);
  crystal.position.y = 1.82;
  crystal.scale.set(0.85, 1.45, 0.85);
  crystal.castShadow = true;
  centerMonument.add(crystal);
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.055, 6, 16), goldMat);
  haloRing.position.y = 1.82;
  haloRing.rotation.x = Math.PI / 3;
  centerMonument.add(haloRing);
  group.add(centerMonument);
  addCollider(colliders, 0, -322, 3.2, 3.2, 2.4);

  // Branching warm stone connector paths West (Theaterplatz) & East (Feuer & Chill Squad)
  const westPath = makeBox(20, 0.026, 3.2, pathWarmMat, false, true);
  westPath.position.set(-16, SIDEWALK_Y + 0.013, -331);
  group.add(westPath);
  const eastPath = makeBox(9.2, 0.026, 3.2, pathWarmMat, false, true);
  eastPath.position.set(10.6, SIDEWALK_Y + 0.013, -331);
  group.add(eastPath);

  // 6) Multi-Blade Directional Wayfinding Signpost at (6.6, -314) — cleanly off the main walkway
  const postMat = stdMat(0x1f2937, 0.5, 0.55);
  const signpost = new THREE.Group();
  signpost.position.set(6.6, SIDEWALK_Y, -314);
  const mainPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.55, 8), postMat);
  mainPole.position.y = 1.775;
  mainPole.castShadow = true;
  signpost.add(mainPole);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), stdMat(0xf5b700, 0.35, 0.6));
  cap.position.y = 3.58;
  signpost.add(cap);

  const addBlade = (
    y: number,
    rotY: number,
    lines: string[],
    bg: string,
    fg: string,
    border: string
  ) => {
    const tex = createSignTexture(lines, {
      width: 512,
      height: 112,
      bg,
      fg,
      border,
      fontSize: 34,
    });
    const blade = new THREE.Group();
    blade.position.y = y;
    blade.rotation.y = rotY;
    const body = makeBox(2.25, 0.48, 0.07, postMat);
    body.position.x = 1.15;
    blade.add(body);
    const fFace = makeSignMesh(tex, 2.18, 0.42, nightGlows, 0.72);
    fFace.position.set(1.15, 0, 0.04);
    blade.add(fFace);
    const bFace = makeSignMesh(tex, 2.18, 0.42, nightGlows, 0.72);
    bFace.position.set(1.15, 0, -0.04);
    bFace.rotation.y = Math.PI;
    blade.add(bFace);
    signpost.add(blade);
  };
  addBlade(3.15, Math.PI, ['← THEATERPLATZ REUNION'], '#0f3d47', '#fef3c7', '#2dd4bf');
  addBlade(2.62, 0, ['FEUER & CHILL SQUAD →'], '#5c2408', '#fef3c7', '#f59e0b');
  addBlade(2.09, Math.PI / 2, ['↑ HÖRSAALGEBÄUDE'], '#005f50', '#ffffff', '#d1fae5');
  addBlade(1.56, -Math.PI / 2, ['↓ TRAM C11 • ZENTRUM'], '#1e3a8a', '#facc15', '#f5c518');

  group.add(signpost);
  addCollider(colliders, 6.6, -314, 0.45, 0.45, 3.4);

  // 7) Illuminated Campus Directory / Guide Board at (-6.8, -281)
  const guide = new THREE.Group();
  guide.position.set(-6.8, SIDEWALK_Y, -281);
  guide.rotation.y = 0.25;
  for (const gx of [-1.1, 1.1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 2.35, 7), postMat);
    leg.position.set(gx, 1.175, 0);
    leg.castShadow = true;
    guide.add(leg);
  }
  const boardFrame = makeBox(2.45, 1.5, 0.14, postMat);
  boardFrame.position.set(0, 1.85, 0);
  guide.add(boardFrame);
  const guideTex = createSignTexture(
    [
      'TU CHEMNITZ • CAMPUS GUIDE',
      '↑ HÖRSAALGEBÄUDE',
      '← MENSA & THEATERPLATZ',
      '→ BIBLIOTHEK & SQUAD',
      '↓ C11 TRAM • ALDI • HOME',
    ],
    {
      width: 640,
      height: 360,
      bg: '#0d2624',
      fg: '#f8fafc',
      border: '#2dd4bf',
      accentBar: '#f5b700',
      fontSize: 34,
    }
  );
  const guideFront = makeSignMesh(guideTex, 2.28, 1.28, nightGlows, 0.85);
  guideFront.position.set(0, 1.85, 0.08);
  guide.add(guideFront);
  const guideBack = makeSignMesh(guideTex, 2.28, 1.28, nightGlows, 0.85);
  guideBack.position.set(0, 1.85, -0.08);
  guideBack.rotation.y = Math.PI;
  guide.add(guideBack);
  group.add(guide);
  addCollider(colliders, -6.8, -281, 2.4, 0.55, 2.6);

  // Branch pointer signs toward Theaterplatz (West) & Feuer & Chill Squad (East)
  const makeBranchSign = (
    x: number,
    z: number,
    rotY: number,
    label: string,
    bg: string,
    border: string
  ) => {
    const sg = new THREE.Group();
    sg.position.set(x, SIDEWALK_Y, z);
    sg.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 2.35, 7), postMat);
    pole.position.y = 1.175;
    pole.castShadow = true;
    sg.add(pole);
    const panel = makeBox(2.2, 0.52, 0.08, postMat);
    panel.position.y = 2.12;
    sg.add(panel);
    const tex = createSignTexture([label], {
      width: 560,
      height: 118,
      bg,
      fg: '#fef3c7',
      border,
      fontSize: 34,
    });
    const f = makeSignMesh(tex, 2.08, 0.44, nightGlows, 0.78);
    f.position.set(0, 2.12, 0.048);
    sg.add(f);
    const b = makeSignMesh(tex, 2.08, 0.44, nightGlows, 0.78);
    b.position.set(0, 2.12, -0.048);
    b.rotation.y = Math.PI;
    sg.add(b);
    group.add(sg);
    addCollider(colliders, x, z, 0.45, 0.45, 2.6);
  };
  makeBranchSign(-10.8, -331, 0.5, '← THEATERPLATZ • 10 FRIENDS', '#0f3d47', '#2dd4bf');
  makeBranchSign(10.6, -331, -0.5, 'FEUER & CHILL • SQUAD →', '#5c2408', '#f59e0b');

  // 8) Raised Planter Islands, Benches & Warm Globe Streetlamps
  const campusPlanters: [number, number, number][] = [
    [-7.8, -316, 0x6f9658],
    [7.8, -316, 0xcf8d3e],
    [-7.8, -336, 0x729356],
    [7.8, -336, 0xd46a40],
  ];
  for (const [px, pz, col] of campusPlanters) {
    group.add(makePlanterBox(px, SIDEWALK_Y, pz, col));
    addCollider(colliders, px, pz, 2.2, 2.2, 1.8);
  }

  group.add(makeBench(-6.6, SIDEWALK_Y, -296, Math.PI / 2));
  group.add(makeBench(6.6, SIDEWALK_Y, -296, -Math.PI / 2));
  group.add(makeBench(-6.2, SIDEWALK_Y, -326, Math.PI / 2));
  group.add(makeBench(6.2, SIDEWALK_Y, -326, -Math.PI / 2));

  const campusLamps: [number, number][] = [
    [-6.6, -286],
    [6.6, -286],
    [-7.4, -308],
    [7.4, -308],
    [-7.4, -330],
    [7.4, -330],
  ];
  for (const [lx, lz] of campusLamps) {
    group.add(makeGlobeLamp(nightGlows, lx, SIDEWALK_Y, lz));
  }

  // 9) Classic German Litfaßsäule (Cylindrical Campus Poster Column) at (6.6, -282)
  const column = new THREE.Group();
  column.position.set(6.6, SIDEWALK_Y, -282);
  const colBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.74, 0.36, 12),
    stdMat(0x64748b, 0.85, 0.1)
  );
  colBase.position.y = 0.18;
  colBase.castShadow = true;
  column.add(colBase);
  const colBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 2.45, 14),
    stdMat(0xf8fafc, 0.78, 0.04)
  );
  colBody.position.y = 1.56;
  colBody.castShadow = true;
  column.add(colBody);
  const posterBandSpecs: [number, number, number][] = [
    [2.15, 0.52, 0x0d9488],
    [1.48, 0.62, 0xf59e0b],
    [0.86, 0.48, 0xe11d48],
  ];
  for (const [py, ph, color] of posterBandSpecs) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.595, 0.595, ph, 14),
      stdMat(color, 0.72, 0.06)
    );
    band.position.y = py;
    column.add(band);
  }
  const colCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.76, 0.52, 14),
    stdMat(TU_TEAL, 0.6, 0.2)
  );
  colCap.position.y = 3.04;
  colCap.castShadow = true;
  column.add(colCap);
  group.add(column);
  addCollider(colliders, 6.6, -282, 1.25, 1.25, 3.4);

  // 10) Outdoor Campus Ping-Pong Table (Tischtennisplatte) at (8.6, -301)
  const tt = new THREE.Group();
  tt.position.set(8.6, SIDEWALK_Y, -301);
  const ttBase = makeBox(1.8, 0.72, 0.42, stdMat(0x94a3b8, 0.85, 0.06));
  ttBase.position.y = 0.36;
  tt.add(ttBase);
  const ttTop = makeBox(2.55, 0.09, 1.48, stdMat(TU_TEAL, 0.55, 0.1), true, true);
  ttTop.position.y = 0.76;
  tt.add(ttTop);
  const ttLineMat = stdMat(0xf8fafc, 0.65, 0.04);
  const centerLine = makeBox(2.45, 0.015, 0.04, ttLineMat, false, true);
  centerLine.position.y = 0.81;
  tt.add(centerLine);
  for (const lz of [-0.71, 0.71]) {
    const edgeLine = makeBox(2.48, 0.015, 0.04, ttLineMat, false, true);
    edgeLine.position.set(0, 0.81, lz);
    tt.add(edgeLine);
  }
  const net = makeBox(0.035, 0.16, 1.54, stdMat(0xe2e8f0, 0.7, 0.15));
  net.position.y = 0.88;
  tt.add(net);
  // Two tiny paddles + ping-pong ball resting on top
  const paddleRed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.025, 8),
    stdMat(0xdc2626, 0.6, 0.08)
  );
  paddleRed.position.set(-0.72, 0.82, 0.32);
  tt.add(paddleRed);
  const paddleBlk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.025, 8),
    stdMat(0x1e293b, 0.6, 0.08)
  );
  paddleBlk.position.set(0.68, 0.82, -0.28);
  tt.add(paddleBlk);
  const ttBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 8, 6),
    stdMat(0xfefce8, 0.35, 0.05)
  );
  ttBall.position.set(0.24, 0.85, 0.12);
  tt.add(ttBall);
  group.add(tt);
  addCollider(colliders, 8.6, -301, 2.6, 1.6, 1.8);

  // 11) Three Animated Campus Flagpoles flanking the Hörsaalgebäude terrace
  const flagMeshes: THREE.Mesh[] = [];
  const flagSpecs: [number, number, number][] = [
    [-13.2, -342, TU_TEAL],
    [-15.2, -342, 0x16a34a],
    [13.2, -342, 0x1d4ed8],
  ];
  for (const [fx, fz, color] of flagSpecs) {
    const fg = new THREE.Group();
    fg.position.set(fx, SIDEWALK_Y, fz);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.075, 7.6, 7),
      stdMat(0xcbd5e1, 0.35, 0.72)
    );
    pole.position.y = 3.8;
    pole.castShadow = true;
    fg.add(pole);
    const flag = makeBox(1.85, 1.05, 0.05, stdMat(color, 0.75, 0.05));
    flag.position.set(0.95, 6.85, 0);
    fg.add(flag);
    flagMeshes.push(flag);
    group.add(fg);
    addCollider(colliders, fx, fz, 0.35, 0.35, 7.6);
  }

  const animate = (elapsed: number) => {
    const pulse = 1 + Math.sin(elapsed * 2.8) * 0.06;
    groundRing.scale.set(pulse, 1, pulse);
    portalTorus.rotation.y = elapsed * 0.9;
    innerRing.rotation.x = elapsed * 1.1;
    innerRing.rotation.y = -elapsed * 0.65;
    beaconPillar.rotation.y = elapsed * 0.4;
    pillarMat.opacity = 0.13 + Math.sin(elapsed * 2.2) * 0.04;
    for (let i = 0; i < flagMeshes.length; i++) {
      flagMeshes[i].rotation.y = Math.sin(elapsed * 2.4 + i * 1.3) * 0.16;
    }
  };

  return { group, colliders, nightGlows, campusGoalPos, goalPortal, animate };
}
