import { expect, test } from 'vitest';
import { spread } from '../../src/ui/DayArc.tsx';

const at = (values: readonly number[]) =>
  spread(
    values.map((progress, seat) => ({ id: `p${seat}`, seat, color: 'red' as const, progress })),
  ).map((spot) => spot.at);

test('hráči na stejném místě se na oblouku nepřekrývají a zůstávají v něm', () => {
  for (const values of [Array(8).fill(0), Array(8).fill(1), [0.5, 0.5, 0.2, 0.98, 1]]) {
    const spots = at(values);
    for (let i = 1; i < spots.length; i++) {
      expect((spots[i] ?? 0) - (spots[i - 1] ?? 0)).toBeGreaterThan(0.033);
    }
    expect(Math.min(...spots)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...spots)).toBeLessThanOrEqual(1);
  }
});
