import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import { expect, test } from 'vitest';
import { distanceToRoad, layoutOf } from '../../src/scene/road/layout.ts';
import { stallPose } from '../../src/scene/road/planMoves.ts';
import { buildCity } from '../../src/scene/world/city.ts';
import { crossings, gapsBetweenTiles } from '../../src/scene/world/streets.ts';

const { streets } = buildCity();

test('vedlejší ulice nekříží jinou silnici a vyústí mimo stání', () => {
  expect(streets.length).toBeGreaterThan(25);
  for (const street of streets) {
    for (let s = 5.7; s <= street.length; s += 1) {
      const [x, z] = [street.x + street.dx * s, street.z + street.dz * s];
      expect(distanceToRoad(x, z), `${x.toFixed(0)}, ${z.toFixed(0)}`).toBeGreaterThan(5);
    }
  }
});

test.each([false, true])(
  'ústí ulic a přechody nechají místo všem stáním, zrychleně %s',
  (turbo) => {
    const layout = layoutOf(boardFor(content, turbo));
    const stalls = Object.keys(layout).flatMap((id) =>
      Array.from({ length: 8 }, (_, seat) => stallPose(layout, id, seat)),
    );
    // Jen mezery, kde opravdu něco je; ostatní smějí být užší.
    const used = gapsBetweenTiles().filter(
      (gap) =>
        streets.some(({ x, z }) => x === gap.x && z === gap.z) ||
        crossings().some(({ x, z }) => x === gap.x && z === gap.z),
    );
    expect(used.length).toBeGreaterThan(25);
    for (const gap of used) {
      const nearest = Math.min(
        ...stalls.map((stall) => {
          const [dx, dz] = [stall.x - gap.x, stall.z - gap.z];
          // Vzdálenost podél silnice; stání stojí vedle ní.
          return Math.abs(dx * gap.dx + dz * gap.dz) + Math.max(0, Math.hypot(dx, dz) - 4.5);
        }),
      );
      // Půl stání a půl ústí; to musí být širší než auto obyvatel (0,66).
      expect(nearest, `${gap.road} ${gap.index}`).toBeGreaterThan(0.5 + 0.5);
    }
  },
);
