import * as THREE from 'three';
import type { AABB, Interactable, NightGlowRef, SoundAPI, StreetLifeAPI } from '../types';
import {
  createCrosswalkTexture,
  createNameBadgeTexture,
  createSignTexture,
} from '../utils/textures';

interface CarEntity {
  group: THREE.Group;
  laneX: number;
  dir: 1 | -1; // +1 southbound (+Z), -1 northbound (-Z)
  startZ: number;
  z: number;
  speed: number;
  maxSpeed: number;
  wheels: THREE.Mesh[];
}

interface PigeonEntity {
  group: THREE.Group;
  leftWing: THREE.Object3D;
  rightWing: THREE.Object3D;
  head: THREE.Object3D;
  homePos: THREE.Vector3;
  flockId: number;
  state: 'idle' | 'flying' | 'landing';
  flightTimer: number;
  orbitAngle: number;
  orbitRadius: number;
  orbitHeight: number;
  orbitSpeed: number;
  peckPhase: number;
  flapPhase: number;
}

type NpcActivity = 'stand' | 'walk' | 'jog' | 'dog_walk' | 'read' | 'photo' | 'watch';
type NpcAccessory =
  | 'apron'
  | 'backpack'
  | 'camera'
  | 'aldi_bag'
  | 'coffee_cup'
  | 'book'
  | 'headband';

interface NpcEntity {
  group: THREE.Group;
  rightArm: THREE.Object3D;
  leftArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  dogGroup?: THREE.Group;
  dogTail?: THREE.Object3D;
  baseYaw: number;
  name: string;
  line: string;
  extraLines: string[];
  talkIndex: number;
  startPos: THREE.Vector3;
  pos: THREE.Vector3;
  activity: NpcActivity;
  walkMinZ: number;
  walkMaxZ: number;
  walkDir: 1 | -1;
  speed: number;
  pauseTimer: number;
  walkCycle: number;
  cooldown: number;
  phase: number;
  waveAmount: number;
}

type TramPhase = 'to_center' | 'stop_center' | 'to_campus' | 'stop_campus' | 'exit_north';
type CrosswalkPhase = 'cars_green' | 'cars_yellow' | 'walk_green';

