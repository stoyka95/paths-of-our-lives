import { describe, expect, test } from 'vitest';
import type { HouseRules } from '../src/index.ts';
import { NO_RULES, newGame, playOut } from './helpers.ts';

const NAMES = ['turbo', 'hardEconomy', 'chaos', 'teasing'] as const;
const combinations: [string, HouseRules][] = Array.from({ length: 16 }, (_, mask) => {
  const on = NAMES.filter((_, bit) => mask & (1 << bit));
  const rules = { ...NO_RULES, ...Object.fromEntries(on.map((name) => [name, true])) };
  return [on.join(' + ') || 'bez domácích pravidel', rules];
});

describe('11 a 14 domácí pravidla', () => {
  test.each(combinations)('partie botů: %s', { timeout: 60_000 }, (name, houseRules) => {
    let rounds = 0;
    const games = 24;
    for (let i = 0; i < games; i++) {
      const n = [2, 3, 4, 5, 6, 8][i % 6] as number;
      const seed = `${name}${i}`;
      const { state } = playOut(newGame(n, seed, { houseRules }), seed);
      expect(state.result?.winners.length).toBeGreaterThan(0);
      expect(state.pending).toEqual([]);
      rounds += state.round;
    }
    if (houseRules.turbo) expect(rounds / games).toBeLessThanOrEqual(22);
  });
});
