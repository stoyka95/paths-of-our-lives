import type { Region } from '../scene/world/terrain.ts';
import { ring } from './chime.ts';
import { Conductor } from './conductor.ts';
import { CUE_NAMES, type CueName, playCue } from './cues.ts';
import { buildDesk, type Desk } from './desk.ts';
import { waveOf } from './instruments.ts';
import { mixBar } from './mixer.ts';
import { barOf, barSeconds, CYCLE, INTRO, keyShift, type MusicNote, THEMES } from './music.ts';
import { bufferOf, keep, sampleStats } from './players.ts';
import { DEFAULT_SOUND } from './store.ts';
import { cueSamples } from './warmup.ts';

/**
 * Vykreslí hudbu a zvuky do souboru stejným pultem, jaký hraje ve hře. Slouží jen nástroji
 * `pnpm sounds`, do hry se nestahuje.
 */
const RATE = 48_000;
export interface Take {
  /** Zvuk ve formátu WAV jako base64. */
  wav: string;
  marks: { name: string; at: number }[];
  /** Kolik milisekund hlavního vlákna stál jeden takt nebo zvuk. */
  costs: number[];
  /** Kolik milisekund vedlejšího vlákna stálo smíchat jeden takt. */
  mixes?: number[];
  /** Kolikrát rychleji než ve skutečnosti se zvuk spočítal. */
  speed: number;
  samples: { names: string[]; bytes: number };
}

type Marks = Take['marks'];

async function encode(buffer: AudioBuffer): Promise<string> {
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const size = buffer.length * 4;
  const view = new DataView(new ArrayBuffer(44 + size));
  const word = (at: number, text: string) => {
    for (const [i, letter] of [...text].entries()) view.setUint8(at + i, letter.charCodeAt(0));
  };
  word(0, 'RIFF');
  view.setUint32(4, 36 + size, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, size, true);
  for (const [c, data] of channels.entries()) {
    for (let i = 0; i < data.length; i++) {
      const value = Math.max(-1, Math.min(1, data[i] ?? 0));
      view.setInt16(44 + i * 4 + c * 2, Math.round(value * 32_767), true);
    }
  }
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([view]));
  });
  return url.slice(url.indexOf(',') + 1);
}

async function render(
  length: number,
  volumes: { effects: number; music: number },
  prepare: (desk: Desk) => void,
): Promise<Pick<Take, 'wav' | 'speed' | 'samples'>> {
  const context = new OfflineAudioContext(2, Math.ceil(length * RATE), RATE);
  const desk = buildDesk(context);
  desk.setVolumes(volumes.effects, volumes.music);
  prepare(desk);
  const started = performance.now();
  const buffer = await context.startRendering();
  const speed = (length * 1000) / (performance.now() - started);
  return { wav: await encode(buffer), speed, samples: sampleStats() };
}

interface Visit {
  region: Region;
  bars: number;
}

/** Zahraje takty za sebou tak, jak je ve hře posílá `speaker.ts`. */
function perform({ music }: Desk, visits: readonly Visit[], start: number) {
  const conductor = new Conductor();
  const marks: Marks = [];
  const costs: number[] = [];
  const mixes: number[] = [];
  let at = start;
  for (const wanted of visits.flatMap(({ region, bars }) =>
    Array.from({ length: bars }, () => region),
  )) {
    const { region, bar, isEntry } = conductor.next(wanted);
    if (marks.at(-1)?.name !== region) marks.push({ name: region, at });
    const began = performance.now();
    const mixed = mixBar(region, bar, isEntry);
    const ready = performance.now();
    const source = music.context.createBufferSource();
    source.buffer = bufferOf(mixed);
    source.connect(music.out);
    source.start(at - mixed.lead);
    costs.push(performance.now() - ready);
    mixes.push(ready - began);
    at += barSeconds(region);
  }
  return { marks, costs, mixes };
}

const lengthOf = (visits: readonly Visit[]) =>
  visits.reduce((sum, { region, bars }) => sum + bars * barSeconds(region), 0);

