// Procedural Web Audio API synthesizer for authentic Davul, Zurna, and celebration cues

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicEnabled = true;
  private loopTimer: number | null = null;
  private beatStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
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
    this.loopTimer = window.setInterval(() => {
      if (this.muted || !this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      // 9/8 or 4/4 energetic halay davul pulse: Düm - tek - tek - düm - tek
      const pattern = [1, 0, 2, 0, 1, 2, 1, 2];
      const hit = pattern[this.beatStep % pattern.length];
      this.beatStep += 1;
      if (hit === 1) this.playDavulHit(0.14);
      if (hit === 2) this.playRimTick(0.08);
    }, 185);
  }

  private playDavulHit(gainVal = 0.35): void {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  private playRimTick(gainVal = 0.15): void {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playDavul(): void {
    this.playDavulHit(0.45);
    setTimeout(() => this.playRimTick(0.22), 110);
    setTimeout(() => this.playDavulHit(0.38), 220);
  }

  public playZurna(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    // Hicaz-inspired expressive zurna riff
    const notes = [587.33, 622.25, 783.99, 880.0, 783.99, 622.25, 587.33];
    const step = 0.11;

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
    gain.gain.linearRampToValueAtTime(0.16, now + 0.04);
    gain.gain.setValueAtTime(0.14, now + notes.length * step - 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + notes.length * step + 0.05);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + notes.length * step + 0.06);
  }

  public playMendil(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.16, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.32);
    });
  }

  public playShield(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.18);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playShatter(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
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
      gain.connect(ctx.destination);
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
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.09);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playConfetti(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    [660, 880, 1100].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.05);
      gain.gain.setValueAtTime(0.13, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.2);
    });
  }

  public playCue(
    cue?: 'zurna' | 'davul' | 'mendil' | 'shield' | 'shatter' | 'galaxy' | 'join' | 'confetti' | 'winner'
  ): void {
    if (!cue || this.muted) return;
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
