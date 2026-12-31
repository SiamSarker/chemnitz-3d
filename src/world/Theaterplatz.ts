import * as THREE from 'three';
import type {
  AABB,
  FriendAnchor,
  NightGlowRef,
  ReunionFormation,
  TheaterplatzData,
} from '../types';
import { createSignTexture } from '../utils/textures';
import {
  addCollider,
  makeBench,
  makeBox,
  makeGlowMat,
  makeSignMesh,
  makeStylizedTree,
  stdMat,
} from './Landmarks';

const PLAZA_Y = 0.16;
const TERRACE_Y = 1.16;
const FOUNTAIN_X = -62;
const FOUNTAIN_Z = -327;

/**
 * Smooth stepped elevation map covering Theaterplatz, its connecting
 * promenade from TU Chemnitz, and the cascading Opernhaus Theatron steps.
 */
function getTheaterplatzGroundHeight(x: number, z: number): number | null {
  if (x >= -74 && x <= -50 && z >= -353 && z <= -345) {
    const t = Math.max(0, Math.min(1, (-345 - z) / 7));
    return PLAZA_Y + 1.0 * t;
  }
  if (x >= -76 && x <= -48 && z >= -356 && z <= -353) {
    return TERRACE_Y;
  }
  const inPlaza = x >= -94 && x <= -34 && z >= -358 && z <= -306;
  const inPromenade = x >= -36 && x <= -8.5 && z >= -339 && z <= -325;
  if (inPlaza || inPromenade) {
    return PLAZA_Y;
  }
  return null;
}

function makeClassicalColumn(
  height: number,
  radius: number,
  stoneMat: THREE.Material,
  capMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const baseH = 0.42;
  const capH = 0.44;
  const shaftH = Math.max(0.5, height - baseH - capH);

  const plinth = makeBox(radius * 2.75, baseH * 0.6, radius * 2.75, capMat);
  plinth.position.y = baseH * 0.3;
  g.add(plinth);

  const torus = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.18, radius * 1.32, baseH * 0.4, 10),
    stoneMat
  );
  torus.position.y = baseH * 0.8;
  torus.castShadow = true;
  g.add(torus);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.88, radius * 1.02, shaftH, 10),
    stoneMat
  );
  shaft.position.y = baseH + shaftH / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.18, radius * 0.9, capH * 0.55, 10),
    capMat
  );
  neck.position.y = baseH + shaftH + capH * 0.275;
  g.add(neck);

  const abacus = makeBox(radius * 2.8, capH * 0.45, radius * 2.8, capMat);
  abacus.position.y = baseH + shaftH + capH * 0.775;
  g.add(abacus);

  return g;
}

function makeArchedWindow(
  w: number,
  h: number,
  glassMat: THREE.Material,
  trimMat: THREE.Material,
  facing: '+Z' | '-Z' | '+X' | '-X'
): THREE.Group {
  const g = new THREE.Group();
  const rectH = Math.max(0.4, h - w * 0.5);
  const archR = w * 0.5;

  const pane = makeBox(w, rectH, 0.08, glassMat, false, false);
  pane.position.y = rectH / 2;
  g.add(pane);

  const archShape = new THREE.Shape();
  archShape.absarc(0, 0, archR, 0, Math.PI, false);
  archShape.lineTo(-archR, 0);
  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.08,
    bevelEnabled: false,
    curveSegments: 10,
  });
  const arch = new THREE.Mesh(archGeo, glassMat);
  arch.position.set(0, rectH, -0.04);
  g.add(arch);

  // Sill & central mullion bar for authentic European fenestration
  const sill = makeBox(w + 0.34, 0.16, 0.24, trimMat, false, false);
  sill.position.set(0, -0.04, 0.06);
  g.add(sill);

  const vMullion = makeBox(0.08, rectH + archR * 0.9, 0.12, trimMat, false, false);
  vMullion.position.set(0, (rectH + archR * 0.9) / 2, 0.04);
  g.add(vMullion);

  const hMullion = makeBox(w, 0.08, 0.12, trimMat, false, false);
  hMullion.position.set(0, rectH * 0.55, 0.04);
  g.add(hMullion);

  // Keystone at crown of arch
  const keystone = makeBox(0.28, 0.34, 0.22, trimMat, false, false);
  keystone.position.set(0, rectH + archR + 0.02, 0.06);
  g.add(keystone);

  if (facing === '-Z') g.rotation.y = Math.PI;
  else if (facing === '+X') g.rotation.y = Math.PI / 2;
  else if (facing === '-X') g.rotation.y = -Math.PI / 2;
  return g;
}

function makeEuropeanLamp(
  nightGlows: NightGlowRef[],
  x: number,
  y: number,
  z: number,
  height = 4.35
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const iron = stdMat(0x232930, 0.58, 0.52);
  const brass = stdMat(0x9a7d4a, 0.42, 0.6);
  const globeMat = makeGlowMat(
    nightGlows,
    0xfff6dc,
    0xffca6b,
    2.6,
    0.26,
    0.18
  );

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.26, 0.55, 8),
    iron
  );
  plinth.position.y = 0.275;
  plinth.castShadow = true;
  g.add(plinth);

  const poleH = height - 0.55 - 0.42;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.095, poleH, 8),
    iron
  );
  pole.position.y = 0.55 + poleH / 2;
  pole.castShadow = true;
  g.add(pole);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.09, 0.16, 8),
    brass
  );
  collar.position.y = 0.55 + poleH;
  g.add(collar);

  const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), globeMat);
  globe.position.y = height - 0.16;
  g.add(globe);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.18, 8),
    iron
  );
  cap.position.y = height + 0.14;
  g.add(cap);

  return g;
}

function makeGranitePlanterTree(
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  variant = 1
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const granite = stdMat(0xb6b2a8, 0.88, 0.03);
  const rim = stdMat(0xd4d0c6, 0.84, 0.03);
  const soil = stdMat(0x4b3b2c, 0.96, 0.01);

  const base = makeBox(1.85, 0.52, 1.85, granite);
  base.position.y = 0.26;
  g.add(base);

  const topRim = makeBox(2.02, 0.12, 2.02, rim);
  topRim.position.y = 0.54;
  g.add(topRim);

  const dirt = makeBox(1.62, 0.08, 1.62, soil, false, true);
  dirt.position.y = 0.57;
  g.add(dirt);

  const tree = makeStylizedTree(0, 0.56, 0, scale, variant, false);
  g.add(tree);

  return g;
}

function buildPlazaSignboard(
  nightGlows: NightGlowRef[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(-24, PLAZA_Y, -325.2);
  // Sign faces +X toward visitors walking from TU Chemnitz campus
  g.rotation.y = Math.PI / 2;

  const iron = stdMat(0x262c34, 0.55, 0.55);
  const goldTrim = stdMat(0xc8a44d, 0.4, 0.58);

  const tex = createSignTexture(
    ['THEATERPLATZ', 'CHEMNITZ • KULTURQUARTIER'],
    {
      width: 640,
      height: 192,
      bg: '#1c2633',
      fg: '#f8fafc',
      border: '#d4af37',
      accentBar: '#005f50',
      fontSize: 44,
    }
  );
  // Exact 640:192 = 10:3 aspect ratio -> 2.4m x 0.72m
  const signW = 2.4;
  const signH = 0.72;
  const frameH = signH + 0.14;
  const signCenterY = 2.66;
  const frameBottomY = signCenterY - frameH / 2; // 2.23

  // Pole stops cleanly BELOW the sign frame
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.24, 0.22, 8),
    iron
  );
  base.position.y = 0.11;
  base.castShadow = true;
  g.add(base);

  const poleH = frameBottomY - 0.22;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.075, poleH, 8),
    iron
  );
  pole.position.y = 0.22 + poleH / 2;
  pole.castShadow = true;
  g.add(pole);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.08, 0.12, 8),
    goldTrim
  );
  collar.position.y = frameBottomY - 0.06;
  g.add(collar);

  const frame = makeBox(signW + 0.16, frameH, 0.14, iron);
  frame.position.y = signCenterY;
  g.add(frame);

  const capBar = makeBox(signW + 0.24, 0.08, 0.2, goldTrim);
  capBar.position.y = signCenterY + frameH / 2 + 0.04;
  g.add(capBar);

  const front = makeSignMesh(tex, signW, signH, nightGlows, 0.9);
  front.position.set(0, signCenterY, 0.082);
  g.add(front);

  const back = makeSignMesh(tex, signW, signH, nightGlows, 0.9);
  back.position.set(0, signCenterY, -0.082);
  back.rotation.y = Math.PI;
  g.add(back);

  return g;
}

