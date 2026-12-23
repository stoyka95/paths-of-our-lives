import { describe, expect, test } from 'vitest';
import { rollDice } from '../src/context.ts';
import type { ThrowForce } from '../src/index.ts';
import { sandbox, seat } from './helpers.ts';

const COUNT = 6000;

function sums(force: ThrowForce): number[] {
  const ctx = sandbox();
  return Array.from({ length: COUNT }, () => rollDice(ctx, seat(ctx), force));
}
const share = (rolls: readonly number[], isIn: (sum: number) => boolean) =>
  rolls.filter(isIn).length / rolls.length;
const isMiddle = (sum: number) => sum >= 5 && sum <= 9;

describe('5 síla hodu', () => {
  test('průměr je u každé síly 7, nikdo tedy nejede rychleji', () => {
    for (const force of ['SOFT', 'NORMAL', 'HARD'] as const) {
      const rolls = sums(force);
      expect(rolls.reduce((total, sum) => total + sum, 0) / COUNT).toBeCloseTo(7, 0);
      expect(Math.min(...rolls)).toBe(2);
      expect(Math.max(...rolls)).toBe(12);
    }
  });

  test('zlehka padá 5 až 9 v devíti hodech z deseti, naplno ani v polovině', () => {
    expect(share(sums('SOFT'), isMiddle)).toBeCloseTo(0.89, 1);
    expect(share(sums('NORMAL'), isMiddle)).toBeCloseTo(0.67, 1);
    expect(share(sums('HARD'), isMiddle)).toBeCloseTo(0.44, 1);
  });

  test('událost nese sílu i obě kostky, aby hod viděli všichni stejně', () => {
    const ctx = sandbox();
    const value = rollDice(ctx, seat(ctx), 'HARD');
    const event = ctx.events.at(-1);
    expect(event).toMatchObject({ type: 'SPUN', purpose: 'MOVE', force: 'HARD', value });
  });
});
