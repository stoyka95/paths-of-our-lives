import {
  ensemble,
  filter,
  levelPeak,
  levelTone,
  noiseOf,
  type Partial,
  ring,
  type Samples,
  string,
  TAU,
  trim,
} from './dsp.ts';
import { frequencyOf } from './synth.ts';

/** Vzorky bez ostrých výšek nepotřebují plnou kvalitu; nižší kmitočet šetří paměť i výpočet. */
const RATE = 32_000;
const SOFT_RATE = 24_000;
const LOOP_SIZE = 2 ** 16;
/** Nad touto mezí už složky jen syčí. */
const HIGHEST = 7500;

export interface Wave {
  rate: number;
  channels: readonly Samples[];
  /** Od které sekundy se vzorek opakuje; bez hodnoty dozní sám. */
  loopFrom?: number;
}

interface Instrument {
  /** Rozsah, pro který se počítají vzorky, a jejich rozestup v půltónech. */
  low: number;
  high: number;
  step: number;
  make: (pitch: number) => Wave;
  /** Náběh a doznění v sekundách; platí jen pro nástroje, které drží tón. */
  attack?: number;
  release?: number;
}

const seconds = (length: number) => new Float32Array(Math.floor(length * RATE));

/** Vyšší tóny doznívají dřív. */
const agedBy = (pitch: number) => 2 ** ((69 - pitch) / 24);

/** Krátký úder paličky nebo prstu na začátku tónu. */
function touch(into: Samples, frequency: number, gain: number, length: number, seed = 5): void {
  const size = Math.floor(length * RATE);
  const noise = filter(noiseOf(size, seed), RATE, 'bandpass', frequency, 0.8);
  for (let i = 0; i < size && i < into.length; i++) {
    into[i] = (into[i] ?? 0) + (noise[i] ?? 0) * gain * (1 - i / size) ** 2;
  }
}

interface Strike {
  partials: readonly Partial[];
  length: number;
  noise?: readonly [frequency: number, gain: number, length: number];
  soft?: number;
  /** Úder bez výšky se vyrovnává podle špičky, tón podle hlasitosti. */
  isDrum?: boolean;
}

/** Rozezvučené těleso: kalimba, zvonek, basová struna i kostka na stole. */
const struck =
  ({ partials, length, noise, soft, isDrum }: Strike) =>
  (pitch: number): Wave => {
    const age = Math.min(1.8, Math.max(0.4, agedBy(pitch)));
    const data = seconds(length * age);
    const aged = partials.map(([ratio, gain, decay]) => [ratio, gain, decay * age] as const);
    ring(data, RATE, frequencyOf(pitch), aged, HIGHEST);
    if (noise) touch(data, ...noise);
    if (soft) filter(data, RATE, 'lowpass', soft);
    trim([data], RATE, [0.0015, length * age * 0.3]);
    if (isDrum) levelPeak([data]);
    else levelTone([data], RATE);
    return { rate: RATE, channels: [data] };
  };

/** Elektrické piano: měkká kmitočtová modulace a krátké cinknutí jazýčku. */
function electricPiano(pitch: number): Wave {
  const length = Math.min(3.2, Math.max(1.3, 2.3 * agedBy(pitch) ** 0.8));
  const data = seconds(length);
  const step = (TAU * frequencyOf(pitch)) / RATE;
  const bright = Math.min(1.45, Math.max(0.55, 1.6 - (pitch - 40) / 55));
  const tineRatio = [14, 7, 4].find((ratio) => frequencyOf(pitch) * ratio < 5800) ?? 2;
  const fall = (time: number) => Math.exp(-1 / (time * RATE));
  const [toBody, toLong, toTine, toBark] = [0.22, length / 3.4, 0.07, 0.4].map(fall) as [
    number,
    number,
    number,
    number,
  ];
  let [body, long, tine, bark] = [0.35, 0.65, 0.15, 0.8];
  for (let i = 0; i < data.length; i++) {
    const phase = step * i;
    const wave = Math.sin(phase + bright * (0.25 + bark) * Math.sin(phase));
    data[i] = wave * (body + long) + Math.sin(phase * tineRatio) * tine;
    body *= toBody;
    long *= toLong;
    tine *= toTine;
    bark *= toBark;
  }
  touch(data, 700, 0.12, 0.012);
  trim([data], RATE, [0.003, length * 0.3]);
  levelTone([data], RATE);
  return { rate: RATE, channels: [data] };
}

