/** Kam a kdy hrát; čas je v hodinách zvukového kontextu. */
export interface Output {
  context: BaseAudioContext;
  out: AudioNode;
}

interface Note {
  at: number;
  /** Výška v MIDI číslech, 69 je komorní A. */
  pitch: number;
  /** Výška na konci tónu, když má klouzat. */
  toPitch?: number;
  length: number;
  gain: number;
  wave?: OscillatorType;
  attack?: number;
  /** Horní mez zabarvení v Hz. */
  soft?: number;
}

const QUIET = 0.0001;

export const frequencyOf = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);

export function tone({ context, out }: Output, note: Note): void {
  const { at, pitch, toPitch, length, gain, wave = 'sine', attack = 0.005, soft } = note;
  const source = context.createOscillator();
  const level = context.createGain();
  source.type = wave;
  source.frequency.setValueAtTime(frequencyOf(pitch), at);
  if (toPitch !== undefined) {
    source.frequency.exponentialRampToValueAtTime(frequencyOf(toPitch), at + length);
  }
  level.gain.setValueAtTime(QUIET, at);
  level.gain.exponentialRampToValueAtTime(gain, at + attack);
  level.gain.exponentialRampToValueAtTime(QUIET, at + length);
  if (soft === undefined) source.connect(level);
  else {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = soft;
    source.connect(filter).connect(level);
  }
  level.connect(out);
  source.start(at);
  source.stop(at + length + 0.02);
}

/** Zvonivý tón: základ a dvě tišší složky, které doznějí dřív. */
export function bell(output: Output, note: Omit<Note, 'wave' | 'toPitch' | 'soft'>): void {
  tone(output, note);
  tone(output, {
    ...note,
    pitch: note.pitch + 12,
    gain: note.gain * 0.36,
    length: note.length * 0.6,
  });
  tone(output, {
    ...note,
    pitch: note.pitch + 28,
    gain: note.gain * 0.13,
    length: note.length * 0.3,
  });
}

/** Měkký dechový tón pro fanfáry. */
export function brass(output: Output, note: Omit<Note, 'wave' | 'toPitch'>): void {
  const soft = frequencyOf(note.pitch) * 3;
  tone(output, { attack: 0.03, ...note, wave: 'sawtooth', soft, gain: note.gain * 0.6 });
  tone(output, { attack: 0.03, ...note, wave: 'triangle', soft, gain: note.gain * 0.6 });
}

interface Hit {
  at: number;
  length: number;
  gain: number;
  frequency: number;
  toFrequency?: number;
  type?: BiquadFilterType;
  sharpness?: number;
  attack?: number;
}

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Sekunda šumu; opakovatelná řada stačí, ucho rozdíl nepozná. */
function noiseOf(context: BaseAudioContext): AudioBuffer {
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

/** Úder, šustnutí nebo šum podle filtru a délky. */
export function hit({ context, out }: Output, options: Hit): void {
  const { at, length, gain, frequency, toFrequency, sharpness = 1, attack = 0.002 } = options;
  const source = context.createBufferSource();
  source.buffer = noiseOf(context);
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = options.type ?? 'bandpass';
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

/** Ozvěna malého náměstí: doznívající šum jako odezva prostoru. */
export function roomOf(context: BaseAudioContext): ConvolverNode {
  const length = Math.floor(context.sampleRate * 1.3);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  let state = 7;
  for (const channel of [0, 1]) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      state = (state * 48271) % 2147483647;
      data[i] = ((state / 2147483647) * 2 - 1) * (1 - i / length) ** 3.2;
    }
  }
  const room = context.createConvolver();
  room.buffer = buffer;
  return room;
}
