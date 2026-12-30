import * as THREE from 'three';
import type { NightGlowRef, TimePreset } from '../types';

interface PresetConfig {
  skyZenith: THREE.Color;
  skyHorizon: THREE.Color;
  skyGround: THREE.Color;
  sunColor: THREE.Color;
  sunDir: THREE.Vector3;
  sunIntensity: number;
  sunSize: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fillColor: THREE.Color;
  fillIntensity: number;
  fogColor: THREE.Color;
  fogNear: number;
  fogFar: number;
  nightFactor: number;
  starOpacity: number;
}

const PRESET_ORDER: TimePreset[] = ['golden', 'day', 'night'];
const TRANSITION_DURATION = 0.8;

const PRESETS: Record<TimePreset, PresetConfig> = {
  golden: {
    skyZenith: new THREE.Color('#5a6ea8'),
    skyHorizon: new THREE.Color('#ffb97c'),
    skyGround: new THREE.Color('#e0986d'),
    sunColor: new THREE.Color('#ffca88'),
    sunDir: new THREE.Vector3(0.58, 0.36, 0.73).normalize(),
    sunIntensity: 1.9,
    sunSize: 0.042,
    hemiSky: new THREE.Color('#ffd8b2'),
    hemiGround: new THREE.Color('#6c5b6e'),
    hemiIntensity: 0.96,
    fillColor: new THREE.Color('#96aedb'),
    fillIntensity: 0.4,
    fogColor: new THREE.Color('#ebb993'),
    fogNear: 120,
    fogFar: 410,
    nightFactor: 0.26,
    starOpacity: 0.14,
  },
  day: {
    skyZenith: new THREE.Color('#4789de'),
    skyHorizon: new THREE.Color('#cfe9ff'),
    skyGround: new THREE.Color('#d8e6f2'),
    sunColor: new THREE.Color('#fff6e5'),
    sunDir: new THREE.Vector3(0.46, 0.79, 0.41).normalize(),
    sunIntensity: 2.1,
    sunSize: 0.032,
    hemiSky: new THREE.Color('#d8eeff'),
    hemiGround: new THREE.Color('#7d7f71'),
    hemiIntensity: 1.08,
    fillColor: new THREE.Color('#b6d2f2'),
    fillIntensity: 0.42,
    fogColor: new THREE.Color('#cde4f7'),
    fogNear: 145,
    fogFar: 430,
    nightFactor: 0.0,
    starOpacity: 0.0,
  },
  night: {
    skyZenith: new THREE.Color('#0c1430'),
    skyHorizon: new THREE.Color('#22305e'),
    skyGround: new THREE.Color('#141c38'),
    sunColor: new THREE.Color('#b3ccff'),
    sunDir: new THREE.Vector3(-0.46, 0.71, 0.53).normalize(),
    sunIntensity: 0.92,
    sunSize: 0.026,
    hemiSky: new THREE.Color('#4f68a6'),
    hemiGround: new THREE.Color('#1f263d'),
    hemiIntensity: 0.6,
    fillColor: new THREE.Color('#385085'),
    fillIntensity: 0.28,
    fogColor: new THREE.Color('#1c264a'),
    fogNear: 105,
    fogFar: 370,
    nightFactor: 1.0,
    starOpacity: 1.0,
  },
};

function lerpPreset(
  a: PresetConfig,
  b: PresetConfig,
  t: number,
  out: PresetConfig
): void {
  out.skyZenith.lerpColors(a.skyZenith, b.skyZenith, t);
  out.skyHorizon.lerpColors(a.skyHorizon, b.skyHorizon, t);
  out.skyGround.lerpColors(a.skyGround, b.skyGround, t);
  out.sunColor.lerpColors(a.sunColor, b.sunColor, t);
  out.sunDir.copy(a.sunDir).lerp(b.sunDir, t).normalize();
  out.sunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);
  out.sunSize = THREE.MathUtils.lerp(a.sunSize, b.sunSize, t);
  out.hemiSky.lerpColors(a.hemiSky, b.hemiSky, t);
  out.hemiGround.lerpColors(a.hemiGround, b.hemiGround, t);
  out.hemiIntensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t);
  out.fillColor.lerpColors(a.fillColor, b.fillColor, t);
  out.fillIntensity = THREE.MathUtils.lerp(a.fillIntensity, b.fillIntensity, t);
  out.fogColor.lerpColors(a.fogColor, b.fogColor, t);
  out.fogNear = THREE.MathUtils.lerp(a.fogNear, b.fogNear, t);
  out.fogFar = THREE.MathUtils.lerp(a.fogFar, b.fogFar, t);
  out.nightFactor = THREE.MathUtils.lerp(a.nightFactor, b.nightFactor, t);
  out.starOpacity = THREE.MathUtils.lerp(a.starOpacity, b.starOpacity, t);
}