/** Struna s dutým tělem kytary; `sustain` rozliší volný tón a tlumený úder. */
const guitar =
  (sustain: number, softness: number, position: number) =>
  (pitch: number): Wave => {
    const held = sustain * agedBy(pitch);
    const length = Math.min(2.6, held * 0.8);
    const frequency = frequencyOf(pitch);
    const data = string(Math.floor(length * RATE), RATE, frequency, {
      position,
      softness,
      sustain: held,
      damping: 0.32,
    });
    const bodies = [
      [112, 0.5],
      [218, 0.4],
      [430, 0.25],
    ] as const;
    const dry = data.slice();
    for (const [resonance, gain] of bodies) {
      const wet = filter(dry.slice(), RATE, 'bandpass', resonance, 2.5);
      for (let i = 0; i < data.length; i++) data[i] = (data[i] ?? 0) + (wet[i] ?? 0) * gain;
    }
    filter(data, RATE, 'lowpass', 6200);
    trim([data], RATE, [0.0015, length * 0.3]);
    levelTone([data], RATE, 0, Math.min(0.4, length * 0.5));
    return { rate: RATE, channels: [data] };
  };

const LOOP_SECONDS = 1.92;
/** Kolikrát se hlas ve smyčce zachvěje; celé číslo, aby smyčka navazovala. */
const WAVES = 10;

interface Voice {
  /** Síla celých násobků základního tónu. */
  colour: readonly number[];
  /** Hloubka chvění v půltónech a podíl dechu. */
  vibrato: number;
  breath: number;
}

/** Držený hlas (flétna, klarinet): nasazení je rovné, chvění přijde až po chvíli. */
const sung =
  ({ colour, vibrato, breath }: Voice) =>
  (pitch: number): Wave => {
    const loop = Math.floor(LOOP_SECONDS * RATE);
    const start = Math.floor(0.45 * RATE);
    const data = new Float32Array(start + loop);
    // Do smyčky se musí vejít celý počet kmitů, jinak by lupala.
    const cycles = Math.round(frequencyOf(pitch) * LOOP_SECONDS);
    const loudest = colour.filter((_, i) => frequencyOf(pitch) * (i + 1) < HIGHEST);
    const depth = ((2 ** (vibrato / 12) - 1) * cycles) / WAVES;
    // Dvakrát tentýž šum: filtr se na první polovině rozběhne a druhá pak navazuje sama na sebe.
    const once = noiseOf(loop, 23);
    const twice = new Float32Array(loop * 2);
    twice.set(once);
    twice.set(once, loop);
    const air = filter(twice, RATE, 'bandpass', Math.min(3200, frequencyOf(pitch) * 2.5), 0.9);
    for (let i = 0; i < data.length; i++) {
      const share = (i - start) / loop;
      const settle = Math.min(1, i / start) ** 2;
      const phase = TAU * share * cycles - depth * settle * Math.cos(TAU * share * WAVES);
      const twiceCos = 2 * Math.cos(phase);
      let before = 0;
      let now = Math.sin(phase);
      let sum = 0;
      for (const gain of loudest) {
        sum += gain * now;
        const next = twiceCos * now - before;
        before = now;
        now = next;
      }
      const chiff = 1 + 3 * Math.exp((-i / RATE) * 30);
      const swell = 1 + 0.06 * settle * Math.sin(TAU * share * WAVES);
      data[i] = sum * swell + (air[loop + ((i - start + loop) % loop)] ?? 0) * breath * chiff;
    }
    levelTone([data], RATE, 0.45);
    return { rate: RATE, channels: [data], loopFrom: start / RATE };
  };

/** Skupina hráčů; levý a pravý kanál se liší, zvuk proto obklopí posluchače. */
const choir =
  (spread: number, colour: (order: number, frequency: number) => number) =>
  (pitch: number): Wave => {
    const channels = ensemble(LOOP_SIZE, SOFT_RATE, frequencyOf(pitch), {
      colour,
      spread,
      highest: 5200,
    });
    const [left, right] = channels;
    // Úplně rozdílné kanály by se ve sluchátkách rozpadly a v jednom reproduktoru zeslábly.
    for (let i = 0; i < LOOP_SIZE; i++) {
      const [l, r] = [left[i] ?? 0, right[i] ?? 0];
      left[i] = l + r * 0.4;
      right[i] = r + l * 0.4;
    }
    levelTone(channels, SOFT_RATE, 0, LOOP_SIZE / SOFT_RATE);
    return { rate: SOFT_RATE, channels, loopFrom: 0 };
  };

