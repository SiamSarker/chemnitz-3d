import type * as THREE from 'three';

export type GameState = 'TITLE' | 'RUSH' | 'FINISHED' | 'FREEROAM';
export type TimePreset = 'golden' | 'day' | 'night';
export type SquadAction = 'joke' | 'feuer' | 'cheers' | 'beckon';
export type ReunionFormation = 'roam' | 'cafe' | 'photo';
export type ReunionAction =
  | 'cycle-formation'
  | 'mode-roam'
  | 'mode-cafe'
  | 'mode-photo'
  | 'wave'
  | 'banter'
  | 'photo-mode'
  | 'recall';
export type QuickTravelTarget = 'home' | 'campus-circle' | 'theaterplatz';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY?: number;
}

export interface NightGlowRef {
  material: THREE.MeshStandardMaterial;
  nightEmissive: number;
  dayEmissive?: number;
}

export type CollectibleKind = 'coffee' | 'brezel' | 'doner' | 'singara';

export interface CollectibleCup {
  id: string;
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  collected: boolean;
  baseY: number;
  kind?: CollectibleKind;
  label?: string;
}

export interface Interactable {
  id: string;
  label: string;
  position: THREE.Vector3;
  radius: number;
  active: boolean;
  onInteract: () => void;
}

export interface WorldData {
  group: THREE.Group;
  colliders: AABB[];
  nightGlows: NightGlowRef[];
  collectibles: CollectibleCup[];
  kioskPos: THREE.Vector3;
  tramStopPos: THREE.Vector3;
  campusGoalPos: THREE.Vector3;
  kioskRing: THREE.Object3D;
  tramRing: THREE.Object3D;
  goalPortal: THREE.Object3D;
  getGroundHeight: (x: number, z: number) => number;
  update: (dt: number, elapsed: number) => void;
  resetCollectibles: () => void;
}

export interface PlayerInput {
  forward: number;
  right: number;
  sprint: boolean;
  jump: boolean;
}

export interface CheckpointTarget {
  name: string;
  position: THREE.Vector3;
}

export interface QuestSnapshot {
  state: GameState;
  timeRemaining: number;
  elapsedRushTime: number;
  checkpoints: { kiosk: boolean; tram: boolean; campus: boolean };
  coffeeCollected: number;
  coffeeTotal: number;
  foodCollected: number;
  foodTotal: number;
  boostRemaining: number;
  boostDuration: number;
  nextTarget: CheckpointTarget;
  distanceToNext: number;
  compassAngleRad: number;
  progressRatio: number;
  grade: string;
  gradeLabel: string;
}

export interface SoundAPI {
  unlock(): void;
  playFootstep(sprinting: boolean): void;
  playJump(): void;
  playBikeToggle(mounting: boolean): void;
  playBikeBell(): void;
  playTramChime(volumeScale?: number): void;
  playPickup(): void;
  playCheckpoint(): void;
  playCrosswalkClick(): void;
  playPigeonFlutter(): void;
  playCameraShutter(): void;
  playKick(): void;
  playCampfireFlare(): void;
  playCheersClink(): void;
  playLaughChime(): void;
  playVictory(): void;
  toggleMute(): boolean;
  isMuted(): boolean;
}

export interface ParticleAPI {
  emitBurst(pos: THREE.Vector3, color: number, count?: number, speed?: number): void;
  emitTrail(pos: THREE.Vector3, color: number): void;
  emitConfetti(pos: THREE.Vector3): void;
  update(dt: number): void;
}

export interface StreetLifeAPI {
  group: THREE.Group;
  nightGlows: NightGlowRef[];
  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerVel: THREE.Vector3,
    colliders: AABB[],
    getGroundHeight: (x: number, z: number) => number,
    onNpcSpeak: (name: string, text: string) => void
  ): void;
  getDynamicColliders(includeTram: boolean): AABB[];
  scarePigeonsNear(pos: THREE.Vector3, radius: number): void;
  getTramInteractable(playerPos: THREE.Vector3, ridingTram: boolean): Interactable | null;
  getCrosswalkInteractable(playerPos: THREE.Vector3): Interactable | null;
  getNpcInteractable(playerPos: THREE.Vector3): Interactable | null;
  getBallInteractable(playerPos: THREE.Vector3, playerYaw: number): Interactable | null;
  getTramPassengerPos(out: THREE.Vector3): THREE.Vector3;
  getTramDisembarkPos(out: THREE.Vector3): THREE.Vector3;
  isTramAtCampusStop(): boolean;
  reset(): void;
}

export interface HUDCallbacks {
  onStartRush(): void;
  onStartFreeRoam(): void;
  onRestart(): void;
  onCycleTime(): void;
  onToggleBike(): void;
  onToggleGlasses(): void;
  onToggleMute(): void;
  onSquadAction(action: SquadAction): void;
  onQuickTravel(target: QuickTravelTarget): void;
  onReunionAction(action: ReunionAction): void;
  onSnapPhoto(): void;
  onTogglePhotoMode(): void;
  onInteract?: () => void;
}

export interface FriendAnchor {
  pos: THREE.Vector3;
  yaw: number;
  seated?: boolean;
  activity?: 'teach' | 'tech' | 'music' | 'camera' | 'coffee' | 'chat' | 'couple';
}

export interface TheaterplatzData {
  group: THREE.Group;
  center: THREE.Vector3;
  photoCameraPos: { yaw: number; pitch: number; dist: number };
  siamPhotoSpot: FriendAnchor;
  siamCafeSpot: FriendAnchor;
  friendSpots: Record<ReunionFormation, FriendAnchor[]>;
  colliders: AABB[];
  nightGlows: NightGlowRef[];
  getGroundHeight(x: number, z: number): number | null;
  update(dt: number, elapsed: number, isNight: boolean): void;
}

export interface ReunionAPI {
  group: THREE.Group;
  getFormation(): ReunionFormation;
  cycleFormation(onSpeak: (name: string, text: string) => void): ReunionFormation;
  setFormation(f: ReunionFormation, onSpeak?: (name: string, text: string) => void): void;
  triggerAction(action: 'wave' | 'banter', onSpeak: (name: string, text: string) => void): void;
  recallAll(onSpeak?: (name: string, text: string) => void): void;
  getStreetNames(): string[];
  getInteractable(playerPos: THREE.Vector3): Interactable | null;
  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    inPlaza: boolean,
    onSpeak: (name: string, text: string) => void
  ): void;
  reset(): void;
}

export interface SquadSeat {
  index: number;
  pos: THREE.Vector3;
  benchRotY: number;
  charYaw: number;
  standPos: THREE.Vector3;
}

export interface HangoutData {
  group: THREE.Group;
  center: THREE.Vector3;
  seats: SquadSeat[];
  siamSeat: SquadSeat;
  colliders: AABB[];
  nightGlows: NightGlowRef[];
  stokeFeuer(): void;
  update(dt: number, elapsed: number, isNight: boolean): void;
}

export interface SquadAPI {
  group: THREE.Group;
  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerInCircle: boolean,
    onSpeak: (name: string, text: string) => void
  ): void;
  getInteractable(playerPos: THREE.Vector3, sittingInCircle: boolean): Interactable | null;
  triggerAction(action: SquadAction, onSpeak: (name: string, text: string) => void): void;
  recallAll(onSpeak?: (name: string, text: string) => void): void;
  getStreetNames(): string[];
  reset(): void;
}
