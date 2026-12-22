import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import type { Beat, NewsItem } from '@paths/protocol';
import { describe, expect, it } from 'vitest';
import { REGION_OF, type Region } from '../src/scene/world/terrain.ts';
import { barOf, barSeconds, THEMES } from '../src/sound/music.ts';
import { cueOf } from '../src/sound/score.ts';
import { DEFAULT_SOUND, parseSound } from '../src/sound/store.ts';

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
});

describe('hudba', () => {
  const regions = Object.keys(THEMES) as Region[];

  it('má motiv pro každou čtvrť mapy', () => {
    const board = boardFor(content, false);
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
});

describe('parseSound', () => {
  it('poškozené nastavení nahradí výchozím', () => {
    expect(parseSound(null)).toEqual(DEFAULT_SOUND);
    expect(parseSound('{nesmysl')).toEqual(DEFAULT_SOUND);
    expect(parseSound('{"effects": 9, "music": 0.2}')).toEqual({ ...DEFAULT_SOUND, music: 0.2 });
  });
});