function buildPavingAndPromenade(group: THREE.Group): void {
  const lightGranite = stdMat(0xdcd4c6, 0.88, 0.02);
  const warmLimestone = stdMat(0xd4cbb8, 0.9, 0.02);
  const cobbleBand = stdMat(0xa59b8c, 0.92, 0.02);
  const ringDark = stdMat(0x8e8476, 0.9, 0.03);
  const ringLight = stdMat(0xe5ddd0, 0.86, 0.02);
  const curbStone = stdMat(0x9a9387, 0.88, 0.03);

  // Connecting Promenade: x ∈ [-36, -8.5], z ∈ [-338, -326]
  const promSlab = makeBox(27.5, 0.04, 12.0, lightGranite, false, true);
  promSlab.position.set(-22.25, PLAZA_Y - 0.014, -332);
  group.add(promSlab);

  // Flagstone joints & curb borders along promenade
  for (let x = -34; x <= -10; x += 4.0) {
    const seam = makeBox(0.18, 0.044, 11.4, cobbleBand, false, true);
    seam.position.set(x, PLAZA_Y - 0.014, -332);
    group.add(seam);
  }
  const promCenterStrip = makeBox(27.5, 0.045, 0.65, cobbleBand, false, true);
  promCenterStrip.position.set(-22.25, PLAZA_Y - 0.013, -332);
  group.add(promCenterStrip);

  for (const cz of [-338.1, -325.9]) {
    const curb = makeBox(27.5, 0.08, 0.34, curbStone, false, true);
    curb.position.set(-22.25, PLAZA_Y + 0.015, cz);
    group.add(curb);
  }

  // Grand Open European Square Paving: x ∈ [-86, -36], z ∈ [-356, -308]
  const plazaSlab = makeBox(50.0, 0.04, 48.0, warmLimestone, false, true);
  plazaSlab.position.set(-61, PLAZA_Y - 0.012, -332);
  group.add(plazaSlab);

  // Subtle aprons extending to St.-Petri-Kirche (-94..-86) and Kunstsammlungen (-308..-302)
  const westApron = makeBox(9.0, 0.04, 30.0, lightGranite, false, true);
  westApron.position.set(-90.0, PLAZA_Y - 0.015, -332);
  group.add(westApron);

  const southApron = makeBox(38.0, 0.04, 6.5, lightGranite, false, true);
  southApron.position.set(-62, PLAZA_Y - 0.015, -304.8);
  group.add(southApron);

  const hotelApron = makeBox(11.0, 0.04, 15.0, lightGranite, false, true);
  hotelApron.position.set(-36, PLAZA_Y - 0.015, -354);
  group.add(hotelApron);

  // Cobblestone border bands framing the grand square
  const borderN = makeBox(50.0, 0.042, 1.4, cobbleBand, false, true);
  borderN.position.set(-61, PLAZA_Y - 0.011, -355.3);
  group.add(borderN);
  const borderS = makeBox(50.0, 0.042, 1.4, cobbleBand, false, true);
  borderS.position.set(-61, PLAZA_Y - 0.011, -308.7);
  group.add(borderS);
  const borderW = makeBox(1.4, 0.042, 48.0, cobbleBand, false, true);
  borderW.position.set(-85.3, PLAZA_Y - 0.011, -332);
  group.add(borderW);
  const borderE = makeBox(1.4, 0.042, 48.0, cobbleBand, false, true);
  borderE.position.set(-36.7, PLAZA_Y - 0.011, -332);
  group.add(borderE);

  // Cross-axis stone avenues leading straight to Opera steps, Kirche, and Museum
  const axisNS = makeBox(3.6, 0.043, 46.0, ringLight, false, true);
  axisNS.position.set(-62, PLAZA_Y - 0.01, -332);
  group.add(axisNS);
  const axisEW = makeBox(48.0, 0.043, 3.6, ringLight, false, true);
  axisEW.position.set(-61, PLAZA_Y - 0.01, -327);
  group.add(axisEW);

  // Flagstone grid lines across the plaza
  for (let gx = -80; gx <= -42; gx += 6) {
    const line = makeBox(0.18, 0.042, 45.2, cobbleBand, false, true);
    line.position.set(gx, PLAZA_Y - 0.011, -332);
    group.add(line);
  }
  for (let gz = -350; gz <= -314; gz += 6) {
    const line = makeBox(47.2, 0.042, 0.18, cobbleBand, false, true);
    line.position.set(-61, PLAZA_Y - 0.011, gz);
    group.add(line);
  }

  // Decorative concentric radial stone rings around the central fountain
  const radii: [number, number, THREE.Material][] = [
    [3.2, 3.85, ringDark],
    [4.4, 5.15, ringLight],
    [6.1, 6.95, cobbleBand],
    [8.2, 8.75, ringDark],
  ];
  for (let i = 0; i < radii.length; i++) {
    const [rIn, rOut, mat] = radii[i];
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rIn, rOut, 40),
      mat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(FOUNTAIN_X, PLAZA_Y + 0.012 + i * 0.001, FOUNTAIN_Z);
    ring.receiveShadow = true;
    group.add(ring);
  }

  // 8 radial spoke bands from fountain basin outward
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const spoke = makeBox(0.32, 0.012, 6.2, ringDark, false, true);
    spoke.position.set(
      FOUNTAIN_X + Math.sin(angle) * 5.6,
      PLAZA_Y + 0.014,
      FOUNTAIN_Z + Math.cos(angle) * 5.6
    );
    spoke.rotation.y = angle;
    group.add(spoke);
  }
}

function buildOpernhaus(
  group: THREE.Group,
  colliders: AABB[],
  nightGlows: NightGlowRef[]
): void {
  const opera = new THREE.Group();
  opera.position.set(-62, 0, -362);

  const sandstone = stdMat(0xeadbc2, 0.85, 0.03);
  const sandstoneTrim = stdMat(0xf5ecdc, 0.82, 0.03);
  const plinthStone = stdMat(0xbfb099, 0.88, 0.03);
  const slateRoof = stdMat(0x46525e, 0.84, 0.08);
  const copperDome = stdMat(0x5d8b7d, 0.65, 0.28);
  const windowGlow = makeGlowMat(
    nightGlows,
    0x7c8e99,
    0xffcf7a,
    1.85,
    0.16,
    0.26
  );
  const uplightGlow = makeGlowMat(
    nightGlows,
    0xfff3d4,
    0xffc766,
    2.4,
    0.22,
    0.2
  );

  // Elevated top terrace (world x ∈ [-76, -48], z ∈ [-356, -352], top y = 1.16)
  const terrace = makeBox(28.0, TERRACE_Y, 4.2, plinthStone);
  terrace.position.set(0, TERRACE_Y / 2, 8.1);
  opera.add(terrace);

  // Low stone cheek walls flanking the grand Theatron steps (outside x ∈ [-74, -50])
  for (const sx of [-12.55, 12.55]) {
    const cheek = makeBox(1.1, 0.85, 7.6, sandstoneTrim);
    cheek.position.set(sx, 0.58, 13.2);
    opera.add(cheek);
    const finial = makeBox(1.3, 0.22, 1.3, plinthStone);
    finial.position.set(sx, 1.05, 16.5);
    opera.add(finial);
  }

  // Cascading 5 wide stone Theatron steps descending z = -352 (local +10) to -345 (local +17)
  // Step heights tuned so photo rows at z=-349.8 (0.85m) & z=-347.2 (0.47m) stand flush!
  const stepTops = [0.31, 0.47, 0.66, 0.85, 1.01];
  const stepDepth = 7.0 / 5; // 1.4m
  for (let i = 0; i < 5; i++) {
    const topY = stepTops[i];
    const h = topY - PLAZA_Y;
    const stepZ = 17.0 - (i + 0.5) * stepDepth;
    const stepMat = i % 2 === 0 ? plinthStone : sandstoneTrim;
    const step = makeBox(24.0, h, stepDepth + 0.08, stepMat);
    step.position.set(0, PLAZA_Y + h / 2, stepZ);
    opera.add(step);
  }

  // Main monumental palace body (w=36, h=15, d=14) resting above terrace
  const bodyBaseY = TERRACE_Y;
  const plinth = makeBox(36.8, 2.2, 14.6, plinthStone);
  plinth.position.set(0, bodyBaseY + 1.1, 0);
  opera.add(plinth);

  const mainBody = makeBox(36, 15, 14, sandstone);
  mainBody.position.set(0, bodyBaseY + 7.5, 0);
  opera.add(mainBody);

  // Horizontal string courses & crowning cornice
  for (const cy of [bodyBaseY + 2.35, bodyBaseY + 9.9, bodyBaseY + 14.85]) {
    const band = makeBox(36.9, 0.48, 14.9, sandstoneTrim);
    band.position.set(0, cy, 0);
    opera.add(band);
  }

  // Mansard slate roof + subtle stagehouse fly-tower behind
  const roof = makeBox(35.0, 2.4, 13.0, slateRoof);
  roof.position.set(0, bodyBaseY + 16.2, 0);
  opera.add(roof);

  const flyTower = makeBox(16.5, 4.6, 8.2, sandstone);
  flyTower.position.set(0, bodyBaseY + 17.6, -2.5);
  opera.add(flyTower);
  const flyCap = makeBox(17.4, 0.8, 9.0, copperDome);
  flyCap.position.set(0, bodyBaseY + 20.2, -2.5);
  opera.add(flyCap);

  // Decorative corner pilasters flanking facade
  for (const px of [-17.4, -12.6, 12.6, 17.4]) {
    const pil = makeBox(0.95, 12.4, 0.42, sandstoneTrim);
    pil.position.set(px, bodyBaseY + 8.6, 7.12);
    opera.add(pil);
  }

  // Wing arched warmly-lit windows (2 on each side of portico)
  for (const wx of [-15.0, -10.8, 10.8, 15.0]) {
    const upperWin = makeArchedWindow(2.0, 4.8, windowGlow, sandstoneTrim, '+Z');
    upperWin.position.set(wx, bodyBaseY + 5.1, 7.04);
    opera.add(upperWin);

    const lowerWin = makeArchedWindow(1.8, 2.7, windowGlow, sandstoneTrim, '+Z');
    lowerWin.position.set(wx, bodyBaseY + 0.55, 7.04);
    opera.add(lowerWin);
  }

  // Projecting central colonnade portico (6 tall classical columns at local z=+8.2 -> world z=-353.8)
  const porticoDepth = 2.1;
  const porticoBack = makeBox(19.0, 10.2, 0.5, plinthStone);
  porticoBack.position.set(0, bodyBaseY + 5.1, 7.0);
  opera.add(porticoBack);

  // Grand arched foyer doors & tall foyer glass behind columns
  for (const dx of [-5.2, 0, 5.2]) {
    const foyerWin = makeArchedWindow(2.6, 5.4, windowGlow, sandstoneTrim, '+Z');
    foyerWin.position.set(dx, bodyBaseY + 1.0, 7.26);
    opera.add(foyerWin);
  }

  const colXs = [-7.8, -4.68, -1.56, 1.56, 4.68, 7.8];
  for (const cx of colXs) {
    const col = makeClassicalColumn(9.6, 0.52, sandstoneTrim, sandstone);
    col.position.set(cx, bodyBaseY, 8.2);
    opera.add(col);

    // Subtle warm architectural uplight at each column base
    const lamp = makeBox(0.38, 0.14, 0.38, uplightGlow, false, false);
    lamp.position.set(cx, bodyBaseY + 0.07, 8.92);
    opera.add(lamp);
  }

  // Entablature above columns (columns end at bodyBaseY + 9.6 = 10.76)
  const entabY = bodyBaseY + 10.85; // 12.01 (height 2.5 -> 10.76..13.26)
  const entab = makeBox(18.6, 2.5, porticoDepth + 1.1, sandstone);
  entab.position.set(0, entabY, 7.9);
  opera.add(entab);

  const entabTrimBot = makeBox(19.1, 0.24, porticoDepth + 1.4, sandstoneTrim);
  entabTrimBot.position.set(0, bodyBaseY + 9.68, 7.9);
  opera.add(entabTrimBot);

  const entabTrimTop = makeBox(19.6, 0.36, porticoDepth + 1.8, sandstoneTrim);
  entabTrimTop.position.set(0, bodyBaseY + 12.18, 7.9);
  opera.add(entabTrimTop);

  // Triangular Classical Pediment above entablature
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-9.7, 0);
  pedShape.lineTo(9.7, 0);
  pedShape.lineTo(0, 3.35);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
    depth: 2.8,
    bevelEnabled: false,
  });
  const pediment = new THREE.Mesh(pedGeo, sandstoneTrim);
  pediment.position.set(0, bodyBaseY + 12.34, 6.6);
  pediment.castShadow = true;
  pediment.receiveShadow = true;
  opera.add(pediment);

  // Copper acroterion crest at pediment apex
  const crest = new THREE.Mesh(
    new THREE.ConeGeometry(0.65, 1.35, 6),
    copperDome
  );
  crest.position.set(0, bodyBaseY + 16.3, 8.2);
  opera.add(crest);

  // Crisp frieze "OPERNHAUS CHEMNITZ" mounted cleanly on front entablature (exact 8:1 aspect!)
  const friezeTex = createSignTexture(['OPERNHAUS CHEMNITZ'], {
    width: 1024,
    height: 128,
    bg: '#2b241d',
    fg: '#f8e6b8',
    border: '#c9a658',
    fontSize: 64,
  });
  const friezeFrame = makeBox(14.7, 2.02, 0.14, plinthStone);
  friezeFrame.position.set(0, bodyBaseY + 10.92, 9.48);
  opera.add(friezeFrame);

  const friezeMesh = makeSignMesh(friezeTex, 14.4, 1.8, nightGlows, 1.35);
  friezeMesh.position.set(0, bodyBaseY + 10.92, 9.57);
  opera.add(friezeMesh);

  group.add(opera);
  // Keep collider behind z = -353.5 so players & friends walk freely onto all steps!
  addCollider(colliders, -62, -361.0, 36.4, 15.0);
}