export function createStreetLife(sound: SoundAPI): StreetLifeAPI {
  const group = new THREE.Group();
  const nightGlows: NightGlowRef[] = [];

  const registerGlow = (
    material: THREE.MeshStandardMaterial,
    nightEmissive: number,
    dayEmissive = 0
  ) => {
    nightGlows.push({ material, nightEmissive, dayEmissive });
  };

  // =========================================================================
  // 1. BOARDABLE CVAG TRAM ("C11 TU CHEMNITZ")
  // =========================================================================
  const tramGroup = new THREE.Group();
  const tramStartZ = 12;
  const tramLoopResetZ = 15;
  const tramCenterStopZ = -175;
  const tramCampusStopZ = -290;
  const tramExitZ = -296;
  const tramMaxSpeed = 17;
  const tramStopDuration = 4.5;

  let tramZ = tramStartZ;
  let tramSpeed = 0;
  let tramPhase: TramPhase = 'to_center';
  let tramStopTimer = 0;

  // Authentic CVAG palette
  const cvagYellow = new THREE.MeshStandardMaterial({
    color: 0xf5c518,
    roughness: 0.42,
    metalness: 0.15,
  });
  const cvagBlue = new THREE.MeshStandardMaterial({
    color: 0x0055a4,
    roughness: 0.45,
    metalness: 0.18,
  });
  const tramTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.5,
  });
  const tramDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.65,
    metalness: 0.25,
  });
  const tramRoofMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.72,
    metalness: 0.2,
  });
  const tramBellowsMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.85,
  });
  const tramWindowMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    emissive: 0xffdf99,
    emissiveIntensity: 0.12,
    roughness: 0.18,
    metalness: 0.45,
    transparent: true,
    opacity: 0.78,
  });
  registerGlow(tramWindowMat, 0.92, 0.12);

  const tramWindshieldMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    emissive: 0xfde68a,
    emissiveIntensity: 0.14,
    roughness: 0.15,
    metalness: 0.35,
    transparent: true,
    opacity: 0.62,
  });
  registerGlow(tramWindshieldMat, 0.65, 0.14);

  const tramHeadlightMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    emissive: 0xfef08a,
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });
  registerGlow(tramHeadlightMat, 2.4, 0.8);

  const tramTaillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.4,
    roughness: 0.25,
  });
  registerGlow(tramTaillightMat, 1.6, 0.4);

  const frontSignTex = createSignTexture(['C11', 'TU CHEMNITZ'], {
    bg: '#09111f',
    fg: '#facc15',
    border: '#38bdf8',
    accentBar: '#0055a4',
    width: 512,
    height: 150,
    fontSize: 44,
  });
  const sideSignTex = createSignTexture(['C11 TU CHEMNITZ'], {
    bg: '#0055a4',
    fg: '#f5c518',
    border: '#ffffff',
    width: 512,
    height: 96,
    fontSize: 42,
  });
  const frontSignMat = new THREE.MeshStandardMaterial({
    map: frontSignTex,
    emissiveMap: frontSignTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.42,
    roughness: 0.35,
  });
  registerGlow(frontSignMat, 1.05, 0.42);

  const sideSignMat = new THREE.MeshStandardMaterial({
    map: sideSignTex,
    roughness: 0.4,
  });

  const buildTramCar = (centerZ: number, isFront: boolean) => {
    const car = new THREE.Group();
    car.position.z = centerZ;
    const carLen = 8.2;
    const carW = 2.4;

    // Lower skirt & chassis
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(carW - 0.14, 0.42, carLen - 0.1), tramDarkMat);
    skirt.position.y = 0.44;
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    car.add(skirt);

    // Lower blue body band
    const lowerBand = new THREE.Mesh(new THREE.BoxGeometry(carW, 0.72, carLen), cvagBlue);
    lowerBand.position.y = 0.96;
    lowerBand.castShadow = true;
    lowerBand.receiveShadow = true;
    car.add(lowerBand);

    // Thin white pinstripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.03, 0.08, carLen + 0.02), tramTrimMat);
    stripe.position.y = 1.36;
    car.add(stripe);

    // Main yellow body (middle & pillars)
    if (isFront) {
      // Hollow upper cabin on front car so Siam is visible inside through the glass!
      const wallThick = 0.14;
      const sill = new THREE.Mesh(new THREE.BoxGeometry(carW, 0.22, carLen), cvagYellow);
      sill.position.y = 1.5;
      sill.castShadow = true;
      car.add(sill);

      const header = new THREE.Mesh(new THREE.BoxGeometry(carW, 0.22, carLen), cvagYellow);
      header.position.y = 2.64;
      header.castShadow = true;
      car.add(header);

      // Corner & window pillars
      const pillarZs = [-4.02, -2.0, 0.0, 2.0, 4.02];
      for (const pz of pillarZs) {
        const pGeo = new THREE.BoxGeometry(wallThick, 0.96, 0.22);
        const pL = new THREE.Mesh(pGeo, cvagYellow);
        pL.position.set(-carW / 2 + wallThick / 2, 2.08, pz);
        pL.castShadow = true;
        const pR = new THREE.Mesh(pGeo, cvagYellow);
        pR.position.set(carW / 2 - wallThick / 2, 2.08, pz);
        pR.castShadow = true;
        car.add(pL, pR);
      }

      // Rear bulkhead of front car
      const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(carW - 0.1, 1.35, 0.18), cvagYellow);
      bulkhead.position.set(0, 2.07, carLen / 2 - 0.09);
      car.add(bulkhead);

      // Translucent side glazing
      const glassPaneGeo = new THREE.BoxGeometry(0.05, 0.94, carLen - 0.45);
      const glassL = new THREE.Mesh(glassPaneGeo, tramWindowMat);
      glassL.position.set(-carW / 2 + 0.02, 2.08, 0);
      const glassR = new THREE.Mesh(glassPaneGeo, tramWindowMat);
      glassR.position.set(carW / 2 - 0.02, 2.08, 0);
      car.add(glassL, glassR);

      // Warm interior ceiling strip so Siam lights up cleanly
      const ceilingLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.06, carLen - 1.2),
        new THREE.MeshStandardMaterial({
          color: 0xfffbeb,
          emissive: 0xfde68a,
          emissiveIntensity: 0.75,
          roughness: 0.3,
        })
      );
      ceilingLight.position.set(0, 2.94, 0);
      car.add(ceilingLight);
    } else {
      const upperCore = new THREE.Mesh(new THREE.BoxGeometry(carW, 1.35, carLen), cvagYellow);
      upperCore.position.y = 2.07;
      upperCore.castShadow = true;
      upperCore.receiveShadow = true;
      car.add(upperCore);

      // Side passenger windows (both sides)
      const winZs = [-2.85, -0.95, 0.95, 2.85];
      for (const wz of winZs) {
        const wGeo = new THREE.BoxGeometry(0.06, 0.92, 1.48);
        const winL = new THREE.Mesh(wGeo, tramWindowMat);
        winL.position.set(-carW / 2 - 0.01, 2.08, wz);
        car.add(winL);
        const winR = new THREE.Mesh(wGeo, tramWindowMat);
        winR.position.set(carW / 2 + 0.01, 2.08, wz);
        car.add(winR);
      }
    }

    // Blue top header band
    const roofBand = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.02, 0.28, carLen + 0.02), cvagBlue);
    roofBand.position.y = 2.88;
    car.add(roofBand);

    // Roof housing
    const roof = new THREE.Mesh(new THREE.BoxGeometry(carW - 0.18, 0.24, carLen - 0.25), tramRoofMat);
    roof.position.y = 3.12;
    roof.castShadow = true;
    car.add(roof);

    // West-side boarding door accent stripes
    for (const dz of [-1.9, 1.9]) {
      const doorFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 1.96, 0.92),
        tramDarkMat
      );
      doorFrame.position.set(-carW / 2 - 0.005, 1.56, dz);
      car.add(doorFrame);
      const doorGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 1.15, 0.62),
        tramWindowMat
      );
      doorGlass.position.set(-carW / 2 - 0.012, 1.88, dz);
      car.add(doorGlass);
    }

    // Side route boards
    const sideBoardL = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.42), sideSignMat);
    sideBoardL.rotation.y = -Math.PI / 2;
    sideBoardL.position.set(-carW / 2 - 0.03, 1.0, 0);
    car.add(sideBoardL);

    const sideBoardR = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.42), sideSignMat);
    sideBoardR.rotation.y = Math.PI / 2;
    sideBoardR.position.set(carW / 2 + 0.03, 1.0, 0);
    car.add(sideBoardR);

    // Bogies & wheels
    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const bz of [-2.4, 2.4]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.28, 1.4), tramDarkMat);
      bogie.position.set(0, 0.28, bz);
      car.add(bogie);
      for (const wx of [-0.78, 0.78]) {
        const w = new THREE.Mesh(wheelGeo, tramDarkMat);
        w.position.set(wx, 0.28, bz);
        car.add(w);
      }
    }

    // Outer nose / tail features
    const endDir = isFront ? -1 : 1;
    const endZ = endDir * (carLen / 2);

    // Bumper
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(carW - 0.1, 0.28, 0.22), tramDarkMat);
    bumper.position.set(0, 0.48, endZ + endDir * 0.08);
    car.add(bumper);

    // Large front/rear windshield
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(carW - 0.24, 1.05, 0.08), tramWindshieldMat);
    windshield.position.set(0, 2.04, endZ + endDir * 0.01);
    car.add(windshield);

    // Destination LED sign (exact 512:150 aspect ratio)
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.5), frontSignMat);
    sign.position.set(0, 2.74, endZ + endDir * 0.04);
    if (isFront) {
      sign.rotation.y = Math.PI;
    }
    car.add(sign);

    // Headlights / Taillights
    const lampGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12);
    lampGeo.rotateX(Math.PI / 2);
    const lampMat = isFront ? tramHeadlightMat : tramTaillightMat;
    for (const lx of [-0.82, 0.82]) {
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(lx, 0.84, endZ + endDir * 0.04);
      car.add(lamp);
    }

    // Subtle interior glow floor strip visible through windows
    const interiorFloor = new THREE.Mesh(
      new THREE.BoxGeometry(carW - 0.35, 0.1, carLen - 0.8),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 })
    );
    interiorFloor.position.y = 0.68;
    car.add(interiorFloor);

    return car;
  };

  // Front car faces -Z, rear car faces +Z, total ~18m with bumpers
  const frontCar = buildTramCar(-4.8, true);
  const rearCar = buildTramCar(4.8, false);
  tramGroup.add(frontCar, rearCar);

  // Articulated bellows between cars
  const bellowsGroup = new THREE.Group();
  for (let i = -2; i <= 2; i++) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(2.14 - Math.abs(i) * 0.03, 2.38, 0.24),
      i % 2 === 0 ? tramBellowsMat : tramDarkMat
    );
    rib.position.set(0, 1.72, i * 0.3);
    rib.castShadow = true;
    bellowsGroup.add(rib);
  }
  tramGroup.add(bellowsGroup);

  // Rooftop Pantograph on front car
  const panto = new THREE.Group();
  panto.position.set(0, 3.24, -4.4);
  const pantoBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 1.1), tramDarkMat);
  panto.add(pantoBase);

  const armMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 });
  const lowerArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 6), armMat);
  lowerArmL.position.set(-0.28, 0.52, -0.25);
  lowerArmL.rotation.x = 0.58;
  const lowerArmR = lowerArmL.clone();
  lowerArmR.position.x = 0.28;

  const upperArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 6), armMat);
  upperArmL.position.set(-0.28, 1.38, -0.22);
  upperArmL.rotation.x = -0.58;
  const upperArmR = upperArmL.clone();
  upperArmR.position.x = 0.28;

  const bow = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.16), tramDarkMat);
  bow.position.set(0, 1.92, -0.56);
  const bowStrip = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 0.08), armMat);
  bowStrip.position.set(0, 1.97, -0.56);
  panto.add(lowerArmL, lowerArmR, upperArmL, upperArmR, bow, bowStrip);
  tramGroup.add(panto);

  // Subtle AC pods on roof
  const acMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5 });
  for (const az of [-6.8, -2.5, 3.0, 6.6]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.22, 1.35), acMat);
    pod.position.set(0, 3.32, az);
    pod.castShadow = true;
    tramGroup.add(pod);
  }

  tramGroup.position.set(0, 0, tramZ);
  group.add(tramGroup);

  // =========================================================================
  // 2. WORKING PEDESTRIAN CROSSWALK (z = -135)
  // =========================================================================
  const crosswalkZ = -135;
  const crosswalkTex = createCrosswalkTexture();
  const zebraMat = new THREE.MeshStandardMaterial({
    map: crosswalkTex,
    roughness: 0.85,
  });
  const zebraMesh = new THREE.Mesh(new THREE.PlaneGeometry(15.0, 4.2), zebraMat);
  zebraMesh.rotation.x = -Math.PI / 2;
  zebraMesh.position.set(0, 0.02, crosswalkZ);
  zebraMesh.receiveShadow = true;
  group.add(zebraMesh);

  let crosswalkPhase: CrosswalkPhase = 'cars_green';
  let crosswalkTimer = 0;

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.5 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

  const carRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.1,
    roughness: 0.25,
  });
  const carYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xfacc15,
    emissiveIntensity: 0.05,
    roughness: 0.25,
  });
  const carGreenMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });
  const pedRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });
  const pedGreenMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.08,
    roughness: 0.25,
  });

  const buildAmpelPole = (x: number, z: number, armDirX: number, facePedDirX: number) => {
    const ampel = new THREE.Group();
    ampel.position.set(x, 0.16, z);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.3, 10), poleMat);
    pole.position.y = 2.15;
    pole.castShadow = true;
    ampel.add(pole);

    // Cross arm over lane
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.12), poleMat);
    arm.position.set(armDirX * 1.0, 4.1, 0);
    ampel.add(arm);

    // Vehicle signal box
    const vBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 0.36), housingMat);
    vBox.position.set(armDirX * 1.75, 3.85, 0);
    vBox.castShadow = true;
    ampel.add(vBox);

    const lensGeo = new THREE.CircleGeometry(0.12, 12);
    // Lenses on both north & south faces for readability from any camera
    for (const faceDir of [-1, 1]) {
      const rLens = new THREE.Mesh(lensGeo, carRedMat);
      rLens.position.set(armDirX * 1.75, 4.16, faceDir * 0.19);
      if (faceDir < 0) rLens.rotation.y = Math.PI;
      const yLens = new THREE.Mesh(lensGeo, carYellowMat);
      yLens.position.set(armDirX * 1.75, 3.85, faceDir * 0.19);
      if (faceDir < 0) yLens.rotation.y = Math.PI;
      const gLens = new THREE.Mesh(lensGeo, carGreenMat);
      gLens.position.set(armDirX * 1.75, 3.54, faceDir * 0.19);
      if (faceDir < 0) gLens.rotation.y = Math.PI;
      ampel.add(rLens, yLens, gLens);
    }

    // Pedestrian signal box facing across the crosswalk
    const pBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, 0.32), housingMat);
    pBox.position.set(facePedDirX * 0.18, 2.45, 0);
    ampel.add(pBox);

    const pLensGeo = new THREE.CircleGeometry(0.1, 12);
    const prLens = new THREE.Mesh(pLensGeo, pedRedMat);
    prLens.position.set(facePedDirX * 0.33, 2.6, 0);
    prLens.rotation.y = facePedDirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    const pgLens = new THREE.Mesh(pLensGeo, pedGreenMat);
    pgLens.position.set(facePedDirX * 0.33, 2.3, 0);
    pgLens.rotation.y = facePedDirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    ampel.add(prLens, pgLens);

    group.add(ampel);
  };

  buildAmpelPole(-8.0, crosswalkZ - 2.2, 1, 1);
  buildAmpelPole(8.0, crosswalkZ + 2.2, -1, -1);

  // Interactive German yellow Ampel push-button post at (-8.0, 0.16, -135)
  const buttonPostPos = new THREE.Vector3(-8.0, 0.16, crosswalkZ);
  const buttonPost = new THREE.Group();
  buttonPost.position.copy(buttonPostPos);
  const bpShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.35, 8), poleMat);
  bpShaft.position.y = 0.675;
  bpShaft.castShadow = true;
  buttonPost.add(bpShaft);

  const bpBoxMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const bpBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.18), bpBoxMat);
  bpBox.position.set(0.05, 1.12, 0);
  buttonPost.add(bpBox);

  const bpIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xf97316,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });
  registerGlow(bpIndicatorMat, 1.6, 0.6);
  const bpDot = new THREE.Mesh(new THREE.CircleGeometry(0.05, 10), bpIndicatorMat);
  bpDot.position.set(0.165, 1.16, 0);
  bpDot.rotation.y = Math.PI / 2;
  buttonPost.add(bpDot);
  group.add(buttonPost);

  const syncSignalVisuals = () => {
    const carsGreen = crosswalkPhase === 'cars_green';
    const carsYellow = crosswalkPhase === 'cars_yellow';
    const walkGreen = crosswalkPhase === 'walk_green';

    carGreenMat.emissiveIntensity = carsGreen ? 2.0 : 0.06;
    carYellowMat.emissiveIntensity = carsYellow ? 2.0 : 0.06;
    carRedMat.emissiveIntensity = walkGreen ? 2.0 : 0.06;

    pedRedMat.emissiveIntensity = walkGreen ? 0.06 : 2.0;
    pedGreenMat.emissiveIntensity = walkGreen ? 2.1 : 0.06;
  };
  syncSignalVisuals();

  // =========================================================================
  // 3. THREE PATROLLING LOW-POLY CARS
  // =========================================================================
  const cars: CarEntity[] = [];
  const carHeadlightMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    emissive: 0xfef08a,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  registerGlow(carHeadlightMat, 2.2, 0.55);

  const carTaillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  registerGlow(carTaillightMat, 1.4, 0.35);

  const carGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.2,
    metalness: 0.6,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.6 });

  const buildCar = (colorHex: number, laneX: number, dir: 1 | -1, startZ: number, maxSpeed: number) => {
    const cg = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.38, metalness: 0.22 });

    // Lower body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.66, 4.15), paint);
    body.position.y = 0.6;
    body.castShadow = true;
    body.receiveShadow = true;
    cg.add(body);

    // Cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.58, 2.15), paint);
    cabin.position.set(0, 1.18, -0.15);
    cabin.castShadow = true;
    cg.add(cabin);

    // Windows band
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.42, 1.98), carGlassMat);
    winBand.position.set(0, 1.16, -0.15);
    cg.add(winBand);

    // Wheels
    const wheels: THREE.Mesh[] = [];
    const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12);
    wGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.26, 8);
    hubGeo.rotateZ(Math.PI / 2);

    for (const wx of [-0.92, 0.92]) {
      for (const wz of [-1.28, 1.28]) {
        const w = new THREE.Mesh(wGeo, tireMat);
        w.position.set(wx, 0.32, wz);
        w.castShadow = true;
        const hub = new THREE.Mesh(hubGeo, rimMat);
        w.add(hub);
        cg.add(w);
        wheels.push(w);
      }
    }

    // Headlights at local +Z (so when dir=1 car faces +Z, when dir=-1 rotate PI)
    const hlGeo = new THREE.BoxGeometry(0.34, 0.16, 0.08);
    for (const lx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(hlGeo, carHeadlightMat);
      hl.position.set(lx, 0.64, 2.08);
      const tl = new THREE.Mesh(hlGeo, carTaillightMat);
      tl.position.set(lx, 0.68, -2.08);
      cg.add(hl, tl);
    }

    cg.rotation.y = dir === 1 ? 0 : Math.PI;
    cg.position.set(laneX, 0, startZ);
    group.add(cg);

    cars.push({ group: cg, laneX, dir, startZ, z: startZ, speed: maxSpeed, maxSpeed, wheels });
  };

  buildCar(0x0d9488, 4.8, 1, -240, 11.2); // Teal sedan southbound
  buildCar(0xdc2626, 4.8, 1, -70, 10.6); // Crimson hatchback southbound
  buildCar(0x60a5fa, -4.8, -1, -60, 11.8); // Sky-blue sedan northbound

  // =========================================================================
  // 4. SCATTERING PIGEONS (2 flocks, 10 total)
  // =========================================================================
  const pigeons: PigeonEntity[] = [];
  const pigeonBodyMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
  const pigeonNeckMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55 });
  const pigeonWingMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.68 });
  const pigeonBeakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });

  const flockCenters = [
    new THREE.Vector3(-9.8, 0.16, -82),
    new THREE.Vector3(-13.0, 0.16, -192),
  ];

  let pigeonSoundCooldown = 0;

  flockCenters.forEach((center, flockId) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + flockId * 0.6;
      const dist = 0.75 + (i % 2) * 0.95;
      const homePos = new THREE.Vector3(
        center.x + Math.cos(a) * dist,
        0.16,
        center.z + Math.sin(a) * dist
      );

      const pg = new THREE.Group();
      pg.position.copy(homePos);

      // Plump body
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), pigeonBodyMat);
      body.scale.set(0.88, 0.78, 1.35);
      body.position.y = 0.18;
      body.castShadow = true;
      pg.add(body);

      // Tail
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.2), pigeonWingMat);
      tail.position.set(0, 0.16, -0.24);
      tail.rotation.x = 0.25;
      pg.add(tail);

      // Head pivot for pecking
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 0.27, 0.16);
      const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), pigeonNeckMat);
      headMesh.position.set(0, 0.06, 0.03);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 5), pigeonBeakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.05, 0.14);
      headPivot.add(headMesh, beak);
      pg.add(headPivot);

      // Flapping wings
      const makeWing = (side: -1 | 1) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.13, 0.22, 0.0);
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.22), pigeonWingMat);
        wing.position.set(side * 0.15, 0, -0.02);
        pivot.add(wing);
        pg.add(pivot);
        return pivot;
      };
      const leftWing = makeWing(-1);
      const rightWing = makeWing(1);

      pg.rotation.y = Math.random() * Math.PI * 2;
      group.add(pg);

      pigeons.push({
        group: pg,
        leftWing,
        rightWing,
        head: headPivot,
        homePos,
        flockId,
        state: 'idle',
        flightTimer: 0,
        orbitAngle: a,
        orbitRadius: 4.5 + Math.random() * 4.5,
        orbitHeight: 6.2 + Math.random() * 3.8,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.95 + Math.random() * 0.5),
        peckPhase: Math.random() * Math.PI * 2,
        flapPhase: Math.random() * Math.PI * 2,
      });
    }
  });

  const triggerPigeonFlight = (p: PigeonEntity) => {
    if (p.state === 'flying') return false;
    p.state = 'flying';
    p.flightTimer = 4.8 + Math.random() * 1.4;
    p.orbitAngle = Math.atan2(p.group.position.z - flockCenters[p.flockId].z, p.group.position.x - flockCenters[p.flockId].x);
    return true;
  };

  const scarePigeonsNear = (pos: THREE.Vector3, radius: number) => {
    let scaredAny = false;
    const rSq = radius * radius;
    const scaredFlocks = new Set<number>();
    for (const p of pigeons) {
      if (p.state === 'idle' || p.state === 'landing') {
        const dx = p.group.position.x - pos.x;
        const dz = p.group.position.z - pos.z;
        if (dx * dx + dz * dz <= rSq) {
          scaredFlocks.add(p.flockId);
        }
      }
    }
    if (scaredFlocks.size > 0) {
      for (const p of pigeons) {
        if (scaredFlocks.has(p.flockId) && triggerPigeonFlight(p)) {
          scaredAny = true;
        }
      }
    }
    if (scaredAny && pigeonSoundCooldown <= 0) {
      sound.playPigeonFlutter();
      pigeonSoundCooldown = 1.6;
    }
  };

  // =========================================================================
  // 5. ELEVEN LIVELY CHEMNITZ STREET LOCALS (WALKERS, JOGGER, DOG, SHOPPER)
  // =========================================================================
  const npcs: NpcEntity[] = [];
  let globalNpcSpeakCooldown = 0;
  let pendingNpcSpeak: { name: string; text: string } | null = null;

  const skinColors = [0xf1c27d, 0xe0ac69, 0xd8a373, 0xf3cfb6, 0xc68642];
  const buildNpc = (
    name: string,
    line: string,
    extraLines: string[],
    pos: THREE.Vector3,
    yaw: number,
    shirtColor: number,
    pantsColor: number,
    hairColor: number,
    skinColor: number,
    opts: {
      accessory?: NpcAccessory;
      activity?: NpcActivity;
      walkMinZ?: number;
      walkMaxZ?: number;
      walkDir?: 1 | -1;
      speed?: number;
    } = {}
  ) => {
    const activity = opts.activity ?? 'stand';
    const accessory = opts.accessory;
    const ng = new THREE.Group();
    ng.position.copy(pos);
    ng.rotation.y = yaw;

    const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.7 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.78 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

    // Articulated hip-pivoted legs (front faces local +Z)
    const makeLeg = (lx: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.76, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, 0.18), pantsMat);
      leg.position.y = -0.33;
      leg.castShadow = true;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.28), shoeMat);
      shoe.position.set(0, -0.71, 0.04);
      pivot.add(leg, shoe);
      ng.add(pivot);
      return pivot;
    };
    const leftLeg = makeLeg(-0.12);
    const rightLeg = makeLeg(0.12);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.26), shirtMat);
    torso.position.y = 1.07;
    torso.castShadow = true;
    ng.add(torso);

    // Arms pivoted at shoulder
    const makeArm = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.31, 1.32, 0);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.46, 0.15), shirtMat);
      sleeve.position.y = -0.22;
      sleeve.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 6), skinMat);
      hand.position.y = -0.48;
      pivot.add(sleeve, hand);
      ng.add(pivot);
      return pivot;
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);

    if (accessory === 'apron') {
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.64, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 })
      );
      apron.position.set(0, 0.9, 0.145);
      ng.add(apron);
    } else if (accessory === 'backpack') {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.44, 0.18),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 })
      );
      pack.position.set(0, 1.1, -0.2);
      pack.castShadow = true;
      ng.add(pack);
    } else if (accessory === 'camera') {
      const cam = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.11, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
      );
      cam.position.set(0, 1.08, 0.18);
      ng.add(cam);
    } else if (accessory === 'aldi_bag') {
      const bag = new THREE.Group();
      bag.position.set(0.04, -0.56, 0.04);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.34, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.7 })
      );
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.29, 0.07, 0.148),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 })
      );
      stripe.position.y = 0.05;
      bag.add(body, stripe);
      leftArm.add(bag);
    } else if (accessory === 'coffee_cup') {
      const cup = new THREE.Group();
      cup.position.set(0, -0.49, 0.09);
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.04, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
      );
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.046, 0.06, 8),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
      );
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.056, 0.025, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
      );
      lid.position.y = 0.08;
      cup.add(body, sleeve, lid);
      leftArm.add(cup);
    } else if (accessory === 'book') {
      const book = new THREE.Group();
      book.position.set(0, 1.06, 0.32);
      book.rotation.x = -0.35;
      const cover = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.035, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.8 })
      );
      const pages = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.03, 0.21),
        new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.9 })
      );
      pages.position.y = 0.012;
      book.add(cover, pages);
      ng.add(book);
    }

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.34), skinMat);
    head.position.y = 1.56;
    head.castShadow = true;
    ng.add(head);

    // Hair cap
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.16, 0.38), hairMat);
    hair.position.set(0, 1.71, -0.02);
    ng.add(hair);

    if (accessory === 'headband') {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.065, 0.38),
        new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.5 })
      );
      band.position.set(0, 1.66, 0);
      ng.add(band);
    }

    // Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    for (const ex of [-0.08, 0.08]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), eyeMat);
      eye.position.set(ex, 1.57, 0.175);
      ng.add(eye);
    }

    // Optional cute low-poly terrier dog on a leash!
    let dogGroup: THREE.Group | undefined;
    let dogTail: THREE.Object3D | undefined;
    if (activity === 'dog_walk') {
      dogGroup = new THREE.Group();
      dogGroup.position.set(0.68, 0, 0.72);
      const furMat = new THREE.MeshStandardMaterial({ color: 0xc28a52, roughness: 0.85 });
      const earMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.85 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.44), furMat);
      body.position.y = 0.28;
      body.castShadow = true;
      const dHead = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.19, 0.22), furMat);
      dHead.position.set(0, 0.42, 0.26);
      dHead.castShadow = true;
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.12), earMat);
      snout.position.set(0, 0.38, 0.4);
      const earL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.06), earMat);
      earL.position.set(-0.08, 0.54, 0.22);
      const earR = earL.clone();
      earR.position.x = 0.08;
      dogTail = new THREE.Group();
      dogTail.position.set(0, 0.38, -0.22);
      const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.05), earMat);
      tailMesh.position.y = 0.08;
      tailMesh.rotation.x = -0.35;
      dogTail.add(tailMesh);
      const pawGeo = new THREE.BoxGeometry(0.06, 0.18, 0.06);
      for (const [px, pz] of [
        [-0.08, 0.14],
        [0.08, 0.14],
        [-0.08, -0.14],
        [0.08, -0.14],
      ]) {
        const paw = new THREE.Mesh(pawGeo, earMat);
        paw.position.set(px, 0.09, pz);
        dogGroup.add(paw);
      }
      dogGroup.add(body, dHead, snout, earL, earR, dogTail);
      ng.add(dogGroup);

      // Subtle leash connecting hand to terrier collar
      const leashLen = Math.hypot(0.37, 0.56, 0.72);
      const leash = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, leashLen, 4),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
      );
      leash.position.set(0.5, 0.64, 0.36);
      leash.rotation.set(0.86, 0, -0.44);
      ng.add(leash);
    }

    // Floating name badge sprite
    const badgeTex = createNameBadgeTexture(name);
    const badgeMat = new THREE.SpriteMaterial({
      map: badgeTex,
      transparent: true,
      depthWrite: false,
    });
    const badge = new THREE.Sprite(badgeMat);
    badge.position.set(0, 2.22, 0);
    badge.scale.set(2.15, 0.52, 1);
    ng.add(badge);

    group.add(ng);

    npcs.push({
      group: ng,
      rightArm,
      leftArm,
      leftLeg,
      rightLeg,
      dogGroup,
      dogTail,
      baseYaw: yaw,
      name,
      line,
      extraLines,
      talkIndex: 0,
      startPos: pos.clone(),
      pos: pos.clone(),
      activity,
      walkMinZ: opts.walkMinZ ?? pos.z,
      walkMaxZ: opts.walkMaxZ ?? pos.z,
      walkDir: opts.walkDir ?? -1,
      speed: opts.speed ?? 0,
      pauseTimer: 0,
      walkCycle: npcs.length * 0.9,
      cooldown: 0,
      phase: npcs.length * 1.37,
      waveAmount: 0,
    });
  };

  buildNpc(
    'Kappel Neighbor',
    'Mahlzeit! Quick, lecture starts soon — and those 5th-floor stairs don’t count as a warm-up!',
    [
      'Mahlzeit! Watch out for the C11 tram, alles gut?',
      'Don’t forget your morning Kaffee at the Kiosk, Siam!',
      'Lovely Chemnitz sky today — schöner Tag, oder?',
    ],
    new THREE.Vector3(-10.2, 0.16, -24),
    Math.PI / 2,
    0xb45309,
    0x1e293b,
    0x451a03,
    skinColors[0]
  );
  buildNpc(
    'Morning Jogger',
    'Mahlzeit! Trying to outrun the C11 tram — alles gut, Siam?',
    [
      'No elevator to the 5th floor? Respect — built-in daily cardio!',
      'Just 2 km more past Der Nischel and I earn a Laugenbrezel!',
    ],
    new THREE.Vector3(-13.4, 0.16, -54),
    Math.PI,
    0x0ea5e9,
    0x0f172a,
    0x3b2a1e,
    skinColors[2],
    { accessory: 'headband', activity: 'jog', walkMinZ: -130, walkMaxZ: -22, walkDir: -1, speed: 3.1 }
  );
  buildNpc(
    'ALDI Shopper',
    'Na? Just grabbed fresh Laugenbrezel and Nutella at ALDI — peak student fuel!',
    [
      'ALDI weekly deals hit different when you’re on a student budget!',
      'Entschuldigung, carrying half the bakery home — schönes Wochenende!',
    ],
    new THREE.Vector3(12.6, 0.16, -64),
    0,
    0x7c3aed,
    0x334155,
    0x1c1917,
    skinColors[3],
    { accessory: 'aldi_bag', activity: 'walk', walkMinZ: -92, walkMaxZ: -53, walkDir: 1, speed: 1.65 }
  );
  buildNpc(
    'Dog Walker',
    'Hallo! Watch out, Bruno loves chasing bikes and pigeons — schönes Wetter today!',
    [
      'Good boy, Bruno! Even dogs stop to greet you in Chemnitz — na?',
      'Long walk down the boulevard before sunset, alles gut?',
    ],
    new THREE.Vector3(-13.4, 0.16, -118),
    Math.PI,
    0x65a30d,
    0x27272a,
    0x573b26,
    skinColors[0],
    { activity: 'dog_walk', walkMinZ: -162, walkMaxZ: -84, walkDir: -1, speed: 1.55 }
  );
  buildNpc(
    'Kiosk Vendor',
    'Mahlzeit! Best Döner & hot Espresso in Chemnitz — mit Alles and a bit of Scharf?',
    [
      'One hot Espresso gives you +35% Chemnitz boulevard speed!',
      'Mit Alles und ein bisschen Scharf — classic fuel!',
      'Guten Hunger and crushing those TU Chemnitz exams!',
    ],
    new THREE.Vector3(9.2, 0.16, -104.2),
    -Math.PI / 2,
    0xdc2626,
    0x334155,
    0x1c1917,
    skinColors[1],
    { accessory: 'apron' }
  );
  buildNpc(
    'Coffee Commuter',
    'Moin! First espresso down, heading toward Zentrum — everything’s better after Kaffee, oder?',
    [
      'If the C11 tram is on time today, I consider it a personal victory.',
      'Na? Cozy golden hour for a coffee stroll past Kiosk!',
    ],
    new THREE.Vector3(10.2, 0.16, -206),
    0,
    0xbe123c,
    0x1e293b,
    0x27201c,
    skinColors[4],
    { accessory: 'coffee_cup', activity: 'walk', walkMinZ: -240, walkMaxZ: -184, walkDir: 1, speed: 1.75 }
  );
  buildNpc(
    'Tram Commuter',
    'Na? The C11 to TU Chemnitz is rolling in — press [E] to hop on, way faster than walking!',
    [
      'Deutschlandsemesterticket makes Chemnitz transit so easy, oder?',
      'Wait for the green Ampel before crossing — safety first!',
      'Mensa lunch or straight to the lecture hall?',
    ],
    new THREE.Vector3(-10.2, 0.16, -173),
    Math.PI / 2,
    0x2563eb,
    0x1e3a5f,
    0x292524,
    skinColors[2],
    { accessory: 'backpack', activity: 'watch' }
  );
  buildNpc(
    'Plaza Tourist',
    'Whoa, Der Nischel is 7.1 meters tall and over 40 tons of bronze! Try [E] for a selfie!',
    [
      'Roter Turm right across the street dates all the way back to 1140!',
      'Mahlzeit! Could you snap a photo before the golden light fades?',
      'Love how peaceful Chemnitz city center feels on foot!',
    ],
    new THREE.Vector3(-14.5, 0.16, -203),
    Math.PI * 0.45,
    0x0d9488,
    0x475569,
    0x78350f,
    skinColors[3],
    { accessory: 'camera', activity: 'photo' }
  );
  buildNpc(
    'Tower Reader',
    'Entschuldigung, just finishing a chapter by Roter Turm — oldest tower in Chemnitz, built around 1140!',
    [
      'Best quiet reading spot near Zentrum — alles gut with your day?',
      'If you love calm vibes, check out the Opernhaus steps at Theaterplatz!',
    ],
    new THREE.Vector3(13.8, 0.16, -224),
    -Math.PI * 0.6,
    0x9333ea,
    0x1f2937,
    0x4a3121,
    skinColors[1],
    { accessory: 'book', activity: 'read' }
  );
  buildNpc(
    'TUC Grad Student',
    'Hey! Heading to Hörsaalgebäude? Don’t stress DaF A1 or exams — Kaffee first, panic later!',
    [
      'Schönes Wetter for walking through the TU Chemnitz archway!',
      'Mensa Kartoffelsuppe hits the spot after a long lecture — na?',
    ],
    new THREE.Vector3(12.8, 0.16, -256),
    Math.PI,
    0x0284c7,
    0x1e293b,
    0x1c1917,
    skinColors[0],
    { accessory: 'backpack', activity: 'walk', walkMinZ: -269, walkMaxZ: -244, walkDir: -1, speed: 1.85 }
  );
  buildNpc(
    'Campus Fan',
    'Na, Siam! Press [E] by the soccer ball for a proper power-kick — saved you row 3!',
    [
      'Your friends are waiting east by the Feuer & west at Theaterplatz!',
      'Final sprint — the golden Hörsaalgebäude portal is glowing!',
      'Alles gut? Nice jacket, looks warm for Chemnitz evenings!',
    ],
    new THREE.Vector3(-12.5, 0.16, -304),
    Math.PI * 0.25,
    0x059669,
    0x1f2937,
    0x111827,
    skinColors[4]
  );

  // =========================================================================
  // 6. KICKABLE CAMPUS SOCCER BALL (-10, 0.16, -312)
  // =========================================================================
  const ballRadius = 0.28;
  const ballGroundY = 0.16;
  const ballStartPos = new THREE.Vector3(-10, ballGroundY + ballRadius, -312);

  const ballGeo = new THREE.IcosahedronGeometry(ballRadius, 1);
  // Crisp classic black-and-white soccer pattern via vertex colors
  const posAttr = ballGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cWhite = new THREE.Color(0xf8fafc);
  const cBlack = new THREE.Color(0x0f172a);
  for (let i = 0; i < posAttr.count; i += 3) {
    const faceIndex = i / 3;
    const isBlack = faceIndex % 4 === 0;
    const c = isBlack ? cBlack : cWhite;
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = c.r;
      colors[(i + k) * 3 + 1] = c.g;
      colors[(i + k) * 3 + 2] = c.b;
    }
  }
  ballGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const ballMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.45,
    metalness: 0.05,
  });
  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballMesh.position.copy(ballStartPos);
  ballMesh.castShadow = true;
  ballMesh.receiveShadow = true;
  group.add(ballMesh);

  const ballVel = new THREE.Vector3(0, 0, 0);
  let kickCooldown = 0;

  // Reusable temp vectors
  const tmpAxis = new THREE.Vector3();

  // =========================================================================
  // UPDATE LOOP
  // =========================================================================
  const playProximityTramChime = (playerPos: THREE.Vector3) => {
    const dist = Math.hypot(playerPos.x, playerPos.z - tramZ);
    if (dist < 42) {
      sound.playTramChime(Math.max(0.14, 1 - dist / 42));
    }
  };

  const updateTram = (dt: number, elapsed: number, playerPos: THREE.Vector3) => {
    const approachAccel = 16;
    const decelRate = 12;

    if (tramPhase === 'to_center') {
      const dist = tramZ - tramCenterStopZ;
      if (dist <= 0.15) {
        tramZ = tramCenterStopZ;
        tramSpeed = 0;
        tramPhase = 'stop_center';
        tramStopTimer = tramStopDuration;
        playProximityTramChime(playerPos);
      } else {
        const targetSpd = dist < 16 ? Math.max(2.2, (dist / 16) * tramMaxSpeed) : tramMaxSpeed;
        const rate = tramSpeed < targetSpd ? approachAccel : decelRate;
        tramSpeed += Math.sign(targetSpd - tramSpeed) * Math.min(Math.abs(targetSpd - tramSpeed), rate * dt);
        tramZ -= tramSpeed * dt;
      }
    } else if (tramPhase === 'stop_center') {
      tramSpeed = 0;
      tramStopTimer -= dt;
      if (tramStopTimer <= 0) {
        tramPhase = 'to_campus';
      }
    } else if (tramPhase === 'to_campus') {
      const dist = tramZ - tramCampusStopZ;
      if (dist <= 0.15) {
        tramZ = tramCampusStopZ;
        tramSpeed = 0;
        tramPhase = 'stop_campus';
        tramStopTimer = tramStopDuration;
        playProximityTramChime(playerPos);
      } else {
        const targetSpd = dist < 16 ? Math.max(2.2, (dist / 16) * tramMaxSpeed) : tramMaxSpeed;
        const rate = tramSpeed < targetSpd ? approachAccel : decelRate;
        tramSpeed += Math.sign(targetSpd - tramSpeed) * Math.min(Math.abs(targetSpd - tramSpeed), rate * dt);
        tramZ -= tramSpeed * dt;
      }
    } else if (tramPhase === 'stop_campus') {
      tramSpeed = 0;
      tramStopTimer -= dt;
      if (tramStopTimer <= 0) {
        tramPhase = 'exit_north';
      }
    } else if (tramPhase === 'exit_north') {
      tramSpeed = Math.min(tramMaxSpeed, tramSpeed + approachAccel * dt);
      tramZ -= tramSpeed * dt;
      if (tramZ <= tramExitZ) {
        tramZ = tramLoopResetZ;
        tramPhase = 'to_center';
      }
    }

    tramGroup.position.z = tramZ;
    // Subtle suspension rock when moving
    const speedRatio = Math.min(1, tramSpeed / tramMaxSpeed);
    tramGroup.rotation.z = Math.sin(elapsed * 7.5) * 0.008 * speedRatio;
    tramGroup.position.y = Math.abs(Math.sin(elapsed * 12)) * 0.015 * speedRatio;
  };

  const updateCrosswalk = (dt: number) => {
    crosswalkTimer += dt;
    if (crosswalkPhase === 'cars_green' && crosswalkTimer >= 7.0) {
      crosswalkPhase = 'cars_yellow';
      crosswalkTimer = 0;
      syncSignalVisuals();
    } else if (crosswalkPhase === 'cars_yellow' && crosswalkTimer >= 1.0) {
      crosswalkPhase = 'walk_green';
      crosswalkTimer = 0;
      syncSignalVisuals();
    } else if (crosswalkPhase === 'walk_green' && crosswalkTimer >= 6.0) {
      crosswalkPhase = 'cars_green';
      crosswalkTimer = 0;
      syncSignalVisuals();
    }
  };

  const updateCars = (dt: number, playerPos: THREE.Vector3) => {
    const carsShouldStopAtCrosswalk =
      crosswalkPhase === 'walk_green' || crosswalkPhase === 'cars_yellow';

    for (const car of cars) {
      let shouldYield = false;

      // Yield for pedestrian crosswalk
      if (carsShouldStopAtCrosswalk) {
        if (car.dir === 1 && car.z < crosswalkZ - 3.6 && car.z > crosswalkZ - 14.5) {
          shouldYield = true;
        } else if (car.dir === -1 && car.z > crosswalkZ + 3.6 && car.z < crosswalkZ + 14.5) {
          shouldYield = true;
        }
      }

      // Friendly stop if Siam is right in front in this lane
      if (Math.abs(playerPos.x - car.laneX) < 1.85) {
        const ahead = (playerPos.z - car.z) * car.dir;
        if (ahead > -0.8 && ahead < 9.5) {
          shouldYield = true;
        }
      }

      // Keep safe spacing behind another car in same lane
      for (const other of cars) {
        if (other === car || other.laneX !== car.laneX) continue;
        const ahead = (other.z - car.z) * car.dir;
        if (ahead > 0 && ahead < 11.5) {
          shouldYield = true;
        }
      }

      const targetSpeed = shouldYield ? 0 : car.maxSpeed;
      const rate = shouldYield ? 15.0 : 6.5;
      if (car.speed < targetSpeed) {
        car.speed = Math.min(targetSpeed, car.speed + rate * dt);
      } else {
        car.speed = Math.max(targetSpeed, car.speed - rate * dt);
      }

      car.z += car.dir * car.speed * dt;
      if (car.dir === 1 && car.z > 36) car.z = -262;
      if (car.dir === -1 && car.z < -262) car.z = 36;

      car.group.position.z = car.z;

      // Spin wheels
      const wheelRot = (car.speed * dt) / 0.32;
      for (const w of car.wheels) {
        w.rotation.x += wheelRot;
      }
    }
  };

  const updatePigeons = (dt: number, playerPos: THREE.Vector3) => {
    if (pigeonSoundCooldown > 0) pigeonSoundCooldown -= dt;

    // Auto-scare pigeons when player walks/bikes within 6m
    scarePigeonsNear(playerPos, 6.0);

    for (const p of pigeons) {
      if (p.state === 'idle') {
        p.peckPhase += dt * 4.2;
        const peckWave = Math.sin(p.peckPhase);
        const isPecking = peckWave > 0.55;
        p.head.rotation.x = isPecking ? 0.65 : Math.sin(p.peckPhase * 0.5) * 0.1;
        p.group.position.y = p.homePos.y + Math.max(0, Math.sin(p.peckPhase * 0.7)) * 0.02;
        p.leftWing.rotation.z = -0.15;
        p.rightWing.rotation.z = 0.15;
      } else if (p.state === 'flying') {
        p.flightTimer -= dt;
        p.flapPhase += dt * 19.0;
        p.orbitAngle += p.orbitSpeed * dt;

        const center = flockCenters[p.flockId];
        const tx = center.x + Math.cos(p.orbitAngle) * p.orbitRadius;
        const tz = center.z + Math.sin(p.orbitAngle) * p.orbitRadius;
        const ty = p.orbitHeight + Math.sin(p.flapPhase * 0.12) * 0.7;

        const prevX = p.group.position.x;
        const prevZ = p.group.position.z;
        p.group.position.x = THREE.MathUtils.lerp(p.group.position.x, tx, Math.min(1, dt * 2.6));
        p.group.position.z = THREE.MathUtils.lerp(p.group.position.z, tz, Math.min(1, dt * 2.6));
        p.group.position.y = THREE.MathUtils.lerp(p.group.position.y, ty, Math.min(1, dt * 2.2));

        const vx = p.group.position.x - prevX;
        const vz = p.group.position.z - prevZ;
        if (vx * vx + vz * vz > 0.00001) {
          p.group.rotation.y = Math.atan2(vx, vz);
        }

        const flap = Math.sin(p.flapPhase) * 0.95;
        p.leftWing.rotation.z = flap;
        p.rightWing.rotation.z = -flap;
        p.head.rotation.x = -0.15;

        if (p.flightTimer <= 0) {
          p.state = 'landing';
        }
      } else if (p.state === 'landing') {
        p.flapPhase += dt * 11.0;
        p.group.position.lerp(p.homePos, Math.min(1, dt * 1.9));
        const dx = p.homePos.x - p.group.position.x;
        const dz = p.homePos.z - p.group.position.z;
        if (dx * dx + dz * dz > 0.04) {
          p.group.rotation.y = Math.atan2(dx, dz);
        }
        const flap = Math.sin(p.flapPhase) * 0.48;
        p.leftWing.rotation.z = flap;
        p.rightWing.rotation.z = -flap;

        if (p.group.position.distanceTo(p.homePos) < 0.14) {
          p.group.position.copy(p.homePos);
          p.state = 'idle';
        }
      }
    }
  };

  const updateNpcs = (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    onNpcSpeak: (name: string, text: string) => void
  ) => {
    if (globalNpcSpeakCooldown > 0) globalNpcSpeakCooldown -= dt;
    if (pendingNpcSpeak) {
      onNpcSpeak(pendingNpcSpeak.name, pendingNpcSpeak.text);
      pendingNpcSpeak = null;
    }

    for (const npc of npcs) {
      if (npc.cooldown > 0) npc.cooldown -= dt;

      const dx = playerPos.x - npc.pos.x;
      const dz = playerPos.z - npc.pos.z;
      const dist = Math.hypot(dx, dz);

      const near = dist < 5.8;
      const isMover =
        npc.activity === 'walk' || npc.activity === 'jog' || npc.activity === 'dog_walk';
      let movingNow = false;

      if (isMover && !near) {
        if (npc.pauseTimer > 0) {
          npc.pauseTimer -= dt;
        } else {
          movingNow = true;
          npc.pos.z += npc.walkDir * npc.speed * dt;
          if (npc.pos.z <= npc.walkMinZ) {
            npc.pos.z = npc.walkMinZ;
            npc.walkDir = 1;
            npc.pauseTimer = npc.activity === 'jog' ? 0.6 : 1.8 + (npc.phase % 1.4);
          } else if (npc.pos.z >= npc.walkMaxZ) {
            npc.pos.z = npc.walkMaxZ;
            npc.walkDir = -1;
            npc.pauseTimer = npc.activity === 'jog' ? 0.6 : 1.8 + (npc.phase % 1.4);
          }
          npc.group.position.x = npc.pos.x;
          npc.group.position.z = npc.pos.z;
          npc.walkCycle += dt * (npc.activity === 'jog' ? 11.5 : 6.0);
        }
      }

      // Vertical bob (walking/jogging bounce vs gentle breathing)
      const bob = movingNow
        ? Math.abs(Math.sin(npc.walkCycle)) * (npc.activity === 'jog' ? 0.08 : 0.04)
        : Math.sin(elapsed * 2.1 + npc.phase) * 0.02;
      npc.group.position.y = npc.pos.y + bob;

      // Wave and face Siam when close
      const targetWave = near ? 1 : 0;
      npc.waveAmount = THREE.MathUtils.lerp(npc.waveAmount, targetWave, Math.min(1, dt * 6));

      const walkYaw = npc.walkDir < 0 ? Math.PI : 0;
      const targetYaw = near ? Math.atan2(dx, dz) : isMover ? walkYaw : npc.baseYaw;
      let deltaYaw = targetYaw - npc.group.rotation.y;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      npc.group.rotation.y += deltaYaw * Math.min(1, dt * 5.5);

      // Leg & arm animations
      const strideAmp = npc.activity === 'jog' ? 0.72 : 0.44;
      const stride = movingNow ? Math.sin(npc.walkCycle) * strideAmp : 0;
      npc.leftLeg.rotation.x = THREE.MathUtils.lerp(npc.leftLeg.rotation.x, stride, Math.min(1, dt * 10));
      npc.rightLeg.rotation.x = THREE.MathUtils.lerp(npc.rightLeg.rotation.x, -stride, Math.min(1, dt * 10));

      if (npc.activity === 'read' && !near) {
        npc.leftArm.rotation.x = -0.68;
        npc.rightArm.rotation.x = -0.68;
        npc.rightArm.rotation.z = 0;
      } else if (npc.activity === 'photo' && !near) {
        npc.leftArm.rotation.x = -0.82 + Math.sin(elapsed * 1.4 + npc.phase) * 0.06;
        npc.rightArm.rotation.x = -0.82 + Math.sin(elapsed * 1.4 + npc.phase) * 0.06;
        npc.rightArm.rotation.z = 0;
      } else {
        npc.rightArm.rotation.x = movingNow ? stride * 0.75 : 0;
        npc.rightArm.rotation.z =
          -npc.waveAmount * (2.35 + Math.sin(elapsed * 8.5 + npc.phase) * 0.35);
        npc.leftArm.rotation.x = movingNow
          ? -stride * 0.75
          : Math.sin(elapsed * 1.6 + npc.phase) * 0.08;
      }

      // Terrier dog wag & trot bob
      if (npc.dogGroup && npc.dogTail) {
        npc.dogTail.rotation.z = Math.sin(elapsed * (movingNow ? 15 : 8)) * 0.42;
        npc.dogGroup.position.y = movingNow ? Math.abs(Math.sin(npc.walkCycle * 1.6)) * 0.04 : 0;
      }

      // Trigger greeting line with respectful cooldown
      if (dist < 5.6 && npc.cooldown <= 0 && globalNpcSpeakCooldown <= 0) {
        onNpcSpeak(npc.name, npc.line);
        npc.cooldown = 16.0;
        globalNpcSpeakCooldown = 3.5;
      }
    }
  };

  const resolveBallColliders = (colliders: AABB[]) => {
    const bx = ballMesh.position.x;
    const bz = ballMesh.position.z;
    const by = ballMesh.position.y;
    const restitution = 0.62;

    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (box.maxY !== undefined && by - ballRadius >= box.maxY) continue;

      const cx = Math.max(box.minX, Math.min(bx, box.maxX));
      const cz = Math.max(box.minZ, Math.min(bz, box.maxZ));
      const dx = ballMesh.position.x - cx;
      const dz = ballMesh.position.z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq >= ballRadius * ballRadius) continue;

      let nx = 0;
      let nz = 0;
      let overlap = 0;
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        nx = dx / dist;
        nz = dz / dist;
        overlap = ballRadius - dist;
      } else {
        const dL = Math.abs(ballMesh.position.x - box.minX);
        const dR = Math.abs(box.maxX - ballMesh.position.x);
        const dN = Math.abs(ballMesh.position.z - box.minZ);
        const dS = Math.abs(box.maxZ - ballMesh.position.z);
        const m = Math.min(dL, dR, dN, dS);
        if (m === dL) {
          nx = -1;
          overlap = dL + ballRadius;
        } else if (m === dR) {
          nx = 1;
          overlap = dR + ballRadius;
        } else if (m === dN) {
          nz = -1;
          overlap = dN + ballRadius;
        } else {
          nz = 1;
          overlap = dS + ballRadius;
        }
      }

      ballMesh.position.x += nx * overlap;
      ballMesh.position.z += nz * overlap;
      const vn = ballVel.x * nx + ballVel.z * nz;
      if (vn < 0) {
        ballVel.x -= (1 + restitution) * vn * nx;
        ballVel.z -= (1 + restitution) * vn * nz;
      }
    }
  };

  const updateBall = (
    dt: number,
    playerPos: THREE.Vector3,
    playerVel: THREE.Vector3,
    colliders: AABB[],
    getGroundHeight: (x: number, z: number) => number
  ) => {
    if (kickCooldown > 0) kickCooldown -= dt;

    // Kick collision with Siam
    const dx = ballMesh.position.x - playerPos.x;
    const dz = ballMesh.position.z - playerPos.z;
    const horizDist = Math.hypot(dx, dz);
    if (
      horizDist < 0.92 &&
      Math.abs(ballMesh.position.y - (playerPos.y + 0.35)) < 1.35 &&
      kickCooldown <= 0
    ) {
      const nx = horizDist > 0.001 ? dx / horizDist : 0;
      const nz = horizDist > 0.001 ? dz / horizDist : -1;
      const playerSpeed = Math.hypot(playerVel.x, playerVel.z);
      const kickPower = Math.max(4.6, Math.min(14.0, playerSpeed * 1.55 + 3.2));

      ballVel.x = nx * kickPower + playerVel.x * 0.45;
      ballVel.z = nz * kickPower + playerVel.z * 0.45;
      ballVel.y = Math.max(ballVel.y, 2.2 + kickPower * 0.22);

      // Push ball slightly out of player radius to prevent sticking
      ballMesh.position.x = playerPos.x + nx * 0.94;
      ballMesh.position.z = playerPos.z + nz * 0.94;
      kickCooldown = 0.16;
    }

    // Sub-step fast kicks so ball never tunnels through thin colliders
    const steps = Math.hypot(ballVel.x, ballVel.z) > 8 ? 2 : 1;
    const stepDt = dt / steps;
    for (let s = 0; s < steps; s++) {
      ballVel.y -= 14.5 * stepDt;
      ballMesh.position.addScaledVector(ballVel, stepDt);
      resolveBallColliders(colliders);

      // Live ground bounce & friction (never floats over the road!)
      const groundY = getGroundHeight(ballMesh.position.x, ballMesh.position.z);
      const minY = groundY + ballRadius;
      if (ballMesh.position.y <= minY) {
        ballMesh.position.y = minY;
        if (ballVel.y < -0.65) {
          ballVel.y = -ballVel.y * 0.56;
        } else {
          ballVel.y = 0;
        }
        const friction = Math.exp(-1.75 * stepDt);
        ballVel.x *= friction;
        ballVel.z *= friction;
      } else {
        const airDrag = Math.exp(-0.22 * stepDt);
        ballVel.x *= airDrag;
        ballVel.z *= airDrag;
      }
    }

    // Keep ball inside playable Chemnitz bounds
    if (ballMesh.position.x < -50) {
      ballMesh.position.x = -50;
      ballVel.x = Math.abs(ballVel.x) * 0.7;
    } else if (ballMesh.position.x > 50) {
      ballMesh.position.x = 50;
      ballVel.x = -Math.abs(ballVel.x) * 0.7;
    }
    if (ballMesh.position.z < -346) {
      ballMesh.position.z = -346;
      ballVel.z = Math.abs(ballVel.z) * 0.7;
    } else if (ballMesh.position.z > 22) {
      ballMesh.position.z = 22;
      ballVel.z = -Math.abs(ballVel.z) * 0.7;
    }

    // Visual rolling spin proportional to ground speed
    const hSpeed = Math.hypot(ballVel.x, ballVel.z);
    if (hSpeed > 0.04) {
      tmpAxis.set(ballVel.z, 0, -ballVel.x).normalize();
      ballMesh.rotateOnWorldAxis(tmpAxis, (hSpeed * dt) / ballRadius);
    }
  };

  const getDynamicColliders = (includeTram: boolean): AABB[] => {
    const out: AABB[] = [];
    for (const car of cars) {
      out.push({
        minX: car.laneX - 1.0,
        maxX: car.laneX + 1.0,
        minZ: car.z - 2.25,
        maxZ: car.z + 2.25,
        maxY: 1.65,
      });
    }
    if (includeTram) {
      out.push({
        minX: -1.28,
        maxX: 1.28,
        minZ: tramZ - 9.2,
        maxZ: tramZ + 9.2,
        maxY: 3.4,
      });
    }
    return out;
  };

  // =========================================================================
  // PUBLIC API
  // =========================================================================
  return {
    group,
    nightGlows,
    update(dt, elapsed, playerPos, playerVel, colliders, getGroundHeight, onNpcSpeak) {
      const safeDt = Math.min(Math.max(dt, 0), 0.1);
      updateTram(safeDt, elapsed, playerPos);
      updateCrosswalk(safeDt);
      updateCars(safeDt, playerPos);
      updatePigeons(safeDt, playerPos);
      updateNpcs(safeDt, elapsed, playerPos, onNpcSpeak);
      updateBall(safeDt, playerPos, playerVel, colliders, getGroundHeight);
    },
    getDynamicColliders,
    scarePigeonsNear,
    getTramInteractable(playerPos, ridingTram): Interactable | null {
      if (ridingTram) {
        return {
          id: 'tram-exit',
          label: 'Exit CVAG Tram',
          position: new THREE.Vector3(playerPos.x, playerPos.y, tramZ),
          radius: 99,
          active: true,
          onInteract: () => {},
        };
      }
      const isSlowOrStopped = tramSpeed < 5.2;
      if (!isSlowOrStopped) return null;

      const distZ = Math.abs(playerPos.z - tramZ);
      const distX = Math.abs(playerPos.x);
      if (distZ <= 12.0 && distX <= 12.5) {
        return {
          id: 'tram-board',
          label: 'Board CVAG Tram (C11)',
          position: new THREE.Vector3(-2.0, 1.2, tramZ),
          radius: 12,
          active: true,
          onInteract: () => {},
        };
      }
      return null;
    },
    getCrosswalkInteractable(playerPos): Interactable | null {
      if (crosswalkPhase === 'walk_green') return null;
      const dx = playerPos.x - buttonPostPos.x;
      const dz = playerPos.z - buttonPostPos.z;
      if (dx * dx + dz * dz <= 4.5 * 4.5) {
        return {
          id: 'crosswalk-button',
          label: 'Press Crosswalk Button',
          position: buttonPostPos.clone(),
          radius: 4.5,
          active: true,
          onInteract: () => {
            if (crosswalkPhase !== 'walk_green') {
              crosswalkPhase = 'walk_green';
              crosswalkTimer = 0;
              syncSignalVisuals();
              sound.playCrosswalkClick();
            }
          },
        };
      }
      return null;
    },
    getNpcInteractable(playerPos): Interactable | null {
      let best: NpcEntity | null = null;
      let bestDistSq = 4.4 * 4.4;
      for (const npc of npcs) {
        const dx = playerPos.x - npc.pos.x;
        const dz = playerPos.z - npc.pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          best = npc;
        }
      }
      if (!best) return null;
      const npc = best;
      return {
        id: `npc-${npc.name}`,
        label: `Talk to ${npc.name}`,
        position: npc.pos.clone(),
        radius: 4.4,
        active: true,
        onInteract: () => {
          const allLines = [npc.line, ...npc.extraLines];
          const text = allLines[npc.talkIndex % allLines.length];
          npc.talkIndex += 1;
          npc.cooldown = 6.0;
          npc.waveAmount = 1.15;
          pendingNpcSpeak = { name: npc.name, text };
        },
      };
    },
    getBallInteractable(playerPos, playerYaw): Interactable | null {
      const dx = ballMesh.position.x - playerPos.x;
      const dz = ballMesh.position.z - playerPos.z;
      if (dx * dx + dz * dz > 3.2 * 3.2) return null;
      return {
        id: 'soccer-ball',
        label: 'Power-Kick Soccer Ball',
        position: ballMesh.position.clone(),
        radius: 3.2,
        active: true,
        onInteract: () => {
          const fx = -Math.sin(playerYaw);
          const fz = -Math.cos(playerYaw);
          ballVel.x = fx * 15.0;
          ballVel.z = fz * 15.0;
          ballVel.y = 6.2;
          kickCooldown = 0.25;
          sound.playKick();
        },
      };
    },
    getTramPassengerPos(out: THREE.Vector3): THREE.Vector3 {
      return out.set(-0.32, 0.52, tramZ - 5.2);
    },
    getTramDisembarkPos(out: THREE.Vector3): THREE.Vector3 {
      return out.set(-8.4, 0.16, tramZ);
    },
    isTramAtCampusStop(): boolean {
      return (
        tramPhase === 'stop_campus' ||
        (Math.abs(tramZ - tramCampusStopZ) < 2.5 && tramSpeed < 1.0)
      );
    },
    reset() {
      tramZ = tramStartZ;
      tramSpeed = 0;
      tramPhase = 'to_center';
      tramStopTimer = 0;
      tramGroup.position.set(0, 0, tramZ);
      tramGroup.rotation.set(0, 0, 0);

      crosswalkPhase = 'cars_green';
      crosswalkTimer = 0;
      syncSignalVisuals();

      ballMesh.position.copy(ballStartPos);
      ballMesh.rotation.set(0, 0, 0);
      ballVel.set(0, 0, 0);
      kickCooldown = 0;

      for (const car of cars) {
        car.z = car.startZ;
        car.speed = car.maxSpeed;
        car.group.position.z = car.startZ;
      }

      for (const p of pigeons) {
        p.state = 'idle';
        p.flightTimer = 0;
        p.group.position.copy(p.homePos);
        p.leftWing.rotation.z = -0.15;
        p.rightWing.rotation.z = 0.15;
        p.head.rotation.x = 0;
      }

      for (const npc of npcs) {
        npc.pos.copy(npc.startPos);
        npc.group.position.copy(npc.startPos);
        npc.group.rotation.y = npc.baseYaw;
        npc.leftLeg.rotation.x = 0;
        npc.rightLeg.rotation.x = 0;
        npc.pauseTimer = 0;
        npc.cooldown = 0;
        npc.waveAmount = 0;
        npc.talkIndex = 0;
      }
      globalNpcSpeakCooldown = 0;
      pendingNpcSpeak = null;
    },
  };
}
