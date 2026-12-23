import { recordingOf } from '../scene/dice/throw.ts';
import { angleFor, SECTOR_ANGLE } from '../ui/wheel.ts';
import type { Desk } from './desk.ts';
import type { InstrumentName } from './instruments.ts';
import { strike } from './players.ts';
import { frequencyOf, hit, type Output } from './synth.ts';

export interface Moment {
  at: number;
  /** Délka děje podle animace: jízda a kolo. */
  seconds: number;
  /** Který spočítaný hod kostkami zní, u kola číslo, které padne. */
  seed: number;
  /** Pořadí téhož zvuku; opakovaný zvuk se díky němu pokaždé trochu liší. */
  take: number;
  /** Posun do tóniny právě hrané hudby v půltónech; zvuky jsou zapsané v C dur. */
  key: number;
}

type Recipe = (output: Output, moment: Moment) => void;

/** Tón zvuku: kdy po začátku zazní, výška v C dur, síla a případná délka a místo. */
type Note = readonly [
  delay: number,
  pitch: number,
  gain: number,
  length?: number | undefined,
  pan?: number,
];

function play(
  output: Output,
  { at, key }: Moment,
  name: InstrumentName,
  notes: readonly Note[],
): void {
  for (const [delay, pitch, gain, length, pan = 0] of notes) {
    strike(output, name, { at: at + delay, pitch: pitch + key, gain, length, pan });
  }
}

const drum = (output: Output, moment: Moment, notes: readonly Note[]): void =>
  play(
    output,
    moment,
    'timpani',
    notes.map(([delay, pitch, gain]) => [delay, pitch, gain * DRUM]),
  );

/** Zvuk bez tóniny: údery, šum, mince. */
function knock(
  output: Output,
  at: number,
  name: InstrumentName,
  pitch: number,
  gain: number,
  pan = 0,
): void {
  strike(output, name, { at, pitch, gain, pan });
}

/** Žestě vedou, tympány jen podpírají. */
const BRASS = 2.6;
const DRUM = 0.4;

/** Žestě v akordu: společný filtr se při nasazení otevře a pak povolí. */
function brass(
  output: Output,
  { at, key }: Moment,
  delay: number,
  pitches: readonly number[],
  length: number,
  gain: number,
): void {
  const { context, out } = output;
  const start = at + delay;
  const mouth = context.createBiquadFilter();
  mouth.type = 'lowpass';
  mouth.frequency.setValueAtTime(500, start);
  mouth.frequency.exponentialRampToValueAtTime(3200, start + 0.07);
  mouth.frequency.exponentialRampToValueAtTime(1500, start + 0.07 + length);
  mouth.connect(out);
  for (const pitch of pitches) {
    strike({ context, out: mouth }, 'horns', {
      at: start,
      pitch: pitch + key,
      gain: gain * BRASS,
      length,
    });
  }
}

const strum = (pitches: readonly number[], delay: number, gap: number, gain: number): Note[] =>
  pitches.map((pitch, i) => [delay + i * gap, pitch, gain]);

/** Vybere jednu z obměn podle pořadí. */
const varied = <T>(items: readonly [T, ...T[]], take: number): T =>
  items[take % items.length] ?? items[0];

/** Hlavní motiv hry: mi re mi sol. */
const MOTIF = [76, 74, 76, 79] as const;

/** Tikání zpomaluje přesně jako kolo na obrazovce (`ui/Wheel.tsx`). */
const WHEEL_CURVE = { x1: 0.12, y1: 0.7, x2: 0.16, y2: 1 } as const;
const WHEEL_TURNS = 4;
/** Hustší cvakání už splývá v bzučení. */
const TICK_GAP = 0.042;

const curve = (u: number, first: number, second: number) =>
  3 * (1 - u) ** 2 * u * first + 3 * (1 - u) * u ** 2 * second + u ** 3;

/** Ve které části točení je kolo na daném podílu cesty. */
function momentAt(share: number): number {
  let [low, high] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (curve(middle, WHEEL_CURVE.y1, WHEEL_CURVE.y2) < share) low = middle;
    else high = middle;
  }
  return curve(low, WHEEL_CURVE.x1, WHEEL_CURVE.x2);
}