function buildStPetriKirche(
  group: THREE.Group,
  colliders: AABB[],
  nightGlows: NightGlowRef[]
): void {
  const church = new THREE.Group();
  church.position.set(-92, PLAZA_Y, -332);

  const brick = stdMat(0x9b4f3a, 0.88, 0.02);
  const brickDark = stdMat(0x7c3d2d, 0.9, 0.02);
  const stoneTrim = stdMat(0xdfd3be, 0.84, 0.03);
  const slate = stdMat(0x2f3842, 0.78, 0.12);
  const gold = new THREE.MeshStandardMaterial({
    color: 0xe6be4f,
    emissive: 0xb4861e,
    emissiveIntensity: 0.25,
    roughness: 0.3,
    metalness: 0.78,
    flatShading: true,
  });
  const stainedWarm = makeGlowMat(
    nightGlows,
    0xd48b48,
    0xffb85c,
    1.95,
    0.22,
    0.24
  );
  const stainedRose = makeGlowMat(
    nightGlows,
    0xc9605e,
    0xff8a65,
    2.1,
    0.28,
    0.22
  );

  // Main nave (w=11 along X, d=24 along Z, h=14)
  const navePlinth = makeBox(11.6, 1.4, 24.6, stoneTrim);
  navePlinth.position.y = 0.7;
  church.add(navePlinth);

  const nave = makeBox(11.0, 14.0, 24.0, brick);
  nave.position.y = 7.0;
  church.add(nave);

  // Steep Neo-Gothic pitched slate roof (ridge along Z)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-5.8, 0);
  gableShape.lineTo(5.8, 0);
  gableShape.lineTo(0, 6.2);
  gableShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: 24.6,
    bevelEnabled: false,
  });
  const roof = new THREE.Mesh(roofGeo, slate);
  roof.position.set(0, 13.8, -12.3);
  roof.castShadow = true;
  church.add(roof);

  // Stepped Gothic buttresses along East (+X) front and West (-X) flank
  for (const bz of [-10.8, -5.8, 5.8, 10.8]) {
    const bLower = makeBox(1.2, 7.6, 1.1, brickDark);
    bLower.position.set(5.8, 3.8, bz);
    church.add(bLower);
    const bCap = makeBox(1.4, 0.35, 1.3, stoneTrim);
    bCap.position.set(5.8, 7.7, bz);
    church.add(bCap);
    const bUpper = makeBox(0.85, 5.6, 0.85, brickDark);
    bUpper.position.set(5.65, 10.5, bz);
    church.add(bUpper);
    const spirelet = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.1, 4), stoneTrim);
    spirelet.rotation.y = Math.PI / 4;
    spirelet.position.set(5.65, 14.3, bz);
    church.add(spirelet);
  }

  // Tall pointed-arch stained glass windows on east facade wings
  for (const wz of [-8.3, 8.3]) {
    const win = makeArchedWindow(1.8, 5.8, stainedWarm, stoneTrim, '+X');
    win.position.set(5.55, 5.0, wz);
    church.add(win);
  }

  // Projecting front Neo-Gothic clock/bell tower facing +X onto Theaterplatz
  const tower = makeBox(6.8, 21.0, 6.8, brick);
  tower.position.set(3.2, 10.5, 0);
  church.add(tower);

  const towerCornice = makeBox(7.4, 0.75, 7.4, stoneTrim);
  towerCornice.position.set(3.2, 21.1, 0);
  church.add(towerCornice);

  // Corner pinnacles framing the octagonal spire base
  for (const px of [-3.1, 3.1]) {
    for (const pz of [-3.1, 3.1]) {
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.4, 4), stoneTrim);
      pin.rotation.y = Math.PI / 4;
      pin.position.set(3.2 + px, 23.1, pz);
      pin.castShadow = true;
      church.add(pin);
    }
  }

  // Soaring slender octagonal dark-slate spire reaching ~38m tall!
  const belfry = new THREE.Mesh(
    new THREE.CylinderGeometry(2.65, 3.15, 3.6, 8),
    stoneTrim
  );
  belfry.position.set(3.2, 23.2, 0);
  belfry.castShadow = true;
  church.add(belfry);

  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(2.55, 11.4, 8),
    slate
  );
  spire.position.set(3.2, 30.7, 0);
  spire.castShadow = true;
  church.add(spire);

  // Golden orb & cross finial (top ~38.0m)
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), gold);
  orb.position.set(3.2, 36.4, 0);
  church.add(orb);

  const crossV = makeBox(0.18, 1.85, 0.18, gold, false, false);
  crossV.position.set(3.2, 37.35, 0);
  church.add(crossV);
  const crossH = makeBox(0.18, 0.18, 1.05, gold, false, false);
  crossH.position.set(3.2, 37.65, 0);
  church.add(crossH);

  // Arched Gothic portal doorway on +X tower face
  const portalFrame = makeBox(0.85, 5.4, 4.4, stoneTrim);
  portalFrame.position.set(6.55, 2.7, 0);
  church.add(portalFrame);

  const doorDark = stdMat(0x3a261c, 0.85, 0.08);
  const door = makeBox(0.28, 4.2, 2.4, doorDark);
  door.position.set(6.92, 2.1, 0);
  church.add(door);

  // Glowing circular Rose Window above the arched doorway
  const roseRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.24, 8, 20),
    stoneTrim
  );
  roseRing.rotation.y = Math.PI / 2;
  roseRing.position.set(6.66, 9.6, 0);
  church.add(roseRing);

  const roseGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(1.62, 1.62, 0.16, 16),
    stainedRose
  );
  roseGlass.rotation.z = Math.PI / 2;
  roseGlass.position.set(6.62, 9.6, 0);
  church.add(roseGlass);

  // Gothic radial tracery spokes inside the rose window
  for (let i = 0; i < 4; i++) {
    const spoke = makeBox(0.24, 3.2, 0.12, stoneTrim, false, false);
    spoke.position.set(6.68, 9.6, 0);
    spoke.rotation.x = (i / 4) * Math.PI;
    church.add(spoke);
  }

  // Tall belfry lancet louvers
  for (const lz of [-1.2, 1.2]) {
    const lancet = makeArchedWindow(0.95, 3.4, stainedWarm, stoneTrim, '+X');
    lancet.position.set(6.64, 14.5, lz);
    church.add(lancet);
  }

  // Crisp plaque "ST.-PETRI-KIRCHE • 1888" (exact 6:1 aspect ratio!)
  const plaqueTex = createSignTexture(['ST.-PETRI-KIRCHE • 1888'], {
    width: 768,
    height: 128,
    bg: '#2c1e19',
    fg: '#f7ebd2',
    border: '#d4af37',
    fontSize: 48,
  });
  const plaqueBacking = makeBox(0.14, 0.94, 4.96, stoneTrim);
  plaqueBacking.position.set(6.66, 6.25, 0);
  church.add(plaqueBacking);

  const plaque = makeSignMesh(plaqueTex, 4.8, 0.8, nightGlows, 0.88);
  plaque.position.set(6.75, 6.25, 0);
  plaque.rotation.y = Math.PI / 2;
  church.add(plaque);

  // Shallow front granite entry steps
  const entryStep = makeBox(1.8, 0.24, 5.2, stoneTrim);
  entryStep.position.set(7.2, 0.12, 0);
  church.add(entryStep);

  group.add(church);
  addCollider(colliders, -91.6, -332, 12.2, 24.4);
}