/** Šum s vlastní obálkou: shaker, metličky, činel. */
const hiss =
  (
    length: number,
    band: readonly [low: number, high: number],
    shape: (time: number) => number,
    seed = 3,
  ) =>
  (): Wave => {
    const data = noiseOf(Math.floor(length * RATE), seed);
    filter(data, RATE, 'highpass', band[0], 0.8);
    filter(data, RATE, 'lowpass', band[1], 0.8);
    for (let i = 0; i < data.length; i++) data[i] = (data[i] ?? 0) * shape(i / RATE);
    trim([data], RATE, [0.0015, length * 0.25]);
    levelPeak([data]);
    return { rate: RATE, channels: [data] };
  };

function kick(): Wave {
  const data = seconds(0.34);
  let phase = 0;
  for (let i = 0; i < data.length; i++) {
    const time = i / RATE;
    phase += (TAU * (47 + 85 * Math.exp(-time / 0.028))) / RATE;
    data[i] = Math.sin(phase) * Math.exp(-time / 0.1);
  }
  touch(data, 900, 0.18, 0.008);
  trim([data], RATE, [0.002, 0.1]);
  levelPeak([data]);
  return { rate: RATE, channels: [data] };
}

const fade = (length: number) => (time: number) => Math.exp(-time / length);
const puff = (rise: number, fall: number) => (time: number) =>
  time < rise ? (time / rise) ** 2 : Math.exp(-(time - rise) / fall);

/** Zvuk bez vlastní výšky má jediný vzorek. */
const NOISE_PITCH = 60;
const oneShot = (make: () => Wave): Instrument => ({
  low: NOISE_PITCH,
  high: NOISE_PITCH,
  step: 1,
  make,
});

