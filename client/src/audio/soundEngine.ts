import type { MusicTrack, VisualEvent } from '@shared/types';

const TRACK_PATTERNS: Record<
  MusicTrack,
  { stepMs: number; fastStepMs: number; pattern: number[]; baseFreq: number; scale: number[] }
> = {
  halay: {
    stepMs: 190,
    fastStepMs: 135,
    pattern: [1, 0, 2, 0, 1, 2, 0, 2, 0],
    baseFreq: 440,
    scale: [0, 1, 4, 5, 7, 8, 10, 12],
  },
  ankara: {
    stepMs: 160,
    fastStepMs: 118,
    pattern: [1, 2, 0, 1, 2, 2, 1, 0],
    baseFreq: 493.88,
    scale: [0, 2, 3, 5, 7, 9, 10, 12],
  },
  horon: {
    stepMs: 138,
    fastStepMs: 105,
    pattern: [1, 2, 1, 2, 1, 2, 2],
    baseFreq: 523.25,
    scale: [0, 2, 4, 5, 7, 9, 11, 12],
  },
  delilo: {
    stepMs: 220,
    fastStepMs: 155,
    pattern: [1, 0, 0, 2, 1, 0, 2, 0],
    baseFreq: 392.0,
    scale: [0, 1, 4, 5, 7, 8, 11, 12],
  },
};

