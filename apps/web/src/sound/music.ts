import type { Region } from '../scene/world/terrain.ts';
import { bell, type Output, tone } from './synth.ts';

interface Theme {
  /** Dob za minutu. */
  tempo: number;
  /** Akordy po taktech, spodní tón první. */
  chords: readonly (readonly number[])[];
  /** Osm kroků taktu; číslo je pořadí tónu v akordu, `null` je pomlka. */
  motif: readonly (number | null)[];
  answer: readonly (number | null)[];
  lead: 'bell' | 'pluck' | 'keys';
}

/** Každá čtvrť má vlastní motiv, tempo a nástroj (DESIGN.md kap. 8). */
export const THEMES: Readonly<Record<Region, Theme>> = {
  campus: {
    tempo: 104,
    chords: [
      [53, 60, 65, 69],
      [50, 57, 65, 69],
      [46, 58, 62, 65],
      [48, 60, 64, 67],
    ],
    motif: [2, null, 3, null, 1, 2, null, 3],
    answer: [3, null, 2, null, 1, null, null, null],
    lead: 'pluck',
  },
  center: {
    tempo: 96,
    chords: [
      [50, 57, 61, 66],
      [47, 57, 62, 66],
      [52, 55, 62, 67],
      [45, 55, 61, 64],
    ],
    motif: [null, 3, null, 2, 3, null, 1, null],
    answer: [2, null, null, 3, null, 1, null, null],
    lead: 'keys',
  },
  finance: {
    tempo: 100,
    chords: [
      [45, 55, 60, 64],
      [50, 54, 60, 64],
      [43, 54, 59, 62],
      [48, 55, 59, 64],
    ],
    motif: [3, null, null, 2, null, 3, null, 1],
    answer: [null, 2, null, 3, null, null, null, null],
    lead: 'keys',
  },
  suburb: {
    tempo: 88,
    chords: [
      [43, 59, 62, 67],
      [47, 59, 62, 66],
      [48, 60, 64, 67],
      [50, 57, 62, 66],
    ],
    motif: [1, null, 2, null, 3, null, 2, null],
    answer: [3, null, null, 2, 1, null, null, null],
    lead: 'bell',
  },
  techpark: {
    tempo: 108,
    chords: [
      [52, 59, 64, 67],
      [48, 60, 64, 67],
      [43, 59, 62, 67],
      [50, 57, 62, 66],
    ],
    motif: [1, 2, 3, 2, 1, 2, 3, null],
    answer: [3, 2, 1, null, 3, 2, 1, null],
    lead: 'bell',
  },
  outskirts: {
    tempo: 92,
    chords: [
      [48, 60, 64, 67],
      [53, 60, 65, 69],
      [45, 60, 64, 69],
      [53, 60, 65, 69],
    ],
    motif: [1, null, 3, null, 2, null, null, 1],
    answer: [2, null, 3, 2, null, null, null, null],
    lead: 'pluck',
  },
  country: {
    tempo: 84,
    chords: [
      [50, 62, 66, 69],
      [45, 61, 64, 69],
      [47, 59, 62, 66],
      [43, 59, 62, 67],
    ],
    motif: [1, 2, 3, null, 2, null, 1, null],
    answer: [3, null, 2, 1, null, null, 2, null],
    lead: 'pluck',
  },
  coast: {
    tempo: 76,
    chords: [
      [45, 61, 64, 68],
      [50, 61, 66, 69],
      [45, 61, 64, 68],
      [52, 59, 62, 68],
    ],
    motif: [3, null, null, 2, null, null, 1, null],
    answer: [null, null, 2, null, null, 3, null, null],
    lead: 'keys',
  },
  island: {
    tempo: 80,
    chords: [
      [43, 59, 62, 66],
      [48, 60, 64, 67],
      [50, 62, 66, 69],
      [43, 59, 62, 67],
    ],
    motif: [2, null, 3, null, 1, null, 2, null],
    answer: [1, null, 2, 3, null, null, 1, null],
    lead: 'pluck',
  },
};

export const BEATS = 4;
const STEPS = 8;
/** Po osmi taktech s melodií si čtyři odpočine, aby hudba neunavila. */
const CYCLE = 12;
const SINGING = 8;

export interface MusicNote {
  /** Osminový krok taktu. */
  step: number;
  pitch: number;
  voice: 'bass' | 'pad' | 'lead';
}

/** Noty jednoho taktu; stejný takt zní vždy stejně. */
export function barOf(region: Region, bar: number): MusicNote[] {
  const theme = THEMES[region];
  const chord = theme.chords[bar % theme.chords.length] ?? [];
  const [bass = 48, ...upper] = chord;
  const notes: MusicNote[] = [
    { step: 0, pitch: bass - 12, voice: 'bass' },
    { step: 5, pitch: bass, voice: 'bass' },
    ...upper.map((pitch) => ({ step: 0, pitch, voice: 'pad' as const })),
  ];
  if (bar % CYCLE >= SINGING) return notes;
  const line = bar % 2 === 0 ? theme.motif : theme.answer;
  for (const [step, degree] of line.entries()) {
    const pitch = degree === null ? undefined : chord[degree];
    if (pitch !== undefined) notes.push({ step, pitch: pitch + 12, voice: 'lead' });
  }
  return notes;
}

export const barSeconds = (region: Region): number => (BEATS * 60) / THEMES[region].tempo;

export function playBar(output: Output, region: Region, bar: number, at: number): void {
  const { lead } = THEMES[region];
  const seconds = barSeconds(region);
  for (const { step, pitch, voice } of barOf(region, bar)) {
    const time = at + (step / STEPS) * seconds;
    if (voice === 'bass') {
      tone(output, { at: time, pitch, length: 0.85, gain: 0.2, wave: 'triangle', attack: 0.012 });
    } else if (voice === 'pad') {
      tone(output, {
        at: time,
        pitch,
        length: seconds * 1.05,
        gain: 0.045,
        wave: 'triangle',
        attack: seconds * 0.3,
      });
    } else if (lead === 'bell') {
      bell(output, { at: time, pitch, length: 0.9, gain: 0.085 });
    } else if (lead === 'pluck') {
      tone(output, { at: time, pitch, length: 0.5, gain: 0.13, wave: 'sawtooth', soft: 1500 });
    } else {
      tone(output, { at: time, pitch, length: 0.8, gain: 0.1, attack: 0.01 });
      tone(output, { at: time, pitch: pitch + 12, length: 0.35, gain: 0.03 });
    }
  }
}
