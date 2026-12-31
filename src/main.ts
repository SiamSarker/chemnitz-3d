import './style.css';
import * as THREE from 'three';
import type {
  AABB,
  Interactable,
  PlayerInput,
  QuickTravelTarget,
  ReunionAction,
  ReunionFormation,
  SquadAction,
} from './types';
import { SoundManager } from './audio/SoundManager';
import { LightingSystem } from './systems/LightingSystem';
import { ParticleSystem } from './systems/ParticleSystem';
import { buildChemnitzWorld } from './world/ChemnitzWorld';
import { createStreetLife } from './world/StreetLife';
import { buildCampusHangout } from './world/CampusHangout';
import { createCampusSquad } from './world/CampusSquad';
import { buildTheaterplatz } from './world/Theaterplatz';
import { createTheaterplatzFriends } from './world/TheaterplatzFriends';
import { Player } from './entities/Player';
import { CameraController } from './systems/CameraController';
import { QuestSystem } from './systems/QuestSystem';
import { HUD } from './ui/HUD';
import { MobileControls } from './ui/MobileControls';

const appEl = document.getElementById('app');
const hudEl = document.getElementById('hud-root');
if (!appEl || !hudEl) {
  throw new Error('Missing #app or #hud-root mount elements');
}

// Renderer
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
appEl.appendChild(renderer.domElement);

// Scene & Camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  54,
  window.innerWidth / Math.max(1, window.innerHeight),
  0.2,
  520
);

// Core Systems
const sound = new SoundManager();
const lighting = new LightingSystem(scene);
const particles = new ParticleSystem(scene);
const world = buildChemnitzWorld();
scene.add(world.group);

const streetLife = createStreetLife(sound);
scene.add(streetLife.group);

const hangout = buildCampusHangout();
scene.add(hangout.group);
world.colliders.push(...hangout.colliders);

const squad = createCampusSquad(hangout, sound, particles);
scene.add(squad.group);

const theaterplatz = buildTheaterplatz();
scene.add(theaterplatz.group);
world.colliders.push(...theaterplatz.colliders);

const reunion = createTheaterplatzFriends(theaterplatz, sound, particles);
scene.add(reunion.group);

const getCombinedGroundHeight = (x: number, z: number): number =>
  theaterplatz.getGroundHeight(x, z) ?? world.getGroundHeight(x, z);

const player = new Player(scene, sound);
const cameraController = new CameraController(camera, renderer.domElement);
const quest = new QuestSystem();

// Register all night-glow materials (world, street life, hangout, theaterplatz, bike headlamp)
lighting.addNightGlows(world.nightGlows);
lighting.addNightGlows(streetLife.nightGlows);
lighting.addNightGlows(hangout.nightGlows);
lighting.addNightGlows(theaterplatz.nightGlows);
lighting.addNightGlows(player.nightGlows);
player.setNightMode(lighting.isNight());

// Ensure player starts cleanly on ground height
player.position.y = getCombinedGroundHeight(player.position.x, player.position.z);

// Input tracking
const keys = new Set<string>();
let activeInteractable: Interactable | null = null;
let jumpQueued = false;
let trailAccum = 0;

// Reusable temp vectors (zero GC churn in frame loop)
const tempPassengerPos = new THREE.Vector3();
const tempDisembarkPos = new THREE.Vector3();
const tempFocusPos = new THREE.Vector3();
const tempCupBurstPos = new THREE.Vector3();
const tempBellPos = new THREE.Vector3();
const tempGoalBurstPos = new THREE.Vector3();
const frameColliders: AABB[] = [];

let lastKioskDone = false;
let lastTramDone = false;
let lastCampusDone = false;
let wasRidingTramAtCampus = false;
let timeoutAnnounced = false;
let aldiBrezelClaimed = false;
let nischelSelfieClaimed = false;
let mailIndex = 0;
let aldiTipIndex = 0;
let kioskSnackIndex = 0;
let mensaMenuIndex = 0;
let hallBoardIndex = 0;
let tramTimeIndex = 0;
let bibNoteIndex = 0;
let wishIndex = 0;
let guideIndex = 0;
let posterIndex = 0;
let pongIndex = 0;
let sittingInCircle = false;
let photoMode = false;
const benchStandPos = new THREE.Vector3();

function isPlayerInTheaterplatz(): boolean {
  return player.position.x <= -32 && player.position.z <= -290 && player.position.z >= -368;
}

function getActiveLocation(): QuickTravelTarget {
  if (isPlayerInTheaterplatz()) return 'theaterplatz';
  if (player.position.z <= -270) return 'campus-circle';
  return 'home';
}

