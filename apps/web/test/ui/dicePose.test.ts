import { expect, test } from 'vitest';
import { FACES, rotate, thrownPose, waitingPose } from '../../src/ui/dice/pose.ts';

const VALUES = [1, 2, 3, 4, 5, 6];
const toPlayer = (value: number, turn: Parameters<typeof rotate>[0]) =>
  rotate(turn, FACES[value] ?? [0, 0, 0])[2];

test('protilehlé stěny kostky dávají sedm', () => {
  for (const value of VALUES) {
    const [x = 0, y = 0, z = 0] = FACES[value] ?? [];
    const [a = 0, b = 0, c = 0] = FACES[7 - value] ?? [];
    expect([x + a, y + b, z + c]).toEqual([0, 0, 0]);
  }
});

test.each(['SOFT', 'NORMAL', 'HARD'] as const)(
  'po hodu %s je k hráči ta stěna, která padla',
  (force) => {
    for (const index of [0, 1] as const) {
      for (const value of VALUES) {
        const { turn, lift } = thrownPose(index, value, force, 1);
        const facing = VALUES.map((other) => toPlayer(other, turn));
        expect(VALUES[facing.indexOf(Math.max(...facing))]).toBe(value);
        expect(toPlayer(value, turn)).toBeGreaterThan(0.85);
        expect(lift).toBeCloseTo(0);
      }
    }
  },
);

test('kostka za letu odskakuje, ale nevyletí z obrázku', () => {
  const lifts = Array.from({ length: 50 }, (_, i) => thrownPose(0, 4, 'HARD', i / 50).lift);
  expect(Math.max(...lifts)).toBeGreaterThan(0.25);
  expect(Math.max(...lifts)).toBeLessThan(0.36);
  expect(waitingPose(1, 3).lift).toBe(0);
});
