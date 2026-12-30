import './style.css';
import * as THREE from 'three';
import type { Interactable, PlayerInput } from './types';
import { SoundManager } from './audio/SoundManager';
import { LightingSystem } from './systems/LightingSystem';
import { ParticleSystem } from './systems/ParticleSystem';
import { buildChemnitzWorld } from './world/ChemnitzWorld';
import { createStreetLife } from './world/StreetLife';
import { Player } from './entities/Player';
import { CameraController } from './systems/CameraController';
import { QuestSystem } from './systems/QuestSystem';
import { HUD } from './ui/HUD';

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

const player = new Player(scene, sound);
const cameraController = new CameraController(camera, renderer.domElement);
const quest = new QuestSystem();

// Register all night-glow materials (world, street life, bike headlamp)
lighting.addNightGlows(world.nightGlows);
lighting.addNightGlows(streetLife.nightGlows);
lighting.addNightGlows(player.nightGlows);
player.setNightMode(lighting.isNight());

// Ensure player starts cleanly on ground height
player.position.y = world.getGroundHeight(player.position.x, player.position.z);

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

let lastKioskDone = false;
let lastTramDone = false;
let lastCampusDone = false;
let wasRidingTramAtCampus = false;
let timeoutAnnounced = false;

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
  cameraController.setMode('PLAY');
  cameraController.recenter(0);

  lastKioskDone = false;
  lastTramDone = false;
  lastCampusDone = false;
  wasRidingTramAtCampus = false;
  timeoutAnnounced = false;
  jumpQueued = false;

  if (mode === 'RUSH') {
    quest.startRush();
    hud.showToast('Lecture Rush!', 'Leave Dr.-Salvador-Allende-Str. 4 — reach TU Chemnitz!', 3.4);
  } else {
    quest.startFreeRoam();
    hud.showToast('Free-Roam Mode', 'Explore Chemnitz at your own pace!', 3.0);
  }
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

const hud = new HUD(hudEl, {
  onStartRush: () => resetWorldForPlay('RUSH'),
  onStartFreeRoam: () => resetWorldForPlay('FREEROAM'),
  onRestart: () => resetWorldForPlay('RUSH'),
  onCycleTime: cycleLighting,
  onToggleBike: toggleBikeAction,
  onToggleGlasses: toggleGlassesAction,
  onToggleMute: toggleMuteAction,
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
    resetWorldForPlay('RUSH');
  } else if (code === 'KeyE' && (state === 'RUSH' || state === 'FREEROAM')) {
    if (activeInteractable && activeInteractable.active) {
      activeInteractable.onInteract();
    }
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

  // 1. Tram boarding / exiting takes priority
  const tramInt = streetLife.getTramInteractable(player.position, player.ridingTram);
  if (tramInt && tramInt.active) {
    return {
      ...tramInt,
      onInteract: () => {
        if (!player.ridingTram) {
          sound.playTramChime();
          streetLife.getTramPassengerPos(tempPassengerPos);
          player.setRidingTram(true, tempPassengerPos);
          cameraController.setMode('TRAM');
          if (!lastTramDone) {
            handleCompleteTram();
          } else {
            hud.showToast('CVAG Tram C11', 'Riding toward TU Chemnitz! Press [E] to exit.', 2.6);
          }
        } else {
          sound.playTramChime();
          streetLife.getTramDisembarkPos(tempDisembarkPos);
          player.setRidingTram(false, tempDisembarkPos);
          cameraController.setMode('PLAY');
          hud.showToast('Exited Tram', 'Continue to the Hörsaalgebäude!', 2.0);
        }
      },
    };
  }

  // 2. Kiosk Checkpoint if nearby and not yet completed
  if (!lastKioskDone) {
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

  // 3. Crosswalk Ampel button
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

  // 4. Campus Goal if close
  if (!lastCampusDone) {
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

  return null;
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
    input.jump = jumpQueued;
    jumpQueued = false;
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
      world.colliders,
      world.getGroundHeight,
      quest.getBoostMultiplier(),
      elapsed
    );
  }

  // Update world animations & street life
  world.update(dt, elapsed);
  streetLife.update(dt, elapsed, player.position, player.velocity, (npcName, text) => {
    if (quest.getState() !== 'TITLE') {
      hud.showToast(npcName, text, 3.2);
    }
  });

  // Proximity checkpoint & collectible checks during active play
  if (quest.getState() === 'RUSH' || quest.getState() === 'FREEROAM') {
    // Collectible coffee cups
    for (const cup of world.collectibles) {
      if (cup.collected) continue;
      const dx = player.position.x - cup.position.x;
      const dz = player.position.z - cup.position.z;
      if (dx * dx + dz * dz <= 1.85 * 1.85) {
        cup.collected = true;
        cup.mesh.visible = false;
        quest.collectCoffee();
        sound.playPickup();
        tempCupBurstPos.copy(cup.position).add(new THREE.Vector3(0, 0.5, 0));
        particles.emitBurst(tempCupBurstPos, 0xfbbf24, 14, 5.2);
        hud.showToast('Coffee Cup!', `Collected ${quest.getSnapshot(player.position, cameraController.getYaw(), world.kioskPos, world.tramStopPos, world.campusGoalPos, world.collectibles.length).coffeeCollected}/${world.collectibles.length}`, 1.8);
      }
    }

    // Auto-trigger checkpoints on close pass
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

    // Caffeine boost golden trail particles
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

  // Highlight active world rings nicely
  world.kioskRing.visible = !lastKioskDone;
  world.tramRing.visible = !lastTramDone;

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
    world.collectibles.length
  );
  hud.update(snapshot, {
    timePreset: lighting.getPreset(),
    onBike: player.onBike,
    glassesOn: player.glassesOn,
    muted: sound.isMuted(),
    prompt: activeInteractable ? `[E] ${activeInteractable.label}` : null,
  });

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