// Procedural Web Audio API synthesizer for authentic Davul, Zurna, and celebration cues

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicEnabled = true;
  private loopTimer: number | null = null;
  private beatStep = 0;
  private nextBeatAt = 0;
  private lastDrumHitAt = -Infinity;
  private zurnaUntil = 0;
  private nextMelodyAt = 0;
  private percussionUntil = 0;
  private band = { drum: false, zurna: false, fast: false };
  private track: MusicTrack = 'halay';
  private output: GainNode | null = null;
  private clapNoise: AudioBuffer | null = null;

  public setTrack(track: MusicTrack): void {
    this.track = track;
    this.beatStep = 0;
    this.nextMelodyAt = 0;
  }

  public getTrack(): MusicTrack {
    return this.track;
  }

  public setBand(drum: boolean, zurna: boolean, fast: boolean): void {
    this.band = { drum, zurna, fast };
  }

  public getDrumAccent(now: number): number {
    return Math.max(0, 1 - (now - this.lastDrumHitAt) / 150);
  }

  public isZurnaPlaying(now: number): boolean {
    return now < this.zurnaUntil;
  }

  public getHalayPhase(now: number): number {
    const cfg = TRACK_PATTERNS[this.track];
    const stepMs = this.band.fast ? cfg.fastStepMs : cfg.stepMs;
    const fraction = Math.max(0, Math.min(1, 1 - (this.nextBeatAt - now) / stepMs));
    return (this.beatStep - 1 + fraction) * Math.PI / 2;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.output = this.ctx.createGain();
      this.output.gain.value = this.muted ? 0 : 0.8;
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.ratio.value = 6;
      this.output.connect(limiter);
      limiter.connect(this.ctx.destination);
    }

    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx?.state === 'suspended') void ctx.resume().catch(() => {});
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.output && this.ctx) this.output.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.015);
  }

  public setMusicLoop(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!enabled && this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    } else if (enabled && this.loopTimer === null) {
      this.startHalayRhythm();
    }
  }

  public startHalayRhythm(): void {
    if (this.loopTimer !== null) return;
    this.nextBeatAt = performance.now();
    this.loopTimer = window.setInterval(() => {
      const now = performance.now();
      if (!this.musicEnabled || now < this.nextBeatAt) return;
      const cfg = TRACK_PATTERNS[this.track];
      const stepMs = this.band.fast ? cfg.fastStepMs : cfg.stepMs;
      this.nextBeatAt = Math.max(now + 1, this.nextBeatAt + stepMs);
      const step = this.beatStep++ % cfg.pattern.length;
      if (now >= this.percussionUntil) {
        const drumGain = this.band.drum ? 0.2 : 0.08;
        const rimGain = this.band.drum ? 0.1 : 0.04;
        if (cfg.pattern[step] === 1) this.playDavulHit(drumGain);
        if (cfg.pattern[step] === 2) this.playRimTick(rimGain);
      }
      if (this.band.zurna && step === 0 && now >= this.nextMelodyAt) {
        this.playZurna(0.095, this.band.fast, cfg.baseFreq, cfg.scale);
        this.nextMelodyAt = now + 1950;
      }
    }, 25);
  }

  private playDavulHit(gainVal = 0.35): void {
    this.lastDrumHitAt = performance.now();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.output!);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  private playRimTick(gainVal = 0.15): void {
    this.lastDrumHitAt = performance.now();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.output!);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playDavul(): void {
    this.percussionUntil = performance.now() + 300;
    this.playDavulHit(0.34);
    setTimeout(() => this.playRimTick(0.22), 110);
    setTimeout(() => this.playDavulHit(0.38), 220);
  }

  public playZurna(volume = 0.16, fast = false, baseFreq = 440, scaleOverride?: number[]): void {
    const nowMs = performance.now();
    if (nowMs < this.zurnaUntil) return;
    const step = fast ? 0.085 : 0.11;
    const scale = scaleOverride ?? [0, 1, 4, 5, 7, 8, 10, 12];
    const motif = [2, 3, 4, 5, 4, 3, 2];
    const notes = motif.map((deg) => baseFreq * Math.pow(2, scale[deg] / 12));
    this.zurnaUntil = nowMs + (notes.length * step + 0.06) * 1000;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    const now = ctx.currentTime;


    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.Q.setValueAtTime(3.5, now);

    notes.forEach((freq, idx) => {
      osc.frequency.setValueAtTime(freq, now + idx * step);
    });

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.04);
    gain.gain.setValueAtTime(volume * 0.85, now + notes.length * step - 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + notes.length * step + 0.05);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.output!);

    osc.start(now);
    osc.stop(now + notes.length * step + 0.06);
  }

  public playMendil(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.16, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.3);
      osc.connect(gain);
      gain.connect(this.output!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.32);
    });
  }

  public playShield(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.18);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(this.output!);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playShatter(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    const now = ctx.currentTime;
    // Descending crystal shatter
    [1320, 980, 640, 420].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.035);
      gain.gain.setValueAtTime(0.14, now + idx * 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.035 + 0.14);
      osc.connect(gain);
      gain.connect(this.output!);
      osc.start(now + idx * 0.035);
      osc.stop(now + idx * 0.035 + 0.16);
    });
  }

  public playGalaxy(): void {
    this.playMendil();
    setTimeout(() => this.playZurna(), 260);
    setTimeout(() => this.playDavul(), 420);
  }

  public playJoin(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.09);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.output!);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playConfetti(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    const now = ctx.currentTime;
    [660, 880, 1100].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.05);
      gain.gain.setValueAtTime(0.13, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.18);
      osc.connect(gain);
      gain.connect(this.output!);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.2);
    });
  }

  public playApplause(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    if (!this.clapNoise) {
      this.clapNoise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.13), ctx.sampleRate);
      const samples = this.clapNoise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const t = i / ctx.sampleRate;
        samples[i] = (Math.random() * 2 - 1) * Math.exp(-t * 42);
      }
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1500;
    filter.Q.value = 0.65;
    filter.connect(this.output!);
    const start = ctx.currentTime;
    for (let i = 0; i < 24; i++) {
      const clap = ctx.createBufferSource();
      clap.buffer = this.clapNoise;
      clap.playbackRate.value = 0.8 + Math.random() * 0.45;
      const gain = ctx.createGain();
      gain.gain.value = 0.27 * (1 - i / 34);
      clap.connect(gain).connect(filter);
      clap.start(start + i * 0.088 + Math.random() * 0.095);
      if (i === 23) clap.onended = () => filter.disconnect();
    }
  }

  public playCue(
    cue?: VisualEvent['soundCue']
  ): void {
    if (!cue) return;
    switch (cue) {
      case 'zurna':
        this.playZurna();
        break;
      case 'davul':
        this.playDavul();
        break;
      case 'mendil':
        this.playMendil();
        break;
      case 'shield':
        this.playShield();
        break;
      case 'shatter':
        this.playShatter();
        break;
      case 'galaxy':
      case 'winner':
        this.playGalaxy();
        this.playApplause();
        break;
      case 'applause':
        this.playApplause();
        break;
      case 'join':
        this.playJoin();
        break;
      case 'confetti':
        this.playConfetti();
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
