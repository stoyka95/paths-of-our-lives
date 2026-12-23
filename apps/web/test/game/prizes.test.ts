import { content } from '@paths/content';
import { createGame, viewFor } from '@paths/engine';
import { expect, test } from 'vitest';
import { prizesAhead } from '../../src/game/prizes.ts';

const seats = (['red', 'blue', 'green'] as const).map((color, i) => ({
  name: `Hráč ${i}`,
  color,
  vehicle: 'ev' as const,
  control: 'HUMAN' as const,
}));
const houseRules = { hardEconomy: false, chaos: false, teasing: false };
const { state } = createGame(content, { teams: false, houseRules }, seats, 'ceny');

test('na začátku nevede nikdo, pak každý v tom, čeho má nejvíc', () => {
  const view = viewFor(state, 'TABLE');
  const names = (id: string, now = view) => [...(prizesAhead(now).get(id) ?? [])];
  expect(view.players.flatMap(({ id }) => names(id))).toEqual([]);
  const gains = [{ love: 4 }, { love: 4, rest: 2 }, { knowledge: 1, cash: 90 }];
  const later = {
    ...view,
    players: view.players.map((player, i) => ({ ...player, ...gains[i] })),
  };
  expect(later.players.map(({ id }) => names(id, later))).toEqual([
    ['LOVE'],
    ['LOVE', 'REST'],
    ['WEALTH', 'EDUCATION'],
  ]);
});