const HOME_MAIL_NOTES = [
  { title: '5. OG links • No Elevator', msg: 'Leg day completed just getting down the stairs — grab a Kaffee at Kiosk!' },
  { title: 'WG Mailbox • Str. 4', msg: 'Reminder: TU Chemnitz lecture starts soon — flatmate Foyez is probably by ALDI!' },
  { title: 'CVAG Newsletter', msg: 'Line C11 runs every 5 min from Haltestelle Zentrum to Campus.' },
  { title: 'Postcard from Kappel', msg: 'Mahlzeit Siam! Don’t forget to visit Der Nischel & Roter Turm!' },
];
const ALDI_ANGBEOTE = [
  'Fresh Laugenbrezel (€0.49) & Apfelschorle — classic student fuel!',
  'Nutella & Creamy Peanut Butter — unbeatable toast combo!',
  'Knoppers & Nussknacker stocked right at the checkout.',
  'Weekly special: cozy winter gloves for chilly Chemnitz mornings!',
];
const KIOSK_SNACKS = [
  { title: 'Kiosk • Döner', msg: 'Warm Döner mit Alles & ein bisschen Scharf — energy restored!' },
  { title: 'Kiosk • Espresso', msg: 'Double Espresso — classic Chemnitz pick-me-up!' },
  { title: 'Kiosk • Hot Cha', msg: 'Steaming spiced tea for crisp golden-hour walks.' },
  { title: 'Kiosk • Baklava', msg: 'Flaky pistachio sweetness straight from the counter!' },
];
const MENSA_MENUS = [
  'Today: Sächsische Kartoffelsuppe (€2.40) • Vegan Curry Bowl (€3.20)',
  'Dessert: Quarkkäulchen with applesauce (€1.50)!',
  'Coffee bar open — Espresso €1.10 with TUC student card.',
];
const HALL_BOARD_NOTES = [
  'WS 26/27: DaF A1 • Image Understanding • APAS • HW/SW-Codesign I • SSE',
  'Tip: Grab coffee at Mensa before those 3-hour afternoon lectures!',
  'Campus highlight: Feuer & Chill grove east, Theaterplatz reunion west.',
];
const TRAM_TIMETABLE_NOTES = [
  'Line C11 → TU Chemnitz: every 5–10 min • Next departure in 2 min!',
  'Deutschlandsemesterticket valid across Chemnitz trams & regional trains.',
  'Press [E] when the yellow-blue C11 stops to ride straight up to campus!',
];
const BIB_NOTES = [
  'Universitätsbibliothek: cozy quiet desks, strong Wi-Fi & warm lighting.',
  'Favorite evening break: step outside to Theaterplatz for fresh air!',
  'Reminder: save your slides offline before exam week kicks off!',
];
const FOUNTAIN_WISHES = [
  'Coin tossed! Wishing for warm reunions with the whole Bangladesh, USA & Chemnitz crew!',
  'Plink! May exams go smoothly and flights bring everyone together again!',
  'Splash! Here’s to good health, cozy winters, and zero missed trams!',
];
const CAMPUS_GUIDE_TIPS = [
  '↑ North: Zentrales Hörsaalgebäude & main campus medallion!',
  '← West: Mensa patio & Theaterplatz Reunion (10 friends!).',
  '→ East: Universitätsbibliothek & Feuer & Chill Squad circle.',
  '↓ South: C11 Tram Stop, Der Nischel, Kiosk, ALDI & Home.',
];
const CAMPUS_POSTERS = [
  'DaF A1 Language Café — every Thursday evening near Mensa!',
  'Opernhaus Chemnitz: student tickets from €8 right at Theaterplatz!',
  'Unisport Tischtennis: casual evening rallies right outside Bibliothek!',
  'Mensa Special: Sächsische Kartoffelsuppe & Quarkkäulchen today!',
];
const PING_PONG_RALLIES = [
  'Ping-pong rally! 14-hit streak right outside Bibliothek — smooth backhand!',
  'Edge ball! Classic Chemnitz afternoon break between lectures.',
  'Table tennis match warmed up — Foyez demands a logical rematch!',
];
const BENCHES = [
  { id: 'bench-home', name: 'Courtyard Bench', pos: new THREE.Vector3(-12.6, 0.16, 9.2), seatYaw: -Math.PI / 2, seatOffset: new THREE.Vector3(0.14, 0, 0), standOffset: new THREE.Vector3(1.15, 0, 0) },
  { id: 'bench-nischel-1', name: 'Plaza Bench', pos: new THREE.Vector3(-13.2, 0.16, -195), seatYaw: -Math.PI / 2, seatOffset: new THREE.Vector3(0.14, 0, 0), standOffset: new THREE.Vector3(1.15, 0, 0) },
  { id: 'bench-nischel-2', name: 'Plaza Bench', pos: new THREE.Vector3(-13.2, 0.16, -215), seatYaw: -Math.PI / 2, seatOffset: new THREE.Vector3(0.14, 0, 0), standOffset: new THREE.Vector3(1.15, 0, 0) },
  { id: 'bench-turm', name: 'Roter Turm Bench', pos: new THREE.Vector3(13.2, 0.16, -238), seatYaw: Math.PI / 2, seatOffset: new THREE.Vector3(-0.14, 0, 0), standOffset: new THREE.Vector3(-1.15, 0, 0) },
  { id: 'bench-campus-west', name: 'Campus Bench', pos: new THREE.Vector3(-6.2, 0.16, -326), seatYaw: -Math.PI / 2, seatOffset: new THREE.Vector3(0.14, 0, 0), standOffset: new THREE.Vector3(1.15, 0, 0) },
  { id: 'bench-campus-east', name: 'Campus Bench', pos: new THREE.Vector3(6.2, 0.16, -326), seatYaw: Math.PI / 2, seatOffset: new THREE.Vector3(-0.14, 0, 0), standOffset: new THREE.Vector3(-1.15, 0, 0) },
];
const MAILBOX_POS = new THREE.Vector3(-14.1, 0.16, 1.1);
const ALDI_DOOR_POS = new THREE.Vector3(12.2, 0.16, -42);
const TRAM_TIMETABLE_POS = new THREE.Vector3(-11.2, 0.16, -175.0);
const NISCHEL_SELFIE_POS = new THREE.Vector3(-15.5, 0.16, -205);
const ROTER_TURM_PLAQUE_POS = new THREE.Vector3(15.2, 0.16, -228);
const CAMPUS_GUIDE_POS = new THREE.Vector3(-6.8, 0.16, -281.0);
const LITFASS_POS = new THREE.Vector3(6.6, 0.16, -282.0);
const PING_PONG_POS = new THREE.Vector3(8.6, 0.16, -301.0);
const MENSA_MENU_POS = new THREE.Vector3(-13.0, 0.16, -305);
const BIB_BOARD_POS = new THREE.Vector3(12.5, 0.16, -305.0);
const FOUNTAIN_TOSS_POS = new THREE.Vector3(-62.0, 0.16, -327.0);

function handleCompleteKiosk(): void {
  if (lastKioskDone) return;
  const changed = quest.completeKiosk();
  if (!changed) return;
  lastKioskDone = true;
  sound.playCheckpoint();
  particles.emitBurst(world.kioskPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xf59e0b, 22, 6.5);
  hud.showToast('Kiosk Checkpoint!', 'Kaffee & Döner secured — +15s & Turbo Boost!', 3.6);
}

function handleCompleteTram(): void {
  if (lastTramDone) return;
  const changed = quest.completeTram();
  if (!changed) return;
  lastTramDone = true;
  sound.playCheckpoint();
  particles.emitBurst(world.tramStopPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x38bdf8, 18, 5.5);
  hud.showToast('Haltestelle Zentrum!', 'Passed Karl-Marx-Monument — head to TU Chemnitz!', 3.2);
}

function handleCompleteCampus(): void {
  if (lastCampusDone) return;
  const finishedNow = quest.completeCampus();
  if (!finishedNow && quest.getState() === 'RUSH') return;
  lastCampusDone = true;
  if (player.ridingTram) {
    streetLife.getTramDisembarkPos(tempDisembarkPos);
    player.setRidingTram(false, tempDisembarkPos);
    cameraController.setMode('PLAY');
  }
  sound.playVictory();
  tempGoalBurstPos.copy(world.campusGoalPos).add(new THREE.Vector3(0, 2.2, 0));
  particles.emitConfetti(tempGoalBurstPos);
  hud.showToast('TU Chemnitz Reached!', 'Welcome to the Hörsaalgebäude — check your grade!', 4.0);
}

function resetWorldForPlay(mode: 'RUSH' | 'FREEROAM'): void {
  sound.unlock();
  player.resetToHome();
  player.position.y = world.getGroundHeight(player.position.x, player.position.z);
  world.resetCollectibles();
  streetLife.reset();
  squad.reset();
  reunion.reset();
  sittingInCircle = false;
  photoMode = false;
  cameraController.setMode('PLAY');
  cameraController.recenter(0);

  lastKioskDone = false;
  lastTramDone = false;
  lastCampusDone = false;
  wasRidingTramAtCampus = false;
  timeoutAnnounced = false;
  aldiBrezelClaimed = false;
  nischelSelfieClaimed = false;
  mailIndex = 0;
  aldiTipIndex = 0;
  kioskSnackIndex = 0;
  mensaMenuIndex = 0;
  hallBoardIndex = 0;
  tramTimeIndex = 0;
  bibNoteIndex = 0;
  wishIndex = 0;
  jumpQueued = false;

  if (mode === 'RUSH') {
    quest.startRush();
    hud.showToast('Lecture Rush!', 'Leave Dr.-Salvador-Allende-Str. 4 — reach TU Chemnitz!', 3.4);
  } else {
    quest.startFreeRoam();
    hud.showToast('Free-Roam Mode', 'Explore Chemnitz, collect coffee & street food, meet your friends!', 3.2);
  }
}

