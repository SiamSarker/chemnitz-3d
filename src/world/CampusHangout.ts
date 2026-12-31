import * as THREE from 'three';
import type { AABB, HangoutData, NightGlowRef, SquadSeat } from '../types';
import { createSignTexture } from '../utils/textures';
import {
  addCollider,
  makeBench,
  makeBox,
  makeGlowMat,
  makeSignMesh,
  stdMat,
} from './Landmarks';

const SIDEWALK_Y = 0.16;
const CIRCLE_RADIUS = 3.5;
const PERGOLA_RADIUS = 5.0;
const PERGOLA_HEIGHT = 3.55;
const FLARE_DURATION = 3.2;

interface FlameRef {
  mesh: THREE.Mesh;
  baseH: number;
  phase: number;
  speed: number;
}

interface EmberRef {
  mesh: THREE.Mesh;
  angle: number;
  radius: number;
  height: number;
  speed: number;
  driftPhase: number;
}

function makeGuitar(x: number, y: number, z: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  // Lean slightly back against the pergola post
  g.rotation.x = -0.24;

  const bodyWood = stdMat(0xc47e3c, 0.72, 0.05);
  const darkWood = stdMat(0x52341c, 0.82, 0.04);
  const holeMat = stdMat(0x1b1512, 0.92, 0.02);

  // Lower bout
  const lower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.11, 12),
    bodyWood
  );
  lower.rotation.x = Math.PI / 2;
  lower.position.y = 0.24;
  lower.castShadow = true;
  g.add(lower);

  // Upper bout
  const upper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.155, 0.11, 12),
    bodyWood
  );
  upper.rotation.x = Math.PI / 2;
  upper.position.y = 0.5;
  upper.castShadow = true;
  g.add(upper);

  // Soundhole
  const hole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10),
    holeMat
  );
  hole.rotation.x = Math.PI / 2;
  hole.position.y = 0.42;
  g.add(hole);

  // Bridge
  const bridge = makeBox(0.15, 0.03, 0.12, darkWood, false, false);
  bridge.position.y = 0.23;
  g.add(bridge);

  // Neck & headstock
  const neck = makeBox(0.055, 0.56, 0.04, darkWood);
  neck.position.set(0, 0.84, 0.01);
  g.add(neck);

  const headstock = makeBox(0.085, 0.15, 0.045, darkWood);
  headstock.position.set(0, 1.16, 0.015);
  g.add(headstock);

  return g;
}

function makeCrateWithProps(
  x: number,
  y: number,
  z: number,
  rotY: number,
  nightGlows: NightGlowRef[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const crateWood = stdMat(0x8e6338, 0.88, 0.02);
  const crateDark = stdMat(0x6c4827, 0.9, 0.02);

  // Wooden slatted crate
  const base = makeBox(0.76, 0.46, 0.54, crateWood);
  base.position.y = 0.23;
  g.add(base);
  const bandTop = makeBox(0.8, 0.07, 0.58, crateDark);
  bandTop.position.y = 0.42;
  g.add(bandTop);
  const bandBot = makeBox(0.8, 0.07, 0.58, crateDark);
  bandBot.position.y = 0.08;
  g.add(bandBot);

  // Portable Bluetooth speaker
  const spkBody = makeBox(0.28, 0.15, 0.13, stdMat(0x1f2937, 0.58, 0.28));
  spkBody.position.set(-0.18, 0.535, 0.06);
  spkBody.rotation.y = 0.18;
  g.add(spkBody);

  const spkLedMat = makeGlowMat(nightGlows, 0x38bdf8, 0x0ea5e9, 1.4, 0.65, 0.25);
  const spkLed = makeBox(0.05, 0.02, 0.015, spkLedMat, false, false);
  spkLed.position.set(-0.18, 0.56, 0.13);
  spkLed.rotation.y = 0.18;
  g.add(spkLed);

  // Stainless thermos flask
  const thermos = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.058, 0.27, 8),
    stdMat(0x005f50, 0.42, 0.35)
  );
  thermos.position.set(0.18, 0.595, -0.05);
  thermos.castShadow = true;
  g.add(thermos);
  const thermosCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.065, 8),
    stdMat(0xdbe2e8, 0.35, 0.55)
  );
  thermosCap.position.set(0.18, 0.755, -0.05);
  g.add(thermosCap);

  // Two enamel campfire mugs
  const mugColors = [0xe85d3f, 0xf5c542];
  mugColors.forEach((col, idx) => {
    const mx = 0.04 + idx * 0.18;
    const mz = 0.14 - idx * 0.04;
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.044, 0.1, 8),
      stdMat(col, 0.5, 0.12)
    );
    mug.position.set(mx, 0.51, mz);
    mug.castShadow = true;
    g.add(mug);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.016, 8),
      stdMat(0xf8fafc, 0.45, 0.1)
    );
    rim.position.set(mx, 0.56, mz);
    g.add(rim);
  });

  return g;
}

