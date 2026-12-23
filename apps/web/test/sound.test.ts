import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import type { Beat, NewsItem } from '@paths/protocol';
import { describe, expect, it } from 'vitest';
import { REGION_OF, type Region } from '../src/scene/world/terrain.ts';
import { Conductor } from '../src/sound/conductor.ts';
import { wheelTicks } from '../src/sound/cues.ts';
import { INSTRUMENTS, type InstrumentName, waveOf } from '../src/sound/instruments.ts';
import { LEAD_IN, MIX_RATE, mixBar } from '../src/sound/mixer.ts';
import { barOf, barSeconds, INTRO, type MusicNote, THEMES } from '../src/sound/music.ts';
import { cueOf } from '../src/sound/score.ts';
import { DEFAULT_SOUND, parseSound } from '../src/sound/store.ts';
import { frequencyOf } from '../src/sound/synth.ts';

const news = (event: NewsItem['event'], cash = 0): NewsItem => ({
  event,
  playerId: 'p1',
  count: 1,
  changes: cash
    ? [
        {
          playerId: 'p1',
          effect: { cash },
          loans: 0,
          reason: 'expense',
        },
      ]
    : [],
});
const waived = { type: 'EXPENSE_WAIVED', playerId: 'p1' } as const;
const child = { type: 'PASSENGER_ADDED', playerId: 'p1', passenger: 'CHILD' } as const;
const show = (...items: NewsItem[]): Beat => ({ kind: 'news', items });

describe('cueOf', () => {
  it('rozliší zisk, ztrátu a zprávu beze změny', () => {
    expect(cueOf(show(news(waived, 20)))).toBe('coin');
    expect(cueOf(show(news(waived, -20)))).toBe('loss');
    expect(cueOf(show(news(waived)))).toBe('card');
  });

  it('z přehledu kola zahraje jen nejdůležitější událost', () => {
    expect(cueOf(show(news(waived, 20), news(child), news(waived, -5)))).toBe('love');
  });

  it('pohyb hází kostkami, ostatní hody točí kolem', () => {
    const roll = { playerId: 'p1', value: 7 };
    const dice = [3, 4] satisfies [number, number];
    expect(cueOf({ kind: 'spin', purpose: 'MOVE', spins: [{ ...roll, dice }] })).toBe('dice');
    expect(cueOf({ kind: 'spin', purpose: 'BILL', spins: [roll] })).toBe('wheel');
  });

  it('každá životní událost má vlastní zvuk', () => {
    const who = { playerId: 'p1' } as const;
    const added = { type: 'PASSENGER_ADDED', ...who } as const;
    const cues = [
      cueOf(show(news(child))),
      cueOf(show(news({ ...added, passenger: 'PARTNER' }))),
      cueOf(show(news({ ...added, passenger: 'dog' }))),
      cueOf(show(news({ type: 'PROMOTED', ...who, level: 2 }))),
      cueOf(show(news({ type: 'GRADUATED', ...who, field: 'TECH', isDoctorate: false }))),
      cueOf(show(news({ type: 'HOUSE_BOUGHT', ...who, houseId: 'h', price: 100 }))),
      cueOf(show(news({ type: 'LOTTERY_DRAWN', numbers: [7], picks: {}, winners: [] }))),
      cueOf(show(news({ type: 'DUEL_WON', winnerId: 'p1', loserId: 'p2', high: 9, low: 4 }))),
      cueOf(show(news({ type: 'RETIRED', ...who, rank: 1 }))),
      cueOf(show(news({ type: 'FINAL_STRETCH_STARTED' }))),
    ];
    expect(new Set(cues).size).toBe(cues.length);
  });

  it('odliší výplatu, peníze, radost a znalost', () => {
    const change = { playerId: 'p1', loans: 0 } as const;
    const quiet = (effect: object, reason: 'payday' | 'tile' = 'tile') =>
      cueOf({ kind: 'quiet', changes: [{ ...change, effect, reason }] });
    expect(quiet({ cash: 50 }, 'payday')).toBe('payday');
    expect(quiet({ cash: 50 })).toBe('coin');
    expect(quiet({ love: 1 })).toBe('smile');
    expect(quiet({ knowledge: 1 })).toBe('idea');
    expect(quiet({ rest: -1 })).toBe('loss');
    expect(quiet({})).toBeNull();
  });
});

describe('wheelTicks', () => {
  it('cvakání zpomaluje a skončí těsně před zastavením kola', () => {
    for (const seconds of [1.1, 2.7, 3.1]) {
      for (let value = 1; value <= 10; value++) {
        const ticks = wheelTicks(value, seconds);
        const gaps = ticks.slice(1).map((tick, i) => tick - (ticks[i] ?? 0));
        expect(ticks.length).toBeGreaterThan(8);
        expect(ticks[0]).toBeGreaterThan(0);
        expect(ticks.at(-1)).toBeLessThan(1);
        expect(Math.min(...gaps) * seconds).toBeGreaterThan(0.04);
        expect(gaps.at(-1)).toBeGreaterThan((gaps[0] ?? 1) * 2);
      }
    }
  });
});