function restartCurrentMode(): void {
  resetWorldForPlay(quest.getState() === 'RUSH' ? 'RUSH' : 'FREEROAM');
}

function cycleLighting(): void {
  sound.unlock();
  const preset = lighting.cyclePreset();
  player.setNightMode(lighting.isNight());
  const label =
    preset === 'golden' ? 'Golden Hour' : preset === 'day' ? 'Crisp Day' : 'Chemnitz Night';
  hud.showToast('Sky & Lighting', label, 1.8);
}

function toggleBikeAction(): void {
  sound.unlock();
  if (player.ridingTram) {
    hud.showToast('On CVAG Tram', 'Press [E] to exit the tram before biking.', 1.8);
    return;
  }
  if (player.sitting) {
    player.setSitting(false, benchStandPos);
    sittingInCircle = false;
  }
  const onBike = player.toggleBike();
  hud.showToast(onBike ? 'City Bike' : 'On Foot', onBike ? 'Press [F] to ring the bell!' : 'Walking mode', 1.7);
}

function toggleGlassesAction(): void {
  sound.unlock();
  const on = player.toggleGlasses();
  hud.showToast('Glasses', on ? 'ON' : 'OFF', 1.4);
}

function toggleMuteAction(): void {
  sound.unlock();
  const muted = sound.toggleMute();
  hud.showToast('Audio', muted ? 'Muted' : 'Sound ON', 1.4);
}

function handleSquadAction(action: SquadAction): void {
  sound.unlock();
  const state = quest.getState();
  if (state !== 'RUSH' && state !== 'FREEROAM') return;
  const distToFire = Math.hypot(
    player.position.x - hangout.center.x,
    player.position.z - hangout.center.z
  );
  if (!sittingInCircle && distToFire > 9.5) return;
  squad.triggerAction(action, (speaker, text) => {
    hud.showToast(speaker, text, 3.6);
  });
}

function quickTravel(target: QuickTravelTarget): void {
  sound.unlock();
  if (quest.getState() === 'TITLE' || quest.getState() === 'FINISHED') {
    quest.startFreeRoam();
  }
  if (player.ridingTram) {
    player.setRidingTram(false);
  }
  if (player.sitting) {
    player.setSitting(false);
    sittingInCircle = false;
  }
  if (player.selfieMode) {
    player.setSelfieMode(false);
  }
  photoMode = false;
  cameraController.setMode('PLAY');

  if (target === 'home') {
    player.position.set(-9.5, getCombinedGroundHeight(-9.5, 4), 4);
    player.yaw = 0;
    player.group.rotation.y = 0;
    player.velocity.set(0, 0, 0);
    cameraController.setAngles(0.08, 0.28, 11.2);
    hud.showToast('Home', 'Dr.-Salvador-Allende-Str. 4, Chemnitz', 2.4);
  } else if (target === 'campus-circle') {
    player.position.set(12.8, getCombinedGroundHeight(12.8, -332), -332);
    player.yaw = -Math.PI / 2;
    player.group.rotation.y = -Math.PI / 2;
    player.velocity.set(0, 0, 0);
    cameraController.setAngles(-1.57, 0.28, 10.6);
    hud.showToast('TU Chemnitz Campus', 'Feuer & Chill circle with Foyez, Jami, Mehedi, Sunny & Masud!', 3.2);
  } else if (reunion.getFormation() === 'cafe') {
    player.position.set(-63.1, getCombinedGroundHeight(-63.1, -322.6), -322.6);
    player.yaw = Math.PI;
    player.group.rotation.y = Math.PI;
    player.velocity.set(0, 0, 0);
    cameraController.setAngles(0.72, 0.3, 11.8);
    hud.showToast(
      'Theaterplatz Long Table',
      'Press [E] to sit beside Rajeet! North & South benches face each other • Aurpy snapping photos!',
      4.2
    );
  } else {
    player.position.set(-62.0, getCombinedGroundHeight(-62.0, -333.5), -333.5);
    player.yaw = 0;
    player.group.rotation.y = 0;
    player.velocity.set(0, 0, 0);
    cameraController.setAngles(0.15, 0.24, 13.5);
    hud.showToast(
      'Theaterplatz Reunion',
      'Everyone is mingling around the fountain! Walk up to join a group, or press [1] for Table & Photo!',
      4.0
    );
  }
}

const SELFIE_SPOT_POS = new THREE.Vector3(-64.9, 0.16, -343.4);
const DINNER_TABLE_HOTSPOT_POS = new THREE.Vector3(-63.1, 0.16, -322.2);

function applyReunionFormation(target: ReunionFormation): void {
  reunion.setFormation(target, (speaker, text) => {
    hud.showToast(speaker, text, 3.6);
  });
  if (target === 'photo') {
    if (player.sitting) {
      player.setSitting(false);
      sittingInCircle = false;
    }
    const sp = theaterplatz.siamPhotoSpot;
    player.setSelfieMode(true, sp.pos, sp.yaw);
    cameraController.setSelfieCamera(
      new THREE.Vector3(-65.0, 2.22, -340.6),
      new THREE.Vector3(-61.9, 1.48, -347.8)
    );
  } else if (target === 'cafe') {
    const wasSelfie = player.selfieMode;
    player.setSelfieMode(false);
    cameraController.setMode('PLAY');
    if (wasSelfie) {
      const sc = theaterplatz.siamCafeSpot;
      player.position.set(sc.pos.x, getCombinedGroundHeight(sc.pos.x, -322.6), -322.6);
      player.yaw = sc.yaw;
      player.group.rotation.y = sc.yaw;
      player.velocity.set(0, 0, 0);
      cameraController.setAngles(0.72, 0.3, 11.8);
    }
  } else {
    if (player.sitting) {
      player.setSitting(false, benchStandPos);
      sittingInCircle = false;
    }
    player.setSelfieMode(false);
    cameraController.setMode('PLAY');
  }
}

function handleReunionAction(action: ReunionAction): void {
  sound.unlock();
  const state = quest.getState();
  if (state !== 'RUSH' && state !== 'FREEROAM') return;

  if (action === 'photo-mode') {
    photoMode = !photoMode;
    if (photoMode) {
      reunion.recallAll();
    }
    hud.showToast(photoMode ? 'Photo Mode' : 'Photo Mode Off', photoMode ? 'Drag to frame • Click Snap PNG!' : 'HUD restored', 1.8);
    return;
  }

  if (action === 'recall') {
    reunion.recallAll((speaker, text) => {
      hud.showToast(speaker, text, 3.6);
    });
    return;
  }

  if (action === 'mode-roam') {
    applyReunionFormation('roam');
    return;
  }
  if (action === 'mode-cafe') {
    applyReunionFormation('cafe');
    return;
  }
  if (action === 'mode-photo') {
    applyReunionFormation('photo');
    return;
  }

  if (action === 'cycle-formation') {
    const current = reunion.getFormation();
    const next: ReunionFormation =
      current === 'roam' ? 'cafe' : current === 'cafe' ? 'photo' : 'roam';
    applyReunionFormation(next);
    return;
  }

  reunion.triggerAction(action, (speaker, text) => {
    hud.showToast(speaker, text, 3.8);
  });
}