/** Kdy kolem ukazatele projdou kolíky mezi dílky; čas jako podíl celého točení. */
export function wheelTicks(value: number, seconds: number): number[] {
  const total = angleFor(value, 0, WHEEL_TURNS);
  const ticks: number[] = [];
  // Kolo zastaví uprostřed dílku, poslední kolík je tedy půl dílku před koncem.
  for (let left = SECTOR_ANGLE / 2; left < total; left += SECTOR_ANGLE) {
    const at = momentAt(1 - left / total);
    if (ticks.length === 0 || ((ticks.at(-1) ?? 1) - at) * seconds >= TICK_GAP) ticks.push(at);
  }
  return ticks.reverse();
}

const CUES = {
  /** Obyčejné tlačítko. */
  tick: (output, { at, take }) => {
    knock(output, at, 'wood', 88 + (take % 3) * 0.7, 0.07);
  },
  /** Potvrzená volba. */
  tap: (output, moment) => {
    const [first, second] = varied(
      [
        [79, 84],
        [76, 84],
        [79, 86],
        [72, 79],
      ],
      moment.take,
    );
    play(output, moment, 'kalimba', [
      [0, first, 0.22],
      [0.055, second, 0.26],
    ]);
  },
  /** Hra čeká na odpověď člověka. */
  ask: (output, moment) => {
    const [first, second] = varied(
      [
        [76, 79],
        [79, 84],
        [74, 79],
      ],
      moment.take,
    );
    play(output, moment, 'vibes', [
      [0, first, 0.17],
      [0.13, second, 0.2],
    ]);
    play(output, moment, 'piano', [[0.13, second - 12, 0.1]]);
  },
  /** Nové kolo: hlavička motivu nad měkkým akordem. */
  round: (output, moment) => {
    play(output, moment, 'piano', strum([48, 60, 64, 67], 0, 0.012, 0.14));
    play(
      output,
      moment,
      'vibes',
      MOTIF.map((pitch, i) => [i * 0.115, pitch, i === 3 ? 0.24 : 0.17]),
    );
  },
  /** Každý skutečný náraz ze simulace: prudší je hlasitější a hlubší. */
  dice: (output, moment) => {
    const { at, seed, take } = moment;
    // Kostky chřestí v dlani, než vyletí.
    for (const [i, delay] of [0.02, 0.09, 0.15, 0.22].entries()) {
      knock(output, at + delay, 'die', 95 + ((i * 5 + take) % 4), 0.05 + i * 0.012, -0.2);
    }
    const { hits } = recordingOf(seed);
    for (const [i, { at: when, force }] of hits.entries()) {
      const pitch = 91 + ((i * 7 + take) % 5) - force * 6;
      knock(output, at + when, 'die', pitch, 0.1 + 0.5 * force, i % 2 === 0 ? -0.12 : 0.14);
    }
    const rest = (hits.at(-1)?.at ?? 1) + 0.16;
    const [low, high] = varied(
      [
        [67, 76],
        [64, 72],
        [67, 74],
      ],
      take,
    );
    play(output, moment, 'vibes', [
      [rest, low, 0.09],
      [rest + 0.03, high, 0.11],
    ]);
  },
  wheel: (output, moment) => {
    const { at, seconds, seed } = moment;
    const ticks = wheelTicks(seed, seconds);
    for (const [i, share] of ticks.entries()) {
      const left = ticks.length - 1 - i;
      const pitch = 82 + (i % 2) * 1.5 + Math.max(0, 4 - left) * 0.8;
      knock(output, at + share * seconds, 'wood', pitch, 0.13 + 0.12 * share, 0.1);
      // Poslední dílky napínají: k cvaknutí se přidá stoupající tón.
      const step = [79, 76, 74, 72, 71][left];
      if (step !== undefined) {
        play(output, { ...moment, at: at + share * seconds }, 'kalimba', [[0, step, 0.13]]);
      }
    }
    play(output, { ...moment, at: at + seconds }, 'vibes', [
      [0, 72, 0.2],
      [0.02, 79, 0.16],
      [0.05, 84, 0.18],
    ]);
  },
  engine: (output, { at, seconds, take, key }) => {
    const { context, out } = output;
    const level = context.createGain();
    const muffler = context.createBiquadFilter();
    muffler.type = 'lowpass';
    muffler.Q.value = 0.9;
    muffler.frequency.setValueAtTime(320, at);
    muffler.frequency.linearRampToValueAtTime(1150, at + seconds * 0.35);
    muffler.frequency.setValueAtTime(1150, at + seconds * 0.7);
    muffler.frequency.linearRampToValueAtTime(240, at + seconds);
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(0.13, at + Math.min(0.18, seconds * 0.2));
    level.gain.setValueAtTime(0.13, at + seconds * 0.72);
    level.gain.linearRampToValueAtTime(0, at + seconds);
    muffler.connect(level).connect(out);
    // V ustálené jízdě motor brumlá na základním tónu hudby, takže s ní neladí falešně.
    const cruise = frequencyOf(48 + key + ((take % 3) - 1) * 0.06);
    for (const [ratio, wave, gain] of [
      [1, 'sawtooth', 0.4],
      [2.006, 'sawtooth', 0.28],
      [0.5, 'triangle', 0.18],
    ] as const) {
      const source = context.createOscillator();
      const share = context.createGain();
      share.gain.value = gain;
      source.type = wave;
      const turns = source.frequency;
      turns.setValueAtTime(cruise * ratio * 0.55, at);
      turns.linearRampToValueAtTime(cruise * ratio * 1.12, at + seconds * 0.2);
      // Přeřazení: otáčky krátce klesnou a znovu stoupnou.
      turns.linearRampToValueAtTime(cruise * ratio * 0.82, at + seconds * 0.26);
      turns.linearRampToValueAtTime(cruise * ratio, at + seconds * 0.45);
      turns.setValueAtTime(cruise * ratio, at + seconds * 0.72);
      turns.linearRampToValueAtTime(cruise * ratio * 0.5, at + seconds);
      source.connect(share).connect(muffler);
      source.start(at);
      source.stop(at + seconds + 0.02);
    }
    // Pneumatiky po silnici.
    hit(output, {
      at: at + 0.05,
      length: Math.max(0.3, seconds - 0.05),
      gain: 0.06,
      frequency: 700,
      attack: seconds * 0.4,
      sharpness: 0.5,
    });
  },
  /** Drobný zisk; několik po sobě stoupá po stupnici. */
  coin: (output, moment) => {
    const low = varied([79, 81, 84, 86], moment.take);
    knock(output, moment.at, 'coin', 94 + (moment.take % 3), 0.07);
    play(output, moment, 'glass', [
      [0, low, 0.2],
      [0.075, low + (low === 81 ? 7 : 5), 0.25],
    ]);
  },
  /** Výplata a prodej domu: hrst mincí a spokojený rozklad. */
  payday: (output, moment) => {
    for (const [i, delay] of [0, 0.05, 0.11, 0.16, 0.24, 0.33].entries()) {
      const pitch = 92 + ((i * 5 + moment.take) % 8);
      knock(output, moment.at + delay, 'coin', pitch, 0.09 - i * 0.008, 0.3 - i * 0.1);
    }
    const line = varied(
      [
        [72, 76, 79, 84],
        [67, 72, 76, 84],
        [72, 79, 76, 84],
      ],
      moment.take,
    );
    play(output, moment, 'glass', strum(line, 0, 0.07, 0.2));
    play(output, moment, 'piano', strum([60, 64, 67], 0.21, 0.01, 0.13));
  },
  /** Láska, pohoda a jiná radost, která nejde spočítat. */
  smile: (output, moment) => {
    const [first, second] = varied(
      [
        [76, 81],
        [72, 76],
        [79, 83],
      ],
      moment.take,
    );
    play(output, moment, 'vibes', [
      [0, first, 0.2],
      [0.09, second, 0.22],
    ]);
    play(output, moment, 'flute', [[0.09, second, 0.05, 0.35]]);
  },
  /** Nová znalost: jiskra nápadu. */
  idea: (output, moment) => {
    play(output, moment, 'glass', [
      [0, 79, 0.15],
      [0.06, 86, 0.17],
      [0.12, 91, 0.2],
    ]);
    play(output, moment, 'piano', [
      [0.12, 67, 0.1],
      [0.12, 74, 0.1],
    ]);
  },
  loss: (output, moment) => {
    const { high, middle, low } = varied(
      [
        { high: 69, middle: 64, low: 57 },
        { high: 67, middle: 62, low: 55 },
        { high: 72, middle: 65, low: 57 },
      ],
      moment.take,
    );
    play(output, moment, 'marimba', [
      [0, high, 0.3],
      [0.12, middle, 0.32],
    ]);
    play(output, moment, 'upright', [[0.26, low - 12, 0.34, 0.5]]);
    play(output, moment, 'clarinet', [[0.26, low, 0.07, 0.32]]);
  },
  card: (output, moment) => {
    hit(output, {
      at: moment.at,
      length: 0.17,
      gain: 0.16,
      frequency: 1200,
      toFrequency: 4200,
      sharpness: 0.8,
      attack: 0.06,
    });
    const pitch = varied([72, 74, 67], moment.take);
    play(output, moment, 'nylon', [
      [0.12, pitch, 0.22],
      [0.16, pitch + 7, 0.2],
    ]);
  },
  /** Koupený dům: kladivo a zvonek u dveří. */
  build: (output, moment) => {
    for (const [i, delay] of [0, 0.17, 0.34].entries()) {
      knock(output, moment.at + delay, 'wood', 64 + i * 3, 0.42, -0.2 + i * 0.2);
      knock(output, moment.at + delay, 'die', 84, 0.16, -0.2 + i * 0.2);
    }
    play(output, moment, 'tower', [
      [0.56, 76, 0.2],
      [0.86, 72, 0.22],
    ]);
    play(output, moment, 'piano', strum([53, 60, 64, 69], 0.56, 0.014, 0.12));
    play(output, moment, 'piano', strum([48, 60, 64, 67], 0.86, 0.014, 0.14));
    play(output, moment, 'warm', [
      [0.56, 60, 0.05, 1],
      [0.56, 67, 0.05, 1],
    ]);
  },
  /** Oprava domu: kratší práce a lesk nového. */
  renovate: (output, moment) => {
    for (const [i, delay] of [0, 0.11, 0.3].entries()) {
      knock(output, moment.at + delay, 'wood', 69 + (i % 2) * 5, 0.34, 0.15 - i * 0.15);
    }
    play(output, moment, 'glass', strum([72, 76, 79, 83, 86], 0.42, 0.055, 0.14));
    play(output, moment, 'nylon', strum([48, 55, 64], 0.42, 0.02, 0.2));
  },
  /** Narozené dítě: hrací strojek nad smyčci. */
  love: (output, moment) => {
    const lullaby = [79, 76, 79, 84, 83, 79, 86, 84] as const;
    play(
      output,
      moment,
      'glass',
      lullaby.map((pitch, i) => [i * 0.17, pitch, i === 7 ? 0.24 : 0.17, undefined, 0.15]),
    );
    play(
      output,
      moment,
      'warm',
      [53, 60, 64, 69].map((pitch) => [0, pitch, 0.07, 0.62]),
    );
    play(
      output,
      moment,
      'warm',
      [48, 60, 64, 67].map((pitch) => [0.68, pitch, 0.08, 1.3]),
    );
    play(output, moment, 'nylon', [
      [0, 53, 0.24],
      [0.68, 48, 0.26],
      [0.85, 55, 0.18],
      [1.02, 64, 0.18],
    ]);
  },
  /** Svatba: zvony, harfa a smyčce. */
  wedding: (output, moment) => {
    play(output, moment, 'tower', [
      [0, 72, 0.22, undefined, -0.3],
      [0.3, 67, 0.2, undefined, 0.3],
      [0.6, 76, 0.22, undefined, -0.3],
      [0.9, 72, 0.24, undefined, 0.3],
      [1.5, 60, 0.2],
    ]);
    play(output, moment, 'nylon', strum([53, 57, 60, 65, 69, 72], 0.05, 0.05, 0.16));
    play(output, moment, 'nylon', strum([48, 55, 60, 64, 67, 72, 76], 0.9, 0.055, 0.17));
    play(
      output,
      moment,
      'strings',
      [53, 60, 65, 69].map((pitch) => [0, pitch, 0.07, 0.86]),
    );
    play(
      output,
      moment,
      'strings',
      [48, 60, 67, 76].map((pitch) => [0.9, pitch, 0.09, 1.2]),
    );
  },
  /** Mazlíček: dva poskoky a zvědavé hvízdnutí. */
  pet: (output, moment) => {
    play(output, moment, 'marimba', [
      [0, 60, 0.3],
      [0.1, 67, 0.3],
      [0.32, 64, 0.3],
      [0.42, 72, 0.32],
    ]);
    play(output, moment, 'muted', [
      [0, 48, 0.3],
      [0.32, 52, 0.3],
    ]);
    play(output, moment, 'whistle', [
      [0.62, 79, 0.1, 0.07],
      [0.71, 84, 0.12, 0.09],
      [0.86, 81, 0.1, 0.06],
      [0.95, 88, 0.12, 0.16],
    ]);
    play(output, moment, 'kalimba', strum([72, 76, 79], 0.95, 0.03, 0.14));
  },
  /** Povýšení: rázný nástup žesťů a cinknutí medaile. */
  fanfare: (output, moment) => {
    brass(output, moment, 0, [67], 0.1, 0.17);
    brass(output, moment, 0.15, [67], 0.1, 0.17);
    brass(output, moment, 0.3, [64, 72], 0.13, 0.15);
    brass(output, moment, 0.5, [60, 67, 72, 76], 0.95, 0.14);
    drum(output, moment, [
      [0, 43, 0.3],
      [0.5, 48, 0.42],
    ]);
    knock(output, moment.at + 0.5, 'cymbal', 60, 0.12);
    play(output, moment, 'glass', strum([84, 88, 91], 0.52, 0.06, 0.14));
  },
  /** Diplom: slavnostní průvod, tři akordy vzestupně. */
  graduate: (output, moment) => {
    brass(output, moment, 0, [60, 65, 69], 0.32, 0.13);
    brass(output, moment, 0.4, [62, 67, 71], 0.32, 0.13);
    brass(output, moment, 0.8, [60, 64, 67, 76], 1.1, 0.14);
    play(output, moment, 'tower', [
      [0, 72, 0.15],
      [0.4, 74, 0.15],
      [0.8, 76, 0.2],
    ]);
    drum(output, moment, [
      [0, 41, 0.3],
      [0.4, 43, 0.3],
      [0.8, 48, 0.42],
    ]);
    // Čepice letí do vzduchu.
    hit(output, {
      at: moment.at + 0.8,
      length: 0.6,
      gain: 0.09,
      frequency: 700,
      toFrequency: 3600,
      sharpness: 0.9,
      attack: 0.3,
    });
    play(output, moment, 'glass', strum([79, 84, 88, 91], 1.15, 0.07, 0.12));
  },
  /** Splněný cíl nebo životní výhoda. */
  medal: (output, moment) => {
    play(output, moment, 'vibes', strum([67, 72, 76, 79, 84], 0, 0.075, 0.2));
    brass(output, moment, 0.38, [60, 64, 67, 72], 0.8, 0.1);
    play(output, moment, 'glass', [
      [0.38, 91, 0.16],
      [0.5, 96, 0.14],
    ]);
    drum(output, moment, [[0.38, 48, 0.3]]);
  },
  /** Výhra v loterii: sprška mincí a stoupající rozklad. */
  jackpot: (output, moment) => {
    for (let i = 0; i < 18; i++) {
      const pitch = 90 + ((i * 7 + moment.take) % 10);
      const pan = ((i * 5) % 9) / 9 - 0.45;
      knock(output, moment.at + 0.1 + i * 0.085, 'coin', pitch, 0.1 - i * 0.003, pan);
    }
    play(output, moment, 'glass', strum([60, 64, 67, 72, 76, 79, 84, 88, 91], 0, 0.062, 0.16));
    brass(output, moment, 0.56, [60, 67, 72], 0.16, 0.13);
    brass(output, moment, 0.8, [62, 69, 74], 0.16, 0.13);
    brass(output, moment, 1.04, [60, 64, 67, 76], 1, 0.14);
    drum(output, moment, [
      [0.56, 48, 0.32],
      [1.04, 48, 0.42],
    ]);
    knock(output, moment.at + 1.04, 'cymbal', 60, 0.13);
  },
  /** Vyhraný souboj: dvě rány a rázná odpověď. */
  duel: (output, moment) => {
    drum(output, moment, [
      [0, 43, 0.42],
      [0.17, 43, 0.42],
      [0.62, 48, 0.44],
    ]);
    brass(output, moment, 0, [55, 62], 0.1, 0.15);
    brass(output, moment, 0.17, [55, 62], 0.1, 0.15);
    brass(output, moment, 0.4, [59, 67], 0.14, 0.14);
    brass(output, moment, 0.62, [60, 67, 72, 76], 0.85, 0.13);
    knock(output, moment.at + 0.62, 'cymbal', 60, 0.12);
  },
  /** Škádlení: klarinet si dobírá souseda. */
  tease: (output, moment) => {
    play(output, moment, 'clarinet', [
      [0, 72, 0.12, 0.09],
      [0.13, 71, 0.12, 0.09],
      [0.26, 70, 0.12, 0.09],
      [0.39, 69, 0.13, 0.26],
    ]);
    play(output, moment, 'muted', [
      [0, 53, 0.24],
      [0.26, 53, 0.24],
      [0.72, 48, 0.3],
    ]);
    knock(output, moment.at + 0.72, 'wood', 84, 0.16);
  },
  /** Setkání na cestě: kalimba pozdraví, marimba odpoví. */
  meet: (output, moment) => {
    play(output, moment, 'kalimba', [
      [0, 76, 0.24, undefined, -0.4],
      [0.12, 79, 0.24, undefined, -0.4],
    ]);
    play(output, moment, 'marimba', [
      [0.3, 72, 0.28, undefined, 0.4],
      [0.42, 76, 0.28, undefined, 0.4],
    ]);
    play(output, moment, 'piano', strum([60, 67, 72], 0.56, 0.012, 0.12));
  },
  /** Důchod: ohlédnutí, motiv hry zpomalí a dojde domů. */
  retire: (output, moment) => {
    play(output, moment, 'flute', [
      [0, 76, 0.1, 0.24],
      [0.27, 74, 0.09, 0.12],
      [0.4, 76, 0.1, 0.24],
      [0.68, 79, 0.12, 0.5],
      [1.25, 84, 0.13, 1.1],
    ]);
    play(output, moment, 'piano', strum([53, 60, 64, 69], 0, 0.02, 0.15));
    play(output, moment, 'piano', strum([55, 59, 65, 69], 0.68, 0.02, 0.15));
    play(output, moment, 'piano', strum([48, 55, 64, 67, 72], 1.25, 0.03, 0.16));
    play(
      output,
      moment,
      'warm',
      [48, 60, 64, 67].map((pitch) => [1.1, pitch, 0.07, 1.3]),
    );
    play(output, moment, 'glass', strum([79, 84, 88], 1.45, 0.1, 0.1));
  },
  /** Změna pro celý svět: znělka zpráv. */
  horn: (output, moment) => {
    drum(output, moment, [
      [0, 48, 0.36],
      [0.3, 43, 0.36],
      [0.6, 48, 0.42],
    ]);
    brass(output, moment, 0, [60, 67], 0.2, 0.14);
    brass(output, moment, 0.3, [62, 69], 0.2, 0.14);
    brass(output, moment, 0.6, [55, 62, 67, 74], 1, 0.13);
    play(output, moment, 'vibes', strum([79, 81, 79, 86], 0.6, 0.1, 0.15));
  },
  /** Poslední kola: věžní hodiny a stoupající smyčce. */
  final: (output, moment) => {
    play(output, moment, 'tower', [
      [0, 72, 0.3],
      [0.62, 72, 0.32],
      [1.24, 67, 0.34],
    ]);
    drum(output, moment, [
      [0, 48, 0.36],
      [0.62, 48, 0.38],
      [1.24, 43, 0.44],
    ]);
    play(output, moment, 'strings', [
      [0, 55, 0.1, 0.6],
      [0, 64, 0.1, 0.6],
      [0.62, 57, 0.11, 0.6],
      [0.62, 65, 0.11, 0.6],
      [1.24, 59, 0.13, 1.1],
      [1.24, 67, 0.13, 1.1],
      [1.24, 74, 0.13, 1.1],
    ]);
  },
  /** Konec hry: celý motiv v žestích, tympány a ohňostroj. */
  finish: (output, moment) => {
    const { at } = moment;
    const theme = [
      [0, 76, 0.2],
      [0.24, 74, 0.1],
      [0.36, 76, 0.2],
      [0.6, 79, 0.42],
      [1.08, 72, 0.2],
      [1.32, 81, 0.42],
      [1.8, 79, 0.42],
      [2.28, 76, 0.2],
      [2.52, 79, 0.2],
      [2.76, 84, 2.1],
    ] as const;
    for (const [delay, pitch, length] of theme) {
      brass(output, moment, delay, [pitch - 12, pitch], length, 0.13);
    }
    const chords = [
      [0, 1.2, [48, 60, 64, 67]],
      [1.32, 0.9, [53, 60, 65, 69]],
      [2.28, 0.44, [55, 59, 65, 67]],
      [2.76, 2.3, [48, 60, 67, 72, 76]],
    ] as const;
    for (const [delay, length, pitches] of chords) {
      play(
        output,
        moment,
        'strings',
        pitches.map((pitch) => [delay, pitch, 0.09, length]),
      );
    }
    drum(output, moment, [
      [0, 48, 0.4],
      [1.32, 41, 0.4],
      [2.28, 43, 0.34],
      [2.4, 43, 0.28],
      [2.52, 43, 0.36],
      [2.64, 43, 0.4],
      [2.76, 48, 0.5],
    ]);
    knock(output, at + 2.76, 'cymbal', 60, 0.2);
    play(output, moment, 'glass', strum([72, 76, 79, 84, 88, 91], 2.8, 0.07, 0.13));
    for (const [i, delay] of [1.3, 1.9, 2.4, 3.5, 4.1].entries()) {
      const pan = [-0.5, 0.45, -0.1, 0.55, -0.4][i] ?? 0;
      knock(output, at + delay, 'timpani', 36, 0.2, pan);
      knock(output, at + delay + 0.1, 'cymbal', 58 + i, 0.05, pan);
    }
  },
} as const satisfies Record<string, Recipe>;