export const INSTRUMENTS = {
  piano: { low: 43, high: 83, step: 5, make: electricPiano, release: 0.09 },
  nylon: { low: 40, high: 84, step: 4, make: guitar(3.4, 4, 0.17), release: 0.08 },
  steel: { low: 45, high: 85, step: 4, make: guitar(3.8, 3, 0.13), release: 0.08 },
  muted: { low: 45, high: 80, step: 5, make: guitar(0.42, 3, 0.13), release: 0.03 },
  kalimba: {
    low: 55,
    high: 90,
    step: 5,
    make: struck({
      partials: [
        [1, 1, 0.5],
        [2, 0.16, 0.3],
        [3.01, 0.12, 0.18],
        [5.4, 0.22, 0.09],
        [8.9, 0.08, 0.04],
      ],
      length: 1.6,
      noise: [2000, 0.35, 0.01],
    }),
  },
  marimba: {
    low: 45,
    high: 88,
    step: 6,
    make: struck({
      partials: [
        [1, 1, 0.3],
        [3.93, 0.34, 0.1],
        [9.2, 0.1, 0.035],
      ],
      length: 1.1,
      noise: [1100, 0.35, 0.012],
    }),
  },
  vibes: {
    low: 53,
    high: 89,
    step: 6,
    make: struck({
      partials: [
        [1, 1, 1.1],
        [4, 0.26, 0.5],
        [9.8, 0.06, 0.1],
      ],
      length: 2.6,
      noise: [1600, 0.14, 0.008],
    }),
    release: 0.25,
  },
  /** Hrací strojek a zvonkohra pro krátké zvuky. */
  glass: {
    low: 60,
    high: 100,
    step: 5,
    make: struck({
      partials: [
        [1, 1, 0.6],
        [2.01, 0.22, 0.35],
        [2.76, 0.12, 0.22],
        [5.4, 0.05, 0.08],
      ],
      length: 2.2,
    }),
  },
  tower: {
    low: 45,
    high: 75,
    step: 6,
    make: struck({
      partials: [
        [0.5, 0.55, 1.3],
        [1, 1, 1],
        [1.25, 0.22, 0.6],
        [1.5, 0.3, 0.7],
        [2, 0.5, 0.6],
        [3, 0.18, 0.3],
        [4.1, 0.1, 0.16],
      ],
      length: 2.6,
      noise: [1200, 0.15, 0.01],
    }),
  },
  bass: {
    low: 28,
    high: 58,
    step: 5,
    make: struck({
      partials: [0.8, 0.8, 0.62, 0.45, 0.32, 0.23, 0.16, 0.11, 0.08, 0.05].map(
        (gain, i) => [i + 1, gain, 0.62 / (1 + 0.42 * i)] as const,
      ),
      length: 1.3,
      noise: [1200, 0.4, 0.014],
    }),
    release: 0.05,
  },
  upright: {
    low: 28,
    high: 58,
    step: 5,
    make: struck({
      partials: [0.85, 0.8, 0.45, 0.28, 0.17, 0.1, 0.06].map(
        (gain, i) => [i + 1, gain, 0.4 / (1 + 0.35 * i)] as const,
      ),
      length: 1.1,
      noise: [700, 0.6, 0.02],
    }),
    release: 0.05,
  },
  /** Syntetický bas: vyšší složky zmizí rychle, jako by se zavíral filtr. */
  deep: {
    low: 28,
    high: 58,
    step: 5,
    make: struck({
      partials: [1, 0.55, 0.42, 0.33, 0.27, 0.22, 0.18, 0.15, 0.12, 0.1].map(
        (gain, i) => [i + 1, gain, i === 0 ? 0.55 : 0.32 / (1 + 0.8 * i)] as const,
      ),
      length: 1.1,
    }),
    release: 0.04,
  },
  pulse: {
    low: 50,
    high: 90,
    step: 5,
    make: struck({
      partials: Array.from({ length: 9 }, (_, i) => i + 1).flatMap((order) =>
        [0.9975, 1.0025].map(
          (detune) => [order * detune, 1 / order, 0.24 / (1 + 0.5 * order)] as const,
        ),
      ),
      length: 0.8,
    }),
  },
  flute: {
    low: 60,
    high: 88,
    step: 5,
    make: sung({ colour: [1, 0.3, 0.1, 0.04, 0.02], vibrato: 0.14, breath: 0.05 }),
    attack: 0.05,
    release: 0.09,
  },
  whistle: {
    low: 65,
    high: 89,
    step: 5,
    make: sung({ colour: [1, 0.07, 0.03], vibrato: 0.2, breath: 0.07 }),
    attack: 0.06,
    release: 0.08,
  },
  clarinet: {
    low: 50,
    high: 86,
    step: 5,
    make: sung({
      colour: [1, 0.04, 0.42, 0.05, 0.2, 0.04, 0.1, 0.03, 0.05],
      vibrato: 0.07,
      breath: 0.02,
    }),
    attack: 0.045,
    release: 0.08,
  },
  /** Měkký syntetický hlas pro technologický park. */
  neon: {
    low: 55,
    high: 88,
    step: 5,
    make: sung({
      colour: [1, 0.5, 0.36, 0.22, 0.14, 0.09, 0.05],
      vibrato: 0.1,
      breath: 0,
    }),
    attack: 0.03,
    release: 0.14,
  },
  warm: {
    low: 45,
    high: 81,
    step: 6,
    make: choir(26, (order, frequency) => order ** -1.2 / (1 + (frequency / 2100) ** 2)),
    attack: 0.7,
    release: 0.35,
  },
  strings: {
    low: 45,
    high: 81,
    step: 6,
    make: choir(20, (order, frequency) => order ** -0.85 / (1 + (frequency / 2900) ** 3)),
    attack: 0.35,
    release: 0.25,
  },
  air: {
    low: 45,
    high: 81,
    step: 6,
    make: choir(32, (order) => [1, 0.55, 0.18, 0.32, 0.05, 0.08, 0.02, 0.1][order - 1] ?? 0),
    attack: 0.8,
    release: 0.4,
  },
  /** Tahací harmonika na venkově. */
  reeds: {
    low: 45,
    high: 81,
    step: 6,
    make: choir(8, (order, frequency) => order ** -0.7 / (1 + (frequency / 2300) ** 3)),
    attack: 0.3,
    release: 0.18,
  },
  horns: {
    low: 45,
    high: 84,
    step: 6,
    make: choir(9, (order, frequency) => order ** -0.55 / (1 + (frequency / 2300) ** 3)),
    attack: 0.04,
    release: 0.14,
  },
  kick: oneShot(kick),
  rim: oneShot(() =>
    struck({
      partials: [
        [1, 1, 0.014],
        [2.1, 0.7, 0.01],
      ],
      isDrum: true,
      length: 0.09,
      noise: [2400, 0.6, 0.006],
      soft: 4200,
    })(80),
  ),
  snap: oneShot(
    hiss(0.2, [1100, 3000], (time) => {
      const bursts = [0, 0.009, 0.019].map((at) =>
        time < at ? 0 : Math.exp(-(time - at) / 0.004),
      );
      return Math.max(...bursts) + (time > 0.019 ? 0.55 * Math.exp(-(time - 0.019) / 0.04) : 0);
    }),
  ),
  shaker: oneShot(hiss(0.13, [2800, 5600], puff(0.018, 0.026))),
  hat: oneShot(hiss(0.09, [3800, 6800], fade(0.016), 13)),
  brush: oneShot(hiss(0.34, [1500, 4600], puff(0.06, 0.07), 29)),
  sweep: oneShot(hiss(0.26, [900, 4200], fade(0.05), 41)),
  cymbal: oneShot(hiss(2.2, [2200, 5800], fade(0.6), 53)),
  swell: oneShot(hiss(1.05, [1800, 5200], puff(0.9, 0.05), 61)),
  conga: {
    low: 48,
    high: 66,
    step: 6,
    make: struck({
      partials: [
        [1, 1, 0.09],
        [1.58, 0.28, 0.05],
        [2.3, 0.14, 0.03],
      ],
      isDrum: true,
      length: 0.42,
      noise: [900, 0.6, 0.012],
    }),
  },
  wood: {
    low: 60,
    high: 96,
    step: 6,
    make: struck({
      partials: [
        [1, 1, 0.035],
        [2.42, 0.35, 0.018],
        [4.2, 0.12, 0.01],
      ],
      isDrum: true,
      length: 0.24,
      noise: [1500, 0.5, 0.006],
    }),
  },
  timpani: {
    low: 36,
    high: 54,
    step: 6,
    make: struck({
      partials: [
        [1, 1, 0.5],
        [1.5, 0.5, 0.36],
        [1.98, 0.35, 0.28],
        [2.44, 0.2, 0.2],
      ],
      isDrum: true,
      length: 1.5,
      noise: [240, 1.2, 0.03],
    }),
  },
  /** Náraz kostky na desku: tvrdé klepnutí a krátká odezva stolu. */
  die: {
    low: 84,
    high: 96,
    step: 6,
    make: struck({
      partials: [
        [1, 1, 0.012],
        [1.63, 0.7, 0.009],
        [2.4, 0.35, 0.006],
        [0.12, 0.9, 0.045],
        [0.19, 0.4, 0.03],
      ],
      isDrum: true,
      length: 0.3,
      noise: [2600, 0.8, 0.004],
      soft: 5600,
    }),
  },
  coin: {
    low: 88,
    high: 100,
    step: 6,
    make: struck({
      partials: [
        [1, 0.8, 0.16],
        [1.51, 0.7, 0.13],
        [2.27, 0.4, 0.08],
      ],
      length: 0.9,
    }),
  },
} as const satisfies Record<string, Instrument>;

export type InstrumentName = keyof typeof INSTRUMENTS;

/** Výška nejbližšího spočítaného vzorku. */
export function rootOf(name: InstrumentName, pitch: number): number {
  const { low, high, step }: Instrument = INSTRUMENTS[name];
  const steps = Math.round((Math.min(high, Math.max(low, pitch)) - low) / step);
  return low + steps * step;
}

export const waveOf = (name: InstrumentName, root: number): Wave => INSTRUMENTS[name].make(root);

export const sampleKey = (name: InstrumentName, root: number): string => `${name}:${root}`;

/** Náběh a doznění; nástroje s náběhem drží tón, ostatní mají obálku už ve vzorku. */
export function envelopeOf(name: InstrumentName): { attack: number | undefined; release: number } {
  const { attack, release = 0.1 }: Instrument = INSTRUMENTS[name];
  return { attack, release };
}