function clonePreset(p: PresetConfig): PresetConfig {
  return {
    skyZenith: p.skyZenith.clone(),
    skyHorizon: p.skyHorizon.clone(),
    skyGround: p.skyGround.clone(),
    sunColor: p.sunColor.clone(),
    sunDir: p.sunDir.clone(),
    sunIntensity: p.sunIntensity,
    sunSize: p.sunSize,
    hemiSky: p.hemiSky.clone(),
    hemiGround: p.hemiGround.clone(),
    hemiIntensity: p.hemiIntensity,
    fillColor: p.fillColor.clone(),
    fillIntensity: p.fillIntensity,
    fogColor: p.fogColor.clone(),
    fogNear: p.fogNear,
    fogFar: p.fogFar,
    nightFactor: p.nightFactor,
    starOpacity: p.starOpacity,
  };
}

export class LightingSystem {
  private readonly scene: THREE.Scene;
  private readonly skyDome: THREE.Mesh;
  private readonly skyUniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uGround: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSunSize: { value: number };
  };
  private readonly stars: THREE.Points;
  private readonly starUniforms: {
    uOpacity: { value: number };
    uTime: { value: number };
  };
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly fog: THREE.Fog;
  private readonly nightGlows: NightGlowRef[] = [];

  private preset: TimePreset = 'golden';
  private fromState: PresetConfig;
  private toState: PresetConfig;
  private current: PresetConfig;
  private transitionT = 1;
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.fromState = clonePreset(PRESETS.golden);
    this.toState = clonePreset(PRESETS.golden);
    this.current = clonePreset(PRESETS.golden);

    // Fog for warm atmospheric perspective over the long boulevard
    this.fog = new THREE.Fog(
      this.current.fogColor.getHex(),
      this.current.fogNear,
      this.current.fogFar
    );
    this.scene.fog = this.fog;
    this.scene.background = this.current.fogColor.clone();

    // Stylized gradient sky dome + subtle sun/moon disc
    this.skyUniforms = {
      uZenith: { value: this.current.skyZenith.clone() },
      uHorizon: { value: this.current.skyHorizon.clone() },
      uGround: { value: this.current.skyGround.clone() },
      uSunDir: { value: this.current.sunDir.clone() },
      uSunColor: { value: this.current.sunColor.clone() },
      uSunSize: { value: this.current.sunSize },
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunSize;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;

          vec3 skyColor;
          if (h >= 0.0) {
            float t = pow(clamp(h, 0.0, 1.0), 0.58);
            skyColor = mix(uHorizon, uZenith, t);
          } else {
            float t = pow(clamp(-h, 0.0, 1.0), 0.45);
            skyColor = mix(uHorizon, uGround, t);
          }

          // Soft horizon glow band
          float band = exp(-abs(h) * 10.0) * 0.14;
          skyColor += uSunColor * band * max(0.2, dot(normalize(vec2(dir.x, dir.z) + 1e-5), normalize(uSunDir.xz + 1e-5)) * 0.5 + 0.5);

          // Crisp stylized sun / moon disc + soft halo
          float cosTheta = dot(dir, normalize(uSunDir));
          float disc = smoothstep(cos(uSunSize), cos(uSunSize * 0.72), cosTheta);
          float halo = pow(max(0.0, cosTheta), 18.0) * 0.34;
          skyColor = mix(skyColor, uSunColor * 1.25, disc * 0.92);
          skyColor += uSunColor * halo;

          gl_FragColor = vec4(skyColor, 1.0);
        }
      `,
    });

    const skyGeo = new THREE.SphereGeometry(480, 24, 16);
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);

    // Twinkling night stars
    const starCount = 320;
    const starPositions = new Float32Array(starCount * 3);
    const starPhases = new Float32Array(starCount);
    const starSizes = new Float32Array(starCount);
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(0.08 + rand() * 0.92);
      const r = 430;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      starPhases[i] = rand() * Math.PI * 2;
      starSizes[i] = 1.6 + rand() * 2.8;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));

    this.starUniforms = {
      uOpacity: { value: this.current.starOpacity },
      uTime: { value: 0 },
    };

    const starMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: this.starUniforms,
      vertexShader: /* glsl */ `
        attribute float aPhase;
        attribute float aSize;
        uniform float uTime;
        varying float vTwinkle;
        void main() {
          vTwinkle = 0.55 + 0.45 * sin(uTime * 2.2 + aPhase);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (0.85 + 0.35 * vTwinkle);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float alpha = smoothstep(0.5, 0.08, d) * vTwinkle * uOpacity;
          gl_FragColor = vec4(0.92, 0.96, 1.0, alpha);
        }
      `,
    });

    this.stars = new THREE.Points(starGeo, starMat);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -9;
    this.scene.add(this.stars);

    // Hemisphere ambient fill
    this.hemiLight = new THREE.HemisphereLight(
      this.current.hemiSky,
      this.current.hemiGround,
      this.current.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    // Primary shadow-casting sun/moon directional light
    this.sunLight = new THREE.DirectionalLight(
      this.current.sunColor,
      this.current.sunIntensity
    );
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -42;
    this.sunLight.shadow.camera.right = 42;
    this.sunLight.shadow.camera.top = 42;
    this.sunLight.shadow.camera.bottom = -42;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 160;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle cool opposite fill light so shadowed low-poly facets stay sculptural
    this.fillLight = new THREE.DirectionalLight(
      this.current.fillColor,
      this.current.fillIntensity
    );
    this.fillLight.castShadow = false;
    this.fillLight.position.set(-45, 28, -40);
    this.scene.add(this.fillLight);

    this.applyState();
  }

  public addNightGlows(refs: NightGlowRef[]): void {
    for (const ref of refs) {
      this.nightGlows.push(ref);
      const dayVal = ref.dayEmissive ?? 0;
      ref.material.emissiveIntensity = THREE.MathUtils.lerp(
        dayVal,
        ref.nightEmissive,
        this.current.nightFactor
      );
    }
  }

  public setPreset(p: TimePreset): void {
    if (p === this.preset && this.transitionT >= 1) return;
    this.fromState = clonePreset(this.current);
    this.toState = clonePreset(PRESETS[p]);
    this.preset = p;
    this.transitionT = 0;
  }

  public cyclePreset(): TimePreset {
    const idx = PRESET_ORDER.indexOf(this.preset);
    const next = PRESET_ORDER[(idx + 1) % PRESET_ORDER.length];
    this.setPreset(next);
    return next;
  }

  public getPreset(): TimePreset {
    return this.preset;
  }

  public isNight(): boolean {
    return this.preset === 'night';
  }

  public update(dt: number, focusPos: THREE.Vector3): void {
    this.elapsed += dt;

    if (this.transitionT < 1) {
      this.transitionT = Math.min(1, this.transitionT + dt / TRANSITION_DURATION);
      const smooth =
        this.transitionT * this.transitionT * (3 - 2 * this.transitionT);
      lerpPreset(this.fromState, this.toState, smooth, this.current);
      this.applyState();
    }

    this.starUniforms.uTime.value = this.elapsed;

    // Keep sky dome & star shell centered horizontally around the player
    this.skyDome.position.set(focusPos.x, 0, focusPos.z);
    this.stars.position.set(focusPos.x, 0, focusPos.z);

    // Snap directional shadow camera target to 0.5m increments for rock-solid crisp shadows
    const sx = Math.round(focusPos.x * 2) * 0.5;
    const sy = Math.round(focusPos.y * 2) * 0.5;
    const sz = Math.round(focusPos.z * 2) * 0.5;

    this.sunLight.target.position.set(sx, sy, sz);
    this.sunLight.position.set(
      sx + this.current.sunDir.x * 68,
      sy + this.current.sunDir.y * 68,
      sz + this.current.sunDir.z * 68
    );
    this.sunLight.target.updateMatrixWorld();

    // Update subtle fill opposite the sun
    this.fillLight.position.set(
      sx - this.current.sunDir.x * 52,
      sy + 26,
      sz - this.current.sunDir.z * 52
    );
  }

  private applyState(): void {
    this.skyUniforms.uZenith.value.copy(this.current.skyZenith);
    this.skyUniforms.uHorizon.value.copy(this.current.skyHorizon);
    this.skyUniforms.uGround.value.copy(this.current.skyGround);
    this.skyUniforms.uSunDir.value.copy(this.current.sunDir);
    this.skyUniforms.uSunColor.value.copy(this.current.sunColor);
    this.skyUniforms.uSunSize.value = this.current.sunSize;

    this.starUniforms.uOpacity.value = this.current.starOpacity;
    this.stars.visible = this.current.starOpacity > 0.01;

    this.hemiLight.color.copy(this.current.hemiSky);
    this.hemiLight.groundColor.copy(this.current.hemiGround);
    this.hemiLight.intensity = this.current.hemiIntensity;

    this.sunLight.color.copy(this.current.sunColor);
    this.sunLight.intensity = this.current.sunIntensity;

    this.fillLight.color.copy(this.current.fillColor);
    this.fillLight.intensity = this.current.fillIntensity;

    this.fog.color.copy(this.current.fogColor);
    this.fog.near = this.current.fogNear;
    this.fog.far = this.current.fogFar;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.current.fogColor);
    }

    const nf = this.current.nightFactor;
    for (let i = 0; i < this.nightGlows.length; i++) {
      const ref = this.nightGlows[i];
      const dayVal = ref.dayEmissive ?? 0;
      ref.material.emissiveIntensity = THREE.MathUtils.lerp(
        dayVal,
        ref.nightEmissive,
        nf
      );
    }
  }
}