function snapPngPhoto(): void {
  sound.unlock();
  sound.playCameraShutter();
  hud.triggerCameraFlash();
  renderer.render(scene, camera);
  try {
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'chemnitz-theaterplatz-reunion.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    hud.showToast('Photo Saved!', 'Downloaded chemnitz-theaterplatz-reunion.png', 2.6);
  } catch {
    hud.showToast('Snapshot Ready!', 'Use browser screenshot to save the frame.', 2.4);
  }
}

const hud = new HUD(hudEl, {
  onStartRush: () => resetWorldForPlay('RUSH'),
  onStartFreeRoam: () => resetWorldForPlay('FREEROAM'),
  onRestart: restartCurrentMode,
  onCycleTime: cycleLighting,
  onToggleBike: toggleBikeAction,
  onToggleGlasses: toggleGlassesAction,
  onToggleMute: toggleMuteAction,
  onSquadAction: handleSquadAction,
  onQuickTravel: quickTravel,
  onReunionAction: handleReunionAction,
  onSnapPhoto: snapPngPhoto,
  onTogglePhotoMode: () => handleReunionAction('photo-mode'),
  onInteract: () => {
    sound.unlock();
    const state = quest.getState();
    if ((state === 'RUSH' || state === 'FREEROAM') && activeInteractable?.active) {
      activeInteractable.onInteract();
    }
  },
});

const mobileControls = new MobileControls(hudEl, {
  onInteract: () => {
    sound.unlock();
    const state = quest.getState();
    if ((state === 'RUSH' || state === 'FREEROAM') && activeInteractable?.active) {
      activeInteractable.onInteract();
    }
  },
  onJump: () => {
    sound.unlock();
    const state = quest.getState();
    if (state === 'RUSH' || state === 'FREEROAM') {
      if (player.sitting) {
        player.setSitting(false, benchStandPos);
        sittingInCircle = false;
      }
      jumpQueued = true;
    }
  },
  onBell: () => {
    sound.unlock();
    const state = quest.getState();
    if (state === 'RUSH' || state === 'FREEROAM') {
      player.ringBell();
      tempBellPos.copy(player.position).add(new THREE.Vector3(0, 1.3, 0));
      streetLife.scarePigeonsNear(player.position, 14);
      particles.emitBurst(tempBellPos, 0xfbbf24, 6, 3.0);
    }
  },
});

// Keyboard events
function onKeyDown(e: KeyboardEvent): void {
  sound.unlock();
  const code = e.code;

  if (
    code === 'Space' ||
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'ArrowLeft' ||
    code === 'ArrowRight'
  ) {
    e.preventDefault();
  }

  keys.add(code);

  if (e.repeat) return;

  const state = quest.getState();

  if (code === 'Space' && (state === 'RUSH' || state === 'FREEROAM')) {
    jumpQueued = true;
  } else if (code === 'KeyT') {
    cycleLighting();
  } else if (code === 'KeyG') {
    toggleGlassesAction();
  } else if (code === 'KeyH' && (state === 'RUSH' || state === 'FREEROAM')) {
    hud.toggleHelp();
  } else if (code === 'KeyM') {
    toggleMuteAction();
  } else if (code === 'KeyB' && (state === 'RUSH' || state === 'FREEROAM')) {
    toggleBikeAction();
  } else if (code === 'KeyF' && (state === 'RUSH' || state === 'FREEROAM')) {
    player.ringBell();
    tempBellPos.copy(player.position).add(new THREE.Vector3(0, 1.3, 0));
    streetLife.scarePigeonsNear(player.position, 14);
    particles.emitBurst(tempBellPos, 0xfbbf24, 6, 3.0);
  } else if (code === 'KeyC' && (state === 'RUSH' || state === 'FREEROAM')) {
    cameraController.recenter(player.yaw);
  } else if (code === 'KeyR' && state !== 'TITLE') {
    restartCurrentMode();
  } else if (code === 'KeyE' && (state === 'RUSH' || state === 'FREEROAM')) {
    if (activeInteractable && activeInteractable.active) {
      activeInteractable.onInteract();
    }
  } else if (code === 'KeyP' && (state === 'RUSH' || state === 'FREEROAM')) {
    handleReunionAction('photo-mode');
  } else if (code === 'Digit1' && (state === 'RUSH' || state === 'FREEROAM')) {
    if (isPlayerInTheaterplatz()) {
      handleReunionAction('cycle-formation');
    } else {
      handleSquadAction('joke');
    }
  } else if (code === 'Digit2' && (state === 'RUSH' || state === 'FREEROAM')) {
    if (isPlayerInTheaterplatz()) {
      handleReunionAction('wave');
    } else {
      handleSquadAction('feuer');
    }
  } else if (code === 'Digit3' && (state === 'RUSH' || state === 'FREEROAM')) {
    if (isPlayerInTheaterplatz()) {
      handleReunionAction('banter');
    } else {
      handleSquadAction('cheers');
    }
  } else if (code === 'Digit4' && (state === 'RUSH' || state === 'FREEROAM')) {
    handleSquadAction('beckon');
  }
}

function onKeyUp(e: KeyboardEvent): void {
  keys.delete(e.code);
}

