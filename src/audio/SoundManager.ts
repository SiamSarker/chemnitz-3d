import type { SoundAPI } from '../types';

const MASTER_GAIN = 0.35;
const MIN_GAIN = 0.0001;

type AudioContextCtor = typeof AudioContext;

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: AudioContextCtor;
}

export class SoundManager implements SoundAPI {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private outputNode: AudioNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  unlock(): void {
    try {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {
          // Ignore autoplay/headless resume rejections.
        });
      }
    } catch {
      // Never throw in restricted or headless audio environments.
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : MASTER_GAIN,
          now,
          0.015
        );
      }
    } catch {
      // Ignore audio state errors.
    }
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  playFootstep(sprinting: boolean): void {
    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const jitter = Math.random() * 0.16 - 0.08;
      const duration = sprinting ? 0.05 : 0.065;
      const freq = (sprinting ? 1080 : 690) * (1 + jitter);
      const q = sprinting ? 2.2 : 1.75;
      const volume = sprinting ? 0.24 : 0.16;

      this.triggerNoiseBurst(ctx, now, duration, freq, q, volume, 'bandpass', 0.004);

      // Subtle low shoe-heel thump for grounding
      const thump = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime((sprinting ? 140 : 108) * (1 + jitter * 0.5), now);
      thump.frequency.exponentialRampToValueAtTime(52, now + 0.045);

      thumpGain.gain.setValueAtTime(MIN_GAIN, now);
      thumpGain.gain.linearRampToValueAtTime(sprinting ? 0.11 : 0.075, now + 0.004);
      thumpGain.gain.exponentialRampToValueAtTime(MIN_GAIN, now + 0.05);

      thump.connect(thumpGain);
      thumpGain.connect(this.getDestination(ctx));
      thump.start(now);
      thump.stop(now + 0.055);
      thump.onended = () => {
        thump.disconnect();
        thumpGain.disconnect();
      };
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  playJump(): void {
    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(490, now + 0.115);

      gain.gain.setValueAtTime(MIN_GAIN, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(MIN_GAIN, now + 0.14);

      osc.connect(gain);
      gain.connect(this.getDestination(ctx));
      osc.start(now);
      osc.stop(now + 0.15);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };

      // Light air-whoosh layer
      this.triggerNoiseBurst(ctx, now, 0.065, 1900, 1.1, 0.045, 'highpass', 0.008);
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  playBikeToggle(mounting: boolean): void {
    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const dest = this.getDestination(ctx);

      // Mechanical latch click
      this.triggerNoiseBurst(ctx, now, 0.02, 2800, 3.2, 0.16, 'bandpass', 0.002);
      this.scheduleTone(ctx, dest, now, 0.032, mounting ? 1680 : 1320, 'sine', 0.08, 0.002);

      // Subtle pitch pop (rising when mounting, settling when dismounting)
      const pop = ctx.createOscillator();
      const popGain = ctx.createGain();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(mounting ? 230 : 410, now + 0.012);
      pop.frequency.exponentialRampToValueAtTime(mounting ? 430 : 205, now + 0.095);

      popGain.gain.setValueAtTime(MIN_GAIN, now + 0.012);
      popGain.gain.linearRampToValueAtTime(0.17, now + 0.02);
      popGain.gain.exponentialRampToValueAtTime(MIN_GAIN, now + 0.105);

      pop.connect(popGain);
      popGain.connect(dest);
      pop.start(now + 0.012);
      pop.stop(now + 0.115);
      pop.onended = () => {
        pop.disconnect();
        popGain.disconnect();
      };

      // Secondary latch detent
      const secondClick = now + (mounting ? 0.055 : 0.048);
      this.triggerNoiseBurst(ctx, secondClick, 0.016, mounting ? 3200 : 2100, 3.6, 0.1, 'bandpass', 0.002);
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  playBikeBell(): void {
    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const dest = this.getDestination(ctx);

      // Authentic metallic double-ring (2450Hz + 3700Hz harmonics, 130ms apart)
      const ringOffsets = [0, 0.13];
      for (let i = 0; i < ringOffsets.length; i++) {
        const start = now + ringOffsets[i];
        const decay = i === 0 ? 0.42 : 0.62;
        this.scheduleTone(ctx, dest, start, decay, 2450, 'sine', 0.24, 0.002);
        this.scheduleTone(ctx, dest, start, decay * 0.78, 3700, 'sine', 0.14, 0.002);
        this.scheduleTone(ctx, dest, start, decay * 0.45, 4910, 'sine', 0.05, 0.0015);
        this.triggerNoiseBurst(ctx, start, 0.01, 4200, 2.0, 0.08, 'highpass', 0.001);
      }
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  playTramChime(volumeScale = 1): void {
    const scale = Math.max(0, Math.min(1, volumeScale));
    if (scale <= 0.02) return;

    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400 + 1000 * scale, now);
      filter.connect(this.getDestination(ctx));

      // Warm two-tone CVAG streetcar chime: G5 (784Hz) -> E5 (659Hz)
      const notes: Array<{ freq: number; offset: number; duration: number; gain: number }> = [
        { freq: 784, offset: 0, duration: 0.56, gain: 0.28 * scale },
        { freq: 659, offset: 0.24, duration: 0.88, gain: 0.3 * scale },
      ];

      for (const note of notes) {
        const start = now + note.offset;
        this.scheduleTone(ctx, filter, start, note.duration, note.freq, 'sine', note.gain, 0.012);
        this.scheduleTone(
          ctx,
          filter,
          start,
          note.duration * 0.7,
          note.freq * 2,
          'sine',
          note.gain * 0.16,
          0.01
        );
        this.scheduleTone(
          ctx,
          filter,
          start,
          note.duration * 0.45,
          note.freq * 3,
          'sine',
          note.gain * 0.045,
          0.008
        );
      }

      window.setTimeout(() => {
        try {
          filter.disconnect();
        } catch {
          // Ignore cleanup errors.
        }
      }, 1300);
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  playPickup(): void {
    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const dest = this.getDestination(ctx);

      // Cheerful rising triad sparkle: C6 -> E6 -> G6
      const freqs = [1046.5, 1318.51, 1567.98];
      freqs.forEach((freq, idx) => {
        const start = now + idx * 0.055;
        const dur = idx === freqs.length - 1 ? 0.34 : 0.22;
        this.scheduleTone(ctx, dest, start, dur, freq, 'sine', 0.2, 0.005);
        this.scheduleTone(ctx, dest, start, dur * 0.65, freq * 2, 'triangle', 0.05, 0.004);
      });
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  playCheckpoint(): void {
    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3600, now);
      filter.connect(this.getDestination(ctx));

      // Bright 4-note major arpeggio: C5 -> E5 -> G5 -> C6
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.075;
        const isLast = idx === notes.length - 1;
        const dur = isLast ? 0.62 : 0.3;
        this.scheduleTone(ctx, filter, start, dur, freq, 'triangle', isLast ? 0.22 : 0.17, 0.008);
        this.scheduleTone(ctx, filter, start, dur * 0.85, freq, 'sine', isLast ? 0.2 : 0.14, 0.006);
        if (isLast) {
          this.scheduleTone(ctx, filter, start, 0.45, freq * 2, 'sine', 0.07, 0.008);
        }
      });

      window.setTimeout(() => {
        try {
          filter.disconnect();
        } catch {
          // Ignore cleanup errors.
        }
      }, 1050);
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  playCrosswalkClick(): void {
    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const dest = this.getDestination(ctx);

      // Crisp tactile German Ampel chirp/click
      this.triggerNoiseBurst(ctx, now, 0.014, 1850, 4.0, 0.18, 'bandpass', 0.0015);

      const chirp = ctx.createOscillator();
      const chirpGain = ctx.createGain();
      chirp.type = 'sine';
      chirp.frequency.setValueAtTime(2150, now);
      chirp.frequency.exponentialRampToValueAtTime(2680, now + 0.024);

      chirpGain.gain.setValueAtTime(MIN_GAIN, now);
      chirpGain.gain.linearRampToValueAtTime(0.14, now + 0.003);
      chirpGain.gain.exponentialRampToValueAtTime(MIN_GAIN, now + 0.032);

      chirp.connect(chirpGain);
      chirpGain.connect(dest);
      chirp.start(now);
      chirp.stop(now + 0.036);
      chirp.onended = () => {
        chirp.disconnect();
        chirpGain.disconnect();
      };

      // Subtle second relay tick
      this.triggerNoiseBurst(ctx, now + 0.042, 0.01, 2400, 4.2, 0.09, 'bandpass', 0.0015);
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  playPigeonFlutter(): void {
    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const flaps = 6;
      let cursor = now;

      for (let i = 0; i < flaps; i++) {
        const progress = i / (flaps - 1);
        const burstDur = 0.048 - progress * 0.01;
        const centerFreq = 680 + progress * 340 + (Math.random() * 140 - 70);
        const vol = 0.16 * (1 - progress * 0.55);

        this.triggerNoiseBurst(
          ctx,
          cursor,
          burstDur,
          centerFreq,
          1.35,
          vol,
          'bandpass',
          0.011
        );

        cursor += 0.056 + Math.random() * 0.018;
      }
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  playCameraShutter(): void {
    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const dest = this.getDestination(ctx);

      // Crisp mechanical double-click + short highpass shutter snap
      this.triggerNoiseBurst(ctx, now, 0.018, 3200, 2.2, 0.22, 'highpass', 0.001);
      this.scheduleTone(ctx, dest, now, 0.025, 1950, 'square', 0.05, 0.001);
      this.triggerNoiseBurst(ctx, now + 0.055, 0.024, 2400, 1.8, 0.18, 'bandpass', 0.002);
      this.scheduleTone(ctx, dest, now + 0.055, 0.03, 1380, 'triangle', 0.07, 0.002);
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  playKick(): void {
    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const dest = this.getDestination(ctx);

      // Punchy low-end sine thump (150Hz -> 48Hz)
      const thump = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(150, now);
      thump.frequency.exponentialRampToValueAtTime(48, now + 0.11);

      thumpGain.gain.setValueAtTime(MIN_GAIN, now);
      thumpGain.gain.linearRampToValueAtTime(0.32, now + 0.004);
      thumpGain.gain.exponentialRampToValueAtTime(MIN_GAIN, now + 0.13);

      thump.connect(thumpGain);
      thumpGain.connect(dest);
      thump.start(now);
      thump.stop(now + 0.14);
      thump.onended = () => {
        thump.disconnect();
        thumpGain.disconnect();
      };

      // Crisp leather pop
      this.triggerNoiseBurst(ctx, now, 0.035, 1100, 1.4, 0.18, 'bandpass', 0.002);
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  playVictory(): void {
    const ctx = this.getPlayableContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const dest = this.getDestination(ctx);

      // Celebratory lecture bell (two bright strikes)
      const bellStrikes = [0, 0.165];
      for (const offset of bellStrikes) {
        const start = now + offset;
        this.scheduleTone(ctx, dest, start, 0.72, 1174.66, 'sine', 0.19, 0.003); // D6
        this.scheduleTone(ctx, dest, start, 0.55, 1760.0, 'sine', 0.11, 0.002); // A6
        this.scheduleTone(ctx, dest, start, 0.4, 2349.32, 'sine', 0.06, 0.002); // D7
        this.triggerNoiseBurst(ctx, start, 0.012, 3600, 2.2, 0.06, 'highpass', 0.001);
      }

      // Warm major-7th fanfare (C major 7)
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, now + 0.34);
      filter.frequency.exponentialRampToValueAtTime(4200, now + 0.85);
      filter.frequency.exponentialRampToValueAtTime(2000, now + 2.45);
      filter.connect(dest);

      const arpeggio: Array<{ freq: number; offset: number; gain: number }> = [
        { freq: 523.25, offset: 0.34, gain: 0.14 }, // C5
        { freq: 659.25, offset: 0.43, gain: 0.13 }, // E5
        { freq: 783.99, offset: 0.52, gain: 0.13 }, // G5
        { freq: 987.77, offset: 0.61, gain: 0.13 }, // B5
      ];
      for (const note of arpeggio) {
        this.scheduleTone(ctx, filter, now + note.offset, 1.55, note.freq, 'triangle', note.gain, 0.025);
        this.scheduleTone(ctx, filter, now + note.offset, 1.65, note.freq, 'sine', note.gain * 0.85, 0.02);
      }

      // Sustained warm Cmaj7 bass/pad chord
      const chordStart = now + 0.62;
      const chordNotes: Array<{ freq: number; gain: number }> = [
        { freq: 261.63, gain: 0.16 }, // C4
        { freq: 329.63, gain: 0.11 }, // E4
        { freq: 392.0, gain: 0.11 }, // G4
        { freq: 493.88, gain: 0.11 }, // B4
        { freq: 1046.5, gain: 0.08 }, // C6 sparkle
      ];
      for (const note of chordNotes) {
        this.scheduleTone(ctx, filter, chordStart, 1.85, note.freq, 'sine', note.gain, 0.04);
      }

      window.setTimeout(() => {
        try {
          filter.disconnect();
        } catch {
          // Ignore cleanup errors.
        }
      }, 2700);
    } catch {
      // Ignore audio scheduling errors.
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) {
      return this.ctx.state === 'closed' ? null : this.ctx;
    }

    if (typeof window === 'undefined') {
      return null;
    }

    const AudioCtx =
      window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : MASTER_GAIN;

    // Gentle limiter/compressor prevents clipping when several SFX overlap
    if (typeof ctx.createDynamicsCompressor === 'function') {
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.12;
      masterGain.connect(compressor);
      compressor.connect(ctx.destination);
      this.outputNode = compressor;
    } else {
      masterGain.connect(ctx.destination);
      this.outputNode = masterGain;
    }

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.noiseBuffer = this.createNoiseBuffer(ctx);
    return ctx;
  }

  private getPlayableContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      const ctx = this.ensureContext();
      if (!ctx || ctx.state === 'closed') return null;
      return ctx;
    } catch {
      return null;
    }
  }

  private getDestination(ctx: AudioContext): AudioNode {
    return this.masterGain ?? this.outputNode ?? ctx.destination;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 1.0));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private scheduleTone(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    duration: number,
    frequency: number,
    type: OscillatorType,
    peakGain: number,
    attackTime: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, startTime);

    const safeAttack = Math.min(attackTime, duration * 0.4);
    gain.gain.setValueAtTime(MIN_GAIN, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + safeAttack);
    gain.gain.exponentialRampToValueAtTime(MIN_GAIN, startTime + duration);

    osc.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.015);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  private triggerNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterFreq: number,
    q: number,
    peakGain: number,
    filterType: BiquadFilterType,
    attackTime: number
  ): void {
    const buffer = this.noiseBuffer ?? this.createNoiseBuffer(ctx);
    this.noiseBuffer = buffer;

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    const safeAttack = Math.min(attackTime, duration * 0.45);
    gain.gain.setValueAtTime(MIN_GAIN, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + safeAttack);
    gain.gain.exponentialRampToValueAtTime(MIN_GAIN, startTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.getDestination(ctx));

    // Random offset into noise buffer avoids identical sounding repeats
    const maxOffset = Math.max(0, buffer.duration - duration - 0.02);
    const offset = Math.random() * maxOffset;
    source.start(startTime, offset, duration + 0.01);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }
}