const regions = Object.keys(THEMES) as Region[];

describe('hudba', () => {
  it('má motiv pro každou čtvrť mapy', () => {
    const board = boardFor(content);
    for (const { segment } of Object.values(board.nodes)) {
      expect(THEMES[REGION_OF[segment]]).toBeDefined();
    }
  });

  it('hraje stejný takt vždy stejně a v rozsahu, který reproduktor zvládne', () => {
    for (const region of regions) {
      for (let bar = 0; bar < 12; bar++) {
        const notes = barOf(region, bar);
        expect(notes).toEqual(barOf(region, bar));
        for (const { pitch, step } of notes) {
          expect(pitch).toBeGreaterThanOrEqual(28);
          expect(pitch).toBeLessThanOrEqual(88);
          expect(step).toBeLessThan(8);
        }
      }
      expect(barSeconds(region)).toBeGreaterThan(2);
    }
  });

  it('po osmi taktech si melodie odpočine', () => {
    expect(barOf('campus', 7).some((note) => note.voice === 'lead')).toBe(true);
    expect(barOf('campus', 8).some((note) => note.voice === 'lead')).toBe(false);
  });

  it('hlavní motiv zazní v každé čtvrti: dolů, nahoru, nahoru a zpátky k základu', () => {
    for (const region of regions) {
      const tune = [0, 1].flatMap((bar) => barOf(region, bar)).filter(isLead);
      const steps = tune.slice(1, 5).map(({ pitch }, i) => Math.sign(pitch - pitchAt(tune, i)));
      expect(steps, region).toEqual([-1, 1, 1, -1]);
    }
  });

  it('čtvrti se liší tempem, tóninou nebo nástrojem a návrat tématu není doslovný', () => {
    const looks = regions.map((region) => {
      const { tempo, key, leads } = THEMES[region];
      return `${tempo} ${key} ${leads[0].instrument}`;
    });
    expect(new Set(looks).size).toBe(regions.length);
    for (const region of regions) {
      const first = [0, 1, 2, 3, 4, 5, 6, 7].map((bar) => barOf(region, bar));
      const again = [20, 21, 22, 23, 24, 25, 26, 27].map((bar) => barOf(region, bar));
      expect(again).not.toEqual(first);
    }
  });

  it('melodie se nikde netře o doprovod', () => {
    const rough: string[] = [];
    for (const region of regions) {
      for (let bar = 0; bar < 64; bar++) {
        const notes = barOf(region, bar);
        const held = notes.filter((note) => isLead(note) && note.length >= 1.5);
        const under = notes.filter(({ voice }) => ['pad', 'keys', 'bass'].includes(voice));
        for (const top of held) {
          for (const low of under) {
            const together =
              Math.min(top.step + top.length, low.step + low.length) - Math.max(top.step, low.step);
            const gap = Math.abs(top.pitch - low.pitch);
            if (together >= 1 && (gap === 1 || gap === 13)) rough.push(`${region} ${bar}`);
          }
        }
      }
    }
    expect(rough).toEqual([]);
  });
});

const isLead = ({ voice }: MusicNote) => voice === 'lead';
const pitchAt = (tune: readonly MusicNote[], i: number) => tune[i]?.pitch ?? 0;

describe('Conductor', () => {
  const play = (conductor: Conductor, region: Region, bars: number) =>
    Array.from({ length: bars }, () => conductor.next(region));

  it('začne předehrou a čtvrť vymění až po čtyřech taktech na konci dvojtaktí', () => {
    const conductor = new Conductor();
    expect(conductor.next('campus')).toEqual({ region: 'campus', bar: INTRO, isEntry: false });
    const turns = play(conductor, 'coast', 6);
    const first = turns.findIndex(({ region }) => region === 'coast');
    expect(first).toBe(3);
    expect(turns[first]).toEqual({ region: 'coast', bar: 0, isEntry: true });
    expect(turns[first + 1]?.isEntry).toBe(false);
  });

  it('po návratu pokračuje další frází s melodií', () => {
    const conductor = new Conductor();
    play(conductor, 'campus', 10);
    play(conductor, 'island', 6);
    const [back] = play(conductor, 'campus', 1);
    expect(back).toEqual({ region: 'campus', bar: 12, isEntry: true });
    expect(barOf('campus', 12).some(isLead)).toBe(true);
  });
});