function onResize(): void {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

window.addEventListener('keydown', onKeyDown, { passive: false });
window.addEventListener('keyup', onKeyUp);
window.addEventListener('resize', onResize);

// Also unlock audio on first pointer interaction
renderer.domElement.addEventListener('pointerdown', () => sound.unlock(), { passive: true });

// Compute best contextual [E] interactable
function computeActiveInteractable(): Interactable | null {
  const state = quest.getState();
  if (state !== 'RUSH' && state !== 'FREEROAM') return null;

  // 0a. If posing in Group Selfie Mode, let [E] / tap button snap the PNG immediately!
  if (player.selfieMode) {
    return {
      id: 'selfie-snap',
      label: 'Snap Group Selfie PNG! (Move to Exit)',
      position: player.position,
      radius: 99,
      active: true,
      onInteract: snapPngPhoto,
    };
  }

  // 0b. If currently sitting on a bench or in the campus squad circle
  if (player.sitting) {
    return {
      id: sittingInCircle ? 'squad-stand' : 'bench-stand',
      label: sittingInCircle ? 'Stand Up from Squad Circle' : 'Stand Up from Bench',
      position: player.position,
      radius: 99,
      active: true,
      onInteract: () => {
        player.setSitting(false, benchStandPos);
        sittingInCircle = false;
      },
    };
  }

  // 1. Tram boarding / exiting takes priority
  const tramInt = streetLife.getTramInteractable(player.position, player.ridingTram);
  if (tramInt && tramInt.active) {
    return {
      ...tramInt,
      onInteract: () => {
        if (!player.ridingTram) {
          sound.playTramChime(1.0);
          streetLife.getTramPassengerPos(tempPassengerPos);
          player.setRidingTram(true, tempPassengerPos);
          cameraController.setMode('TRAM');
          if (state === 'RUSH' && !lastTramDone) {
            handleCompleteTram();
          } else {
            hud.showToast('CVAG Tram C11', 'Riding toward TU Chemnitz! Press [E] to exit.', 2.6);
          }
        } else {
          sound.playTramChime(1.0);
          streetLife.getTramDisembarkPos(tempDisembarkPos);
          player.setRidingTram(false, tempDisembarkPos);
          cameraController.setMode('PLAY');
          hud.showToast('Exited Tram', 'Continue to the Hörsaalgebäude!', 2.0);
        }
      },
    };
  }

  // 2. Kiosk interaction (Rush checkpoint vs chill repeatable Free-Roam Döner & Espresso)
  if (state === 'RUSH' && !lastKioskDone) {
    const dx = player.position.x - world.kioskPos.x;
    const dz = player.position.z - world.kioskPos.z;
    if (dx * dx + dz * dz <= 5.2 * 5.2) {
      return {
        id: 'kiosk',
        label: 'Grab Coffee & Döner (+15s Boost)',
        position: world.kioskPos,
        radius: 5.2,
        active: true,
        onInteract: handleCompleteKiosk,
      };
    }
  }

  // 3. Campus Lecture Hall (Rush finish vs Free-Roam notice board)
  if (state === 'RUSH' && !lastCampusDone) {
    const dx = player.position.x - world.campusGoalPos.x;
    const dz = player.position.z - world.campusGoalPos.z;
    if (dx * dx + dz * dz <= 6.2 * 6.2) {
      return {
        id: 'campus-goal',
        label: 'Enter Hörsaalgebäude (Finish Lecture Rush)',
        position: world.campusGoalPos,
        radius: 6.2,
        active: true,
        onInteract: handleCompleteCampus,
      };
    }
  }

  // 4. Crosswalk Ampel button
  const crossInt = streetLife.getCrosswalkInteractable(player.position);
  if (crossInt && crossInt.active) {
    return {
      ...crossInt,
      onInteract: () => {
        crossInt.onInteract();
        hud.showToast('Ampel', 'Pedestrian green requested!', 1.8);
      },
    };
  }

  // 5. Gather nearby optional activities and pick the closest one
  const candidates: Array<{ item: Interactable; distSq: number }> = [];
  const consider = (item: Interactable | null) => {
    if (!item || !item.active) return;
    const dx = player.position.x - item.position.x;
    const dz = player.position.z - item.position.z;
    const distSq = dx * dx + dz * dz;
    if (distSq <= item.radius * item.radius) {
      candidates.push({ item, distSq });
    }
  };

  // Home mailbox
  consider({
    id: 'home-mailbox',
    label: 'Check Home Mailbox',
    position: MAILBOX_POS,
    radius: 3.8,
    active: true,
    onInteract: () => {
      const note = HOME_MAIL_NOTES[mailIndex % HOME_MAIL_NOTES.length];
      mailIndex += 1;
      sound.playPickup();
      particles.emitBurst(MAILBOX_POS.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xfacc15, 10, 4.0);
      hud.showToast(note.title, note.msg, 3.4);
    },
  });

  // Free-Roam repeatable Kiosk treats
  if (state === 'FREEROAM') {
    consider({
      id: 'kiosk-freeroam',
      label: 'Order Döner & Espresso',
      position: world.kioskPos,
      radius: 5.2,
      active: true,
      onInteract: () => {
        const snack = KIOSK_SNACKS[kioskSnackIndex % KIOSK_SNACKS.length];
        kioskSnackIndex += 1;
        sound.playPickup();
        quest.addBonusTime(0, 4);
        particles.emitBurst(world.kioskPos.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xf59e0b, 14, 5.2);
        hud.showToast(snack.title, snack.msg, 3.2);
      },
    });

    consider({
      id: 'hall-board',
      label: 'Check Lecture Hall Board',
      position: world.campusGoalPos,
      radius: 6.2,
      active: true,
      onInteract: () => {
        const note = HALL_BOARD_NOTES[hallBoardIndex % HALL_BOARD_NOTES.length];
        hallBoardIndex += 1;
        sound.playPickup();
        hud.showToast('Hörsaalgebäude • TU Chemnitz', note, 3.6);
      },
    });
  }

  // ALDI shop door
  consider({
    id: 'aldi-door',
    label:
      state === 'RUSH'
        ? aldiBrezelClaimed
          ? 'Browse ALDI Angebote'
          : 'Grab ALDI Brezel (+5s & Pep)'
        : 'Grab ALDI Brezel & Snacks',
    position: ALDI_DOOR_POS,
    radius: 5.0,
    active: true,
    onInteract: () => {
      sound.playPickup();
      if (state === 'RUSH' && !aldiBrezelClaimed) {
        aldiBrezelClaimed = true;
        quest.addBonusTime(5, 4);
        particles.emitBurst(ALDI_DOOR_POS.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x40c4ff, 16, 5.2);
        hud.showToast('ALDI Chemnitz Kappel', 'Warm Brezel acquired! +5s & speed pep!', 3.2);
      } else {
        const tip = ALDI_ANGBEOTE[aldiTipIndex % ALDI_ANGBEOTE.length];
        aldiTipIndex += 1;
        quest.addBonusTime(0, 4);
        particles.emitBurst(ALDI_DOOR_POS.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x40c4ff, 12, 4.6);
        hud.showToast('ALDI Chemnitz Kappel', tip, 3.2);
      }
    },
  });

  // CVAG C11 Tram Timetable
  consider({
    id: 'tram-timetable',
    label: 'Check CVAG C11 Timetable',
    position: TRAM_TIMETABLE_POS,
    radius: 3.8,
    active: true,
    onInteract: () => {
      const note = TRAM_TIMETABLE_NOTES[tramTimeIndex % TRAM_TIMETABLE_NOTES.length];
      tramTimeIndex += 1;
      sound.playPickup();
      hud.showToast('CVAG • Haltestelle Zentrum', note, 3.4);
    },
  });

  // Karl-Marx-Monument Selfie
  consider({
    id: 'nischel-selfie',
    label:
      state === 'RUSH' && !nischelSelfieClaimed
        ? 'Take Selfie at Karl-Marx-Monument (+5s)'
        : 'Take Selfie at Karl-Marx-Monument',
    position: NISCHEL_SELFIE_POS,
    radius: 5.5,
    active: true,
    onInteract: () => {
      sound.playCameraShutter();
      hud.triggerCameraFlash();
      particles.emitBurst(NISCHEL_SELFIE_POS.clone().add(new THREE.Vector3(-1.2, 2.0, 0)), 0xfef08a, 14, 5.5);
      if (state === 'RUSH' && !nischelSelfieClaimed) {
        nischelSelfieClaimed = true;
        quest.addBonusTime(5, 0);
        hud.showToast('Klick! Der Nischel', 'Iconic Chemnitz selfie saved! +5s bonus!', 3.4);
      } else {
        hud.showToast('Klick! Der Nischel', 'Great shot with the 40-ton bronze legend!', 2.8);
      }
    },
  });

  // Roter Turm Plaque
  consider({
    id: 'roter-turm-plaque',
    label: 'Read Roter Turm Plaque',
    position: ROTER_TURM_PLAQUE_POS,
    radius: 4.5,
    active: true,
    onInteract: () => {
      sound.playPickup();
      hud.showToast('Roter Turm (est. 1140)', 'Chemnitz’s oldest landmark — red porphyry tower & green slate spire.', 3.8);
    },
  });

  // Mensa Meal
  consider({
    id: 'mensa-menu',
    label: 'Grab Mensa Meal',
    position: MENSA_MENU_POS,
    radius: 5.5,
    active: true,
    onInteract: () => {
      const menu = MENSA_MENUS[mensaMenuIndex % MENSA_MENUS.length];
      mensaMenuIndex += 1;
      sound.playPickup();
      quest.addBonusTime(0, 4);
      particles.emitBurst(MENSA_MENU_POS.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xfbbf24, 12, 4.6);
      hud.showToast('Mensa • TU Chemnitz', menu, 3.6);
    },
  });

  // TU Chemnitz Library Notice Board
  consider({
    id: 'bib-board',
    label: 'Check Library Notice Board',
    position: BIB_BOARD_POS,
    radius: 4.8,
    active: true,
    onInteract: () => {
      const note = BIB_NOTES[bibNoteIndex % BIB_NOTES.length];
      bibNoteIndex += 1;
      sound.playPickup();
      hud.showToast('Universitätsbibliothek', note, 3.4);
    },
  });

  // Theaterplatz Fountain Coin Toss
  consider({
    id: 'fountain-toss',
    label: 'Toss Coin in Fountain',
    position: FOUNTAIN_TOSS_POS,
    radius: 4.2,
    active: true,
    onInteract: () => {
      const wish = FOUNTAIN_WISHES[wishIndex % FOUNTAIN_WISHES.length];
      wishIndex += 1;
      sound.playCheersClink();
      particles.emitBurst(FOUNTAIN_TOSS_POS.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x38bdf8, 16, 4.8);
      particles.emitBurst(FOUNTAIN_TOSS_POS.clone().add(new THREE.Vector3(0, 1.6, 0)), 0xfef08a, 10, 3.6);
      hud.showToast('Theaterplatz Fountain', wish, 3.6);
    },
  });

  // Campus Directory Guide Board
  consider({
    id: 'campus-guide',
    label: 'Read Campus Guide',
    position: CAMPUS_GUIDE_POS,
    radius: 4.2,
    active: true,
    onInteract: () => {
      const tip = CAMPUS_GUIDE_TIPS[guideIndex % CAMPUS_GUIDE_TIPS.length];
      guideIndex += 1;
      sound.playPickup();
      hud.showToast('TU Chemnitz • Campus Guide', tip, 3.6);
    },
  });

  // German Litfaßsäule Campus Posters
  consider({
    id: 'campus-posters',
    label: 'Read Campus Posters',
    position: LITFASS_POS,
    radius: 3.8,
    active: true,
    onInteract: () => {
      const poster = CAMPUS_POSTERS[posterIndex % CAMPUS_POSTERS.length];
      posterIndex += 1;
      sound.playPickup();
      hud.showToast('Litfaßsäule • Campus News', poster, 3.6);
    },
  });

  // Campus Outdoor Ping-Pong Table
  consider({
    id: 'campus-pingpong',
    label: 'Play Quick Ping-Pong Rally',
    position: PING_PONG_POS,
    radius: 3.6,
    active: true,
    onInteract: () => {
      const msg = PING_PONG_RALLIES[pongIndex % PING_PONG_RALLIES.length];
      pongIndex += 1;
      sound.playCheersClink();
      particles.emitBurst(PING_PONG_POS.clone().add(new THREE.Vector3(0, 1.25, 0)), 0xfef08a, 12, 4.2);
      hud.showToast('Tischtennis • TU Chemnitz', msg, 3.4);
    },
  });

  // Park / courtyard / plaza benches
  for (const bench of BENCHES) {
    consider({
      id: bench.id,
      label: `Sit on ${bench.name}`,
      position: bench.pos,
      radius: 2.8,
      active: true,
      onInteract: () => {
        benchStandPos.copy(bench.pos).add(bench.standOffset);
        const seatPos = bench.pos.clone().add(bench.seatOffset);
        player.setSitting(true, seatPos, bench.seatYaw);
        hud.showToast(bench.name, 'Taking a breather! Press [E] or move to stand up.', 2.4);
      },
    });
  }

  // Campus Squad Hangout Circle (Foyez, Jami, Mehedi, Sunny, Masud)
  const squadInt = squad.getInteractable(player.position, sittingInCircle);
  if (squadInt && squadInt.active) {
    if (squadInt.id === 'squad-sit') {
      consider({
        ...squadInt,
        onInteract: () => {
          benchStandPos.copy(hangout.siamSeat.standPos);
          player.setSitting(true, hangout.siamSeat.pos, hangout.siamSeat.charYaw);
          sittingInCircle = true;
          cameraController.setAngles(-1.57, 0.28, 9.6);
          sound.playCheersClink();
          hud.showToast(
            'Campus Squad • Feuer & Chill',
            'Seated with Foyez, Jami, Mehedi, Sunny & Masud! Use [1]-[4]!',
            4.0
          );
        },
      });
    } else {
      consider(squadInt);
    }
  }

  // Theaterplatz Spatial Hotspots: Opernhaus Selfie Spot & Dinner Table Call Crew
  if (!player.selfieMode) {
    consider({
      id: 'reunion-selfie-spot',
      label: 'Call Everyone for Group Selfie!',
      position: SELFIE_SPOT_POS,
      radius: 3.8,
      active: true,
      onInteract: () => applyReunionFormation('photo'),
    });
  }

  if (reunion.getFormation() !== 'cafe') {
    consider({
      id: 'reunion-table-call',
      label: 'Call Everyone to Dinner Table',
      position: DINNER_TABLE_HOTSPOT_POS,
      radius: 4.0,
      active: true,
      onInteract: () => applyReunionFormation('cafe'),
    });
  }

  // Theaterplatz Reunion friends chat / Long Dining Table sit
  const reunionInt = reunion.getInteractable(player.position);
  if (reunionInt && reunionInt.active) {
    if (reunionInt.id === 'reunion-table-sit') {
      consider({
        ...reunionInt,
        onInteract: () => {
          benchStandPos.set(-63.1, 0.16, -322.6);
          player.setSitting(true, theaterplatz.siamCafeSpot.pos, theaterplatz.siamCafeSpot.yaw);
          cameraController.setMode('PLAY');
          cameraController.setAngles(0.72, 0.3, 11.8);
          sound.playCheersClink();
          hud.showToast(
            'Theaterplatz Table',
            'Seated beside Rajeet! Drag to orbit or press [1]-[3] / [P]!',
            3.8
          );
        },
      });
    } else {
      consider(reunionInt);
    }
  }

  // Campus soccer ball power-kick
  consider(streetLife.getBallInteractable(player.position, player.yaw));

  // NPC chat
  consider(streetLife.getNpcInteractable(player.position));

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.distSq - b.distSq);
  return candidates[0].item;
}

