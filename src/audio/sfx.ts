/**
 * Procedural 16-bit Ninja Arcade Chiptune Synthesizer (Web Audio API).
 * Also shares its unlocked AudioContext with the 16-bit BGM sequencer.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private studParity = false;

  getContext(): AudioContext | null {
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  unlock(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noiseBurst(duration: number, filterFreq: number, volume: number, delay = 0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(filterFreq * 2.2, now + duration * 0.6);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playStud(): void {
    this.studParity = !this.studParity;
    const base = this.studParity ? 587.33 : 493.88;
    this.tone(base, base * 1.18, 0.055, 'triangle', 0.085);
    this.tone(base * 2, base * 2.1, 0.03, 'square', 0.028);
  }

  playDragonForm(): void {
    const notes = [293.66, 369.99, 440, 587.33, 739.99, 880];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.02, 0.14, 'square', 0.085, idx * 0.055);
    });
    this.tone(130, 62, 0.36, 'sawtooth', 0.11, 0.03);
    this.noiseBurst(0.28, 360, 0.07, 0.04);
  }

  playSpinjitzu(): void {
    this.noiseBurst(0.45, 520, 0.12, 0);
    const spinNotes = [440, 587.33, 659.25, 880, 1174.66, 880, 1318.5];
    spinNotes.forEach((n, idx) => {
      this.tone(n, n * 1.12, 0.075, 'square', 0.07, idx * 0.045);
    });
  }

  playMonsterDefeat(comboIndex: number): void {
    const pitchBoost = Math.pow(1.18, Math.min(comboIndex, 4));
    this.noiseBurst(0.11, 900 * pitchBoost, 0.1, 0);
    this.tone(330 * pitchBoost, 660 * pitchBoost, 0.12, 'square', 0.095, 0.02);
    this.tone(554 * pitchBoost, 880 * pitchBoost, 0.16, 'triangle', 0.1, 0.08);
  }

  playStun(): void {
    this.tone(420, 210, 0.12, 'square', 0.07);
    this.noiseBurst(0.08, 700, 0.06);
  }

  playBonus(): void {
    const chord = [587.33, 739.99, 880, 1174.66];
    chord.forEach((n, i) => {
      this.tone(n, n, 0.16, 'triangle', 0.095, i * 0.05);
    });
  }

  playStart(): void {
    this.tone(146.83, 142, 0.42, 'triangle', 0.12, 0);
    const motif = [293.66, 329.63, 440, 587.33, 440, 587.33];
    motif.forEach((n, i) => {
      this.tone(n, n, 0.11, 'square', 0.075, 0.08 + i * 0.09);
    });
  }

  playDeath(): void {
    const notes = [440, 392, 349.23, 293.66, 220, 146.83];
    notes.forEach((n, i) => {
      this.tone(n, n * 0.88, 0.12, 'sawtooth', 0.085, i * 0.085);
    });
    this.noiseBurst(0.18, 420, 0.07, 0.1);
  }

  playLevelClear(): void {
    const fanfare = [
      { n: 293.66, t: 0, d: 0.12 },
      { n: 369.99, t: 0.11, d: 0.12 },
      { n: 440, t: 0.22, d: 0.12 },
      { n: 587.33, t: 0.34, d: 0.22 },
      { n: 440, t: 0.56, d: 0.12 },
      { n: 587.33, t: 0.68, d: 0.14 },
      { n: 739.99, t: 0.82, d: 0.16 },
      { n: 880, t: 0.98, d: 0.45 },
    ];
    for (const f of fanfare) {
      this.tone(f.n, f.n, f.d, 'square', 0.085, f.t);
      this.tone(f.n * 0.5, f.n * 0.5, f.d, 'triangle', 0.075, f.t);
    }
  }
}
