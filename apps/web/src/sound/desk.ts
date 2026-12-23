import { filter, noiseOf } from './dsp.ts';
import type { Output } from './synth.ts';

/** Kolik zvuků událostí jde do dozvuku; hudba ho má už v sobě. */
const EFFECTS_ROOM = 0.22;
const ROOM_SECONDS = 1.1;
/** Změna hlasitosti bez lupnutí. */
const GLIDE = 0.05;

export interface Desk {
  context: BaseAudioContext;
  effects: Output;
  music: Output;
  setVolumes(effects: number, music: number): void;
  /** Na velkou chvíli hudba ustoupí a pak se plynule vrátí. */
  duck(at: number, seconds: number, share: number): void;
  /** Hudba dozní do ticha, nebo se od okamžiku `at` zase ozve. */
  fade(at: number, isOn: boolean): void;
}

/** Odezva malého sálu v jednom kanálu; výšky v ní zmizí dřív než středy. */
function roomOf(context: BaseAudioContext): ConvolverNode {
  const rate = context.sampleRate;
  const length = Math.floor(rate * ROOM_SECONDS);
  const noise = noiseOf(length, 7);
  const dark = filter(noise.slice(), rate, 'lowpass', 1800);
  const bright = filter(noise, rate, 'lowpass', 4800);
  const buffer = context.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const time = i / rate;
    const shape = Math.min(1, time / 0.012) * (1 - i / length);
    const high = (bright[i] ?? 0) * Math.exp(-time * 9);
    data[i] = shape * (high + (dark[i] ?? 0) * 1.5 * Math.exp(-time * 4.5));
  }
  const room = context.createConvolver();
  // Jeden kanál stojí proti dvěma polovinu výpočtu.
  room.channelCount = 1;
  room.channelCountMode = 'explicit';
  room.buffer = buffer;
  return room;
}

/** Poslední pojistka za omezovačem: nad 60 % se vlna zaoblí a nikdy nepřekročí 85 %. */
function ceilingOf(context: BaseAudioContext): WaveShaperNode {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    const over = Math.abs(x) - 0.6;
    curve[i] = over <= 0 ? x : Math.sign(x) * (0.6 + 0.28 * Math.tanh(over / 0.28));
  }
  const shaper = context.createWaveShaper();
  shaper.curve = curve;
  return shaper;
}

/** Zvukový pult: hudba a zvuky ústí do společného omezovače, který nedovolí zkreslení. */
export function buildDesk(context: BaseAudioContext): Desk {
  const gain = (value: number, ...into: AudioNode[]) => {
    const node = context.createGain();
    node.gain.value = value;
    for (const target of into) node.connect(target);
    return node;
  };
  const side = (pan: number, into: AudioNode) => {
    const node = context.createStereoPanner();
    node.pan.value = pan;
    node.connect(into);
    return node;
  };

  const ceiling = ceilingOf(context);
  ceiling.connect(context.destination);
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 6;
  limiter.ratio.value = 10;
  limiter.release.value = 0.18;
  limiter.connect(ceiling);

  // Dozvuk jde vlevo hned a vpravo o chvilku později: ucho z toho složí prostor.
  const room = roomOf(context);
  const late = context.createDelay(0.1);
  late.delayTime.value = 0.017;
  room.connect(side(-0.75, limiter));
  room.connect(late).connect(side(0.75, limiter));

  const effects = gain(0, limiter, gain(EFFECTS_ROOM, room));
  const veil = gain(1, limiter);
  const music = gain(0, veil);

  return {
    context,
    effects: { context, out: effects },
    music: { context, out: music },
    setVolumes(effectsVolume, musicVolume) {
      const now = context.currentTime;
      effects.gain.setTargetAtTime(effectsVolume, now, GLIDE);
      music.gain.setTargetAtTime(musicVolume, now, GLIDE);
    },
    duck(at, seconds, share) {
      veil.gain.cancelScheduledValues(at);
      veil.gain.setTargetAtTime(share, at, 0.06);
      veil.gain.setTargetAtTime(1, at + seconds, 0.5);
    },
    fade(at, isOn) {
      veil.gain.cancelScheduledValues(at);
      veil.gain.setTargetAtTime(isOn ? 1 : 0, at, isOn ? 0.02 : 0.4);
    },
  };
}
