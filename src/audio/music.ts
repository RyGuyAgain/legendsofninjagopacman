import type { SoundEngine } from './sfx.ts';

/**
 * 16-Bit Ninjago-Inspired Chiptune Soundtrack Sequencer (Web Audio API).
 *
 * Features a 4-channel SNES/Genesis-style arrangement:
 *  - Heroic Ninja-Rock Pulse Lead (D minor / Eastern pentatonic action motif)
 *  - Plucked Koto-Style Harmony Arpeggio
 *  - Driving Filtered Sawtooth Octave Bassline
 *  - Retro 16-bit Percussion (Kick, Filtered Noise Snare, Hi-Hat, Taiko Tom fills)
 *
 * Seamlessly shifts into a blazing high-tempo Golden Dragon Form power-up remix
 * whenever Lloyd activates Dragon Form!
 */

const NOTE_FREQ: Record<string, number> = {
  A1: 55.0,
  Bb1: 58.27,
  C2: 65.41,
  D2: 73.42,
  E2: 82.41,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  Bb5: 932.33,
  C6: 1046.5,
  D6: 1174.66,
};

type StepNote = string | null;

// 64 sixteenth-note steps (4 bars) for Heroic Ninja-Rock Verse A + 64 steps Chorus B = 128-step loop!
const MAIN_LEAD: StepNote[] = [
  // Bar 1 (Dm): punchy syncopated ninja-rock hook
  'D5', null, 'D5', 'F5', null, 'G5', 'A5', null, 'G5', null, 'F5', 'D5', null, 'C5', 'D5', null,
  // Bar 2 (Bb): eastern pentatonic soaring turn
  'F5', null, 'F5', 'G5', null, 'A5', 'Bb5', null, 'A5', null, 'G5', 'F5', null, 'D5', 'F5', null,
  // Bar 3 (C): driving heroic build
  'G5', null, 'G5', 'A5', null, 'C6', 'A5', null, 'G5', null, 'E5', 'G5', null, 'A5', null, null,
  // Bar 4 (A -> Dm turnaround)
  'A5', null, 'G5', 'F5', 'E5', null, 'D5', 'E5', 'F5', null, 'E5', 'D5', 'C5', null, 'A4', null,

  // Bar 5 (Dm - Heroic Anthem Chorus!)
  'D5', null, 'F5', null, 'A5', null, 'D6', null, 'C6', null, 'A5', 'G5', 'A5', null, null, null,
  // Bar 6 (Bb - Spinjitzu energy leap!)
  'Bb5', null, 'A5', null, 'G5', null, 'F5', 'G5', 'A5', null, 'G5', 'F5', 'D5', null, null, null,
  // Bar 7 (G -> C - Rising dojo climax!)
  'G5', null, 'A5', 'Bb5', 'A5', null, 'G5', 'F5', 'E5', null, 'G5', 'A5', 'C6', null, 'Bb5', 'A5',
  // Bar 8 (A7 -> D resolve)
  'A5', 'G5', 'F5', 'E5', 'D5', null, 'F5', 'E5', 'D5', null, null, null, 'A4', null, 'C5', null,
];

const MAIN_BASS: StepNote[] = [
  // Bar 1 (Dm)
  'D2', null, 'D3', null, 'D2', null, 'D3', null, 'D2', null, 'F2', null, 'G2', null, 'A2', null,
  // Bar 2 (Bb)
  'Bb1', null, 'Bb2', null, 'Bb1', null, 'Bb2', null, 'Bb1', null, 'D2', null, 'F2', null, 'G2', null,
  // Bar 3 (C)
  'C2', null, 'C3', null, 'C2', null, 'C3', null, 'C2', null, 'E2', null, 'G2', null, 'A2', null,
  // Bar 4 (A)
  'A1', null, 'A2', null, 'A1', null, 'A2', null, 'A1', null, 'C2', null, 'E2', null, 'G2', null,
  // Bar 5 (Dm)
  'D2', null, 'D3', 'D2', 'D2', null, 'D3', null, 'D2', null, 'A2', null, 'F2', null, 'D2', null,
  // Bar 6 (Bb)
  'Bb1', null, 'Bb2', 'Bb1', 'Bb1', null, 'Bb2', null, 'Bb1', null, 'F2', null, 'D2', null, 'Bb1', null,
  // Bar 7 (G -> C)
  'G2', null, 'G3', null, 'G2', null, 'F2', null, 'C2', null, 'C3', null, 'E2', null, 'G2', null,
  // Bar 8 (A -> Dm)
  'A1', null, 'A2', null, 'A1', null, 'C2', null, 'D2', null, 'A1', null, 'D2', null, null, null,
];

