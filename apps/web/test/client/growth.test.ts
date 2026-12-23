import { content } from '@paths/content';
import { boardFor, createGame, viewFor } from '@paths/engine';
import { describe, expect, test } from 'vitest';
import { growthOf } from '../../src/client/growth.ts';
import { FIRST_ROUND, FULLY_GROWN } from '../../src/scene/stage/growth.ts';

const board = boardFor(content);
const seat = (name: string, color: 'red' | 'blue') => ({
  name,
  color,
  vehicle: 'ev' as const,
  control: 'HUMAN' as const,
  botLevel: 'NORMAL' as const,
});
const houseRules = { hardEconomy: false, chaos: false, teasing: false };
const { state } = createGame(
  content,
  { teams: false, houseRules },
  [seat('A', 'red'), seat('B', 'blue')],
  'growth',
);
const start = viewFor(state, 'p0').players;

describe('růst města', () => {
  test('na začátku hry není postaveno nic', () => {
    expect(growthOf(board, start, FIRST_ROUND)).toEqual(FIRST_ROUND);
  });

  test('po naplněném životě je kraj hotový', () => {
    const rich = start.map((player) => ({
      ...player,
      position: 'ISLAND:32',
      cash: 1600,
      love: 22,
      rest: 16,
      knowledge: 36,
      degrees: ['TECH' as const, 'TECH' as const],
      careersHeld: ['a', 'b'],
      partner: true,
      children: 2,
      projectsDone: 2,
    }));
    expect(growthOf(board, rich, FIRST_ROUND)).toEqual(FULLY_GROWN);
  });

  test('město se nezmenší, když hráč o peníze přijde', () => {
    expect(growthOf(board, start, FULLY_GROWN)).toEqual(FULLY_GROWN);
  });

  test('roste to, čemu se hráči věnují', () => {
    const wise = start.map((player) => ({ ...player, knowledge: 24 }));
    const { pillars } = growthOf(board, wise, FIRST_ROUND);
    expect(pillars).toEqual({ wealth: 0, happiness: 0, knowledge: 3 });
  });
});
