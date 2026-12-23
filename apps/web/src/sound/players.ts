import {
  envelopeOf,
  type InstrumentName,
  rootOf,
  sampleKey,
  type Wave,
  waveOf,
} from './instruments.ts';
import type { Output } from './synth.ts';

/** Přehrává vzorky nástrojů přes Web Audio; slouží zvukům událostí, hudba se míchá předem. */
interface Sample {
  buffer: AudioBuffer;
  loopFrom: number | undefined;
}

const samples = new Map<string, Sample>();

export function bufferOf({ rate, channels }: Pick<Wave, 'rate' | 'channels'>): AudioBuffer {
  const buffer = new AudioBuffer({
    length: channels[0]?.length ?? 1,
    numberOfChannels: channels.length,
    sampleRate: rate,
  });
  for (const [i, data] of channels.entries()) buffer.copyToChannel(data, i);
  return buffer;
}

/** Uloží spočítaný vzorek; slouží pak po celou dobu, i po návratu do další hry. */
export function keep(name: InstrumentName, root: number, wave: Wave): Sample {
  const sample = { buffer: bufferOf(wave), loopFrom: wave.loopFrom };
  samples.set(sampleKey(name, root), sample);
  return sample;
}

/** Které vzorky jsou v paměti a kolik zabírají bajtů. */
export function sampleStats(): { names: string[]; bytes: number } {
  const sizes = [...samples.values()].map(
    ({ buffer }) => buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT,
  );
  return { names: [...samples.keys()], bytes: sizes.reduce((sum, size) => sum + size, 0) };
}

export interface Strum {
  at: number;
  /** Výška v MIDI číslech, může být i mezi půltóny. */
  pitch: number;
  gain: number;
  /** Jak dlouho tón zní v sekundách; bez hodnoty dozní sám. */
  length?: number | undefined;
  /** Kde zní: -1 vlevo, 1 vpravo. */
  pan?: number;
}

/** Zahraje jeden tón nástroje. */
export function strike({ context, out }: Output, name: InstrumentName, note: Strum): void {
  const { at, pitch, gain, length, pan } = note;
  const { attack, release } = envelopeOf(name);
  const root = rootOf(name, pitch);
  const { buffer, loopFrom } =
    samples.get(sampleKey(name, root)) ?? keep(name, root, waveOf(name, root));
  const source = context.createBufferSource();
  const level = context.createGain();
  source.buffer = buffer;
  source.playbackRate.value = 2 ** ((pitch - root) / 12);
  source.connect(level);
  let last: AudioNode = level;
  if (pan) {
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    last = level.connect(panner);
  }
  last.connect(out);
  if (attack === undefined) level.gain.value = gain;
  else {
    level.gain.value = 0;
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(gain, at + Math.min(attack, (length ?? 1) * 0.7));
  }
  if (loopFrom === undefined) source.start(at);
  else {
    source.loop = true;
    source.loopStart = loopFrom;
    // Skupina hráčů začíná pokaždé jinde, jinak by se opakoval tentýž okamžik smyčky.
    source.start(at, loopFrom === 0 ? (at * 0.37 + pitch * 0.61) % buffer.duration : 0);
  }
  if (length !== undefined) {
    level.gain.setTargetAtTime(0, at + length, release);
    source.stop(at + length + release * 6);
  }
  // Po dohrání se uzly odpojí hned, nečekají na úklid paměti.
  source.onended = () => last.disconnect();
}
