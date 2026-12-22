import type { NewsItem } from '@paths/protocol';
import { describe, expect, it } from 'vitest';
import { partiesOf } from '../src/client/celebrate.ts';

const news = (event: NewsItem['event'], playerId: string | null): NewsItem => ({
  event,
  playerId,
  count: 1,
  changes: [],
});

describe('partiesOf', () => {
  it('oslaví nového člena rodiny srdíčky a povýšení konfetami', () => {
    const items = [
      news({ type: 'PASSENGER_ADDED', playerId: 'p1', passenger: 'CHILD' }, 'p1'),
      news({ type: 'PROMOTED', playerId: 'p2', level: 2 }, 'p2'),
    ];
    expect(partiesOf({ kind: 'news', items })).toEqual([
      { playerId: 'p1', kind: 'hearts' },
      { playerId: 'p2', kind: 'confetti' },
    ]);
  });

  it('běžnou zprávu ani jízdu neslaví', () => {
    const item = news({ type: 'EXPENSE_WAIVED', playerId: 'p1' }, 'p1');
    expect(partiesOf({ kind: 'news', items: [item] })).toEqual([]);
    expect(partiesOf({ kind: 'round', round: 2 })).toEqual([]);
    expect(partiesOf(null)).toEqual([]);
  });
});