// Main animation loop
let lastTime = performance.now();
let elapsed = 0;

function animate(now: number): void {
  requestAnimationFrame(animate);

  const rawDt = (now - lastTime) * 0.001;
  lastTime = now;
  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
  elapsed += dt;

  const state = quest.getState();

  // Gather movement input when actively playing
  const input: PlayerInput = { forward: 0, right: 0, sprint: false, jump: false };
  if ((state === 'RUSH' || state === 'FREEROAM') && !player.ridingTram) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) input.forward += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) input.forward -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) input.right += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) input.right -= 1;
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const mobileInput = mobileControls.getInput();
    if (mobileInput.forward !== 0 || mobileInput.right !== 0) {
      input.forward = THREE.MathUtils.clamp(input.forward + mobileInput.forward, -1, 1);
      input.right = THREE.MathUtils.clamp(input.right + mobileInput.right, -1, 1);
      input.sprint = input.sprint || mobileInput.sprint;
    }
    input.jump = jumpQueued;
    jumpQueued = false;

    if (
      player.sitting &&
      (input.forward !== 0 || input.right !== 0 || input.jump)
    ) {
      player.setSitting(false, benchStandPos);
      sittingInCircle = false;
    }
    if (
      player.selfieMode &&
      (input.forward !== 0 || input.right !== 0 || input.jump)
    ) {
      player.setSelfieMode(false);
      cameraController.setMode('PLAY');
    }
  } else {
    jumpQueued = false;
  }

  // Update quest timer & boost
  const prevState = state;
  quest.update(dt);
  if (prevState === 'RUSH' && quest.getState() === 'FINISHED' && !timeoutAnnounced) {
    timeoutAnnounced = true;
    hud.showToast('Time Up!', 'The lecture started — still gave it a great run!', 3.6);
  }

  // Build combined static + dynamic vehicle/tram colliders for this frame
  frameColliders.length = 0;
  frameColliders.push(...world.colliders, ...streetLife.getDynamicColliders(!player.ridingTram));

  // Update player or sync passenger to tram
  if (player.ridingTram) {
    streetLife.getTramPassengerPos(tempPassengerPos);
    player.position.copy(tempPassengerPos);
    player.yaw = 0;
    player.group.rotation.y = 0;
    player.velocity.set(0, 0, 0);

    // Friendly auto-disembark message & option when arriving at TU Chemnitz
    if (streetLife.isTramAtCampusStop()) {
      if (!wasRidingTramAtCampus) {
        wasRidingTramAtCampus = true;
        hud.showToast('Haltestelle TU Chemnitz!', 'Press [E] to step off and dash to the Hörsaal!', 3.4);
      }
    } else {
      wasRidingTramAtCampus = false;
    }
  } else {
    wasRidingTramAtCampus = false;
    player.update(
      dt,
      input,
      cameraController.getYaw(),
      frameColliders,
      getCombinedGroundHeight,
      quest.getBoostMultiplier(),
      elapsed
    );
  }

  // Update world animations, street life, hangout grove, campus squad & Theaterplatz reunion
  world.update(dt, elapsed);
  streetLife.update(
    dt,
    elapsed,
    player.position,
    player.velocity,
    frameColliders,
    getCombinedGroundHeight,
    (npcName, text) => {
      if (quest.getState() !== 'TITLE') {
        hud.showToast(npcName, text, 3.2);
      }
    }
  );
  hangout.update(dt, elapsed, lighting.isNight());
  squad.update(dt, elapsed, player.position, sittingInCircle, (speaker, text) => {
    if (quest.getState() !== 'TITLE') {
      hud.showToast(speaker, text, 3.4);
    }
  });
  const inTheaterplatz = isPlayerInTheaterplatz();
  theaterplatz.update(dt, elapsed, lighting.isNight());
  reunion.update(dt, elapsed, player.position, inTheaterplatz, (speaker, text) => {
    if (quest.getState() !== 'TITLE' && !photoMode) {
      hud.showToast(speaker, text, 3.6);
    }
  });

  const coffeeTotal = world.collectibles.filter((c) => !c.kind || c.kind === 'coffee').length;
  const foodTotal = world.collectibles.filter((c) => c.kind && c.kind !== 'coffee').length;
  const isRush = quest.getState() === 'RUSH';

  // Proximity collectibles & Rush-only checkpoints during active play
  if (quest.getState() === 'RUSH' || quest.getState() === 'FREEROAM') {
    // Collectible coffee cups & street food (Laugenbrezel, Döner, Hot Singara)
    for (const cup of world.collectibles) {
      if (cup.collected) continue;
      const dx = player.position.x - cup.position.x;
      const dz = player.position.z - cup.position.z;
      if (dx * dx + dz * dz <= 1.85 * 1.85) {
        cup.collected = true;
        cup.mesh.visible = false;
        sound.playPickup();
        tempCupBurstPos.copy(cup.position).add(new THREE.Vector3(0, 0.5, 0));
        const kind = cup.kind ?? 'coffee';
        particles.emitBurst(tempCupBurstPos, kind === 'coffee' ? 0xfbbf24 : 0xfb923c, 14, 5.2);
        if (kind === 'coffee') {
          quest.collectCoffee();
          const snap = quest.getSnapshot(
            player.position,
            cameraController.getYaw(),
            world.kioskPos,
            world.tramStopPos,
            world.campusGoalPos,
            coffeeTotal,
            foodTotal
          );
          hud.showToast('Coffee Cup!', `Collected ${snap.coffeeCollected}/${coffeeTotal}`, 1.8);
        } else {
          quest.collectFood();
          const snap = quest.getSnapshot(
            player.position,
            cameraController.getYaw(),
            world.kioskPos,
            world.tramStopPos,
            world.campusGoalPos,
            coffeeTotal,
            foodTotal
          );
          const flavor =
            kind === 'brezel'
              ? 'Warm pretzel crunch — cozy boost!'
              : kind === 'doner'
                ? 'Fresh Chemnitz Döner — instant energy!'
                : 'Crispy hot Singara — Bangladesh campus vibes!';
          hud.showToast(
            cup.label ?? 'Street Food!',
            `${flavor} (${snap.foodCollected}/${foodTotal})`,
            2.4
          );
        }
      }
    }

    // Auto-trigger Rush checkpoints strictly in Lecture Rush mode!
    if (isRush) {
      if (!lastKioskDone) {
        const dx = player.position.x - world.kioskPos.x;
        const dz = player.position.z - world.kioskPos.z;
        if (dx * dx + dz * dz <= 3.1 * 3.1) {
          handleCompleteKiosk();
        }
      }
      if (!lastTramDone) {
        const dx = player.position.x - world.tramStopPos.x;
        const dz = player.position.z - world.tramStopPos.z;
        if (dx * dx + dz * dz <= 3.8 * 3.8) {
          handleCompleteTram();
        }
      }
      if (!lastCampusDone && !player.ridingTram) {
        const dx = player.position.x - world.campusGoalPos.x;
        const dz = player.position.z - world.campusGoalPos.z;
        if (dx * dx + dz * dz <= 4.4 * 4.4) {
          handleCompleteCampus();
        }
      }
    }

    // Caffeine / street-food boost golden trail particles
    if (quest.getBoostMultiplier() > 1.01) {
      trailAccum += dt;
      if (trailAccum >= 0.055) {
        trailAccum = 0;
        particles.emitTrail(
          new THREE.Vector3(player.position.x, player.position.y + 0.55, player.position.z),
          0xfbbf24
        );
      }
    }
  }

  // Highlight Rush rings & goal portal strictly in Lecture Rush mode
  world.kioskRing.visible = isRush && !lastKioskDone;
  world.tramRing.visible = isRush && !lastTramDone;
  world.goalPortal.visible = isRush;

  // Update contextual interactable
  activeInteractable = computeActiveInteractable();

  // Camera & lighting track player smoothly
  tempFocusPos.copy(player.position);
  cameraController.update(dt, elapsed, tempFocusPos, player.yaw);
  lighting.update(dt, tempFocusPos);
  particles.update(dt);

  // Update HUD
  const snapshot = quest.getSnapshot(
    player.position,
    cameraController.getYaw(),
    world.kioskPos,
    world.tramStopPos,
    world.campusGoalPos,
    coffeeTotal,
    foodTotal
  );
  const distToHangout = Math.hypot(
    player.position.x - hangout.center.x,
    player.position.z - hangout.center.z
  );
  hud.update(snapshot, {
    timePreset: lighting.getPreset(),
    onBike: player.onBike,
    glassesOn: player.glassesOn,
    muted: sound.isMuted(),
    prompt: activeInteractable ? `[E] ${activeInteractable.label}` : null,
    inSquadCircle: sittingInCircle || distToHangout <= 7.2,
    inTheaterplatz,
    reunionFormation: reunion.getFormation(),
    photoMode,
    activeLocation: getActiveLocation(),
    squadStreetCount: squad.getStreetNames().length,
    reunionStreetCount: reunion.getStreetNames().length,
  });
  mobileControls.update({
    visible: (state === 'RUSH' || state === 'FREEROAM') && !photoMode,
    interactLabel: activeInteractable ? activeInteractable.label : null,
    onBike: player.onBike,
  });

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);

