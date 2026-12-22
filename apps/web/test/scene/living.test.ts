import { describe, expect, test } from 'vitest';
import { PLOTS } from '../../src/scene/houses/plots.ts';
import { residentAt, residents } from '../../src/scene/life/residents.ts';
import { crowd, walkerAt } from '../../src/scene/life/walks.ts';
import { distanceToRoad } from '../../src/scene/road/layout.ts';
import { buildCity } from '../../src/scene/world/city.ts';
import { MONUMENTS } from '../../src/scene/world/monuments.ts';

const TIMES = Array.from({ length: 240 }, (_, i) => i * 0.5);

describe('živé město (DESIGN.md kap. 5)', () => {
  test('auta obyvatel nikdy nevyjedou na herní silnici ani neposkočí', () => {
    const cars = residents(buildCity().streets, 5);
    expect(cars.length).toBeGreaterThan(5);
    for (const car of cars) {
      let last = residentAt(car, -0.5);
      for (const time of TIMES) {
        const spot = residentAt(car, time);
        expect(distanceToRoad(spot.x, spot.z, 12)).toBeGreaterThan(4.6);
        expect(Math.hypot(spot.x - last.x, spot.z - last.z)).toBeLessThan(1.4);
        last = spot;
      }
    }
  });

  test('chodci jdou plynule a u cílů se zastaví', () => {
    const walkers = crowd(4);
    let stops = 0;
    for (const walker of walkers) {
      let last = walkerAt(walker, -0.5);
      for (const time of TIMES) {
        const spot = walkerAt(walker, time);
        if (!spot || !last) throw new Error('Chodec zmizel.');
        // Na vnější straně zatáčky je chodník delší než osa silnice, chodec tam trochu přidá.
        expect(Math.hypot(spot.x - last.x, spot.z - last.z)).toBeLessThan(0.8);
        if (spot.step === 0) stops += 1;
        last = spot;
      }
    }
    const share = stops / (walkers.length * TIMES.length);
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.7);
  });

  test('společné stavby nezasahují do domů hráčů ani do silnice', () => {
    for (const { x, z, w, d } of Object.values(MONUMENTS)) {
      for (const plot of Object.values(PLOTS)) {
        expect(Math.hypot(plot.x - x, plot.z - z)).toBeGreaterThan(Math.max(w, d) / 2 + 3);
      }
      for (const dx of [-w / 2, 0, w / 2]) {
        for (const dz of [-d / 2, 0, d / 2]) {
          expect(distanceToRoad(x + dx, z + dz, 20)).toBeGreaterThan(4.6);
        }
      }
    }
  });

  test('čtvrti mají co stavět a drobnosti nových domů čekají s nimi', () => {
    const { growing, facades } = buildCity();
    expect(growing.length).toBeGreaterThan(10);
    const known = new Set(growing.map(({ region, level }) => `${region} ${level}`));
    for (const { region, level } of facades.values()) {
      if (level > 0) expect(known).toContain(`${region} ${level}`);
    }
  });
});