function buildKunstsammlungen(
  group: THREE.Group,
  colliders: AABB[],
  nightGlows: NightGlowRef[]
): void {
  const museum = new THREE.Group();
  museum.position.set(-62, PLAZA_Y, -301);

  const paleStone = stdMat(0xeae3d5, 0.84, 0.03);
  const trimStone = stdMat(0xf5f0e6, 0.8, 0.03);
  const baseStone = stdMat(0xc5baa8, 0.88, 0.02);
  const roofSlate = stdMat(0x525d66, 0.82, 0.08);
  const galleryGlow = makeGlowMat(
    nightGlows,
    0x7c909e,
    0xffe1a6,
    1.75,
    0.14,
    0.25
  );

  // Main symmetrical Neoclassical palace (w=34, h=13, d=13) facing -Z
  const plinth = makeBox(34.8, 1.8, 13.6, baseStone);
  plinth.position.y = 0.9;
  museum.add(plinth);

  const body = makeBox(34, 13, 13, paleStone);
  body.position.y = 6.5;
  museum.add(body);

  // Cornice, frieze & rooftop balustrade parapet
  const cornice = makeBox(35.0, 0.6, 14.0, trimStone);
  cornice.position.y = 13.0;
  museum.add(cornice);

  const parapet = makeBox(34.2, 1.0, 13.2, baseStone);
  parapet.position.y = 13.7;
  museum.add(parapet);

  const skylight = makeBox(18.0, 1.1, 6.2, roofSlate);
  skylight.position.y = 14.5;
  museum.add(skylight);

  // Front steps descending toward -Z (into plaza edge)
  for (let i = 0; i < 3; i++) {
    const h = 0.22 * (3 - i);
    const step = makeBox(14.5, h, 0.72, i % 2 === 0 ? baseStone : trimStone);
    step.position.set(0, h / 2, -6.9 - i * 0.66);
    museum.add(step);
  }

  // Symmetrical projecting colonnaded portico facing -Z
  const colXs = [-6.2, -3.72, -1.24, 1.24, 3.72, 6.2];
  for (const cx of colXs) {
    const col = makeClassicalColumn(8.8, 0.44, trimStone, paleStone);
    col.position.set(cx, 0.66, -7.2);
    museum.add(col);
  }

  // Portico entablature & clean frieze plaque
  const entab = makeBox(15.6, 2.2, 2.2, paleStone);
  entab.position.set(0, 10.55, -7.0);
  museum.add(entab);

  const entabCap = makeBox(16.2, 0.34, 2.6, trimStone);
  entabCap.position.set(0, 11.78, -7.0);
  museum.add(entabCap);

  // Crisp frieze "KUNSTSAMMLUNGEN CHEMNITZ" (exact 8:1 aspect ratio!)
  const friezeTex = createSignTexture(['KUNSTSAMMLUNGEN CHEMNITZ'], {
    width: 1024,
    height: 128,
    bg: '#f2ece0',
    fg: '#1e293b',
    border: '#7c7060',
    fontSize: 52,
  });
  const friezeMesh = makeSignMesh(friezeTex, 14.4, 1.8, nightGlows, 0.75);
  friezeMesh.position.set(0, 10.55, -8.14);
  friezeMesh.rotation.y = Math.PI;
  museum.add(friezeMesh);

  // Pediment above museum portico
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-7.9, 0);
  pedShape.lineTo(7.9, 0);
  pedShape.lineTo(0, 2.4);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
    depth: 2.3,
    bevelEnabled: false,
  });
  const pediment = new THREE.Mesh(pedGeo, trimStone);
  pediment.position.set(0, 11.95, -8.1);
  pediment.castShadow = true;
  museum.add(pediment);

  // Tall glowing gallery windows flanking the portico symmetrically
  for (const wx of [-14.0, -10.4, 10.4, 14.0]) {
    const win = makeArchedWindow(1.9, 5.2, galleryGlow, trimStone, '-Z');
    win.position.set(wx, 4.2, -6.54);
    museum.add(win);
  }
  // Central glowing museum entry doors behind columns
  for (const dx of [-3.0, 0, 3.0]) {
    const door = makeArchedWindow(1.9, 4.6, galleryGlow, trimStone, '-Z');
    door.position.set(dx, 1.3, -6.54);
    museum.add(door);
  }

  group.add(museum);
  addCollider(colliders, -62, -300.6, 34.6, 13.8);
}

function buildHotelChemnitzerHof(
  group: THREE.Group,
  colliders: AABB[],
  nightGlows: NightGlowRef[]
): void {
  const hotel = new THREE.Group();
  hotel.position.set(-36, PLAZA_Y, -354);

  const bauhausStone = stdMat(0xe6dfd2, 0.82, 0.03);
  const spandrel = stdMat(0xcac1b0, 0.86, 0.04);
  const darkMetal = stdMat(0x2f363e, 0.52, 0.48);
  const ribbonGlass = makeGlowMat(
    nightGlows,
    0x6e8596,
    0xffd78c,
    1.55,
    0.1,
    0.22
  );
  const soffitGlow = makeGlowMat(
    nightGlows,
    0xfff3cf,
    0xffcc6b,
    2.2,
    0.28,
    0.2
  );

  // Sleek 1930s Bauhaus / Neue Sachlichkeit pale-stone cubic facade (w=10, h=13.5, d=14)
  const main = makeBox(10.0, 13.5, 14.0, bauhausStone);
  main.position.y = 6.75;
  hotel.add(main);

  // Crisp flat roof parapet + penthouse stair core
  const parapet = makeBox(10.35, 0.55, 14.35, spandrel);
  parapet.position.y = 13.6;
  hotel.add(parapet);

  const stairCore = makeBox(4.2, 2.1, 4.6, bauhausStone);
  stairCore.position.set(1.6, 14.7, -2.5);
  hotel.add(stairCore);

  // Horizontal ribbon glass bands wrapping cleanly around -X and +Z corners
  for (const fy of [4.8, 7.6, 10.4]) {
    const bandX = makeBox(0.16, 1.45, 12.2, ribbonGlass, false, false);
    bandX.position.set(-5.02, fy, 0.3);
    hotel.add(bandX);

    const bandZ = makeBox(8.4, 1.45, 0.16, ribbonGlass, false, false);
    bandZ.position.set(-0.2, fy, 7.02);
    hotel.add(bandZ);

    // Crisp horizontal Bauhaus ledge beneath each ribbon
    const ledgeX = makeBox(0.32, 0.22, 12.6, spandrel, false, false);
    ledgeX.position.set(-5.08, fy - 0.8, 0.3);
    hotel.add(ledgeX);
    const ledgeZ = makeBox(8.8, 0.22, 0.32, spandrel, false, false);
    ledgeZ.position.set(-0.2, fy - 0.8, 7.08);
    hotel.add(ledgeZ);
  }

  // Ground-floor lobby glazing & corner entrance canopy (-X / +Z corner)
  const lobbyX = makeBox(0.16, 2.75, 7.4, ribbonGlass, false, false);
  lobbyX.position.set(-5.02, 1.45, 2.6);
  hotel.add(lobbyX);
  const lobbyZ = makeBox(5.6, 2.75, 0.16, ribbonGlass, false, false);
  lobbyZ.position.set(-2.2, 1.45, 7.02);
  hotel.add(lobbyZ);

  const canopy = makeBox(4.8, 0.32, 5.2, darkMetal);
  canopy.position.set(-4.2, 3.2, 6.2);
  hotel.add(canopy);
  const soffit = makeBox(4.0, 0.08, 4.4, soffitGlow, false, false);
  soffit.position.set(-4.2, 3.01, 6.2);
  hotel.add(soffit);

  // Crisp sign "HOTEL CHEMNITZER HOF" (exact 6:1 aspect ratio!)
  const hotelTex = createSignTexture(['HOTEL CHEMNITZER HOF'], {
    width: 768,
    height: 128,
    bg: '#1f2937',
    fg: '#f8fafc',
    border: '#d4af37',
    fontSize: 46,
  });
  const signW = 6.0;
  const signH = 1.0;

  // Facing -X onto Theaterplatz
  const backW = makeBox(0.14, signH + 0.16, signW + 0.16, darkMetal);
  backW.position.set(-5.08, 12.45, 0);
  hotel.add(backW);
  const signWMesh = makeSignMesh(hotelTex, signW, signH, nightGlows, 0.94);
  signWMesh.position.set(-5.17, 12.45, 0);
  signWMesh.rotation.y = -Math.PI / 2;
  hotel.add(signWMesh);

  // Facing +Z toward the connecting promenade
  const backS = makeBox(signW + 0.16, signH + 0.16, 0.14, darkMetal);
  backS.position.set(0, 12.45, 7.08);
  hotel.add(backS);
  const signSMesh = makeSignMesh(hotelTex, signW, signH, nightGlows, 0.94);
  signSMesh.position.set(0, 12.45, 7.17);
  hotel.add(signSMesh);

  group.add(hotel);
  addCollider(colliders, -36, -354, 10.4, 14.4);
}

interface FountainArc {
  droplets: THREE.Mesh[];
  angle: number;
  phaseOffset: number;
}