// Minimal QA helper for inspecting 3D signs and [E] interactions up close
const qaViews: Record<string, { x: number; z: number; yaw: number; cYaw: number; cPitch: number; cDist: number }> = {
  home: { x: -9.5, z: 4, yaw: 0, cYaw: 0.08, cPitch: 0.14, cDist: 9.2 },
  bench: { x: -11.4, z: 9.2, yaw: Math.PI / 2, cYaw: -1.15, cPitch: 0.22, cDist: 5.2 },
  mailbox: { x: -14.1, z: 1.1, yaw: Math.PI / 2, cYaw: 0.4, cPitch: 0.25, cDist: 7.2 },
  aldi: { x: 11.2, z: -42, yaw: -Math.PI / 2, cYaw: 1.57, cPitch: 0.18, cDist: 14.5 },
  'street-walk': { x: -4.0, z: -42, yaw: 0, cYaw: 0.2, cPitch: 0.22, cDist: 16.0 },
  pylon: { x: 9.1, z: -26, yaw: 0, cYaw: 0.22, cPitch: 0.15, cDist: 8.8 },
  kiosk: { x: 8.8, z: -105, yaw: -Math.PI / 2, cYaw: 1.57, cPitch: 0.2, cDist: 12.2 },
  tram: { x: -9.2, z: -168, yaw: 0, cYaw: -0.25, cPitch: 0.16, cDist: 7.8 },
  nischel: { x: -15.5, z: -205, yaw: Math.PI / 2, cYaw: -1.57, cPitch: 0.16, cDist: 12.5 },
  turm: { x: 15.2, z: -228, yaw: -Math.PI / 2, cYaw: 1.57, cPitch: 0.18, cDist: 10.5 },
  arch: { x: 0, z: -262, yaw: 0, cYaw: 0.0, cPitch: 0.16, cDist: 14.5 },
  mensa: { x: -13.0, z: -305, yaw: Math.PI / 2, cYaw: -1.57, cPitch: 0.18, cDist: 12.8 },
  bib: { x: 12.5, z: -305, yaw: -Math.PI / 2, cYaw: 1.57, cPitch: 0.2, cDist: 14.0 },
  hall: { x: 0, z: -332, yaw: 0, cYaw: 0.0, cPitch: 0.2, cDist: 19.5 },
  squad: { x: 12.8, z: -332, yaw: -Math.PI / 2, cYaw: -1.57, cPitch: 0.28, cDist: 10.6 },
  theaterplatz: { x: -63.1, z: -322.6, yaw: Math.PI, cYaw: 0.72, cPitch: 0.3, cDist: 11.8 },
  'reunion-mingle': { x: -62.0, z: -333.5, yaw: 0, cYaw: 0.15, cPitch: 0.24, cDist: 13.5 },
  'reunion-photo': { x: -64.9, z: -343.4, yaw: Math.PI - 0.14, cYaw: 0, cPitch: 0.06, cDist: 16.4 },
};

