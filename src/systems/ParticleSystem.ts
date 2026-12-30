import * as THREE from 'three';
import type { ParticleAPI } from '../types';

interface ParticleSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  life: number;
  gravity: number;
  baseScale: number;
  drag: number;
  active: boolean;
}

const POOL_SIZE = 220;
const CONFETTI_COLORS = [
  0x005f50, // TU Chemnitz teal
  0xf5b700, // golden amber
  0xef5350, // coral red
  0x42a5f5, // sky blue
  0xfff5e0, // warm cream
  0x4cd3a9, // mint
];

export class ParticleSystem implements ParticleAPI {
  private readonly group = new THREE.Group();
  private readonly pool: ParticleSlot[] = [];
  private cursor = 0;

  constructor(scene: THREE.Scene) {
    const boxGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const octaGeo = new THREE.OctahedronGeometry(0.13, 0);

    for (let i = 0; i < POOL_SIZE; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.35,
        roughness: 0.72,
        metalness: 0.05,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(i % 2 === 0 ? octaGeo : boxGeo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.group.add(mesh);

      this.pool.push({
        mesh,
        mat,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        age: 0,
        life: 1,
        gravity: 9.8,
        baseScale: 1,
        drag: 0.98,
        active: false,
      });
    }

    scene.add(this.group);
  }

  private acquire(): ParticleSlot {
    for (let i = 0; i < POOL_SIZE; i++) {
      const idx = (this.cursor + i) % POOL_SIZE;
      const slot = this.pool[idx];
      if (!slot.active) {
        this.cursor = (idx + 1) % POOL_SIZE;
        return slot;
      }
    }
    const fallback = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    return fallback;
  }

  public emitBurst(
    pos: THREE.Vector3,
    color: number,
    count = 14,
    speed = 5.2
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.acquire();
      slot.active = true;
      slot.age = 0;
      slot.life = 0.45 + Math.random() * 0.45;
      slot.gravity = 9.5;
      slot.drag = 0.94;
      slot.baseScale = 0.65 + Math.random() * 0.75;

      slot.mat.color.setHex(color);
      slot.mat.emissive.setHex(color);
      slot.mat.emissiveIntensity = 0.42;

      const angle = Math.random() * Math.PI * 2;
      const horiz = (0.35 + Math.random() * 0.75) * speed;
      const vert = (0.45 + Math.random() * 0.85) * speed;
      slot.vel.set(Math.cos(angle) * horiz, vert, Math.sin(angle) * horiz);

      slot.rotVel.set(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12
      );

      slot.mesh.position.copy(pos);
      slot.mesh.scale.setScalar(slot.baseScale);
      slot.mesh.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );
      slot.mesh.visible = true;
    }
  }

  public emitTrail(pos: THREE.Vector3, color: number): void {
    const slot = this.acquire();
    slot.active = true;
    slot.age = 0;
    slot.life = 0.34 + Math.random() * 0.22;
    slot.gravity = -1.2; // gently floats upward
    slot.drag = 0.92;
    slot.baseScale = 0.45 + Math.random() * 0.4;

    slot.mat.color.setHex(color);
    slot.mat.emissive.setHex(color);
    slot.mat.emissiveIntensity = 0.55;

    slot.vel.set(
      (Math.random() - 0.5) * 1.1,
      0.5 + Math.random() * 0.9,
      (Math.random() - 0.5) * 1.1
    );
    slot.rotVel.set(
      (Math.random() - 0.5) * 5,
      (Math.random() - 0.5) * 5,
      (Math.random() - 0.5) * 5
    );

    slot.mesh.position.set(
      pos.x + (Math.random() - 0.5) * 0.35,
      pos.y + Math.random() * 0.25,
      pos.z + (Math.random() - 0.5) * 0.35
    );
    slot.mesh.scale.setScalar(slot.baseScale);
    slot.mesh.visible = true;
  }

  public emitConfetti(pos: THREE.Vector3): void {
    const count = 48;
    for (let i = 0; i < count; i++) {
      const slot = this.acquire();
      slot.active = true;
      slot.age = 0;
      slot.life = 1.6 + Math.random() * 1.4;
      slot.gravity = 3.8 + Math.random() * 2.0;
      slot.drag = 0.955;
      slot.baseScale = 0.75 + Math.random() * 0.65;

      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      slot.mat.color.setHex(color);
      slot.mat.emissive.setHex(color);
      slot.mat.emissiveIntensity = 0.4;

      const angle = Math.random() * Math.PI * 2;
      const horiz = 1.5 + Math.random() * 6.2;
      const vert = 5.5 + Math.random() * 6.8;
      slot.vel.set(Math.cos(angle) * horiz, vert, Math.sin(angle) * horiz);

      slot.rotVel.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );

      slot.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 1.4,
        pos.y + 0.6 + Math.random() * 1.2,
        pos.z + (Math.random() - 0.5) * 1.4
      );
      slot.mesh.scale.set(
        slot.baseScale * 1.25,
        slot.baseScale * 0.32,
        slot.baseScale * 0.95
      );
      slot.mesh.visible = true;
    }
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    const dragPow = Math.pow(0.95, clampedDt * 60);

    for (let i = 0; i < POOL_SIZE; i++) {
      const slot = this.pool[i];
      if (!slot.active) continue;

      slot.age += clampedDt;
      if (slot.age >= slot.life) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }

      slot.vel.y -= slot.gravity * clampedDt;
      slot.vel.x *= dragPow;
      slot.vel.z *= dragPow;

      slot.mesh.position.x += slot.vel.x * clampedDt;
      slot.mesh.position.y += slot.vel.y * clampedDt;
      slot.mesh.position.z += slot.vel.z * clampedDt;

      // Keep particles above ground with a soft bounce
      if (slot.mesh.position.y < 0.12 && slot.vel.y < 0) {
        slot.mesh.position.y = 0.12;
        slot.vel.y *= -0.35;
        slot.vel.x *= 0.7;
        slot.vel.z *= 0.7;
      }

      slot.mesh.rotation.x += slot.rotVel.x * clampedDt;
      slot.mesh.rotation.y += slot.rotVel.y * clampedDt;
      slot.mesh.rotation.z += slot.rotVel.z * clampedDt;

      const t = slot.age / slot.life;
      const scaleFade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      const s = Math.max(0.01, slot.baseScale * scaleFade);
      slot.mesh.scale.setScalar(s);
    }
  }
}