export type CueName = keyof typeof CUES;

export const CUE_NAMES = Object.keys(CUES) as CueName[];

interface Fader {
  /** Hlasitost celého zvuku; drobnosti jsou tiché, velké chvíle nahlas. */
  level: number;
  /** Na velkou chvíli hudba ustoupí: na kolik sekund a na jaký podíl. */
  duck?: readonly [seconds: number, share: number];
}

const FADERS: Readonly<Record<CueName, Fader>> = {
  tick: { level: 1.26 },
  tap: { level: 0.55 },
  ask: { level: 0.61 },
  round: { level: 0.6 },
  dice: { level: 1.02 },
  wheel: { level: 0.71 },
  engine: { level: 0.76 },
  coin: { level: 0.61 },
  payday: { level: 0.63 },
  smile: { level: 0.83 },
  idea: { level: 0.66 },
  loss: { level: 0.51 },
  card: { level: 0.57 },
  build: { level: 0.82, duck: [1.1, 0.6] },
  renovate: { level: 0.66 },
  love: { level: 1.03, duck: [1.8, 0.4] },
  wedding: { level: 1.07, duck: [2, 0.35] },
  pet: { level: 0.58, duck: [1.1, 0.55] },
  fanfare: { level: 0.56, duck: [1.4, 0.35] },
  graduate: { level: 0.59, duck: [1.8, 0.35] },
  medal: { level: 0.66, duck: [1.1, 0.45] },
  jackpot: { level: 0.62, duck: [2, 0.35] },
  duel: { level: 0.64, duck: [1.4, 0.35] },
  tease: { level: 0.91 },
  meet: { level: 0.73 },
  retire: { level: 1.18, duck: [2.3, 0.3] },
  horn: { level: 0.67, duck: [1.5, 0.35] },
  final: { level: 1, duck: [2.2, 0.3] },
  finish: { level: 0.7, duck: [5, 0.15] },
};

/** Zahraje zvuk přes jeho vlastní hlasitost a na velkou chvíli ztiší hudbu. */
export function playCue(desk: Desk, name: CueName, moment: Moment): void {
  const { context, out } = desk.effects;
  const { level, duck } = FADERS[name];
  const fader = context.createGain();
  fader.gain.value = level;
  fader.connect(out);
  CUES[name]({ context, out: fader }, moment);
  if (duck) desk.duck(moment.at, ...duck);
}
