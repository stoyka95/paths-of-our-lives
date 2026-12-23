import { recordingOf } from '../scene/dice/throw.ts';
import { bell, brass, hit, type Output, tone } from './synth.ts';

/** Zvuk od okamžiku `at`; `seconds` mají jen děje podle animace, `seed` jen hod kostkami. */
type Recipe = (output: Output, at: number, seconds: number, seed: number) => void;

const WHEEL_TICKS = 26;

function knock(output: Output, at: number, pitch: number, gain: number): void {
  hit(output, { at, length: 0.04, gain: gain * 0.9, frequency: 2600, sharpness: 1.4 });
  tone(output, { at, pitch, toPitch: pitch - 5, length: 0.09, gain, wave: 'triangle' });
}

export const CUES = {
  tap: (output, at) => {
    tone(output, { at, pitch: 79, toPitch: 84, length: 0.07, gain: 0.16, wave: 'triangle' });
  },
  /** Hra čeká na odpověď člověka. */
  ask: (output, at) => {
    bell(output, { at, pitch: 76, length: 0.45, gain: 0.13 });
    bell(output, { at: at + 0.11, pitch: 83, length: 0.7, gain: 0.13 });
  },
  round: (output, at) => {
    bell(output, { at, pitch: 64, length: 1.3, gain: 0.16 });
    bell(output, { at: at + 0.02, pitch: 71, length: 1.1, gain: 0.08 });
  },
  /** Každý skutečný náraz ze simulace: prudší je hlasitější a hlubší. */
  dice: (output, at, _seconds, seed) => {
    for (const [i, { at: when, force }] of recordingOf(seed).hits.entries()) {
      knock(output, at + when, 66 + (i % 3) * 3 - force * 6, 0.1 + 0.36 * force);
    }
  },
  wheel: (output, at, seconds) => {
    for (let i = 0; i < WHEEL_TICKS; i++) {
      // Kolo zpomaluje, stejné dílky proto ubíhají čím dál pomaleji.
      const share = 1 - (1 - i / WHEEL_TICKS) ** (1 / 2.6);
      const time = at + share * seconds;
      hit(output, { at: time, length: 0.03, gain: 0.3, frequency: 3400, sharpness: 2.5 });
      tone(output, { at: time, pitch: 86, length: 0.025, gain: 0.05, wave: 'square' });
    }
  },
  engine: ({ context, out }, at, seconds) => {
    const level = context.createGain();
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, at);
    filter.frequency.linearRampToValueAtTime(620, at + seconds * 0.4);
    filter.frequency.linearRampToValueAtTime(200, at + seconds);
    level.gain.setValueAtTime(0.0001, at);
    level.gain.linearRampToValueAtTime(0.1, at + 0.2);
    level.gain.setValueAtTime(0.1, at + seconds * 0.75);
    level.gain.linearRampToValueAtTime(0.0001, at + seconds);
    filter.connect(level).connect(out);
    for (const [base, wave] of [
      [54, 'sawtooth'],
      [81.5, 'triangle'],
    ] as const) {
      const source = context.createOscillator();
      source.type = wave;
      source.frequency.setValueAtTime(base, at);
      source.frequency.linearRampToValueAtTime(base * 1.9, at + seconds * 0.3);
      // Přeřazení: otáčky krátce klesnou a znovu stoupnou.
      source.frequency.linearRampToValueAtTime(base * 1.45, at + seconds * 0.36);
      source.frequency.linearRampToValueAtTime(base * 2.1, at + seconds * 0.7);
      source.frequency.linearRampToValueAtTime(base * 0.9, at + seconds);
      source.connect(filter);
      source.start(at);
      source.stop(at + seconds + 0.02);
    }
    hit(
      { context, out },
      {
        at: at + 0.1,
        length: Math.max(0.3, seconds - 0.1),
        gain: 0.05,
        frequency: 900,
        attack: seconds * 0.35,
        sharpness: 0.6,
      },
    );
  },
  coin: (output, at) => {
    bell(output, { at, pitch: 83, length: 0.16, gain: 0.2 });
    bell(output, { at: at + 0.07, pitch: 88, length: 0.6, gain: 0.22 });
  },
  loss: (output, at) => {
    tone(output, { at, pitch: 62, length: 0.22, gain: 0.26, wave: 'triangle' });
    tone(output, {
      at: at + 0.14,
      pitch: 57,
      toPitch: 55,
      length: 0.42,
      gain: 0.28,
      wave: 'triangle',
    });
  },
  card: (output, at) => {
    hit(output, {
      at,
      length: 0.16,
      gain: 0.24,
      frequency: 1400,
      toFrequency: 5200,
      sharpness: 0.8,
      attack: 0.05,
    });
    tone(output, { at: at + 0.12, pitch: 72, length: 0.12, gain: 0.1, wave: 'triangle' });
  },
  build: (output, at) => {
    for (const i of [0, 1, 2]) knock(output, at + i * 0.15, 55 + i * 4, 0.4);
    for (const [i, pitch] of [67, 71, 74].entries()) {
      bell(output, { at: at + 0.5 + i * 0.05, pitch, length: 0.9, gain: 0.13 });
    }
  },
  /** Nový člen rodiny. */
  love: (output, at) => {
    for (const [i, pitch] of [67, 71, 74, 79, 83].entries()) {
      bell(output, { at: at + i * 0.1, pitch, length: 1.1, gain: 0.15 });
    }
    for (const pitch of [55, 62, 71]) {
      tone(output, { at: at + 0.1, pitch, length: 1.7, gain: 0.07, wave: 'triangle', attack: 0.3 });
    }
  },
  /** Povýšení, diplom a další úspěchy. */
  fanfare: (output, at) => {
    for (const [i, pitch] of [60, 64, 67].entries()) {
      brass(output, { at: at + i * 0.12, pitch: pitch + 7, length: 0.2, gain: 0.2 });
    }
    for (const pitch of [60, 67, 72, 76]) {
      brass(output, { at: at + 0.4, pitch, length: 1.1, gain: 0.13 });
    }
    bell(output, { at: at + 0.42, pitch: 88, length: 1.2, gain: 0.08 });
  },
  /** Změna pro celý svět: trend nebo poslední kola. */
  horn: (output, at) => {
    brass(output, { at, pitch: 57, length: 0.32, gain: 0.2 });
    brass(output, { at: at + 0.3, pitch: 64, length: 0.95, gain: 0.2 });
    brass(output, { at: at + 0.3, pitch: 52, length: 0.95, gain: 0.12 });
  },
  finish: (output, at) => {
    for (const [i, pitch] of [60, 64, 67, 72, 67, 72, 76].entries()) {
      brass(output, { at: at + i * 0.15, pitch, length: 0.26, gain: 0.18 });
    }
    for (const pitch of [48, 60, 67, 72, 76, 79]) {
      brass(output, { at: at + 1.1, pitch, length: 2.2, gain: 0.1 });
    }
    for (const delay of [1.3, 1.9, 2.4]) {
      hit(output, {
        at: at + delay,
        length: 0.8,
        gain: 0.4,
        frequency: 180,
        toFrequency: 60,
        type: 'lowpass',
      });
      hit(output, {
        at: at + delay + 0.12,
        length: 0.9,
        gain: 0.07,
        frequency: 4200,
        sharpness: 0.5,
      });
    }
  },
} as const satisfies Record<string, Recipe>;

export type CueName = keyof typeof CUES;