function buildFountain(
  group: THREE.Group,
  colliders: AABB[]
): { update: (elapsed: number) => void } {
  const f = new THREE.Group();
  f.position.set(FOUNTAIN_X, PLAZA_Y, FOUNTAIN_Z);

  const granite = stdMat(0xbdb7ac, 0.85, 0.04);
  const graniteDark = stdMat(0x8c867c, 0.88, 0.04);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x3b9ec9,
    emissive: 0x165e82,
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.22,
    transparent: true,
    opacity: 0.88,
    flatShading: true,
  });
  const sprayMat = new THREE.MeshStandardMaterial({
    color: 0xdff6ff,
    emissive: 0x8be0ff,
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.86,
    flatShading: true,
  });

  // Outer basin rim (r = 2.3m)
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(2.26, 2.32, 0.28, 24),
    graniteDark
  );
  floor.position.y = 0.14;
  floor.receiveShadow = true;
  f.add(floor);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(2.14, 0.22, 8, 28),
    granite
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.62;
  rim.castShadow = true;
  rim.receiveShadow = true;
  f.add(rim);

  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(2.28, 2.28, 0.62, 24, 1, true),
    granite
  );
  wall.position.y = 0.31;
  wall.castShadow = true;
  f.add(wall);

  // Shimmering blue water disc
  const waterDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.06, 24),
    waterMat
  );
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.y = 0.56;
  f.add(waterDisc);

  // Subtle concentric ripple ring on water surface
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xcff3ff,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.08, 24), rippleMat);
  ripple.rotation.x = -Math.PI / 2;
  ripple.position.y = 0.58;
  f.add(ripple);

  // Central pedestal, upper bowl & nozzle finial
  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.52, 1.25, 10),
    graniteDark
  );
  ped.position.y = 0.9;
  ped.castShadow = true;
  f.add(ped);

  const upperBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.4, 0.28, 12),
    granite
  );
  upperBowl.position.y = 1.56;
  upperBowl.castShadow = true;
  f.add(upperBowl);

  const upperWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.8, 14),
    waterMat
  );
  upperWater.rotation.x = -Math.PI / 2;
  upperWater.position.y = 1.71;
  f.add(upperWater);

  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.2, 0.65, 8),
    graniteDark
  );
  nozzle.position.y = 1.98;
  f.add(nozzle);

  // 6 animated low-poly sparkling water arc streams
  const arcs: FountainArc[] = [];
  const dropGeo = new THREE.IcosahedronGeometry(0.085, 0);
  const beadsPerArc = 7;
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const droplets: THREE.Mesh[] = [];
    for (let b = 0; b < beadsPerArc; b++) {
      const m = new THREE.Mesh(dropGeo, sprayMat);
      f.add(m);
      droplets.push(m);
    }
    arcs.push({ droplets, angle, phaseOffset: i * 0.17 });
  }

  group.add(f);
  addCollider(colliders, FOUNTAIN_X, FOUNTAIN_Z, 4.4, 4.4, 2.6);

  const update = (elapsed: number) => {
    const rippleScale = 0.85 + ((elapsed * 0.65) % 1.0) * 0.95;
    ripple.scale.set(rippleScale, rippleScale, 1);
    rippleMat.opacity = Math.max(0.08, 0.48 * (1 - ((elapsed * 0.65) % 1.0)));

    for (const arc of arcs) {
      const cosA = Math.cos(arc.angle);
      const sinA = Math.sin(arc.angle);
      for (let b = 0; b < arc.droplets.length; b++) {
        const t = (b / arc.droplets.length + elapsed * 1.15 + arc.phaseOffset) % 1;
        const r = 0.1 + t * 1.55;
        const y = 2.28 + Math.sin(t * Math.PI) * 0.92 - t * 1.72;
        const drop = arc.droplets[b];
        drop.position.set(cosA * r, y, sinA * r);
        const s = 0.68 + Math.sin(t * Math.PI) * 0.55;
        drop.scale.setScalar(s);
      }
    }
  };

  return { update };
}

function buildCafeTerrace(
  group: THREE.Group,
  nightGlows: NightGlowRef[]
): void {
  const cafe = new THREE.Group();
  const metal = stdMat(0x2d333b, 0.55, 0.5);
  const wood = stdMat(0x9a6d45, 0.84, 0.02);
  const cream = stdMat(0xf4eee0, 0.78, 0.02);
  const burgundy = stdMat(0x7c2d36, 0.78, 0.02);
  const tableTopMat = stdMat(0xede6d9, 0.72, 0.04);
  const cupMat = stdMat(0xffffff, 0.6, 0.05);
  const bulbMat = makeGlowMat(
    nightGlows,
    0xfff3c4,
    0xffc75f,
    2.7,
    0.3,
    0.18
  );

  // 4 bistro tables neatly positioned so friendSpots.cafe & roam stay wide clear
  const tables: [number, number, boolean][] = [
    [-47.2, -324.6, true],
    [-44.2, -324.6, false],
    [-47.2, -317.4, false],
    [-44.2, -317.4, true],
  ];

  for (const [tx, tz, isCream] of tables) {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, PLAZA_Y, tz);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.06, 8),
      metal
    );
    base.position.y = 0.03;
    tGroup.add(base);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.74, 8),
      metal
    );
    stem.position.y = 0.39;
    tGroup.add(stem);

    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.06, 12),
      tableTopMat
    );
    top.position.y = 0.76;
    top.castShadow = true;
    top.receiveShadow = true;
    tGroup.add(top);

    // Tiny coffee cups on the bistro table
    for (const cx of [-0.18, 0.2]) {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.035, 0.09, 6),
        cupMat
      );
      cup.position.set(cx, 0.835, cx * 0.4);
      tGroup.add(cup);
    }

    // Umbrella pole & octagonal canopy
    const uPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.04, 2.55, 6),
      metal
    );
    uPole.position.y = 1.28;
    uPole.castShadow = true;
    tGroup.add(uPole);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.42, 0.52, 8),
      isCream ? cream : burgundy
    );
    canopy.position.y = 2.52;
    canopy.castShadow = true;
    tGroup.add(canopy);

    // 2 cozy wooden chairs facing the table
    for (const dir of [-1, 1]) {
      const ch = new THREE.Group();
      ch.position.set(dir * 0.88, 0, 0);
      ch.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;

      const seat = makeBox(0.42, 0.06, 0.4, wood);
      seat.position.y = 0.44;
      ch.add(seat);

      const back = makeBox(0.42, 0.38, 0.05, wood);
      back.position.set(0, 0.68, -0.18);
      ch.add(back);

      for (const lx of [-0.16, 0.16]) {
        const legF = makeBox(0.04, 0.44, 0.04, metal);
        legF.position.set(lx, 0.22, 0.15);
        ch.add(legF);
        const legB = makeBox(0.04, 0.84, 0.04, metal);
        legB.position.set(lx, 0.42, -0.16);
        ch.add(legB);
      }
      tGroup.add(ch);
    }

    cafe.add(tGroup);
  }

  // Warm overhead festoon string lights anchored to 4 wrought-iron corner poles
  const corners: [number, number][] = [
    [-49.5, -326.0],
    [-42.6, -326.0],
    [-49.5, -315.4],
    [-42.6, -315.4],
  ];
  const poleTopY = 3.65;
  for (const [px, pz] of corners) {
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.065, poleTopY, 6),
      metal
    );
    p.position.set(px, PLAZA_Y + poleTopY / 2, pz);
    p.castShadow = true;
    cafe.add(p);
  }

  const spans: [[number, number], [number, number]][] = [
    [corners[0], corners[1]],
    [corners[2], corners[3]],
    [corners[0], corners[2]],
    [corners[1], corners[3]],
    [corners[0], corners[3]],
    [corners[1], corners[2]],
  ];
  const bulbGeo = new THREE.IcosahedronGeometry(0.075, 0);
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x26292e });
  for (const [[x1, z1], [x2, z2]] of spans) {
    const pts: THREE.Vector3[] = [];
    const count = 8;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const sag = Math.sin(t * Math.PI) * 0.48;
      pts.push(
        new THREE.Vector3(
          x1 + (x2 - x1) * t,
          PLAZA_Y + poleTopY - 0.1 - sag,
          z1 + (z2 - z1) * t
        )
      );
      if (i > 0 && i < count) {
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.copy(pts[i]);
        bulb.position.y -= 0.08;
        cafe.add(bulb);
      }
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 10, 0.015, 4, false),
      wireMat
    );
    cafe.add(wire);
  }

  group.add(cafe);
}

