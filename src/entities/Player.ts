import * as THREE from 'three';
import type { AABB, NightGlowRef, PlayerInput, SoundAPI } from '../types';
import { createNameBadgeTexture } from '../utils/textures';

const WALK_SPEED = 7.2;
const SPRINT_SPEED = 11.2;
const BIKE_SPEED = 16.5;

const JUMP_VELOCITY = 8.4;
const GRAVITY = -22;
const COYOTE_TIME = 0.1;

const FOOT_RADIUS = 0.55;
const BIKE_RADIUS = 0.7;

const WORLD_MIN_X = -32;
const WORLD_MAX_X = 32;
const WORLD_MIN_Z = -346;
const WORLD_MAX_Z = 20;

const WHEEL_RADIUS = 0.35;
const HOME_X = -9.5;
const HOME_Y = 0.16;
const HOME_Z = 4;

const BELL_RING_DURATION = 0.55;

function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(current: number, target: number, alpha: number): number {
  return current + wrapAngle(target - current) * alpha;
}

function makeMat(
  color: number,
  opts: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.78,
    metalness: 0.05,
    flatShading: true,
    ...opts,
  });
}

function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
  receiveShadow = false
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function createStrut(
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  radialSegments = 6
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(to, from);
  const length = dir.length();
  const geom = new THREE.CylinderGeometry(radius, radius, length, radialSegments);
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

export class Player {
  public readonly group: THREE.Group;
  public readonly position: THREE.Vector3;
  public readonly velocity: THREE.Vector3;
  public yaw = 0;
  public onBike = false;
  public glassesOn = true;
  public ridingTram = false;
  public sitting = false;
  public selfieMode = false;
  public readonly nightGlows: NightGlowRef[] = [];

  private readonly sound: SoundAPI;

  // Rig hierarchy
  private readonly scaleRig: THREE.Group;
  private readonly bodyLeanGroup: THREE.Group;
  private readonly characterGroup: THREE.Group;
  private readonly torsoPivot: THREE.Group;
  private readonly headPivot: THREE.Group;
  private readonly glassesGroup: THREE.Group;
  private readonly leftArmPivot: THREE.Group;
  private readonly rightArmPivot: THREE.Group;
  private readonly leftForearmPivot: THREE.Group;
  private readonly rightForearmPivot: THREE.Group;
  private readonly selfiePhoneGroup: THREE.Group;
  private readonly leftLegPivot: THREE.Group;
  private readonly rightLegPivot: THREE.Group;
  private readonly leftKneePivot: THREE.Group;
  private readonly rightKneePivot: THREE.Group;
  private readonly nameBadge: THREE.Sprite;

  // Bike hierarchy
  private readonly bikeGroup: THREE.Group;
  private readonly frontWheel: THREE.Group;
  private readonly rearWheel: THREE.Group;
  private readonly crankPivot: THREE.Group;
  private readonly headlampLight: THREE.PointLight;
  private readonly bellRingMesh: THREE.Mesh;
  private readonly bellRingMat: THREE.MeshBasicMaterial;

  // Dynamic state
  private grounded = true;
  private coyoteTimer = 0;
  private walkCycle = 0;
  private pedalCycle = 0;
  private footstepTimer = 0;
  private currentSpeed = 0;
  private leanAngle = 0;
  private forwardLean = 0;
  private isNight = false;

  // Juice / animation timers
  private squashScale = new THREE.Vector3(1, 1, 1);
  private bikePopScale = 1;
  private bellRingTimer = 0;
  private lastJumpHeld = false;

  // Scratch vectors to avoid per-frame allocations
  private readonly moveDir = new THREE.Vector3();
  private readonly unitScale = new THREE.Vector3(1, 1, 1);

  constructor(scene: THREE.Scene, sound: SoundAPI) {
    this.sound = sound;
    this.group = new THREE.Group();
    this.group.name = 'Player_SiamSarker';
    this.position = this.group.position;
    this.velocity = new THREE.Vector3();

    this.scaleRig = new THREE.Group();
    this.bodyLeanGroup = new THREE.Group();
    this.characterGroup = new THREE.Group();

    this.scaleRig.add(this.bodyLeanGroup);
    this.bodyLeanGroup.add(this.characterGroup);
    this.group.add(this.scaleRig);

    // --- Materials ---
    const navyJacketMat = makeMat(0x16294a, { roughness: 0.72 });
    const whiteTrimMat = makeMat(0xf4f7fb, { roughness: 0.65 });
    const jeansMat = makeMat(0x282e38, { roughness: 0.88 });
    const shoeUpperMat = makeMat(0x23334c, { roughness: 0.72 });
    const skinMat = makeMat(0xc68c63, { roughness: 0.72 });
    const hairMat = makeMat(0x181820, { roughness: 0.84 });
    const packMat = makeMat(0x2a3240, { roughness: 0.82 });
    const packDetailMat = makeMat(0x3a4659, { roughness: 0.78 });
    const tealAccentMat = makeMat(0x00796b, { roughness: 0.55, metalness: 0.15 });
    const frameDarkMat = makeMat(0x1a1e26, { roughness: 0.35, metalness: 0.45 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      metalness: 0.35,
      side: THREE.DoubleSide,
    });
    const eyeDarkMat = makeMat(0x14171d, { roughness: 0.2, metalness: 0.1 });
    const eyeSparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const metalMat = makeMat(0xcbd5e1, { roughness: 0.28, metalness: 0.78 });
    const tireMat = makeMat(0x1e2228, { roughness: 0.92, metalness: 0.05 });

    // --- Legs (dark charcoal jeans + crisp sneakers with white soles) ---
    const buildLeg = (side: number) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.135, 0.8, 0);

      // Thigh
      addMesh(hipPivot, new THREE.BoxGeometry(0.18, 0.4, 0.19), jeansMat, 0, -0.19, 0);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.38, 0);
      hipPivot.add(kneePivot);

      // Shin / lower leg
      addMesh(kneePivot, new THREE.BoxGeometry(0.155, 0.34, 0.165), jeansMat, 0, -0.16, 0);
      // Slight cuffed hem
      addMesh(kneePivot, new THREE.BoxGeometry(0.165, 0.05, 0.175), whiteTrimMat, 0, -0.31, 0);

      // Sneaker (facing -Z)
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(0, -0.36, -0.04);
      kneePivot.add(shoeGroup);
      // Crisp white sole
      addMesh(shoeGroup, new THREE.BoxGeometry(0.17, 0.055, 0.31), whiteTrimMat, 0, -0.032, 0);
      // Shoe upper
      addMesh(shoeGroup, new THREE.BoxGeometry(0.155, 0.085, 0.26), shoeUpperMat, 0, 0.035, 0.01);
      // White toe cap & tongue stripe
      addMesh(shoeGroup, new THREE.BoxGeometry(0.152, 0.045, 0.08), whiteTrimMat, 0, 0.018, -0.11);
      addMesh(shoeGroup, new THREE.BoxGeometry(0.06, 0.03, 0.09), whiteTrimMat, 0, 0.075, -0.03);

      this.characterGroup.add(hipPivot);
      return { hipPivot, kneePivot };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    this.leftLegPivot = leftLeg.hipPivot;
    this.leftKneePivot = leftLeg.kneePivot;
    this.rightLegPivot = rightLeg.hipPivot;
    this.rightKneePivot = rightLeg.kneePivot;

    // --- Pelvis / Hips ---
    addMesh(this.characterGroup, new THREE.BoxGeometry(0.45, 0.12, 0.27), jeansMat, 0, 0.81, 0);

    // --- Torso (Dark Navy & White Winter Parka/Puffer Jacket) ---
    this.torsoPivot = new THREE.Group();
    this.torsoPivot.position.set(0, 0.86, 0);
    this.characterGroup.add(this.torsoPivot);

    // Lower parka skirt/hem (insulated navy)
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.5, 0.17, 0.31), navyJacketMat, 0, 0.085, 0);
    // Mid puffer baffle
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.51, 0.15, 0.32), navyJacketMat, 0, 0.24, 0);
    // Crisp white chest band wrapping cleanly around the puffer jacket
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.528, 0.115, 0.338), whiteTrimMat, 0, 0.37, 0);
    // Upper navy shoulder yoke
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.5, 0.17, 0.315), navyJacketMat, 0, 0.5, 0);
    // Crisp white front zipper stripe down the center (-Z)
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.038, 0.58, 0.02), whiteTrimMat, 0, 0.29, -0.168);
    // Metallic zipper pull tab near top
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.026, 0.045, 0.026), metalMat, 0, 0.54, -0.176);
    // Parka front pocket flaps
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.11, 0.03, 0.025), whiteTrimMat, -0.14, 0.16, -0.162);
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.11, 0.03, 0.025), whiteTrimMat, 0.14, 0.16, -0.162);

    // White collar / hood trim ring around neck
    addMesh(this.torsoPivot, new THREE.CylinderGeometry(0.175, 0.195, 0.09, 8), whiteTrimMat, 0, 0.605, 0.005);
    // Cozy folded winter hood resting behind shoulders (+Z)
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.32, 0.14, 0.17), navyJacketMat, 0, 0.555, 0.155);
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.335, 0.045, 0.185), whiteTrimMat, 0, 0.615, 0.155);

    // --- Backpack on back (+Z) ---
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.31, 0.245);
    this.torsoPivot.add(packGroup);
    // Main compartment
    addMesh(packGroup, new THREE.BoxGeometry(0.36, 0.41, 0.18), packMat, 0, 0, 0);
    // Slightly rounded top flap
    addMesh(packGroup, new THREE.BoxGeometry(0.34, 0.06, 0.16), packDetailMat, 0, 0.215, -0.005);
    // Front pocket detail
    addMesh(packGroup, new THREE.BoxGeometry(0.28, 0.2, 0.065), packDetailMat, 0, -0.06, 0.11);
    // Subtle Chemnitz teal zipper pull / patch accent
    addMesh(packGroup, new THREE.BoxGeometry(0.1, 0.03, 0.02), tealAccentMat, 0, 0.01, 0.145);
    // Backpack straps over shoulders
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.055, 0.32, 0.04), packMat, -0.15, 0.44, -0.162);
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.055, 0.32, 0.04), packMat, 0.15, 0.44, -0.162);
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.055, 0.045, 0.36), packMat, -0.15, 0.59, 0);
    addMesh(this.torsoPivot, new THREE.BoxGeometry(0.055, 0.045, 0.36), packMat, 0.15, 0.59, 0);

    // --- Arms (navy puffer sleeves + white cuffs + warm hands) ---
    const buildArm = (side: number) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.325, 0.51, 0);

      // Puffer shoulder cap
      addMesh(armPivot, new THREE.IcosahedronGeometry(0.095, 0), navyJacketMat, 0, -0.02, 0);
      // Upper sleeve
      addMesh(armPivot, new THREE.BoxGeometry(0.14, 0.28, 0.145), navyJacketMat, 0, -0.14, 0);

      const forearmPivot = new THREE.Group();
      forearmPivot.position.set(0, -0.26, 0);
      armPivot.add(forearmPivot);

      // Forearm navy sleeve
      addMesh(forearmPivot, new THREE.BoxGeometry(0.128, 0.22, 0.132), navyJacketMat, 0, -0.1, 0);
      // Crisp white cuff trim
      addMesh(forearmPivot, new THREE.BoxGeometry(0.136, 0.055, 0.14), whiteTrimMat, 0, -0.215, 0);
      // Warm hand
      addMesh(forearmPivot, new THREE.BoxGeometry(0.095, 0.095, 0.095), skinMat, 0, -0.275, -0.01);

      this.torsoPivot.add(armPivot);
      return { armPivot, forearmPivot };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    this.leftArmPivot = leftArm.armPivot;
    this.leftForearmPivot = leftArm.forearmPivot;
    this.rightArmPivot = rightArm.armPivot;
    this.rightForearmPivot = rightArm.forearmPivot;

    // Stylized mobile smartphone prop (shown only during selfieMode)
    // Stands strictly portrait-upright when right arm is outstretched forward
    this.selfiePhoneGroup = new THREE.Group();
    this.selfiePhoneGroup.position.set(0, -0.35, -0.04);
    this.selfiePhoneGroup.rotation.set(-1.62, 0.12, 0);
    this.selfiePhoneGroup.visible = false;
    addMesh(
      this.selfiePhoneGroup,
      new THREE.BoxGeometry(0.14, 0.26, 0.026),
      frameDarkMat,
      0,
      0,
      0
    );
    const phoneScreenMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.95,
      roughness: 0.15,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.232), phoneScreenMat);
    screen.position.set(0, 0, 0.014);
    this.selfiePhoneGroup.add(screen);
    // Rear triple-camera island facing forward toward the selfie camera (-Z)
    const camIslandMat = makeMat(0x090d14, { roughness: 0.28, metalness: 0.35 });
    const camLensRingMat = makeMat(0x334155, { roughness: 0.22, metalness: 0.72 });
    addMesh(
      this.selfiePhoneGroup,
      new THREE.BoxGeometry(0.056, 0.072, 0.014),
      camIslandMat,
      -0.028,
      0.078,
      -0.016,
      false
    );
    for (const [lx, ly] of [
      [-0.038, 0.095],
      [-0.038, 0.064],
      [-0.016, 0.08],
    ]) {
      const lens = addMesh(
        this.selfiePhoneGroup,
        new THREE.CylinderGeometry(0.011, 0.011, 0.012, 8),
        camLensRingMat,
        lx,
        ly,
        -0.022,
        false
      );
      lens.rotation.x = Math.PI / 2;
    }
    this.rightForearmPivot.add(this.selfiePhoneGroup);

    // --- Head, Hair, Eyes & Glasses ---
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.65, 0);
    this.torsoPivot.add(this.headPivot);

    // Neck
    addMesh(this.headPivot, new THREE.CylinderGeometry(0.075, 0.088, 0.09, 7), skinMat, 0, 0.02, 0);
    // Head base (stylized low-poly box-ish head with faceted charm)
    addMesh(this.headPivot, new THREE.BoxGeometry(0.32, 0.34, 0.31), skinMat, 0, 0.22, 0);
    // Subtle rounded ears
    addMesh(this.headPivot, new THREE.BoxGeometry(0.05, 0.085, 0.07), skinMat, -0.175, 0.21, 0.01);
    addMesh(this.headPivot, new THREE.BoxGeometry(0.05, 0.085, 0.07), skinMat, 0.175, 0.21, 0.01);

    // Expressive dark eyes (facing -Z)
    for (const side of [-1, 1]) {
      addMesh(this.headPivot, new THREE.BoxGeometry(0.052, 0.052, 0.022), eyeDarkMat, side * 0.074, 0.225, -0.156, false);
      addMesh(this.headPivot, new THREE.BoxGeometry(0.016, 0.016, 0.01), eyeSparkMat, side * 0.064, 0.238, -0.168, false);
      // Brows
      addMesh(this.headPivot, new THREE.BoxGeometry(0.072, 0.02, 0.02), hairMat, side * 0.075, 0.278, -0.156, false);
    }
    // Nose bridge
    addMesh(this.headPivot, new THREE.BoxGeometry(0.042, 0.065, 0.045), skinMat, 0, 0.185, -0.162, false);
    // Friendly subtle smile
    addMesh(this.headPivot, new THREE.BoxGeometry(0.095, 0.018, 0.016), makeMat(0x7c4333, { roughness: 0.8 }), 0, 0.115, -0.154, false);

    // Stylized layered dark hair
    addMesh(this.headPivot, new THREE.BoxGeometry(0.355, 0.11, 0.345), hairMat, 0, 0.39, 0.008);
    // Textured top layer
    const crown = addMesh(this.headPivot, new THREE.BoxGeometry(0.31, 0.075, 0.31), hairMat, 0.01, 0.445, -0.005);
    crown.rotation.z = -0.08;
    // Slight front sweep bangs
    const bang = addMesh(this.headPivot, new THREE.BoxGeometry(0.24, 0.065, 0.09), hairMat, -0.03, 0.355, -0.142);
    bang.rotation.z = 0.14;
    // Back hair volume & side tufts
    addMesh(this.headPivot, new THREE.BoxGeometry(0.345, 0.23, 0.11), hairMat, 0, 0.26, 0.125);
    addMesh(this.headPivot, new THREE.BoxGeometry(0.045, 0.13, 0.19), hairMat, -0.16, 0.295, 0.02);
    addMesh(this.headPivot, new THREE.BoxGeometry(0.045, 0.13, 0.19), hairMat, 0.16, 0.295, 0.02);

    // --- Glasses Group (ON by default!) ---
    this.glassesGroup = new THREE.Group();
    this.glassesGroup.position.set(0, 0.228, -0.172);
    this.glassesGroup.visible = true;
    this.headPivot.add(this.glassesGroup);

    for (const side of [-1, 1]) {
      const cx = side * 0.078;
      // Top frame bar
      addMesh(this.glassesGroup, new THREE.BoxGeometry(0.112, 0.016, 0.018), frameDarkMat, cx, 0.042, 0, false);
      // Bottom frame bar
      addMesh(this.glassesGroup, new THREE.BoxGeometry(0.112, 0.014, 0.018), frameDarkMat, cx, -0.038, 0, false);
      // Outer vertical
      addMesh(this.glassesGroup, new THREE.BoxGeometry(0.016, 0.092, 0.018), frameDarkMat, cx + side * 0.05, 0.002, 0, false);
      // Inner vertical
      addMesh(this.glassesGroup, new THREE.BoxGeometry(0.014, 0.09, 0.018), frameDarkMat, cx - side * 0.05, 0.002, 0, false);
      // Translucent subtle lens
      addMesh(this.glassesGroup, new THREE.PlaneGeometry(0.088, 0.068), lensMat, cx, 0.002, -0.002, false);
      // Side temple back to ear
      addMesh(this.glassesGroup, new THREE.BoxGeometry(0.014, 0.014, 0.18), frameDarkMat, cx + side * 0.052, 0.028, 0.088, false);
    }
    // Nose bridge connecting frames
    addMesh(this.glassesGroup, new THREE.BoxGeometry(0.048, 0.015, 0.018), frameDarkMat, 0, 0.022, 0, false);

    // --- Floating "Siam Sarker" Name Badge Sprite ---
    const badgeTex = createNameBadgeTexture('Siam Sarker');
    const badgeMat = new THREE.SpriteMaterial({
      map: badgeTex,
      transparent: true,
      depthWrite: false,
    });
    this.nameBadge = new THREE.Sprite(badgeMat);
    this.nameBadge.position.set(0, 2.34, 0);
    this.nameBadge.scale.set(1.16, 0.25, 1);
    this.group.add(this.nameBadge);

    // --- Rideable City Bike (Chemnitz teal accent #00796B) ---
    this.bikeGroup = new THREE.Group();
    this.bikeGroup.visible = false;
    this.bodyLeanGroup.add(this.bikeGroup);

    const buildWheel = (zPos: number): THREE.Group => {
      const wheel = new THREE.Group();
      wheel.position.set(0, WHEEL_RADIUS, zPos);

      // Tire oriented along YZ plane (axle along X)
      const tire = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS - 0.035, 0.04, 7, 16), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      wheel.add(tire);

      // Metallic rim
      const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS - 0.072, 0.016, 6, 16), metalMat);
      rim.rotation.y = Math.PI / 2;
      wheel.add(rim);

      // Hub
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 6), metalMat);
      hub.rotation.z = Math.PI / 2;
      wheel.add(hub);

      // 6 low-poly spokes
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const spoke = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008, 0.008, (WHEEL_RADIUS - 0.075) * 2, 4),
          metalMat
        );
        spoke.rotation.x = angle;
        wheel.add(spoke);
      }

      this.bikeGroup.add(wheel);
      return wheel;
    };

    const rearAxleZ = 0.56;
    const frontAxleZ = -0.56;
    this.rearWheel = buildWheel(rearAxleZ);
    this.frontWheel = buildWheel(frontAxleZ);

    // Frame nodes (in YZ plane, x=0)
    const bb = new THREE.Vector3(0, 0.36, 0.06); // bottom bracket
    const seatCluster = new THREE.Vector3(0, 0.78, 0.2);
    const headBottom = new THREE.Vector3(0, 0.72, -0.37);
    const headTop = new THREE.Vector3(0, 0.86, -0.33);
    const rearHubL = new THREE.Vector3(-0.055, WHEEL_RADIUS, rearAxleZ);
    const rearHubR = new THREE.Vector3(0.055, WHEEL_RADIUS, rearAxleZ);
    const frontHubL = new THREE.Vector3(-0.055, WHEEL_RADIUS, frontAxleZ);
    const frontHubR = new THREE.Vector3(0.055, WHEEL_RADIUS, frontAxleZ);

    // Chemnitz teal main frame tubes
    this.bikeGroup.add(createStrut(bb, seatCluster, 0.028, tealAccentMat));
    this.bikeGroup.add(createStrut(bb, headBottom, 0.032, tealAccentMat));
    this.bikeGroup.add(createStrut(seatCluster, headTop, 0.026, tealAccentMat));
    this.bikeGroup.add(createStrut(headBottom, headTop, 0.034, tealAccentMat));
    // Rear stays
    this.bikeGroup.add(createStrut(new THREE.Vector3(-0.04, bb.y, bb.z), rearHubL, 0.017, tealAccentMat));
    this.bikeGroup.add(createStrut(new THREE.Vector3(0.04, bb.y, bb.z), rearHubR, 0.017, tealAccentMat));
    this.bikeGroup.add(createStrut(new THREE.Vector3(-0.035, seatCluster.y - 0.02, seatCluster.z), rearHubL, 0.016, tealAccentMat));
    this.bikeGroup.add(createStrut(new THREE.Vector3(0.035, seatCluster.y - 0.02, seatCluster.z), rearHubR, 0.016, tealAccentMat));
    // Front fork blades
    this.bikeGroup.add(createStrut(new THREE.Vector3(-0.04, headBottom.y, headBottom.z), frontHubL, 0.02, tealAccentMat));
    this.bikeGroup.add(createStrut(new THREE.Vector3(0.04, headBottom.y, headBottom.z), frontHubR, 0.02, tealAccentMat));

    // Seatpost & saddle
    const saddlePos = new THREE.Vector3(0, 0.91, 0.24);
    this.bikeGroup.add(createStrut(seatCluster, saddlePos, 0.019, metalMat));
    addMesh(this.bikeGroup, new THREE.BoxGeometry(0.15, 0.055, 0.28), tireMat, 0, 0.94, 0.24);

    // Handlebar stem & riser bars
    const stemTop = new THREE.Vector3(0, 1.07, -0.31);
    this.bikeGroup.add(createStrut(headTop, stemTop, 0.02, metalMat));
    const handlebar = addMesh(this.bikeGroup, new THREE.CylinderGeometry(0.016, 0.016, 0.56, 6), metalMat, 0, 1.08, -0.3);
    handlebar.rotation.z = Math.PI / 2;
    // Grips
    for (const side of [-1, 1]) {
      const grip = addMesh(this.bikeGroup, new THREE.CylinderGeometry(0.024, 0.024, 0.13, 6), tireMat, side * 0.24, 1.08, -0.285);
      grip.rotation.z = Math.PI / 2;
      grip.rotation.y = side * -0.18;
    }
    // Small brass bell on right handlebar
    addMesh(
      this.bikeGroup,
      new THREE.CylinderGeometry(0.026, 0.03, 0.028, 7),
      makeMat(0xf59e0b, { roughness: 0.25, metalness: 0.85 }),
      0.15,
      1.115,
      -0.3
    );

    // Expanding golden bell ripple ring (hidden unless bell rings)
    this.bellRingMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.bellRingMesh = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.026, 6, 18), this.bellRingMat);
    this.bellRingMesh.rotation.x = Math.PI / 2;
    this.bellRingMesh.position.set(0, 1.24, -0.3);
    this.bellRingMesh.visible = false;
    this.bikeGroup.add(this.bellRingMesh);

    // Rear fender + small luggage rack accent
    const rearFender = new THREE.Mesh(
      new THREE.TorusGeometry(WHEEL_RADIUS + 0.025, 0.032, 5, 10, Math.PI * 0.72),
      tireMat
    );
    rearFender.rotation.y = Math.PI / 2;
    rearFender.rotation.x = -Math.PI * 0.56;
    rearFender.position.set(0, WHEEL_RADIUS, rearAxleZ);
    rearFender.castShadow = true;
    this.bikeGroup.add(rearFender);

    // Chain guard
    addMesh(this.bikeGroup, new THREE.BoxGeometry(0.035, 0.1, 0.44), tealAccentMat, 0.072, 0.37, 0.29);

    // Crankset & pedals
    this.crankPivot = new THREE.Group();
    this.crankPivot.position.set(0, bb.y, bb.z);
    this.bikeGroup.add(this.crankPivot);
    addMesh(this.crankPivot, new THREE.CylinderGeometry(0.075, 0.075, 0.03, 8), metalMat, 0.055, 0, 0).rotation.z = Math.PI / 2;
    addMesh(this.crankPivot, new THREE.BoxGeometry(0.02, 0.15, 0.026), metalMat, 0.095, -0.07, 0);
    addMesh(this.crankPivot, new THREE.BoxGeometry(0.085, 0.026, 0.095), tireMat, 0.14, -0.14, 0);
    addMesh(this.crankPivot, new THREE.BoxGeometry(0.02, 0.15, 0.026), metalMat, -0.095, 0.07, 0);
    addMesh(this.crankPivot, new THREE.BoxGeometry(0.085, 0.026, 0.095), tireMat, -0.14, 0.14, 0);

    // Front headlamp (glows warmly at night!)
    addMesh(this.bikeGroup, new THREE.CylinderGeometry(0.044, 0.052, 0.09, 7), tireMat, 0, 0.9, -0.45).rotation.x = Math.PI / 2;
    const headlampLensMat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffd580,
      emissiveIntensity: 0.15,
      roughness: 0.2,
      metalness: 0.1,
      flatShading: true,
    });
    const headlampLens = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 7), headlampLensMat);
    headlampLens.rotation.x = Math.PI / 2;
    headlampLens.position.set(0, 0.9, -0.5);
    this.bikeGroup.add(headlampLens);
    this.nightGlows.push({
      material: headlampLensMat,
      nightEmissive: 2.6,
      dayEmissive: 0.15,
    });

    // Subtle red tail light on rear fender
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xff5252,
      emissive: 0xe53935,
      emissiveIntensity: 0.1,
      roughness: 0.25,
      flatShading: true,
    });
    const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.042, 0.03), tailLightMat);
    tailLight.position.set(0, 0.72, rearAxleZ + 0.31);
    this.bikeGroup.add(tailLight);
    this.nightGlows.push({
      material: tailLightMat,
      nightEmissive: 2.2,
      dayEmissive: 0.1,
    });

    // Gentle headlamp point light active only when isNight && onBike
    this.headlampLight = new THREE.PointLight(0xffe7b3, 0, 14, 1.5);
    this.headlampLight.position.set(0, 0.94, -0.78);
    this.bikeGroup.add(this.headlampLight);

    // Spawn at home outside Dr.-Salvador-Allende-Str. 4
    this.resetToHome();
    scene.add(this.group);
  }

  public toggleGlasses(): boolean {
    this.glassesOn = !this.glassesOn;
    this.glassesGroup.visible = this.glassesOn;
    return this.glassesOn;
  }

  public toggleBike(): boolean {
    if (this.ridingTram || this.sitting) {
      return this.onBike;
    }
    if (this.selfieMode) {
      this.setSelfieMode(false);
    }
    this.onBike = !this.onBike;
    this.bikeGroup.visible = this.onBike;
    this.bikePopScale = 0.68;
    this.squashScale.set(1.12, 0.88, 1.12);
    this.sound.playBikeToggle(this.onBike);
    this.syncHeadlampLight();
    return this.onBike;
  }

  public ringBell(): void {
    this.sound.playBikeBell();
    this.bellRingTimer = BELL_RING_DURATION;
    this.bellRingMesh.visible = true;
    this.bellRingMesh.scale.set(0.25, 0.25, 1);
    this.bellRingMat.opacity = 0.95;
  }

  public setRidingTram(riding: boolean, snapPos?: THREE.Vector3): void {
    if (riding && this.selfieMode) {
      this.setSelfieMode(false);
    }
    this.ridingTram = riding;
    if (riding) {
      this.velocity.set(0, 0, 0);
      this.currentSpeed = 0;
      this.grounded = true;
      this.coyoteTimer = 0;
      if (this.onBike) {
        this.bikeGroup.visible = false;
      }
      if (snapPos) {
        this.position.copy(snapPos);
      }
    } else {
      this.velocity.set(0, 0, 0);
      this.grounded = true;
      this.bikeGroup.visible = this.onBike;
      if (snapPos) {
        this.position.copy(snapPos);
      }
    }
    this.syncHeadlampLight();
  }

  public setSitting(sitting: boolean, seatPos?: THREE.Vector3, seatYaw?: number): void {
    this.sitting = sitting;
    this.velocity.set(0, 0, 0);
    this.currentSpeed = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.bodyLeanGroup.rotation.set(0, 0, 0);
    if (sitting) {
      if (this.onBike) {
        this.bikeGroup.visible = false;
      }
      if (seatPos) {
        this.position.copy(seatPos);
      }
      if (seatYaw !== undefined) {
        this.yaw = seatYaw;
        this.group.rotation.y = seatYaw;
      }
    } else {
      this.bikeGroup.visible = this.onBike;
      this.characterGroup.position.set(0, 0, 0);
      this.torsoPivot.rotation.set(0, 0, 0);
      this.leftLegPivot.rotation.set(0, 0, 0);
      this.rightLegPivot.rotation.set(0, 0, 0);
      this.leftKneePivot.rotation.set(0, 0, 0);
      this.rightKneePivot.rotation.set(0, 0, 0);
      this.leftArmPivot.rotation.set(0, 0, 0);
      this.rightArmPivot.rotation.set(0, 0, 0);
      this.leftForearmPivot.rotation.set(0, 0, 0);
      this.rightForearmPivot.rotation.set(0, 0, 0);
      if (seatPos) {
        this.position.copy(seatPos);
      }
    }
    this.syncHeadlampLight();
  }

  public setSelfieMode(active: boolean, snapPos?: THREE.Vector3, snapYaw?: number): void {
    this.selfieMode = active;
    this.selfiePhoneGroup.visible = active;
    this.nameBadge.visible = !active;
    this.velocity.set(0, 0, 0);
    this.currentSpeed = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.bodyLeanGroup.rotation.set(0, 0, 0);
    if (active) {
      if (this.sitting) {
        this.sitting = false;
      }
      if (this.onBike) {
        this.bikeGroup.visible = false;
      }
      if (snapPos) {
        this.position.copy(snapPos);
      }
      if (snapYaw !== undefined) {
        this.yaw = snapYaw;
        this.group.rotation.y = snapYaw;
      }
    } else {
      this.bikeGroup.visible = this.onBike;
      this.characterGroup.position.set(0, 0, 0);
      this.torsoPivot.rotation.set(0, 0, 0);
      this.headPivot.rotation.set(0, 0, 0);
      this.leftLegPivot.rotation.set(0, 0, 0);
      this.rightLegPivot.rotation.set(0, 0, 0);
      this.leftKneePivot.rotation.set(0, 0, 0);
      this.rightKneePivot.rotation.set(0, 0, 0);
      this.leftArmPivot.rotation.set(0, 0, 0);
      this.rightArmPivot.rotation.set(0, 0, 0);
      this.leftForearmPivot.rotation.set(0, 0, 0);
      this.rightForearmPivot.rotation.set(0, 0, 0);
    }
    this.syncHeadlampLight();
  }

  public setNightMode(isNight: boolean): void {
    this.isNight = isNight;
    this.syncHeadlampLight();
  }

  public resetToHome(): void {
    this.position.set(HOME_X, HOME_Y, HOME_Z);
    this.velocity.set(0, 0, 0);
    this.yaw = 0;
    this.group.rotation.y = 0;
    this.onBike = false;
    this.ridingTram = false;
    this.sitting = false;
    this.selfieMode = false;
    this.selfiePhoneGroup.visible = false;
    this.nameBadge.visible = true;
    this.bikeGroup.visible = false;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.currentSpeed = 0;
    this.walkCycle = 0;
    this.pedalCycle = 0;
    this.footstepTimer = 0;
    this.leanAngle = 0;
    this.forwardLean = 0;
    this.squashScale.set(1, 1, 1);
    this.bikePopScale = 1;
    this.scaleRig.scale.set(1, 1, 1);
    this.bodyLeanGroup.rotation.set(0, 0, 0);
    this.characterGroup.position.set(0, 0, 0);
    this.torsoPivot.rotation.set(0, 0, 0);
    this.headPivot.rotation.set(0, 0, 0);
    this.leftLegPivot.rotation.set(0, 0, 0);
    this.rightLegPivot.rotation.set(0, 0, 0);
    this.leftKneePivot.rotation.set(0, 0, 0);
    this.rightKneePivot.rotation.set(0, 0, 0);
    this.leftArmPivot.rotation.set(0, 0, 0);
    this.rightArmPivot.rotation.set(0, 0, 0);
    this.leftForearmPivot.rotation.set(0, 0, 0);
    this.rightForearmPivot.rotation.set(0, 0, 0);
    this.bellRingTimer = 0;
    this.bellRingMesh.visible = false;
    this.syncHeadlampLight();
  }

  public update(
    dt: number,
    input: PlayerInput,
    cameraYaw: number,
    colliders: AABB[],
    getGroundHeight: (x: number, z: number) => number,
    speedMultiplier: number,
    elapsed: number
  ): void {
    const safeDt = Math.min(dt, 0.05);

    // Update bell ring ripple even if riding tram or idle
    if (this.bellRingTimer > 0) {
      this.bellRingTimer = Math.max(0, this.bellRingTimer - safeDt);
      const t = 1 - this.bellRingTimer / BELL_RING_DURATION;
      const scale = 0.25 + t * 2.6;
      this.bellRingMesh.scale.set(scale, scale, 1);
      this.bellRingMat.opacity = (1 - t) * 0.9;
      if (this.bellRingTimer <= 0) {
        this.bellRingMesh.visible = false;
      }
    }

    if (this.ridingTram) {
      this.animateStandingIdle(safeDt, elapsed);
      this.nameBadge.position.y = 2.34;
      this.lastJumpHeld = input.jump;
      return;
    }

    if (this.selfieMode) {
      this.bodyLeanGroup.rotation.set(0, 0, 0);
      this.characterGroup.position.y = Math.sin(elapsed * 2.0) * 0.014;
      // Confident slight selfie stance leaning subtly in toward the lens
      this.torsoPivot.rotation.set(-0.06, -0.06, -0.04);
      this.headPivot.rotation.set(-0.04, 0.06, -0.07 + Math.sin(elapsed * 2.2) * 0.025);
      // Slight relaxed stance legs
      this.leftLegPivot.rotation.set(0.08, 0, -0.06);
      this.rightLegPivot.rotation.set(-0.06, 0, 0.06);
      this.leftKneePivot.rotation.set(-0.12, 0, 0);
      this.rightKneePivot.rotation.set(-0.06, 0, 0);
      // Right arm outstretched forward (screen-left!) holding upright smartphone
      this.rightArmPivot.rotation.set(1.62, -0.18, 0.14);
      this.rightForearmPivot.rotation.set(0.06, 0, 0);
      // Left arm raised high in a friendly wave!
      this.leftArmPivot.rotation.set(0.32, 0, -2.25 + Math.sin(elapsed * 4.8) * 0.16);
      this.leftForearmPivot.rotation.set(0.28, 0, 0);
      this.nameBadge.position.y = 2.34;
      this.lastJumpHeld = input.jump;
      return;
    }

    if (this.sitting) {
      this.bodyLeanGroup.rotation.set(0, 0, 0);
      this.characterGroup.position.y = -0.22;
      this.torsoPivot.rotation.set(Math.sin(elapsed * 1.4) * 0.025, 0, 0);
      this.headPivot.rotation.set(0.04, Math.sin(elapsed * 0.7) * 0.14, 0);
      this.leftLegPivot.rotation.set(1.48, 0, 0);
      this.rightLegPivot.rotation.set(1.48, 0, 0);
      this.leftKneePivot.rotation.set(-1.48, 0, 0);
      this.rightKneePivot.rotation.set(-1.48, 0, 0);
      this.leftArmPivot.rotation.set(0.22, 0, 0.1);
      this.rightArmPivot.rotation.set(0.22, 0, -0.1);
      this.leftForearmPivot.rotation.set(0.72, 0, 0);
      this.rightForearmPivot.rotation.set(0.72, 0, 0);
      this.nameBadge.position.y = 2.02;
      this.lastJumpHeld = input.jump;
      return;
    }

    // Camera-relative ground vectors (yaw = 0 faces -Z)
    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    this.moveDir.set(
      fwdX * input.forward + rightX * input.right,
      0,
      fwdZ * input.forward + rightZ * input.right
    );
    const inputLen = this.moveDir.length();
    const hasInput = inputLen > 0.001;
    if (hasInput) {
      this.moveDir.divideScalar(Math.max(1, inputLen));
    }

    const isSprinting = input.sprint && !this.onBike;
    const baseMaxSpeed = this.onBike ? BIKE_SPEED : isSprinting ? SPRINT_SPEED : WALK_SPEED;
    const maxSpeed = baseMaxSpeed * speedMultiplier;

    const targetVx = this.moveDir.x * maxSpeed;
    const targetVz = this.moveDir.z * maxSpeed;

    // Snappy acceleration & responsive braking
    const accel = this.onBike ? (hasInput ? 7.5 : 4.8) : hasInput ? 16 : 14;
    const blend = 1 - Math.exp(-accel * safeDt);
    this.velocity.x += (targetVx - this.velocity.x) * blend;
    this.velocity.z += (targetVz - this.velocity.z) * blend;

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.currentSpeed = horizSpeed;

    // Turn character smoothly toward movement direction
    let turnRate = 0;
    if (hasInput) {
      const targetYaw = Math.atan2(-this.moveDir.x, -this.moveDir.z);
      const yawDelta = wrapAngle(targetYaw - this.yaw);
      const turnAlpha = 1 - Math.exp(-(this.onBike ? 9.5 : 14) * safeDt);
      this.yaw = lerpAngle(this.yaw, targetYaw, turnAlpha);
      turnRate = yawDelta;
    }
    this.group.rotation.y = this.yaw;

    // Independent X / Z circle-vs-AABB collision resolution
    const radius = this.onBike ? BIKE_RADIUS : FOOT_RADIUS;
    const dx = this.velocity.x * safeDt;
    const dz = this.velocity.z * safeDt;

    const minX =
      this.position.z <= -286 && this.position.z >= -378 ? -94 : WORLD_MIN_X;
    const minZ = this.position.x < -30 ? -358 : WORLD_MIN_Z;

    this.position.x = THREE.MathUtils.clamp(this.position.x + dx, minX, WORLD_MAX_X);
    this.resolveCollisions(colliders, radius, 'x');

    this.position.z = THREE.MathUtils.clamp(this.position.z + dz, minZ, WORLD_MAX_Z);
    this.resolveCollisions(colliders, radius, 'z');

    // Final radial pass handles diagonal corner grazing
    this.resolveCollisions(colliders, radius, 'both');
    const finalMinX =
      this.position.z <= -286 && this.position.z >= -378 ? -94 : WORLD_MIN_X;
    const finalMinZ = this.position.x < -30 ? -358 : WORLD_MIN_Z;
    this.position.x = THREE.MathUtils.clamp(this.position.x, finalMinX, WORLD_MAX_X);
    this.position.z = THREE.MathUtils.clamp(this.position.z, finalMinZ, WORLD_MAX_Z);

    // Coyote time & jump
    if (this.grounded) {
      this.coyoteTimer = COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - safeDt);
    }

    const jumpPressed = input.jump && !this.lastJumpHeld;
    this.lastJumpHeld = input.jump;
    if (jumpPressed && (this.grounded || this.coyoteTimer > 0)) {
      this.velocity.y = JUMP_VELOCITY;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.squashScale.set(0.88, 1.16, 0.88);
      this.sound.playJump();
    }

    // Gravity & smooth curb height interpolation
    const groundY = getGroundHeight(this.position.x, this.position.z);
    if (!this.grounded) {
      this.velocity.y += GRAVITY * safeDt;
      this.position.y += this.velocity.y * safeDt;
      if (this.position.y <= groundY) {
        const impact = Math.abs(this.velocity.y);
        this.position.y = groundY;
        this.velocity.y = 0;
        this.grounded = true;
        if (impact > 2.2) {
          this.squashScale.set(1.16, 0.78, 1.16);
        }
      }
    } else {
      const curbStep = groundY - this.position.y;
      if (curbStep < -0.55) {
        // Walked off a tall ledge
        this.grounded = false;
      } else {
        const smooth = 1 - Math.exp(-18 * safeDt);
        this.position.y += curbStep * smooth;
        this.velocity.y = 0;
      }
    }

    // Footstep sound cadence on foot
    if (this.grounded && !this.onBike && horizSpeed > 0.45) {
      const interval = isSprinting ? 0.23 : 0.35;
      this.footstepTimer -= safeDt;
      if (this.footstepTimer <= 0) {
        this.sound.playFootstep(isSprinting);
        this.footstepTimer = interval;
      }
    } else {
      this.footstepTimer = 0.08;
    }

    // Squash & stretch recovery + bike pop recovery
    const squashAlpha = 1 - Math.exp(-14 * safeDt);
    this.squashScale.lerp(this.unitScale, squashAlpha);
    this.bikePopScale += (1 - this.bikePopScale) * (1 - Math.exp(-16 * safeDt));
    const overallPop = this.onBike ? this.bikePopScale : 0.9 + 0.1 * this.bikePopScale;
    this.scaleRig.scale.set(
      this.squashScale.x * overallPop,
      this.squashScale.y * overallPop,
      this.squashScale.z * overallPop
    );

    // Body lean (bike leans smoothly into turns!)
    const targetLean = this.onBike
      ? THREE.MathUtils.clamp(turnRate * 0.28 * Math.min(1, horizSpeed / 6), -0.28, 0.28)
      : 0;
    const targetFwdLean = this.onBike
      ? THREE.MathUtils.clamp(-horizSpeed * 0.008, -0.1, 0)
      : isSprinting && horizSpeed > 1
        ? -0.12
        : 0;
    const leanAlpha = 1 - Math.exp(-10 * safeDt);
    this.leanAngle += (targetLean - this.leanAngle) * leanAlpha;
    this.forwardLean += (targetFwdLean - this.forwardLean) * leanAlpha;
    this.bodyLeanGroup.rotation.z = this.leanAngle;
    this.bodyLeanGroup.rotation.x = this.forwardLean;

    // Articulated animation
    if (this.onBike) {
      this.animateBikePose(safeDt, horizSpeed, elapsed);
      this.nameBadge.position.y = 2.48;
    } else {
      this.animateFootPose(safeDt, horizSpeed, isSprinting, elapsed);
      this.nameBadge.position.y = 2.34;
    }
  }

  private resolveCollisions(colliders: AABB[], radius: number, axis: 'x' | 'z' | 'both'): void {
    const py = this.position.y;

    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (box.maxY !== undefined && py >= box.maxY - 0.05) {
        continue;
      }

      const px = this.position.x;
      const pz = this.position.z;
      const closestX = Math.max(box.minX, Math.min(px, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(pz, box.maxZ));
      const dx = px - closestX;
      const dz = pz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq >= radius * radius) {
        continue;
      }

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        if (axis === 'x') {
          if (Math.abs(dx) > 1e-5) {
            this.position.x += (dx / dist) * overlap;
            this.velocity.x = 0;
          }
        } else if (axis === 'z') {
          if (Math.abs(dz) > 1e-5) {
            this.position.z += (dz / dist) * overlap;
            this.velocity.z = 0;
          }
        } else {
          this.position.x += (dx / dist) * overlap;
          this.position.z += (dz / dist) * overlap;
        }
      } else {
        // Inside AABB center: push out toward nearest edge
        const toLeft = Math.abs(this.position.x - box.minX);
        const toRight = Math.abs(box.maxX - this.position.x);
        const toMinZ = Math.abs(this.position.z - box.minZ);
        const toMaxZ = Math.abs(box.maxZ - this.position.z);
        const minPen = Math.min(toLeft, toRight, toMinZ, toMaxZ);
        if (minPen === toLeft) {
          this.position.x = box.minX - radius;
          this.velocity.x = 0;
        } else if (minPen === toRight) {
          this.position.x = box.maxX + radius;
          this.velocity.x = 0;
        } else if (minPen === toMinZ) {
          this.position.z = box.minZ - radius;
          this.velocity.z = 0;
        } else {
          this.position.z = box.maxZ + radius;
          this.velocity.z = 0;
        }
      }
    }
  }

  private animateFootPose(dt: number, speed: number, isSprinting: boolean, elapsed: number): void {
    const poseAlpha = 1 - Math.exp(-14 * dt);
    this.characterGroup.position.x = THREE.MathUtils.lerp(this.characterGroup.position.x, 0, poseAlpha);
    this.characterGroup.position.z = THREE.MathUtils.lerp(this.characterGroup.position.z, 0, poseAlpha);

    if (!this.grounded) {
      // Snappy mid-air pose
      this.characterGroup.position.y = THREE.MathUtils.lerp(this.characterGroup.position.y, 0.04, poseAlpha);
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0.42, poseAlpha);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, -0.28, poseAlpha);
      this.leftKneePivot.rotation.x = THREE.MathUtils.lerp(this.leftKneePivot.rotation.x, -0.55, poseAlpha);
      this.rightKneePivot.rotation.x = THREE.MathUtils.lerp(this.rightKneePivot.rotation.x, -0.35, poseAlpha);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, 0.65, poseAlpha);
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, 0.65, poseAlpha);
      this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, -0.32, poseAlpha);
      this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, 0.32, poseAlpha);
      this.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(this.leftForearmPivot.rotation.x, 0.3, poseAlpha);
      this.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(this.rightForearmPivot.rotation.x, 0.3, poseAlpha);
      this.torsoPivot.rotation.x = THREE.MathUtils.lerp(this.torsoPivot.rotation.x, -0.1, poseAlpha);
      this.torsoPivot.rotation.y = THREE.MathUtils.lerp(this.torsoPivot.rotation.y, 0, poseAlpha);
      this.headPivot.rotation.x = THREE.MathUtils.lerp(this.headPivot.rotation.x, 0, poseAlpha);
      this.headPivot.rotation.y = THREE.MathUtils.lerp(this.headPivot.rotation.y, 0, poseAlpha);
      return;
    }

    if (speed > 0.35) {
      this.walkCycle += dt * (isSprinting ? 14.5 : 10.2) * Math.min(1.2, speed / (isSprinting ? 10 : 6.5));
      const swing = Math.sin(this.walkCycle);
      const amp = Math.min(1, speed / 5.5) * (isSprinting ? 0.78 : 0.56);
      const bob = Math.abs(Math.cos(this.walkCycle)) * (isSprinting ? 0.085 : 0.048);

      this.characterGroup.position.y = THREE.MathUtils.lerp(this.characterGroup.position.y, bob, poseAlpha);
      this.leftLegPivot.rotation.x = swing * amp;
      this.rightLegPivot.rotation.x = -swing * amp;
      this.leftKneePivot.rotation.x = -Math.max(0, -swing) * (isSprinting ? 0.85 : 0.45);
      this.rightKneePivot.rotation.x = -Math.max(0, swing) * (isSprinting ? 0.85 : 0.45);

      this.leftArmPivot.rotation.x = -swing * amp * 0.85;
      this.rightArmPivot.rotation.x = swing * amp * 0.85;
      this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, -0.06, poseAlpha);
      this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, 0.06, poseAlpha);
      this.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(
        this.leftForearmPivot.rotation.x,
        isSprinting ? 0.55 : 0.25,
        poseAlpha
      );
      this.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(
        this.rightForearmPivot.rotation.x,
        isSprinting ? 0.55 : 0.25,
        poseAlpha
      );
      this.torsoPivot.rotation.x = THREE.MathUtils.lerp(this.torsoPivot.rotation.x, isSprinting ? -0.1 : -0.03, poseAlpha);
      this.torsoPivot.rotation.y = swing * 0.06;
      this.headPivot.rotation.x = THREE.MathUtils.lerp(this.headPivot.rotation.x, 0, poseAlpha);
      this.headPivot.rotation.y = -swing * 0.04;
    } else {
      this.animateStandingIdle(dt, elapsed);
    }
  }

  private animateStandingIdle(dt: number, elapsed: number): void {
    const poseAlpha = 1 - Math.exp(-12 * dt);
    const breath = Math.sin(elapsed * 2.2) * 0.015;
    this.characterGroup.position.y = THREE.MathUtils.lerp(this.characterGroup.position.y, 0, poseAlpha);
    this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0, poseAlpha);
    this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0, poseAlpha);
    this.leftKneePivot.rotation.x = THREE.MathUtils.lerp(this.leftKneePivot.rotation.x, 0, poseAlpha);
    this.rightKneePivot.rotation.x = THREE.MathUtils.lerp(this.rightKneePivot.rotation.x, 0, poseAlpha);
    this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, breath, poseAlpha);
    this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, -breath, poseAlpha);
    this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, -0.08 + breath, poseAlpha);
    this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, 0.08 - breath, poseAlpha);
    this.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(this.leftForearmPivot.rotation.x, 0.14, poseAlpha);
    this.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(this.rightForearmPivot.rotation.x, 0.14, poseAlpha);
    this.torsoPivot.rotation.x = THREE.MathUtils.lerp(this.torsoPivot.rotation.x, 0, poseAlpha);
    this.torsoPivot.rotation.y = THREE.MathUtils.lerp(this.torsoPivot.rotation.y, 0, poseAlpha);
    this.headPivot.rotation.x = THREE.MathUtils.lerp(this.headPivot.rotation.x, 0, poseAlpha);
    this.headPivot.rotation.y = THREE.MathUtils.lerp(this.headPivot.rotation.y, Math.sin(elapsed * 0.85) * 0.06, poseAlpha);
  }

  private animateBikePose(dt: number, speed: number, elapsed: number): void {
    const poseAlpha = 1 - Math.exp(-14 * dt);

    // Forward wheel roll down -Z corresponds to negative rotation.x
    const wheelDelta = (speed * dt) / WHEEL_RADIUS;
    this.frontWheel.rotation.x -= wheelDelta;
    this.rearWheel.rotation.x -= wheelDelta;

    // Crank & pedaling rhythm proportional to speed
    if (speed > 0.35) {
      this.pedalCycle += wheelDelta * 0.52;
    }
    this.crankPivot.rotation.x = -this.pedalCycle;

    // Seated comfortably on saddle
    this.characterGroup.position.x = THREE.MathUtils.lerp(this.characterGroup.position.x, 0, poseAlpha);
    this.characterGroup.position.y = THREE.MathUtils.lerp(this.characterGroup.position.y, 0.16, poseAlpha);
    this.characterGroup.position.z = THREE.MathUtils.lerp(this.characterGroup.position.z, 0.2, poseAlpha);

    // Slight forward riding posture
    this.torsoPivot.rotation.x = THREE.MathUtils.lerp(this.torsoPivot.rotation.x, -0.34, poseAlpha);
    this.torsoPivot.rotation.y = THREE.MathUtils.lerp(this.torsoPivot.rotation.y, Math.sin(this.pedalCycle) * 0.03, poseAlpha);
    this.headPivot.rotation.x = THREE.MathUtils.lerp(this.headPivot.rotation.x, 0.28, poseAlpha);
    this.headPivot.rotation.y = THREE.MathUtils.lerp(this.headPivot.rotation.y, Math.sin(elapsed * 0.9) * 0.04, poseAlpha);

    // Arms reaching forward to handlebars
    this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, 1.08, poseAlpha);
    this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, 1.08, poseAlpha);
    this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, -0.14, poseAlpha);
    this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, 0.14, poseAlpha);
    this.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(this.leftForearmPivot.rotation.x, 0.24, poseAlpha);
    this.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(this.rightForearmPivot.rotation.x, 0.24, poseAlpha);

    // Pedaling legs
    const pSin = Math.sin(this.pedalCycle);
    this.leftLegPivot.rotation.x = 0.72 + pSin * 0.34;
    this.leftKneePivot.rotation.x = -0.95 - pSin * 0.32;
    this.rightLegPivot.rotation.x = 0.72 - pSin * 0.34;
    this.rightKneePivot.rotation.x = -0.95 + pSin * 0.32;
  }

  private syncHeadlampLight(): void {
    this.headlampLight.intensity = this.isNight && this.onBike && !this.ridingTram ? 2.6 : 0;
  }

  public getSpeed(): number {
    return this.currentSpeed;
  }
}
