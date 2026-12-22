import type { RngState, RngStream } from './types.ts';

type Words = [number, number, number, number];

function hashSeed(text: string): Words {
  let a = 1779033703;
  let b = 3144134277;
  let c = 1013904242;
  let d = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = b ^ Math.imul(a ^ code, 597399067);
    b = c ^ Math.imul(b ^ code, 2869860233);
    c = d ^ Math.imul(c ^ code, 951274213);
    d = a ^ Math.imul(d ^ code, 2716044179);
  }
  return [a >>> 0, b >>> 0, c >>> 0, d >>> 0];
}

/** Jeden krok sfc32; mění předaný stav a vrací 32bitové číslo. */
function nextWord(words: Words): number {
  const [a, b, c, d] = words;
  const t = (((a + b) | 0) + d) | 0;
  words[0] = (b ^ (b >>> 9)) >>> 0;
  words[1] = (c + (c << 3)) >>> 0;
  words[2] = (((c << 21) | (c >>> 11)) + t) >>> 0;
  words[3] = (d + 1) >>> 0;
  return t >>> 0;
}

const WARM_UP = 16;

export function createRng(seed: string, seats: number): RngState {
  const streams: RngStream[] = ['world'];
  for (let seat = 0; seat < seats; seat++) streams.push(`seat:${seat}`);
  const state: RngState = {};
  for (const stream of streams) {
    const words = hashSeed(`${seed}/${stream}`);
    for (let i = 0; i < WARM_UP; i++) nextWord(words);
    state[stream] = words;
  }
  return state;
}

/** Rovnoměrné celé číslo 0 až n-1. */
export function nextInt(rng: RngState, stream: RngStream, n: number): number {
  const words = rng[stream];
  if (!words) throw new Error(`Neznámý proud náhody: ${stream}`);
  return Math.floor((nextWord(words) / 4294967296) * n);
}

export function shuffle<T>(rng: RngState, stream: RngStream, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = nextInt(rng, stream, i + 1);
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}

/** Vybere různé položky; je-li jich málo, vrátí všechny. */
export function sample<T>(rng: RngState, stream: RngStream, items: readonly T[], n: number): T[] {
  return shuffle(rng, stream, items).slice(0, n);
}