describe('nástroje', () => {
  const names = Object.keys(INSTRUMENTS) as InstrumentName[];
  const toned: readonly InstrumentName[] = [
    'piano',
    'nylon',
    'steel',
    'kalimba',
    'marimba',
    'vibes',
    'bass',
    'upright',
    'flute',
    'clarinet',
    'neon',
  ];

  it('nezačínají ani nekončí lupnutím a nemají stejnosměrnou složku', () => {
    for (const name of names) {
      const { channels, loopFrom } = waveOf(name, INSTRUMENTS[name].low);
      for (const data of channels) {
        const peak = data.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
        const mean = data.reduce((sum, value) => sum + value, 0) / data.length;
        expect(Number.isFinite(peak) && peak > 0, name).toBe(true);
        expect(Math.abs(mean) / peak, name).toBeLessThan(0.01);
        if (loopFrom !== undefined) continue;
        expect(Math.abs(data[0] ?? 1) / peak, name).toBeLessThan(0.01);
        expect(Math.abs(data.at(-1) ?? 1) / peak, name).toBeLessThan(0.01);
      }
    }
  });

  it('ladí na deset centů', () => {
    for (const name of toned) {
      const { low, step, high } = INSTRUMENTS[name];
      for (const pitch of [low, low + step * Math.floor((high - low) / step / 2)]) {
        const { channels, rate } = waveOf(name, pitch);
        const heard = pitchOfWave(channels[0] ?? new Float32Array(), rate, frequencyOf(pitch));
        expect(
          Math.abs(1200 * Math.log2(heard / frequencyOf(pitch))),
          `${name} ${pitch}`,
        ).toBeLessThan(10);
      }
    }
  });
});

/** Kmitočet podle toho, po jaké době se vlna nejvíc podobá sama sobě. */
function pitchOfWave(data: Float32Array, rate: number, near: number): number {
  const from = Math.floor(rate * 0.06);
  const size = Math.floor(rate * 0.12);
  // Přes deset period se chyba měření desetkrát zmenší.
  const periods = 10;
  const middle = (rate / near) * periods;
  const likeness = (lag: number) => {
    let sum = 0;
    for (let i = from; i < from + size; i++) sum += (data[i] ?? 0) * (data[i + lag] ?? 0);
    return sum;
  };
  const reach = Math.max(2, Math.ceil((middle * 0.4) / periods));
  let best = Math.round(middle);
  for (let lag = best - reach; lag <= Math.round(middle) + reach; lag++) {
    if (likeness(lag) > likeness(best)) best = lag;
  }
  const [a, b, c] = [likeness(best - 1), likeness(best), likeness(best + 1)];
  return (rate * periods) / (best + (a - c) / (2 * (a - 2 * b + c)));
}

describe('mixBar', () => {
  const powerOf = (data: Float32Array) =>
    data.reduce((sum, value) => sum + value * value, 0) / data.length;

  it('smíchá takt bez lupnutí, přebuzení a stejnosměrné složky', () => {
    for (const region of regions) {
      const { channels, lead, rate } = mixBar(region, 5, false);
      expect(rate).toBe(MIX_RATE);
      expect(lead).toBe(0);
      for (const data of channels) {
        const peak = data.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
        const mean = data.reduce((sum, value) => sum + value, 0) / data.length;
        expect(peak, region).toBeGreaterThan(0.05);
        expect(peak, region).toBeLessThan(1);
        expect(Math.abs(mean), region).toBeLessThan(0.001);
        expect(Math.abs(data[0] ?? 1), region).toBeLessThan(0.01);
        expect(Math.abs(data.at(-1) ?? 1), region).toBeLessThan(0.0001);
      }
    }
  });

  it('čtvrti hrají podobně nahlas', () => {
    const levels = regions.map((region) => {
      const power = [4, 5, 6, 7].flatMap((bar) =>
        mixBar(region, bar, false).channels.map((data) => powerOf(data)),
      );
      return 10 * Math.log10(power.reduce((sum, value) => sum + value, 0) / power.length);
    });
    expect(Math.max(...levels) - Math.min(...levels)).toBeLessThan(4);
  });

  it('stejný takt smíchá stejně a před novou čtvrť přidá nadechnutí', () => {
    const once = mixBar('coast', 0, true);
    expect(mixBar('coast', 0, true)).toEqual(once);
    expect(once.lead).toBe(LEAD_IN);
    const breath = once.channels[0].subarray(0, Math.floor(LEAD_IN * MIX_RATE));
    expect(powerOf(breath)).toBeGreaterThan(0);
  });
});

describe('parseSound', () => {
  it('poškozené nastavení nahradí výchozím', () => {
    expect(parseSound(null)).toEqual(DEFAULT_SOUND);
    expect(parseSound('{nesmysl')).toEqual(DEFAULT_SOUND);
    expect(parseSound('{"effects": 9, "music": 0.2}')).toEqual({ ...DEFAULT_SOUND, music: 0.2 });
  });
});