function buildLongDiningPavilion(
  group: THREE.Group,
  colliders: AABB[],
  nightGlows: NightGlowRef[]
): { update: (elapsed: number, isNight: boolean) => void } {
  const centerX = -62.0;
  const centerZ = -320.2;
  const pavilion = new THREE.Group();
  pavilion.position.set(centerX, PLAZA_Y, centerZ);

  // Materials
  const oakTopMat = stdMat(0x8d5b34, 0.78, 0.03);
  const oakPlankAltMat = stdMat(0x7e4f2b, 0.82, 0.02);
  const timberPostMat = stdMat(0x633f24, 0.88, 0.02);
  const ironMat = stdMat(0x25282e, 0.48, 0.62);
  const stoneBaseMat = stdMat(0x88847c, 0.9, 0.04);
  const bulbMat = makeGlowMat(nightGlows, 0xfff3c4, 0xffbe5c, 2.8, 0.35, 0.16);
  const ceramicCream = stdMat(0xf5efe2, 0.52, 0.05);
  const ceramicSlate = stdMat(0xdce3e8, 0.55, 0.06);
  const ceramicTerra = stdMat(0xc96f4a, 0.58, 0.04);
  const ceramicSage = stdMat(0x7a967e, 0.58, 0.04);
  const mugMats = [ceramicCream, ceramicSlate, ceramicTerra, ceramicSage];
  const teaLiquidMat = stdMat(0x5d3216, 0.25, 0.1);
  const plateMat = stdMat(0xfaf6ee, 0.48, 0.05);
  const singaraMat = stdMat(0xc98935, 0.76, 0.02);
  const singaraDarkMat = stdMat(0xb57526, 0.78, 0.02);
  const chutneyMat = stdMat(0x9e2b25, 0.35, 0.08);
  const teapotMat = stdMat(0xb84a2d, 0.38, 0.18);
  const brassMat = stdMat(0xd4af5a, 0.3, 0.78);
  const laptopSilver = stdMat(0xc7cdd4, 0.28, 0.72);
  const laptopKeyMat = stdMat(0x2c3038, 0.65, 0.2);
  const laptopScreenMat = makeGlowMat(
    nightGlows,
    0x4bd8ff,
    0x27c5ff,
    2.2,
    0.75,
    0.15
  );
  const coverMat = stdMat(0x26445f, 0.78, 0.04);
  const paperMat = stdMat(0xf7f2e6, 0.88, 0.01);
  const inkLineMat = stdMat(0x5a6573, 0.9, 0.0);
  const penMat = stdMat(0x1f3a60, 0.35, 0.45);

  // 1) Classic Two-Sided Long Rustic Oak Dining Table (facing each other across the table!)
  // Main table: length 11.4m (x ∈ [-67.7, -56.3]), width 1.35m, centered at local z=0 (world -320.2)
  const tableLen = 11.4;
  const tableW = 1.35;
  const tableTopY = 0.78;
  const tableThick = 0.1;

  // Multi-plank rustic oak main tabletop flush at y = 0.78
  const plankCount = 4;
  const plankGap = 0.025;
  const plankW = (tableW - plankGap * (plankCount - 1)) / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const pz = -tableW / 2 + plankW / 2 + i * (plankW + plankGap);
    const plank = makeBox(
      tableLen,
      tableThick,
      plankW,
      i % 2 === 0 ? oakTopMat : oakPlankAltMat
    );
    plank.position.set(0, tableTopY - tableThick / 2, pz);
    pavilion.add(plank);
  }
  // Underside cross battens
  for (const bx of [-4.6, -1.8, 1.8, 4.6]) {
    const batten = makeBox(0.14, 0.06, tableW - 0.12, ironMat);
    batten.position.set(bx, tableTopY - tableThick - 0.03, 0);
    pavilion.add(batten);
  }
  // Dark-iron trestle legs (3 pairs) + central stretcher bar
  const legH = tableTopY - tableThick;
  for (const lx of [-4.6, 0.0, 4.6]) {
    for (const side of [-1, 1]) {
      const leg = makeBox(0.08, legH, 0.08, ironMat);
      leg.position.set(lx, legH / 2, side * 0.48);
      leg.rotation.x = side * -0.14;
      pavilion.add(leg);
    }
    const crossBar = makeBox(0.07, 0.07, 1.04, ironMat);
    crossBar.position.set(lx, 0.24, 0);
    pavilion.add(crossBar);
    const footBar = makeBox(0.12, 0.04, 1.18, ironMat);
    footBar.position.set(lx, 0.02, 0);
    pavilion.add(footBar);
  }
  const stretcher = makeBox(9.3, 0.07, 0.09, ironMat);
  stretcher.position.set(0, 0.24, 0);
  pavilion.add(stretcher);

  // Single table collider ONLY (no bench colliders so sitting/standing is effortless)
  addCollider(colliders, centerX, centerZ, tableLen, tableW + 0.05, 2.4);

  // 2) Matching Two-Sided Long Oak Benches (backless, facing each other!)
  const benchLen = 11.4;
  const benchDepth = 0.44;
  const benchTopY = 0.46;
  const benchThick = 0.07;
  const bPlankW = (benchDepth - 0.02) / 2;
  const bLegH = benchTopY - benchThick;

  for (const benchZ of [-1.25, 1.25]) {
    for (let i = 0; i < 2; i++) {
      const plank = makeBox(
        benchLen,
        benchThick,
        bPlankW,
        i === 0 ? oakTopMat : oakPlankAltMat
      );
      plank.position.set(
        0,
        benchTopY - benchThick / 2,
        benchZ + (i === 0 ? -bPlankW / 2 - 0.01 : bPlankW / 2 + 0.01)
      );
      pavilion.add(plank);
    }
    for (const bx of [-4.8, -1.6, 1.6, 4.8]) {
      for (const lz of [-0.14, 0.14]) {
        const leg = makeBox(0.055, bLegH, 0.055, ironMat);
        leg.position.set(bx, bLegH / 2, benchZ + lz);
        pavilion.add(leg);
      }
      const bTie = makeBox(0.05, 0.04, 0.34, ironMat);
      bTie.position.set(bx, 0.14, benchZ);
      pavilion.add(bTie);
    }
    const bRail = makeBox(9.65, 0.045, 0.05, ironMat);
    bRail.position.set(0, 0.14, benchZ);
    pavilion.add(bRail);
  }

  // 3) Table-Top Props (flush on y = tableTopY = 0.78)
  interface SteamWisp {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    baseX: number;
    baseZ: number;
    phase: number;
    speed: number;
  }
  const steamWisps: SteamWisp[] = [];
  const steamGeo = new THREE.SphereGeometry(0.032, 6, 5);
  const mugGeo = new THREE.CylinderGeometry(0.048, 0.04, 0.11, 10);
  const teaTopGeo = new THREE.CircleGeometry(0.042, 8);
  const handleGeo = new THREE.TorusGeometry(0.026, 0.008, 6, 8, Math.PI);

  const addMug = (
    localX: number,
    localZ: number,
    matIdx: number,
    handleRotY: number
  ) => {
    const mug = new THREE.Group();
    mug.position.set(localX, tableTopY, localZ);

    const body = new THREE.Mesh(mugGeo, mugMats[matIdx % mugMats.length]);
    body.position.y = 0.055;
    body.castShadow = true;
    mug.add(body);

    const tea = new THREE.Mesh(teaTopGeo, teaLiquidMat);
    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 0.104;
    mug.add(tea);

    const handle = new THREE.Mesh(handleGeo, mugMats[matIdx % mugMats.length]);
    handle.position.set(
      Math.cos(handleRotY) * 0.044,
      0.058,
      Math.sin(handleRotY) * 0.044
    );
    handle.rotation.y = -handleRotY;
    handle.rotation.z = -Math.PI / 2;
    mug.add(handle);

    pavilion.add(mug);

    // Subtle rising steam wisp
    const sMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    const wisp = new THREE.Mesh(steamGeo, sMat);
    wisp.position.set(localX, tableTopY + 0.14, localZ);
    pavilion.add(wisp);
    steamWisps.push({
      mesh: wisp,
      mat: sMat,
      baseX: localX,
      baseZ: localZ,
      phase: (localX * 0.73 + localZ * 1.41 + matIdx) % 1,
      speed: 0.42 + (matIdx % 3) * 0.08,
    });
  };

  // 5 North Bench mugs (Anas, Sooha, Siam, Rajeet, Mahi, Shakil)
  const northMugs: [number, number, number][] = [
    [-3.95, -0.42, 0], // Anas (offset from open notebook at -4.4)
    [-2.9, -0.42, 1], // Sooha
    [-1.1, -0.42, 0], // Siam
    [1.0, -0.42, 2], // Rajeet (offset from open laptop at 0.5)
    [2.2, -0.42, 3], // Mahi
    [3.7, -0.42, 1], // Shakil
  ];
  for (const [mx, mz, idx] of northMugs) {
    addMug(mx, mz, idx, Math.PI * 0.25);
  }
  // 4 South Bench mugs (Jannatul, Jobayer, Mizan, Swapnil)
  const southMugs: [number, number, number][] = [
    [-3.4, 0.42, 2], // Jannatul
    [-0.8, 0.42, 1], // Jobayer
    [0.9, 0.42, 2], // Mizan
    [2.6, 0.42, 0], // Swapnil
  ];
  for (const [mx, mz, idx] of southMugs) {
    addMug(mx, mz, idx, -Math.PI * 0.25);
  }

  // 3 Plates of golden triangular singara / snacks down centerline (world x = -65.5, -62.0, -58.5)
  const plateGeo = new THREE.CylinderGeometry(0.24, 0.19, 0.025, 16);
  const singaraGeo = new THREE.ConeGeometry(0.058, 0.068, 3);
  const chutneyBowlGeo = new THREE.CylinderGeometry(0.055, 0.042, 0.036, 10);
  const chutneyTopGeo = new THREE.CircleGeometry(0.048, 8);
  for (const px of [-3.5, 0.0, 3.5]) {
    const pGroup = new THREE.Group();
    pGroup.position.set(px, tableTopY, 0);

    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.y = 0.0125;
    plate.receiveShadow = true;
    pGroup.add(plate);

    // 5 golden crispy triangular singaras arranged casually on each plate
    const sOffsets: [number, number, number][] = [
      [-0.08, -0.06, 0.3],
      [0.08, -0.07, 1.4],
      [-0.09, 0.06, 2.2],
      [0.06, 0.08, 0.8],
      [-0.01, 0.0, 1.9],
    ];
    for (let s = 0; s < sOffsets.length; s++) {
      const [sx, sz, rot] = sOffsets[s];
      const singara = new THREE.Mesh(
        singaraGeo,
        s % 2 === 0 ? singaraMat : singaraDarkMat
      );
      singara.position.set(sx, s === 4 ? 0.062 : 0.045, sz);
      singara.rotation.set(s === 4 ? 0.28 : 0.18, rot, s % 2 === 0 ? 0.2 : -0.15);
      singara.castShadow = true;
      pGroup.add(singara);
    }

    // Small red chutney dip bowl on plate rim
    const bowl = new THREE.Mesh(chutneyBowlGeo, ceramicCream);
    bowl.position.set(0.12, 0.032, -0.01);
    pGroup.add(bowl);
    const chutney = new THREE.Mesh(chutneyTopGeo, chutneyMat);
    chutney.rotation.x = -Math.PI / 2;
    chutney.position.set(0.12, 0.048, -0.01);
    pGroup.add(chutney);

    pavilion.add(pGroup);
  }

  // Cha teapot / thermos flask near center (world -60.4, -317.5 -> local +1.6, 0)
  const pot = new THREE.Group();
  pot.position.set(1.6, tableTopY, 0);
  const potBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.105, 0.2, 12),
    teapotMat
  );
  potBody.position.y = 0.1;
  potBody.castShadow = true;
  pot.add(potBody);
  const potCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.082, 0.03, 12),
    brassMat
  );
  potCollar.position.y = 0.21;
  pot.add(potCollar);
  const potLid = new THREE.Mesh(
    new THREE.ConeGeometry(0.07, 0.065, 12),
    teapotMat
  );
  potLid.position.y = 0.255;
  pot.add(potLid);
  const potKnob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), brassMat);
  potKnob.position.y = 0.292;
  pot.add(potKnob);
  const spout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.024, 0.14, 8),
    brassMat
  );
  spout.position.set(-0.1, 0.135, 0);
  spout.rotation.z = 0.72;
  pot.add(spout);
  const potHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.058, 0.011, 6, 12, Math.PI),
    ironMat
  );
  potHandle.position.set(0.088, 0.115, 0);
  potHandle.rotation.z = -Math.PI / 2;
  pot.add(potHandle);
  pavilion.add(pot);

  // Pot steam wisp
  const pSteamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const pSteam = new THREE.Mesh(steamGeo, pSteamMat);
  pSteam.position.set(1.44, tableTopY + 0.22, 0);
  pavilion.add(pSteam);
  steamWisps.push({
    mesh: pSteam,
    mat: pSteamMat,
    baseX: 1.44,
    baseZ: 0,
    phase: 0.2,
    speed: 0.36,
  });

  // Rajeet's glowing open silver laptop right in front of Rajeet (local x = 0.5, z = -0.38)
  const laptop = new THREE.Group();
  laptop.position.set(0.5, tableTopY, -0.38);
  const lapBase = makeBox(0.36, 0.018, 0.25, laptopSilver);
  lapBase.position.y = 0.009;
  laptop.add(lapBase);
  const keyboard = makeBox(0.3, 0.004, 0.12, laptopKeyMat);
  keyboard.position.set(0, 0.02, 0.02);
  laptop.add(keyboard);
  const trackpad = makeBox(0.1, 0.003, 0.06, stdMat(0xadb4bc, 0.35, 0.55));
  trackpad.position.set(0, 0.02, -0.075);
  laptop.add(trackpad);
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.018, 0.12);
  lidPivot.rotation.x = 0.34; // tilted back cleanly for Rajeet seated at -Z
  const lidBack = makeBox(0.36, 0.24, 0.014, laptopSilver);
  lidBack.position.set(0, 0.12, 0);
  lidPivot.add(lidBack);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.325, 0.205),
    laptopScreenMat
  );
  screen.position.set(0, 0.12, -0.008);
  screen.rotation.y = Math.PI; // faces -Z directly toward Rajeet on the North Bench
  lidPivot.add(screen);
  laptop.add(lidPivot);
  pavilion.add(laptop);

  // Anas's open notebook & pen in front of his North Bench seat (local x = -4.4, z = -0.38)
  const notebook = new THREE.Group();
  notebook.position.set(-4.4, tableTopY, -0.38);
  notebook.rotation.y = 0.08;
  const cover = makeBox(0.36, 0.01, 0.25, coverMat);
  cover.position.y = 0.005;
  notebook.add(cover);
  const pageL = makeBox(0.165, 0.014, 0.23, paperMat);
  pageL.position.set(-0.085, 0.014, 0);
  notebook.add(pageL);
  const pageR = makeBox(0.165, 0.014, 0.23, paperMat);
  pageR.position.set(0.085, 0.014, 0);
  notebook.add(pageR);
  for (let l = 0; l < 4; l++) {
    const lineL = makeBox(0.12, 0.002, 0.008, inkLineMat);
    lineL.position.set(-0.085, 0.022, -0.07 + l * 0.042);
    notebook.add(lineL);
    const lineR = makeBox(0.12, 0.002, 0.008, inkLineMat);
    lineR.position.set(0.085, 0.022, -0.07 + l * 0.042);
    notebook.add(lineR);
  }
  const pen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.006, 0.17, 6),
    penMat
  );
  pen.rotation.x = Math.PI / 2;
  pen.rotation.z = -0.35;
  pen.position.set(0.22, 0.007, -0.01);
  notebook.add(pen);
  pavilion.add(notebook);

  // 4) Tall Timber Corner Posts (4.9m) with Clean High Globe Lanterns — zero low hanging wires!
  const postX = 7.6;
  const postZ = 2.9;
  const postH = 4.9;
  const postCorners: [number, number][] = [
    [-postX, -postZ],
    [postX, -postZ],
    [-postX, postZ],
    [postX, postZ],
  ];
  const lanternGlobeGeo = new THREE.IcosahedronGeometry(0.24, 1);
  for (const [px, pz] of postCorners) {
    const base = makeBox(0.38, 0.22, 0.38, stoneBaseMat);
    base.position.set(px, 0.11, pz);
    pavilion.add(base);

    const post = makeBox(0.26, postH - 0.22, 0.26, timberPostMat);
    post.position.set(px, 0.22 + (postH - 0.22) / 2, pz);
    pavilion.add(post);

    const cap = makeBox(0.38, 0.12, 0.38, ironMat);
    cap.position.set(px, postH + 0.02, pz);
    pavilion.add(cap);

    // Clean warm glowing globe lantern perched atop each tall corner post
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.1, 0.14, 8),
      brassMat
    );
    collar.position.set(px, postH + 0.14, pz);
    pavilion.add(collar);

    const globe = new THREE.Mesh(lanternGlobeGeo, bulbMat);
    globe.position.set(px, postH + 0.4, pz);
    pavilion.add(globe);

    const hat = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.16, 8),
      ironMat
    );
    hat.position.set(px, postH + 0.66, pz);
    pavilion.add(hat);

    addCollider(colliders, centerX + px, centerZ + pz, 0.36, 0.36, postH);
  }

  // Soft high warm point light (unobstructed view across entire table & Opernhaus!)
  const overheadLight = new THREE.PointLight(0xffb85c, 0.45, 22, 1.5);
  overheadLight.position.set(0, 4.6, 0);
  pavilion.add(overheadLight);

  group.add(pavilion);

  const update = (elapsed: number, isNight: boolean) => {
    overheadLight.intensity = isNight ? 2.6 : 0.45;
    for (const w of steamWisps) {
      const t = (elapsed * w.speed + w.phase) % 1;
      w.mesh.position.set(
        w.baseX + Math.sin(elapsed * 1.9 + w.phase * 6.28) * 0.025,
        tableTopY + 0.13 + t * 0.24,
        w.baseZ + Math.cos(elapsed * 1.5 + w.phase * 6.28) * 0.02
      );
      const scale = 0.55 + t * 1.15;
      w.mesh.scale.setScalar(scale);
      w.mat.opacity = (1 - t) * Math.min(1, t * 4) * (isNight ? 0.3 : 0.22);
    }
  };

  return { update };
}

