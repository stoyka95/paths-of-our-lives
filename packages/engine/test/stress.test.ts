import { expect, test } from 'vitest';
import type { GameOptions, HouseRules } from '../src/index.ts';
import { NO_RULES, newGame, playOut } from './helpers.ts';

const rule = (patch: Partial<HouseRules>): Partial<GameOptions> => ({
  houseRules: { ...NO_RULES, ...patch },
});
const variants: [string, number, Partial<GameOptions>][] = [
  ['komorní', 3, {}],
  ['párty', 6, {}],
  ['turbo', 4, rule({ turbo: true })],
  ['chaos', 2, rule({ chaos: true })],
  ['náročnější ekonomika', 4, rule({ hardEconomy: true })],
  ['škádlivé karty', 5, rule({ teasing: true })],
  [
    'týmy a všechna pravidla',
    8,
    { teams: true, houseRules: { turbo: true, hardEconomy: true, chaos: true, teasing: true } },
  ],
];

test.each(variants)('partie botů: %s', { timeout: 60_000 }, (name, n, options) => {
  const games = n > 4 ? 40 : 100;
  for (let i = 0; i < games; i++) {
    const seed = `${name}${i}`;
    const { state } = playOut(newGame(n, seed, options), seed);
    expect(state.round).toBeLessThanOrEqual(60);
    expect(state.pending).toEqual([]);
  }
});