function makeWildflowerCluster(
  x: number,
  y: number,
  z: number,
  seed: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const petalPalette = [0xfef08a, 0xfda4af, 0xfff7ed, 0xc4b5fd, 0xfbbf24, 0x93c5fd];
  const stemMat = stdMat(0x4d7c3f, 0.9, 0.01);
  const centerMat = stdMat(0xf59e0b, 0.78, 0.04);

  const count = 3 + (seed % 3);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + seed * 1.1;
    const dist = 0.14 + ((seed + i * 7) % 5) * 0.07;
    const fx = Math.cos(a) * dist;
    const fz = Math.sin(a) * dist;
    const stemH = 0.18 + ((seed + i * 3) % 4) * 0.045;

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.018, stemH, 5),
      stemMat
    );
    stem.position.set(fx, stemH / 2, fz);
    g.add(stem);

    const petalMat = stdMat(
      petalPalette[(seed + i) % petalPalette.length],
      0.8,
      0.02
    );
    const blossom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.068, 0),
      petalMat
    );
    blossom.scale.set(1.2, 0.55, 1.2);
    blossom.position.set(fx, stemH + 0.02, fz);
    g.add(blossom);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.028, 0),
      centerMat
    );
    core.position.set(fx, stemH + 0.04, fz);
    g.add(core);
  }

  return g;
}