// Plucked Eastern Koto / 16-bit Arpeggio backing (32-step cycle mapped per bar)
const KOTO_CHORDS: string[][] = [
  ['D4', 'A4', 'D5', 'F4'], // Bar 1 Dm
  ['Bb3', 'F4', 'Bb4', 'D4'], // Bar 2 Bb
  ['C4', 'G4', 'C5', 'E4'], // Bar 3 C
  ['A3', 'E4', 'A4', 'C4'], // Bar 4 Am/A
  ['D4', 'F4', 'A4', 'D5'], // Bar 5 Dm
  ['Bb3', 'D4', 'F4', 'Bb4'], // Bar 6 Bb
  ['G3', 'Bb3', 'C4', 'G4'], // Bar 7 Gm -> C
  ['A3', 'E4', 'A4', 'D5'], // Bar 8 A -> D
];

// High-energy Golden Dragon Form Remix (32-step triumphant loop!)
const DRAGON_LEAD: StepNote[] = [
  'D6', 'A5', 'F5', 'A5', 'D6', null, 'C6', 'A5', 'Bb5', 'G5', 'F5', 'G5', 'A5', null, 'D6', null,
  'C6', 'G5', 'E5', 'G5', 'C6', null, 'Bb5', 'A5', 'A5', 'F5', 'E5', 'F5', 'D6', null, 'A5', null,
];

const DRAGON_BASS: StepNote[] = [
  'D2', 'D3', 'D2', 'D3', 'D2', 'D3', 'F2', 'A2', 'Bb1', 'Bb2', 'Bb1', 'Bb2', 'Bb1', 'F2', 'G2', 'A2',
  'C2', 'C3', 'C2', 'C3', 'C2', 'C3', 'G2', 'E2', 'A1', 'A2', 'C2', 'E2', 'D2', 'D3', 'A2', 'F2',
];

export class MusicEngine {
  private readonly sfx: SoundEngine;
  private muted = false;
  private playing = false;
  private dragonMode = false;

  private timerId: number | null = null;
  private nextNoteTime = 0;
  private stepIndex = 0;
  private noiseBuffer: AudioBuffer | null = null;