export function buildTheaterplatz(): TheaterplatzData {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const nightGlows: NightGlowRef[] = [];
  const center = new THREE.Vector3(-62, PLAZA_Y, -332);

  // 1) Paving & Connecting Promenade
  buildPavingAndPromenade(group);

  // 2) Crisp Plaza Signboard at (-24, 0.16, -325.2) facing +X
  group.add(buildPlazaSignboard(nightGlows));

  // 3) 4 Authentic Chemnitz Theaterplatz Landmarks
  buildOpernhaus(group, colliders, nightGlows);
  buildStPetriKirche(group, colliders, nightGlows);
  buildKunstsammlungen(group, colliders, nightGlows);
  buildHotelChemnitzerHof(group, colliders, nightGlows);

  // 4) Central Fountain & Animated Water Arcs
  const fountain = buildFountain(group, colliders);

  // 5) Cozy European Café Terrace with Warm String Lights
  buildCafeTerrace(group, nightGlows);

  // 5b) Two-sided Long Mess-Hall / Biergarten Dining Table Pavilion
  const pavilion = buildLongDiningPavilion(group, colliders, nightGlows);

  // 6) Wrought-iron globe streetlamps (promenade + square perimeter, clear of Opera photo sightline!)
  const lampCoords: [number, number][] = [
    // Connecting promenade
    [-14.5, -337.1],
    [-24.0, -337.1],
    [-33.0, -337.1],
    [-14.5, -326.9],
    [-33.0, -326.9],
    // Grand square perimeter (kept outside x ∈ [-72, -52], z ∈ [-352, -328])
    [-78.5, -348.5],
    [-45.5, -346.5],
    [-81.5, -336.5],
    [-81.5, -320.5],
    [-40.5, -338.5],
    [-40.5, -315.0],
    [-74.5, -311.5],
    [-49.5, -311.5],
  ];
  for (const [lx, lz] of lampCoords) {
    group.add(makeEuropeanLamp(nightGlows, lx, PLAZA_Y, lz));
  }

  // 7) Ornamental linden trees in granite planters (clear of sightline & formations)
  const planters: [number, number, number, number][] = [
    [-18.5, -337.2, 0.92, 1],
    [-28.5, -337.2, 0.96, 3],
    [-18.5, -326.8, 0.95, 3],
    [-29.5, -326.8, 0.92, 1],
    // Square corners
    [-80.5, -350.5, 1.08, 1],
    [-44.5, -349.5, 1.04, 3],
    [-80.5, -313.5, 1.1, 0],
    [-41.0, -311.5, 1.02, 1],
  ];
  for (const [px, pz, sc, variant] of planters) {
    group.add(makeGranitePlanterTree(px, PLAZA_Y, pz, sc, variant));
    addCollider(colliders, px, pz, 2.0, 2.0, 1.1);
  }

  // 8) European plaza benches around the square edges
  group.add(makeBench(-74.0, PLAZA_Y, -327.0, Math.PI / 2));
  group.add(makeBench(-39.5, PLAZA_Y, -334.0, -Math.PI / 2));

  // 9) Exact Friend Formation Anchors
  // Indices 0..9 = [Anas, Sooha, Jannatul, Aurpy, Rajeet, Shakil, Swapnil, Jobayer, Mahi, Mizan]
  // Convention: characters face local -Z, so yaw = Math.PI faces +Z (toward photo camera).
  const gY = (x: number, z: number) => getTheaterplatzGroundHeight(x, z) ?? PLAZA_Y;

  // Foreground close-up LEFT selfie spot for Siam Sarker (upright phone in screen-left hand!)
  const siamPhotoSpot: FriendAnchor = {
    pos: new THREE.Vector3(-64.9, gY(-64.9, -343.4), -343.4),
    yaw: Math.PI - 0.14,
  };

  // Helper angling seated friends squarely LEFT toward Siam & his phone lens
  const selfieTargetX = -65.1;
  const selfieTargetZ = -343.0;
  const photoYawTowardSiam = (fx: number, fz: number): number => {
    const toSiam = Math.atan2(-(selfieTargetX - fx), -(selfieTargetZ - fz));
    let delta = toSiam - Math.PI;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    return Math.PI + delta * 0.75;
  };

  // Tight cozy 3-tier seated huddle to the RIGHT & behind Siam so ALL 10 faces & badges stay crisp!
  const photoSpots: FriendAnchor[] = [
    // Lower Step (z = -346.2): Anas + Sooha, Mahi + Shakil
    { pos: new THREE.Vector3(-63.0, gY(-63.0, -346.2), -346.2), yaw: photoYawTowardSiam(-63.0, -346.2), seated: true }, // 0 Anas
    { pos: new THREE.Vector3(-61.7, gY(-61.7, -346.2), -346.2), yaw: photoYawTowardSiam(-61.7, -346.2), seated: true }, // 1 Sooha
    // Middle Step (z = -348.2): staggered cleanly between Lower Step seats
    { pos: new THREE.Vector3(-59.4, gY(-59.4, -348.2), -348.2), yaw: photoYawTowardSiam(-59.4, -348.2), seated: true }, // 2 Jannatul
    { pos: new THREE.Vector3(-57.4, gY(-57.4, -348.2), -348.2), yaw: photoYawTowardSiam(-57.4, -348.2), seated: true }, // 3 Aurpy
    { pos: new THREE.Vector3(-61.6, gY(-61.6, -348.2), -348.2), yaw: photoYawTowardSiam(-61.6, -348.2), seated: true }, // 4 Rajeet
    // Lower Step right side: Shakil beside Mahi
    { pos: new THREE.Vector3(-58.6, gY(-58.6, -346.2), -346.2), yaw: photoYawTowardSiam(-58.6, -346.2), seated: true }, // 5 Shakil
    // Upper Step (z = -350.2): Jobayer, Mizan, Swapnil clearly visible on top tier!
    { pos: new THREE.Vector3(-56.2, gY(-56.2, -350.2), -350.2), yaw: photoYawTowardSiam(-56.2, -350.2), seated: true }, // 6 Swapnil
    { pos: new THREE.Vector3(-62.6, gY(-62.6, -350.2), -350.2), yaw: photoYawTowardSiam(-62.6, -350.2), seated: true }, // 7 Jobayer
    // Lower Step: Mahi beside Shakil
    { pos: new THREE.Vector3(-60.1, gY(-60.1, -346.2), -346.2), yaw: photoYawTowardSiam(-60.1, -346.2), seated: true }, // 8 Mahi
    // Upper Step middle: Mizan between Rajeet & Sooha
    { pos: new THREE.Vector3(-59.9, gY(-59.9, -350.2), -350.2), yaw: photoYawTowardSiam(-59.9, -350.2), seated: true }, // 9 Mizan
  ];

  // Classic Two-Sided Face-to-Face Dining Table seating!
  // North Bench (facing South / +Z): Anas + Sooha, Siam + Rajeet, Mahi + Shakil
  // South Bench (facing North / -Z): Jannatul, Jobayer + Mizan + Swapnil
  // West End standing photographer: Aurpy snapping photos!
  const siamCafeSpot: FriendAnchor = {
    pos: new THREE.Vector3(-63.1, PLAZA_Y, -321.45),
    yaw: Math.PI, // faces +Z across the table
    seated: true,
  };
  const cafeSpots: FriendAnchor[] = [
    // 0 Anas (North Bench, beside Sooha)
    {
      pos: new THREE.Vector3(-66.4, PLAZA_Y, -321.45),
      yaw: Math.PI,
      seated: true,
      activity: 'teach',
    },
    // 1 Sooha (North Bench, beside Anas)
    {
      pos: new THREE.Vector3(-64.9, PLAZA_Y, -321.45),
      yaw: Math.PI,
      seated: true,
      activity: 'couple',
    },
    // 2 Jannatul (South Bench, facing Anas/Sooha)
    {
      pos: new THREE.Vector3(-65.4, PLAZA_Y, -318.95),
      yaw: 0,
      seated: true,
      activity: 'coffee',
    },
    // 3 Aurpy (standing at West end with her camera!)
    {
      pos: new THREE.Vector3(-68.4, PLAZA_Y, -320.2),
      yaw: -Math.PI / 2,
      seated: false,
      activity: 'camera',
    },
    // 4 Rajeet (North Bench, RIGHT BESIDE Siam with glowing laptop!)
    {
      pos: new THREE.Vector3(-61.5, PLAZA_Y, -321.45),
      yaw: Math.PI,
      seated: true,
      activity: 'tech',
    },
    // 5 Shakil (North Bench, RIGHT BESIDE Mahi!)
    {
      pos: new THREE.Vector3(-58.3, PLAZA_Y, -321.45),
      yaw: Math.PI,
      seated: true,
      activity: 'coffee',
    },
    // 6 Swapnil (South Bench — TOGETHER with Jobayer & Mizan!)
    {
      pos: new THREE.Vector3(-59.4, PLAZA_Y, -318.95),
      yaw: 0,
      seated: true,
      activity: 'music',
    },
    // 7 Jobayer (South Bench — TOGETHER with Mizan & Swapnil!)
    {
      pos: new THREE.Vector3(-62.8, PLAZA_Y, -318.95),
      yaw: 0,
      seated: true,
      activity: 'camera',
    },
    // 8 Mahi (North Bench, RIGHT BESIDE Shakil!)
    {
      pos: new THREE.Vector3(-59.8, PLAZA_Y, -321.45),
      yaw: Math.PI,
      seated: true,
      activity: 'chat',
    },
    // 9 Mizan (South Bench — TOGETHER with Jobayer & Swapnil!)
    {
      pos: new THREE.Vector3(-61.1, PLAZA_Y, -318.95),
      yaw: 0,
      seated: true,
      activity: 'chat',
    },
  ];

  // Cozy central Theaterplatz courtyard groups of 2, 3, or 4 around the fountain & Opernhaus
  const roamSpots: FriendAnchor[] = [
    // Group A (North Opernhaus promenade, around (-64.2, -338.4)): Anas, Sooha, Jannatul
    { pos: new THREE.Vector3(-65.2, PLAZA_Y, -338.4), yaw: -Math.PI / 2, activity: 'teach' },
    { pos: new THREE.Vector3(-63.7, PLAZA_Y, -337.5), yaw: Math.PI * 0.72, activity: 'couple' },
    { pos: new THREE.Vector3(-63.7, PLAZA_Y, -339.3), yaw: Math.PI * 0.28, activity: 'coffee' },
    // Group B (East fountain courtyard, around (-55.0, -330.2)): Aurpy, Rajeet, Swapnil, Mizan
    { pos: new THREE.Vector3(-56.3, PLAZA_Y, -330.2), yaw: -Math.PI / 2, activity: 'chat' },
    { pos: new THREE.Vector3(-55.0, PLAZA_Y, -331.5), yaw: Math.PI, activity: 'tech' },
    // 5 Shakil in Group C (West fountain courtyard, around (-69.0, -330.6))
    { pos: new THREE.Vector3(-68.4, PLAZA_Y, -329.7), yaw: Math.PI * 0.78, activity: 'coffee' },
    // 6 Swapnil in Group B
    { pos: new THREE.Vector3(-53.7, PLAZA_Y, -330.2), yaw: Math.PI / 2, activity: 'music' },
    // 7 Jobayer in Group C
    { pos: new THREE.Vector3(-68.4, PLAZA_Y, -331.5), yaw: Math.PI * 0.22, activity: 'camera' },
    // 8 Mahi in Group C
    { pos: new THREE.Vector3(-70.1, PLAZA_Y, -330.6), yaw: -Math.PI / 2, activity: 'chat' },
    // 9 Mizan in Group B
    { pos: new THREE.Vector3(-55.0, PLAZA_Y, -328.9), yaw: 0, activity: 'chat' },
  ];

  const friendSpots: Record<ReunionFormation, FriendAnchor[]> = {
    photo: photoSpots,
    cafe: cafeSpots,
    roam: roamSpots,
  };

  // 10) Glowing Spatial Hotspots & Signs (Dinner Table + Opernhaus Selfie Spot)
  const postDarkMat = stdMat(0x1f2937, 0.52, 0.5);
  const makeHotspotSign = (
    x: number,
    z: number,
    rotY: number,
    lines: string[],
    bg: string,
    fg: string,
    border: string
  ) => {
    const sg = new THREE.Group();
    sg.position.set(x, PLAZA_Y, z);
    sg.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.95, 7), postDarkMat);
    pole.position.y = 0.975;
    pole.castShadow = true;
    sg.add(pole);
    const frame = makeBox(1.85, 0.78, 0.09, postDarkMat);
    frame.position.y = 1.72;
    sg.add(frame);
    const tex = createSignTexture(lines, {
      width: 448,
      height: 184,
      bg,
      fg,
      border,
      fontSize: 40,
    });
    const f = makeSignMesh(tex, 1.74, 0.71, nightGlows, 0.85);
    f.position.set(0, 1.72, 0.052);
    sg.add(f);
    const b = makeSignMesh(tex, 1.74, 0.71, nightGlows, 0.85);
    b.position.set(0, 1.72, -0.052);
    b.rotation.y = Math.PI;
    sg.add(b);
    group.add(sg);
    addCollider(colliders, x, z, 0.4, 0.4, 2.2);
  };

  // Dinner Table Hotspot floor ring (behind Siam's bench seat) & East-end sign
  const tableRingMat = new THREE.MeshBasicMaterial({
    color: 0xf5c518,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const tableHotspotRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.96, 24), tableRingMat);
  tableHotspotRing.rotation.x = -Math.PI / 2;
  tableHotspotRing.position.set(-63.1, PLAZA_Y + 0.025, -322.6);
  group.add(tableHotspotRing);
  makeHotspotSign(
    -54.6,
    -320.2,
    -0.35,
    ['DINNER TABLE', '[E] CALL CREW'],
    '#3b2314',
    '#fef3c7',
    '#f5c518'
  );

  // Opernhaus Group Selfie Spot floor ring & off-frustum left sign (won't photobomb selfies!)
  const selfieRingMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const selfieHotspotRing = new THREE.Mesh(new THREE.RingGeometry(0.78, 1.0, 24), selfieRingMat);
  selfieHotspotRing.rotation.x = -Math.PI / 2;
  selfieHotspotRing.position.set(siamPhotoSpot.pos.x, PLAZA_Y + 0.025, siamPhotoSpot.pos.z);
  group.add(selfieHotspotRing);
  makeHotspotSign(
    -68.2,
    -343.2,
    0.48,
    ['SELFIE SPOT', '[E] CALL CREW'],
    '#0f3d47',
    '#fef3c7',
    '#2dd4bf'
  );

  const update = (_dt: number, elapsed: number, isNight: boolean) => {
    fountain.update(elapsed);
    pavilion.update(elapsed, isNight);
    const pulseA = 1 + Math.sin(elapsed * 2.6) * 0.08;
    const pulseB = 1 + Math.sin(elapsed * 2.6 + 1.4) * 0.08;
    tableHotspotRing.scale.set(pulseA, pulseA, 1);
    tableRingMat.opacity = 0.44 + Math.sin(elapsed * 2.6) * 0.2;
    selfieHotspotRing.scale.set(pulseB, pulseB, 1);
    selfieRingMat.opacity = 0.46 + Math.sin(elapsed * 2.6 + 1.4) * 0.2;
  };

  return {
    group,
    center,
    photoCameraPos: { yaw: 0, pitch: 0.06, dist: 16.4 },
    siamPhotoSpot,
    siamCafeSpot,
    friendSpots,
    colliders,
    nightGlows,
    getGroundHeight: getTheaterplatzGroundHeight,
    update,
  };
}
