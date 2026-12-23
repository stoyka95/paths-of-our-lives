/** Kam a kdy hrát; čas je v hodinách zvukového kontextu. */
export interface Output {
  context: BaseAudioContext;
  out: AudioNode;
}

interface Note {
  at: number;
  /** Výška v MIDI číslech, 69 je komorní A. */
  pitch: number;
  length: number;
  gain: number;
  attack?: number;
}

const QUIET = 0.0001;

export const frequencyOf = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);

function tone({ context, out }: Output, note: Note): void {
  const { at, pitch, length, gain, attack = 0.005 } = note;
  const source = context.createOscillator();
  const level = context.createGain();
  source.frequency.value = frequencyOf(pitch);
  level.gain.setValueAtTime(QUIET, at);
  level.gain.exponentialRampToValueAtTime(gain, at + attack);
  level.gain.exponentialRampToValueAtTime(QUIET, at + length);
  source.connect(level).connect(out);
  source.start(at);
  source.stop(at + length + 0.02);
}

/** Vibrafon ze tří čistých tónů: vyšší složky jsou tišší a doznějí dřív. */
const BELL = [
  [0, 1, 1],
  [24, 0.16, 0.4],
  [12, 0.12, 0.7],
] as const;

/** Zvonek bez předem spočítaných vzorků; používá ho i telefon, který jich moc stáhnout nemá. */
export function bell(output: Output, note: Note): void {
  for (const [shift, gain, length] of BELL) {
    tone(output, {
      ...note,
      pitch: note.pitch + shift,
      gain: note.gain * gain,
      length: note.length * length,
    });
  }
}

interface Hit {
  at: number;
  length: number;
  gain: number;
  frequency: number;
  toFrequency?: number;
  sharpness?: number;
  attack?: number;
}

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Sekunda šumu; opakovatelná řada stačí, ucho rozdíl nepozná. */
function hissOf(context: BaseAudioContext): AudioBuffer {
  const known = noises.get(context);
  if (known) return known;
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  let state = 1;
  for (let i = 0; i < data.length; i++) {
    state = (state * 48271) % 2147483647;
    data[i] = (state / 2147483647) * 2 - 1;
  }
  noises.set(context, buffer);
  return buffer;
}

/** Šustnutí, jehož barva se během znění posouvá. */
export function hit({ context, out }: Output, options: Hit): void {
  const { at, length, gain, frequency, toFrequency, sharpness = 1, attack = 0.002 } = options;
  const source = context.createBufferSource();
  source.buffer = hissOf(context);
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = sharpness;
  filter.frequency.setValueAtTime(frequency, at);
  if (toFrequency) filter.frequency.exponentialRampToValueAtTime(toFrequency, at + length);
  const level = context.createGain();
  level.gain.setValueAtTime(QUIET, at);
  level.gain.exponentialRampToValueAtTime(gain, at + attack);
  level.gain.exponentialRampToValueAtTime(QUIET, at + length);
  source.connect(filter).connect(level).connect(out);
  source.start(at, (at * 7.3) % 0.9);
  source.stop(at + length + 0.02);
}