export function buildCampusHangout(): HangoutData {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const nightGlows: NightGlowRef[] = [];

  const center = new THREE.Vector3(17.5, SIDEWALK_Y, -332);

  // =========================================================================
  // 1) Warm circular sandstone patio + subtle stepped border ring
  // =========================================================================
  const patioMat = stdMat(0xd5c09e, 0.9, 0.02);
  const patio = new THREE.Mesh(
    new THREE.CylinderGeometry(5.4, 5.6, 0.08, 24),
    patioMat
  );
  // Bottom sits cleanly below sidewalk level so it is flush with zero floating gap
  patio.position.set(center.x, SIDEWALK_Y + 0.0, center.z);
  patio.receiveShadow = true;
  group.add(patio);

  // Subtle inner concentric accent inlay
  const inlayMat = stdMat(0xc4ab84, 0.92, 0.02);
  const inlay = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 2.2, 0.086, 20),
    inlayMat
  );
  inlay.position.set(center.x, SIDEWALK_Y + 0.0, center.z);
  inlay.receiveShadow = true;
  group.add(inlay);

  // Subtle stepped stone border blocks (leave stepping-stone entrance open at angle PI)
  const borderMatA = stdMat(0xb09f86, 0.9, 0.02);
  const borderMatB = stdMat(0xa39278, 0.9, 0.02);
  const borderCount = 28;
  for (let i = 0; i < borderCount; i++) {
    const a = (i / borderCount) * Math.PI * 2;
    const distFromEntrance = Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI)));
    if (distFromEntrance < 0.24) continue;

    const stone = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.1, 0.88),
      i % 2 === 0 ? borderMatA : borderMatB
    );
    stone.position.set(
      center.x + Math.cos(a) * 5.45,
      SIDEWALK_Y + 0.015,
      center.z + Math.sin(a) * 5.45
    );
    stone.rotation.y = -a;
    stone.receiveShadow = true;
    stone.castShadow = true;
    group.add(stone);
  }

  // =========================================================================
  // 2) 5 Sandstone stepping stones from east promenade (x=+8.8) to Siam's seat (x=14.0)
  // =========================================================================
  const stepMatA = stdMat(0xd9c6a5, 0.88, 0.02);
  const stepMatB = stdMat(0xcbb48f, 0.9, 0.02);
  for (let i = 0; i < 5; i++) {
    const sx = 9.25 + i * 0.94;
    const sz = center.z + (i % 2 === 0 ? -0.06 : 0.06);
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.43, 0.08, 7),
      i % 2 === 0 ? stepMatA : stepMatB
    );
    // Slightly above patio height (top at SIDEWALK_Y + 0.055) so zero z-fighting
    stone.scale.set(1.12, 1.0, 1.38);
    stone.position.set(sx, SIDEWALK_Y + 0.015, sz);
    stone.rotation.y = i * 0.42;
    stone.receiveShadow = true;
    group.add(stone);
  }

  // =========================================================================
  // 3) Central Stone Firepit (Lagerfeuer)
  // =========================================================================
  const fireGroup = new THREE.Group();
  fireGroup.position.set(center.x, SIDEWALK_Y + 0.04, center.z);

  // Dark ash pit floor inside stone ring
  const ashDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.88, 0.05, 14),
    stdMat(0x2d2926, 0.95, 0.02)
  );
  ashDisc.position.y = 0.025;
  ashDisc.receiveShadow = true;
  fireGroup.add(ashDisc);

  // Circular ring of low-poly cobble stones (radius 0.95m)
  const cobbleCount = 14;
  const cobbleColors = [0x6f7378, 0x82868b, 0x5d6166, 0x8f8a82];
  for (let i = 0; i < cobbleCount; i++) {
    const a = (i / cobbleCount) * Math.PI * 2;
    const cobble = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24 + (i % 3) * 0.025, 0),
      stdMat(cobbleColors[i % cobbleColors.length], 0.92, 0.03)
    );
    cobble.scale.set(1.22, 0.82, 0.96);
    cobble.position.set(Math.cos(a) * 0.95, 0.14, Math.sin(a) * 0.95);
    cobble.rotation.set(i * 0.3, -a, i * 0.2);
    cobble.castShadow = true;
    cobble.receiveShadow = true;
    fireGroup.add(cobble);
  }

  // Firepit collider covering w=2.0, d=2.0 so players never walk inside the fire
  addCollider(colliders, center.x, center.z, 2.0, 2.0, 2.6);

  // Glowing ember bed registered in nightGlows
  const emberBedMat = makeGlowMat(
    nightGlows,
    0x7c2d12,
    0xff4e11,
    2.4,
    1.15,
    0.72
  );
  const emberBed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.72, 0.09, 10),
    emberBedMat
  );
  emberBed.position.y = 0.075;
  fireGroup.add(emberBed);

  // Crossed charred firewood logs inside
  const logMat = stdMat(0x3b281c, 0.92, 0.02);
  const charMat = stdMat(0x221914, 0.95, 0.02);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.088, 0.96, 6),
      i % 2 === 0 ? logMat : charMat
    );
    log.position.set(Math.cos(a) * 0.14, 0.24, Math.sin(a) * 0.14);
    log.rotation.z = Math.cos(a) * 0.78;
    log.rotation.x = -Math.sin(a) * 0.78;
    log.castShadow = true;
    fireGroup.add(log);
  }

  // 5 animated faceted flame cones (orange / gold / amber)
  const flameConfigs = [
    { x: 0, z: 0, r: 0.34, h: 0.95, color: 0xff6b1a, emissive: 0xff5a00, speed: 7.4, phase: 0.0 },
    { x: 0.14, z: 0.09, r: 0.22, h: 0.72, color: 0xffa01a, emissive: 0xff8c1a, speed: 9.2, phase: 1.3 },
    { x: -0.15, z: 0.08, r: 0.2, h: 0.66, color: 0xffb703, emissive: 0xff9f00, speed: 8.6, phase: 2.7 },
    { x: 0.04, z: -0.15, r: 0.23, h: 0.76, color: 0xf97316, emissive: 0xf97316, speed: 10.1, phase: 4.1 },
    { x: -0.04, z: 0.02, r: 0.18, h: 0.56, color: 0xffe066, emissive: 0xffd166, speed: 11.4, phase: 5.2 },
  ];
  const flames: FlameRef[] = [];
  for (const cfg of flameConfigs) {
    const fMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      emissive: cfg.emissive,
      emissiveIntensity: 1.85,
      roughness: 0.35,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
      flatShading: true,
    });
    const geom = new THREE.ConeGeometry(cfg.r, cfg.h, 6);
    geom.translate(0, cfg.h / 2, 0);
    const mesh = new THREE.Mesh(geom, fMat);
    mesh.position.set(cfg.x, 0.12, cfg.z);
    fireGroup.add(mesh);
    flames.push({ mesh, baseH: cfg.h, phase: cfg.phase, speed: cfg.speed });
  }

  // ~10 floating glowing ember cubes drifting upward and looping
  const emberCubeMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const embers: EmberRef[] = [];
  for (let i = 0; i < 10; i++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.055, 0.055),
      emberCubeMat
    );
    const ref: EmberRef = {
      mesh,
      angle: (i / 10) * Math.PI * 2,
      radius: 0.12 + (i % 4) * 0.09,
      height: (i / 10) * 2.1,
      speed: 0.62 + (i % 5) * 0.14,
      driftPhase: i * 1.4,
    };
    mesh.position.set(
      Math.cos(ref.angle) * ref.radius,
      0.5 + ref.height,
      Math.sin(ref.angle) * ref.radius
    );
    fireGroup.add(mesh);
    embers.push(ref);
  }

  // Warm flickering campfire PointLight
  const fireLight = new THREE.PointLight(0xff8c32, 3.2, 16, 1.45);
  fireLight.position.set(0, 1.15, 0);
  fireGroup.add(fireLight);

  group.add(fireGroup);

  // =========================================================================
  // 4) 4 Timber Pergola Posts + Catenary Cables + Fairy-Light Bulbs
  // =========================================================================
  const timberMat = stdMat(0x6b472a, 0.88, 0.03);
  const ironCapMat = stdMat(0x2f353d, 0.6, 0.45);
  const cableMat = stdMat(0x25282c, 0.78, 0.25);
  const bulbMat = makeGlowMat(
    nightGlows,
    0xfff3cc,
    0xffca6b,
    2.55,
    0.58,
    0.25
  );

  const postAngles = [
    Math.PI / 4,
    (3 * Math.PI) / 4,
    (5 * Math.PI) / 4,
    (7 * Math.PI) / 4,
  ];
  const postTops: THREE.Vector3[] = [];
  const postPositions: THREE.Vector3[] = [];

  for (let i = 0; i < postAngles.length; i++) {
    const a = postAngles[i];
    const px = center.x + Math.cos(a) * PERGOLA_RADIUS;
    const pz = center.z + Math.sin(a) * PERGOLA_RADIUS;
    postPositions.push(new THREE.Vector3(px, SIDEWALK_Y, pz));

    const post = makeBox(0.24, PERGOLA_HEIGHT, 0.24, timberMat);
    post.position.set(px, SIDEWALK_Y + PERGOLA_HEIGHT / 2, pz);
    group.add(post);

    // Steel foot shoe & top cap
    const shoe = makeBox(0.32, 0.2, 0.32, ironCapMat);
    shoe.position.set(px, SIDEWALK_Y + 0.1, pz);
    group.add(shoe);

    const cap = makeBox(0.3, 0.08, 0.3, ironCapMat);
    cap.position.set(px, SIDEWALK_Y + PERGOLA_HEIGHT + 0.02, pz);
    group.add(cap);

    addCollider(colliders, px, pz, 0.44, 0.44, PERGOLA_HEIGHT);
    postTops.push(new THREE.Vector3(px, SIDEWALK_Y + PERGOLA_HEIGHT - 0.18, pz));
  }

  // Helper to hang sagging catenary cables lined with glowing fairy bulbs
  const addFairyCable = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    sag: number,
    bulbCount: number
  ) => {
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 18, 0.022, 5, false),
      cableMat
    );
    group.add(tube);

    const bulbGeom = new THREE.IcosahedronGeometry(0.068, 0);
    for (let i = 1; i <= bulbCount; i++) {
      const t = i / (bulbCount + 1);
      const pt = curve.getPoint(t);
      const bulb = new THREE.Mesh(bulbGeom, bulbMat);
      bulb.position.set(pt.x, pt.y - 0.06, pt.z);
      group.add(bulb);
    }
  };

  // Perimeter cables around the 4 pergola posts
  for (let i = 0; i < 4; i++) {
    addFairyCable(postTops[i], postTops[(i + 1) % 4], 0.58, 7);
  }
  // Overhead diagonal criss-cross cables casting fairy sparkle above the firepit
  addFairyCable(postTops[0], postTops[2], 0.36, 9);
  addFairyCable(postTops[1], postTops[3], 0.36, 9);

  // =========================================================================
  // 5) Cozy Meadow Details: wildflowers, guitar, crate + speaker/mugs, signboard
  // =========================================================================
  // Colorful low-poly wildflowers around outer meadow edge (leaving west path clear)
  const flowerAngles = [
    -2.55, -2.15, -1.75, -1.35, -0.95, -0.55, -0.15,
    0.25, 0.65, 1.05, 1.45, 1.85, 2.25, 2.55,
  ];
  flowerAngles.forEach((a, idx) => {
    const r = 6.0 + (idx % 3) * 0.72;
    const fx = center.x + Math.cos(a) * r;
    const fz = center.z + Math.sin(a) * r;
    group.add(makeWildflowerCluster(fx, SIDEWALK_Y, fz, idx + 3));
  });
  // A couple flanking the stepping-stone path entrance
  group.add(makeWildflowerCluster(10.4, SIDEWALK_Y, -333.2, 21));
  group.add(makeWildflowerCluster(10.9, SIDEWALK_Y, -330.7, 25));

  // Acoustic guitar leaning against SE pergola post (post index 0 at 45°)
  const sePost = postPositions[0];
  group.add(
    makeGuitar(sePost.x - 0.24, SIDEWALK_Y + 0.04, sePost.z - 0.26, -Math.PI * 0.75)
  );

  // Wooden crate holding Bluetooth speaker, thermos & enamel mugs near NE corner
  const nePost = postPositions[3];
  group.add(
    makeCrateWithProps(
      nePost.x,
      SIDEWALK_Y + 0.04,
      nePost.z + 0.92,
      -Math.PI / 2 - 0.25,
      nightGlows
    )
  );

  // Crisp wooden signboard "CAMPUS HANGOUT" / "FEUER & CHILL" at (11.8, 0.16, -327.6)
  // Facing -X toward the campus promenade; pole stops cleanly beneath the sign frame
  const signGroup = new THREE.Group();
  signGroup.position.set(11.8, SIDEWALK_Y, -327.6);
  signGroup.rotation.y = -Math.PI / 2;

  const signW = 2.24;
  const signH = 0.84; // Exact 512:192 = 8:3 aspect ratio matching texture
  const framePad = 0.1;
  const signCenterY = 2.02;
  const frameBottomY = signCenterY - (signH + framePad) / 2;

  // Pole stops cleanly right at frameBottomY so it NEVER clips the text!
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.082, frameBottomY, 7),
    timberMat
  );
  pole.position.y = frameBottomY / 2;
  pole.castShadow = true;
  signGroup.add(pole);

  const signTex = createSignTexture(
    ['CAMPUS HANGOUT', 'FEUER & CHILL'],
    {
      width: 512,
      height: 192,
      bg: '#3f2818',
      fg: '#fef3c7',
      border: '#d97706',
      accentBar: '#005f50',
      fontSize: 44,
    }
  );

  const signFrame = makeBox(signW + framePad, signH + framePad, 0.13, timberMat);
  signFrame.position.set(0, signCenterY, 0);
  signGroup.add(signFrame);

  const signFront = makeSignMesh(signTex, signW, signH, nightGlows, 0.88);
  signFront.position.set(0, signCenterY, 0.072);
  signGroup.add(signFront);

  const signBack = makeSignMesh(signTex, signW, signH, nightGlows, 0.88);
  signBack.position.set(0, signCenterY, -0.072);
  signBack.rotation.y = Math.PI;
  signGroup.add(signBack);

  group.add(signGroup);
  addCollider(colliders, 11.8, -327.6, 0.45, 0.45, 2.6);

  // =========================================================================
  // 6) 6 Cozy Wooden Circle Benches around radius = 3.5m
  //    Seats 0..4: friends (-2π/3, -π/3, 0, π/3, 2π/3)
  //    Seat 5: Siam's open seat (π) -> (14.0, 0.16, -332)
  // =========================================================================
  const buildSeat = (index: number, angle: number): SquadSeat => {
    const sx = center.x + Math.cos(angle) * CIRCLE_RADIUS;
    const sz = center.z + Math.sin(angle) * CIRCLE_RADIUS;
    const toCenterX = center.x - sx;
    const toCenterZ = center.z - sz;
    const len = Math.hypot(toCenterX, toCenterZ) || 1;
    const dirX = toCenterX / len;
    const dirZ = toCenterZ / len;

    // makeBench faces local +Z -> atan2(toCenterX, toCenterZ)
    const benchRotY = Math.atan2(toCenterX, toCenterZ);
    // Characters face local -Z -> atan2(-toCenterX, -toCenterZ)
    const charYaw = Math.atan2(-toCenterX, -toCenterZ);

    // Deliberately no bench colliders so sitting at Seat 5 is effortless
    group.add(makeBench(sx, SIDEWALK_Y + 0.04, sz, benchRotY));

    // Shift seat.pos 0.14m inward toward center so backpacks clear backrest cleanly
    const pos = new THREE.Vector3(
      sx + dirX * 0.14,
      SIDEWALK_Y,
      sz + dirZ * 0.14
    );
    // standPos 1.2m outward from (sx, sz) (puts Siam at (12.8, 0.16, -332))
    const standPos = new THREE.Vector3(
      sx - dirX * 1.2,
      SIDEWALK_Y,
      sz - dirZ * 1.2
    );

    return { index, pos, benchRotY, charYaw, standPos };
  };

  const friendAngles = [
    (-2 * Math.PI) / 3,
    -Math.PI / 3,
    0,
    Math.PI / 3,
    (2 * Math.PI) / 3,
  ];
  const seats: SquadSeat[] = friendAngles.map((a, idx) => buildSeat(idx, a));
  const siamSeat: SquadSeat = buildSeat(5, Math.PI);

  // Subtle warm ground glow marker in front of Siam's open seat? Keep natural & cozy!
  // Animation state
  let flareTimer = 0;

  const stokeFeuer = (): void => {
    flareTimer = FLARE_DURATION;
  };

  const update = (dt: number, elapsed: number, isNight: boolean): void => {
    if (flareTimer > 0) {
      flareTimer = Math.max(0, flareTimer - dt);
    }
    // Smooth flare factor: peaks rapidly and eases smoothly back down
    const flareT = flareTimer > 0 ? Math.min(1, flareTimer / 0.85) : 0;
    const heightBoost = 1 + flareT * 1.05; // doubles flame height during flare!

    // Organic faceted flame flicker
    let flickerSum = 0;
    for (const f of flames) {
      const wave =
        Math.sin(elapsed * f.speed + f.phase) * 0.16 +
        Math.sin(elapsed * (f.speed * 1.73) + f.phase * 2.1) * 0.09;
      flickerSum += wave;
      const scaleY = Math.max(0.55, (1 + wave) * heightBoost);
      const scaleXZ = 1 + wave * 0.35 + flareT * 0.22;
      f.mesh.scale.set(scaleXZ, scaleY, scaleXZ);
      f.mesh.rotation.y = elapsed * (f.phase % 2 === 0 ? 0.9 : -0.8) + f.phase;
      const fMat = f.mesh.material as THREE.MeshStandardMaterial;
      fMat.emissiveIntensity = (isNight ? 2.25 : 1.75) + flareT * 1.2 + wave * 0.5;
    }

    // Floating ember cubes drifting upward and looping
    const emberSpeedMult = 1 + flareT * 1.6;
    const emberMaxH = 2.0 + flareT * 1.9;
    for (const e of embers) {
      e.height += e.speed * emberSpeedMult * dt;
      if (e.height > emberMaxH) {
        e.height = e.height % emberMaxH;
      }
      const prog = e.height / emberMaxH;
      const wobbleAngle = e.angle + elapsed * 0.9 + Math.sin(elapsed * 2.2 + e.driftPhase) * 0.45;
      const r = e.radius * (1 + prog * 1.6);
      e.mesh.position.set(
        Math.cos(wobbleAngle) * r,
        0.48 + e.height,
        Math.sin(wobbleAngle) * r
      );
      e.mesh.rotation.set(elapsed * 2.4 + e.driftPhase, elapsed * 1.9, 0);
      const s = Math.max(0.25, (1 - prog * 0.72) * (flareT > 0 ? 1.45 : 0.85));
      e.mesh.scale.setScalar(s);
    }

    // Warm flickering PointLight — notably richer at night & doubled when stoked
    const baseIntensity = isNight ? 6.2 : 2.6;
    const lightFlicker = 1 + (flickerSum / flames.length) * 0.45;
    fireLight.intensity = (baseIntensity + flareT * 5.8) * lightFlicker;
    fireLight.distance = (isNight ? 21 : 14) + flareT * 6;
  };

  return {
    group,
    center,
    seats,
    siamSeat,
    colliders,
    nightGlows,
    stokeFeuer,
    update,
  };
}