/** Ukázka: osm až deset taktů z každé čtvrti za sebou i s přechody. */
export function tour(volumes = DEFAULT_SOUND): Promise<Take> {
  const visits = (Object.keys(THEMES) as Region[]).map((region, i) => ({
    region,
    // První čtvrť má navíc předehru; celkem 20 až 25 sekund z každé.
    bars: (Math.round(22 / barSeconds(region) / 2) + (i === 0 ? 1 : 0)) * 2,
  }));
  return concert(visits, volumes);
}

/** Celá skladba jedné čtvrti. */
export const whole = (region: Region): Promise<Take> =>
  concert([{ region, bars: CYCLE - INTRO }], DEFAULT_SOUND);

async function concert(
  visits: readonly Visit[],
  volumes: { effects: number; music: number },
): Promise<Take> {
  let result: Pick<Take, 'marks' | 'costs' | 'mixes'> = { marks: [], costs: [] };
  const take = await render(lengthOf(visits) + 3, volumes, (desk) => {
    result = perform(desk, visits, 0.3);
  });
  return { ...take, ...result };
}

/** Délka děje a hod podle toho, jak je pouští hra. */
const LENGTHS: Partial<Record<CueName, number>> = { wheel: 2.7, engine: 2.6 };
const SEEDS: Partial<Record<CueName, number>> = { wheel: 7, dice: 5 };
const SPACES: Partial<Record<CueName, number>> = { finish: 8, retire: 5, wedding: 5, wheel: 5 };

function cue(desk: Desk, name: CueName, at: number, take: number, key: number): void {
  playCue(desk, name, { at, seconds: LENGTHS[name] ?? 0, seed: SEEDS[name] ?? 0, take, key });
}

/** Všechny zvuky po sobě, na konci zvonění telefonu. */
export async function catalogue(): Promise<Take> {
  const marks: Marks = [];
  const costs: number[] = [];
  let end = 0.5;
  for (const name of CUE_NAMES) {
    marks.push({ name, at: end });
    end += SPACES[name] ?? 4;
  }
  marks.push({ name: 'chime', at: end });
  const take = await render(end + 3, DEFAULT_SOUND, (desk) => {
    for (const [i, name] of CUE_NAMES.entries()) {
      const before = performance.now();
      cue(desk, name, marks[i]?.at ?? 0, 0, 0);
      costs.push(performance.now() - before);
    }
    const { context } = desk;
    const out = context.createGain();
    out.gain.value = DEFAULT_SOUND.effects;
    out.connect(context.destination);
    ring(context, out, end);
  });
  return { ...take, marks, costs };
}

/** Nejhorší případ: hudba i zvuky naplno a velké chvíle těsně za sebou. */
export async function crush(): Promise<Take> {
  const region: Region = 'techpark';
  const names: readonly CueName[] = ['dice', 'jackpot', 'fanfare', 'wedding', 'horn', 'finish'];
  const marks: Marks = [];
  let costs: number[] = [];
  const take = await render(34, { effects: 1, music: 1 }, (desk) => {
    costs = perform(desk, [{ region, bars: 14 }], 0.3).costs;
    for (const [i, name] of names.entries()) {
      const at = 5 + i * 3.5;
      marks.push({ name, at });
      cue(desk, name, at, i, keyShift(region));
      cue(desk, 'coin', at + 0.2, i, keyShift(region));
    }
  });
  return { ...take, marks, costs };
}

/**
 * Zahraje všechny zvuky ve všech tóninách a obměnách a vrátí vzorky, které nebyly připravené
 * předem. Ty by se ve hře počítaly až při zahrání a zdržely snímek.
 */
export function unprepared(): string[] {
  for (const [name, root] of cueSamples()) keep(name, root, waveOf(name, root));
  const prepared = new Set(sampleStats().names);
  const desk = buildDesk(new OfflineAudioContext(2, RATE, RATE));
  for (const region of Object.keys(THEMES) as Region[]) {
    for (const name of CUE_NAMES) {
      for (let take = 0; take < 12; take++) cue(desk, name, 0.1, take, keyShift(region));
    }
  }
  return sampleStats().names.filter((name) => !prepared.has(name));
}

/** Noty celé skladby pro kontrolu souzvuků. */
export const sheet = (region: Region): { seconds: number; bars: MusicNote[][] } => ({
  seconds: barSeconds(region),
  bars: Array.from({ length: CYCLE * 2 }, (_, bar) => barOf(region, bar)),
});