const qaApi = {
  startFreeRoam: () => resetWorldForPlay('FREEROAM'),
  teleport: (x: number, z: number, yaw = 0) => {
    if (player.ridingTram) player.setRidingTram(false);
    if (player.sitting) player.setSitting(false);
    player.position.set(x, getCombinedGroundHeight(x, z), z);
    player.yaw = yaw;
    player.group.rotation.y = yaw;
    player.velocity.set(0, 0, 0);
  },
  setCamera: (yaw: number, pitch: number, dist: number) => {
    cameraController.setMode('PLAY');
    cameraController.setAngles(yaw, pitch, dist);
  },
  getPrompt: () => (activeInteractable ? `[E] ${activeInteractable.label}` : null),
  interact: () => {
    if (activeInteractable && activeInteractable.active) {
      activeInteractable.onInteract();
    }
  },
};
(window as unknown as { __chemnitzQA?: unknown }).__chemnitzQA = qaApi;

const initialView = new URLSearchParams(window.location.search).get('view');
if (initialView && qaViews[initialView]) {
  const v = qaViews[initialView];
  qaApi.startFreeRoam();
  qaApi.teleport(v.x, v.z, v.yaw);
  qaApi.setCamera(v.cYaw, v.cPitch, v.cDist);
  if (initialView === 'squad') {
    squad.recallAll();
  }
  if (initialView === 'theaterplatz' || initialView === 'reunion-mingle' || initialView === 'reunion-photo') {
    reunion.recallAll();
  }
  if (initialView === 'reunion-photo') {
    reunion.setFormation('photo');
    // Pre-warm friends cleanly from the long dining table onto the Opernhaus steps
    for (let i = 0; i < 240; i++) {
      reunion.update(0.05, i * 0.05, player.position, true, () => {});
    }
    const sp = theaterplatz.siamPhotoSpot;
    player.setSelfieMode(true, sp.pos, sp.yaw);
    cameraController.setSelfieCamera(
      new THREE.Vector3(-65.0, 2.22, -340.6),
      new THREE.Vector3(-61.9, 1.48, -347.8)
    );
  } else if (initialView === 'reunion-mingle') {
    reunion.setFormation('roam');
    for (let i = 0; i < 90; i++) {
      reunion.update(0.05, i * 0.05, player.position, true, () => {});
    }
  }
} else {
  resetWorldForPlay('FREEROAM');
  cameraController.setAngles(0.08, 0.28, 11.2);
}