  constructor(sfx: SoundEngine) {
    this.sfx = sfx;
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

  setDragonMode(active: boolean): void {
    if (this.dragonMode !== active) {
      this.dragonMode = active;
      this.stepIndex = 0;
    }
  }

  start(): void {
    if (typeof window === 'undefined') return;
    const ctx = this.sfx.unlock();
    if (!ctx) return;

    if (this.playing) return;
    this.playing = true;
    this.stepIndex = 0;
    this.nextNoteTime = ctx.currentTime + 0.06;
    this.ensureNoiseBuffer(ctx);

    this.timerId = window.setInterval(() => this.scheduler(), 25);
  }

  stop(): void {
    this.playing = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private ensureNoiseBuffer(ctx: AudioContext): void {
    if (this.noiseBuffer) return;
    const len = Math.floor(ctx.sampleRate * 0.18);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private scheduler(): void {
    if (!this.playing) return;
    const ctx = this.sfx.getContext();
    if (!ctx || ctx.state !== 'running') return;

    const bpm = this.dragonMode ? 170 : 152;
    const stepSec = 60 / bpm / 4; // 16th note duration

    // If audio context jumped ahead (e.g., tab slept), resync smoothly
    if (this.nextNoteTime < ctx.currentTime - 0.15) {
      this.nextNoteTime = ctx.currentTime + 0.04;
    }

    while (this.nextNoteTime < ctx.currentTime + 0.12) {
      if (!this.muted) {
        this.scheduleStep(ctx, this.stepIndex, this.nextNoteTime, stepSec);
      }
      this.nextNoteTime += stepSec;
      this.stepIndex = (this.stepIndex + 1) % 128;
    }
  }

  private scheduleStep(ctx: AudioContext, step: number, time: number, stepSec: number): void {
    if (this.dragonMode) {
      const idx = step % DRAGON_LEAD.length;
      const lead = DRAGON_LEAD[idx];
      const bass = DRAGON_BASS[idx];
      if (lead && NOTE_FREQ[lead]) {
        this.playSynth(ctx, NOTE_FREQ[lead], time, stepSec * 1.4, 'square', 0.048);
        this.playSynth(ctx, NOTE_FREQ[lead] * 0.5, time, stepSec * 1.1, 'triangle', 0.032);
      }
      if (bass && NOTE_FREQ[bass]) {
        this.playBass(ctx, NOTE_FREQ[bass], time, stepSec * 0.9, 0.055);
      }
      this.scheduleDrums(ctx, step, time, true);
      return;
    }

    const idx = step % MAIN_LEAD.length;
    const lead = MAIN_LEAD[idx];
    const bass = MAIN_BASS[idx];
    const bar = Math.floor(idx / 16) % KOTO_CHORDS.length;
    const kotoChord = KOTO_CHORDS[bar];

    // 1. Heroic Ninja-Rock Pulse Lead
    if (lead && NOTE_FREQ[lead]) {
      const isLong = MAIN_LEAD[(idx + 1) % MAIN_LEAD.length] === null;
      this.playSynth(ctx, NOTE_FREQ[lead], time, stepSec * (isLong ? 1.85 : 0.92), 'square', 0.042);
    }

    // 2. Eastern Koto Plucked Arpeggio on alternating 16th steps
    if (step % 2 === 0) {
      const kotoNote = kotoChord[(step / 2) % kotoChord.length];
      if (kotoNote && NOTE_FREQ[kotoNote]) {
        this.playSynth(ctx, NOTE_FREQ[kotoNote], time, stepSec * 1.15, 'triangle', 0.03);
      }
    }

    // 3. Driving 16-bit Ninja-Rock Bass
    if (bass && NOTE_FREQ[bass]) {
      this.playBass(ctx, NOTE_FREQ[bass], time, stepSec * 1.5, 0.052);
    }

    // 4. Crisp 16-bit Drums + Taiko Fills
    this.scheduleDrums(ctx, step, time, false);
  }

  private playSynth(
    ctx: AudioContext,
    freq: number,
    time: number,
    duration: number,
    type: OscillatorType,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + duration + 0.015);
  }

  private playBass(
    ctx: AudioContext,
    freq: number,
    time: number,
    duration: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, time);
    filter.frequency.exponentialRampToValueAtTime(210, time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + duration + 0.015);
  }

  private scheduleDrums(ctx: AudioContext, step: number, time: number, hyper: boolean): void {
    const beatPos = step % 16;

    // Punchy Kick Drum on beats 1, 2.5, 3 (rock gallop!)
    if (beatPos === 0 || beatPos === 6 || beatPos === 8 || (hyper && beatPos === 14)) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.085);
      gain.gain.setValueAtTime(0.09, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.095);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.11);
    }

    // Crisp 16-bit Noise Snare on beats 2 and 4
    if (beatPos === 4 || beatPos === 12) {
      this.playNoisePerc(ctx, time, 0.085, 1600, 0.045);
    } else if (beatPos % 2 === 0) {
      // Tight closed hi-hat pulse
      this.playNoisePerc(ctx, time, 0.025, 5800, 0.016);
    }

    // Taiko-style dojo tom fill at the end of every 4th bar
    if (step % 64 >= 60) {
      const fillFreq = 190 - (step % 4) * 26;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(fillFreq, time);
      osc.frequency.exponentialRampToValueAtTime(fillFreq * 0.65, time + 0.08);
      gain.gain.setValueAtTime(0.065, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.1);
    }
  }

  private playNoisePerc(
    ctx: AudioContext,
    time: number,
    duration: number,
    filterFreq: number,
    volume: number,
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(filterFreq, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(time);
    src.stop(time + duration + 0.01);
  }
}
