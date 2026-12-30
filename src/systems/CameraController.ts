import * as THREE from 'three';

export type CameraMode = 'TITLE' | 'PLAY' | 'TRAM' | 'SELFIE';

const PLAY_DEFAULT_DISTANCE = 11.5;
const TRAM_DEFAULT_DISTANCE = 15.5;
const DEFAULT_PITCH = 0.4;
const TRAM_DEFAULT_PITCH = 0.34;

const MIN_DISTANCE = 6.5;
const MAX_DISTANCE = 22;
const MIN_PITCH = 0.12;
const MAX_PITCH = 1.18;

const DRAG_YAW_SPEED = 0.0052;
const DRAG_PITCH_SPEED = 0.0044;
const WHEEL_ZOOM_SPEED = 0.012;

function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class CameraController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;

  private mode: CameraMode = 'TITLE';

  // Camera orbit coordinates (yaw = 0 puts camera at +Z looking toward -Z)
  private yaw = 0;
  private desiredYaw = 0;
  private pitch = DEFAULT_PITCH;
  private desiredPitch = DEFAULT_PITCH;
  private distance = PLAY_DEFAULT_DISTANCE;
  private desiredDistance = PLAY_DEFAULT_DISTANCE;

  private readonly activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private initialized = false;

  private readonly currentPos = new THREE.Vector3();
  private readonly currentLook = new THREE.Vector3();
  private readonly targetPos = new THREE.Vector3();
  private readonly targetLook = new THREE.Vector3();
  private readonly selfieCamPos = new THREE.Vector3();
  private readonly selfieLookAt = new THREE.Vector3();
  private selfieNudgeYaw = 0;
  private selfieNudgePitch = 0;
  private selfieZoom = 1;

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.domElement.style.touchAction = 'none';

    this.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.domElement.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  public setMode(mode: CameraMode): void {
    const prevMode = this.mode;
    if (prevMode === mode) {
      return;
    }
    this.mode = mode;
    if (mode === 'PLAY') {
      this.desiredDistance = THREE.MathUtils.clamp(PLAY_DEFAULT_DISTANCE, MIN_DISTANCE, MAX_DISTANCE);
      this.desiredPitch = DEFAULT_PITCH;
      if (prevMode === 'TITLE') {
        this.desiredYaw = 0;
      }
    } else if (mode === 'TRAM') {
      this.desiredDistance = TRAM_DEFAULT_DISTANCE;
      this.desiredPitch = TRAM_DEFAULT_PITCH;
    } else if (mode === 'SELFIE') {
      this.selfieNudgeYaw = 0;
      this.selfieNudgePitch = 0;
      this.selfieZoom = 1;
    }
  }

  public setSelfieCamera(camPos: THREE.Vector3, lookAt: THREE.Vector3): void {
    this.mode = 'SELFIE';
    this.selfieCamPos.copy(camPos);
    this.selfieLookAt.copy(lookAt);
    this.selfieNudgeYaw = 0;
    this.selfieNudgePitch = 0;
    this.selfieZoom = 1;
    this.currentPos.copy(camPos);
    this.currentLook.copy(lookAt);
    this.camera.position.copy(camPos);
    this.camera.lookAt(lookAt);
  }

  public recenter(targetYaw: number): void {
    this.desiredYaw = this.yaw + wrapAngle(targetYaw - this.yaw);
    if (this.mode === 'PLAY') {
      this.desiredPitch = DEFAULT_PITCH;
    }
  }

  public setAngles(yaw: number, pitch: number, distance: number): void {
    this.yaw = yaw;
    this.desiredYaw = yaw;
    this.pitch = THREE.MathUtils.clamp(pitch, MIN_PITCH, MAX_PITCH);
    this.desiredPitch = this.pitch;
    this.distance = THREE.MathUtils.clamp(distance, 3.2, MAX_DISTANCE);
    this.desiredDistance = this.distance;
  }

  /**
   * Returns current camera yaw in radians.
   * Right-handed convention: camera looks along (-sin(yaw), 0, -cos(yaw)),
   * so yaw = 0 faces down -Z away from the camera.
   */
  public getYaw(): number {
    return this.yaw;
  }

  public update(
    dt: number,
    elapsed: number,
    targetPos: THREE.Vector3,
    targetYaw: number
  ): void {
    const safeDt = Math.min(dt, 0.1);

    if (this.mode === 'TITLE') {
      // Gentle cinematic slow orbit framing Siam outside Dr.-Salvador-Allende-Str. 4
      // looking down the golden-hour Chemnitz street toward -Z.
      const orbitYaw = targetYaw - 0.18 + Math.sin(elapsed * 0.24) * 0.22;
      const orbitPitch = 0.25 + Math.sin(elapsed * 0.17) * 0.035;
      const orbitDist = 8.4 + Math.cos(elapsed * 0.2) * 0.45;

      this.targetPos.set(
        targetPos.x + Math.sin(orbitYaw) * Math.cos(orbitPitch) * orbitDist,
        targetPos.y + 1.15 + Math.sin(orbitPitch) * orbitDist,
        targetPos.z + Math.cos(orbitYaw) * Math.cos(orbitPitch) * orbitDist
      );
      this.targetLook.set(targetPos.x + 1.4, targetPos.y + 1.45, targetPos.z - 5.5);

      const alpha = this.initialized ? 1 - Math.exp(-3.2 * safeDt) : 1;
      this.currentPos.lerp(this.targetPos, alpha);
      this.currentLook.lerp(this.targetLook, alpha);
      this.yaw = orbitYaw;
      this.desiredYaw = orbitYaw;
    } else if (this.mode === 'SELFIE') {
      const offset = new THREE.Vector3().subVectors(this.selfieCamPos, this.selfieLookAt);
      offset.multiplyScalar(this.selfieZoom);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.selfieNudgeYaw);
      this.targetLook.copy(this.selfieLookAt);
      this.targetPos.copy(this.selfieLookAt).add(offset);
      this.targetPos.y = Math.max(1.2, this.targetPos.y + this.selfieNudgePitch * 2.2);
      const alpha = this.initialized ? 1 - Math.exp(-9.5 * safeDt) : 1;
      this.currentPos.lerp(this.targetPos, alpha);
      this.currentLook.lerp(this.targetLook, alpha);
      const viewDir = new THREE.Vector3().subVectors(this.currentLook, this.currentPos);
      this.yaw = Math.atan2(-viewDir.x, -viewDir.z);
    } else {
      const orbitAlpha = this.initialized ? 1 - Math.exp(-12 * safeDt) : 1;
      this.yaw += wrapAngle(this.desiredYaw - this.yaw) * orbitAlpha;
      this.pitch += (this.desiredPitch - this.pitch) * orbitAlpha;
      this.distance += (this.desiredDistance - this.distance) * orbitAlpha;

      const lookY = this.mode === 'TRAM' ? 2.1 : 1.45;
      this.targetLook.set(targetPos.x, targetPos.y + lookY, targetPos.z);

      const horizDist = Math.cos(this.pitch) * this.distance;
      const vertDist = Math.sin(this.pitch) * this.distance;

      // Camera sits behind target along (+sin(yaw), 0, +cos(yaw)) so forward is (-sin(yaw), 0, -cos(yaw)).
      this.targetPos.set(
        this.targetLook.x + Math.sin(this.yaw) * horizDist,
        Math.max(1.2, this.targetLook.y + vertDist),
        this.targetLook.z + Math.cos(this.yaw) * horizDist
      );

      const followRate = this.mode === 'TRAM' ? 5.5 : 8.8;
      const posAlpha = this.initialized ? 1 - Math.exp(-followRate * safeDt) : 1;
      const lookAlpha = this.initialized ? 1 - Math.exp(-11.5 * safeDt) : 1;
      this.currentPos.lerp(this.targetPos, posAlpha);
      this.currentLook.lerp(this.targetLook, lookAlpha);
    }

    this.initialized = true;
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  public dispose(): void {
    this.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.domElement.removeEventListener('wheel', this.handleWheel);
  }

  private getPinchDistance(): number | null {
    if (this.activePointers.size < 2) return null;
    const pts = Array.from(this.activePointers.values());
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (this.mode === 'TITLE') {
      return;
    }
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 2) {
      this.lastPinchDist = this.getPinchDistance();
    } else if (this.activePointers.size < 2) {
      this.lastPinchDist = null;
    }
    try {
      this.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.mode === 'TITLE') {
      return;
    }
    const prev = this.activePointers.get(e.pointerId);
    if (!prev) {
      return;
    }
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;

    // Two-finger pinch-to-zoom on touch devices
    if (this.activePointers.size >= 2) {
      const dist = this.getPinchDistance();
      if (dist !== null && this.lastPinchDist !== null) {
        const delta = this.lastPinchDist - dist;
        if (this.mode === 'SELFIE') {
          this.selfieZoom = THREE.MathUtils.clamp(this.selfieZoom + delta * 0.004, 0.72, 1.85);
        } else {
          this.desiredDistance = THREE.MathUtils.clamp(
            this.desiredDistance + delta * 0.045,
            MIN_DISTANCE,
            MAX_DISTANCE
          );
        }
      }
      this.lastPinchDist = dist;
      return;
    }

    // Single-finger drag orbit
    // Dragging right rotates view right (decreases CCW yaw around +Y)
    if (this.mode === 'SELFIE') {
      this.selfieNudgeYaw = THREE.MathUtils.clamp(this.selfieNudgeYaw - dx * 0.0028, -0.55, 0.55);
      this.selfieNudgePitch = THREE.MathUtils.clamp(this.selfieNudgePitch + dy * 0.0024, -0.45, 0.65);
      return;
    }
    this.desiredYaw -= dx * DRAG_YAW_SPEED;
    this.desiredPitch = THREE.MathUtils.clamp(
      this.desiredPitch + dy * DRAG_PITCH_SPEED,
      MIN_PITCH,
      MAX_PITCH
    );
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (!this.activePointers.has(e.pointerId)) {
      return;
    }
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = null;
    }
    try {
      this.domElement.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer was not captured
    }
  };

  private readonly handleWheel = (e: WheelEvent): void => {
    if (this.mode === 'TITLE') {
      return;
    }
    e.preventDefault();
    if (this.mode === 'SELFIE') {
      this.selfieZoom = THREE.MathUtils.clamp(this.selfieZoom + e.deltaY * 0.0012, 0.72, 1.85);
      return;
    }
    this.desiredDistance = THREE.MathUtils.clamp(
      this.desiredDistance + e.deltaY * WHEEL_ZOOM_SPEED,
      MIN_DISTANCE,
      MAX_DISTANCE
    );
  };
}
