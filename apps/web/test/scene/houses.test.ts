import { content } from '@paths/content';
import { boardFor, type PlayerColor, type Renovation } from '@paths/engine';
import { MAX_PLAYERS } from '@paths/protocol';
import { describe, expect, test } from 'vitest';
import { DUST_SECONDS, POP_SECONDS, popAt, puffAt } from '../../src/scene/houses/animation.ts';
import { EMBLEMS, flagGeometry } from '../../src/scene/houses/flag.ts';
import { drawHouse, HOUSE_IDS, houseGeometry, houseModel } from '../../src/scene/houses/model.ts';
import { drawLot, isOnPlot, onPlot, PLOTS } from '../../src/scene/houses/plots.ts';
import { Kit } from '../../src/scene/kit/Kit.ts';
import { distanceToRoad, layoutOf } from '../../src/scene/road/layout.ts';
import {
  buildCity,
  MIN_ROAD_DISTANCE,
  outline,
  rectanglesTouch,
  roadClearance,
} from '../../src/scene/world/city.ts';
import { shore } from '../../src/scene/world/terrain.ts';

const STATES: readonly (Renovation | null)[] = [null, 'SOLAR', 'GARDEN', 'LIBRARY'];
/** Líc a rub plátna i okraje po sedmi dílech. */
const CLOTH_INDICES = 2 * 2 * 7 * 6;
const MAX_TRIANGLES = 1800;
const ids = content.houses.map((house) => house.id);
const city = buildCity();

function build(houseId: string, renovation: Renovation | null, color: PlayerColor = 'red') {
  const kit = new Kit();
  drawHouse(kit, { houseId, color, renovations: renovation ? [renovation] : [] });
  return kit;
}

test('každý dům z obsahu má model i parcelu a naopak', () => {
  expect([...HOUSE_IDS].sort()).toEqual([...ids].sort());
  expect(Object.keys(PLOTS).sort()).toEqual([...ids].sort());
});

describe.each(ids)('dům %s', (id) => {
  const plot = PLOTS[id];
  if (!plot) throw new Error(`Dům ${id} nemá parcelu.`);

  test('ve všech stavech se vejde do rozpočtu trojúhelníků i na parcelu', () => {
    for (const renovation of STATES) {
      const kit = build(id, renovation);
      expect(kit.triangles, `${id} ${renovation}`).toBeLessThanOrEqual(MAX_TRIANGLES);
      const geometry = kit.build();
      geometry.computeBoundingBox();
      const box = geometry.boundingBox;
      if (!box) throw new Error('Prázdná geometrie.');
      const { min, max } = box;
      // Listí a převisy smějí o kousek přes hranici.
      expect(Math.max(-min.x, max.x), `${id} ${renovation} x`).toBeLessThan(plot.w / 2 + 0.75);
      expect(Math.max(-min.z, max.z), `${id} ${renovation} z`).toBeLessThan(plot.d / 2 + 0.75);
      expect(max.y).toBeLessThanOrEqual(houseModel(id).h + 0.05);
    }
  });

  test('parcela nezasahuje do silnice ani do stání', () => {
    const corners = outline(plot.x, plot.z, plot.w, plot.d, plot.rotation);
    const nearest = Math.min(...corners.map(([x, z]) => distanceToRoad(x, z, 20)));
    // Stání končí 4,3 od osy, chodník do 5.
    expect(nearest).toBeGreaterThanOrEqual(MIN_ROAD_DISTANCE);
  });

  test('parcela se nekříží s jinou parcelou, stavbou ani políčkem', () => {
    for (const other of city.placements) {
      if (other.houseId === id) continue;
      expect(rectanglesTouch(plot, other), `${id} × ${other.houseId ?? other.region}`).toBe(false);
    }
    for (const node of Object.values(layoutOf(boardFor(content)))) {
      expect(isOnPlot(node.x, node.z)).toBe(false);
    }
  });

  test('na parcele neroste strom, keř ani lampa', () => {
    const { broadleaf, conifer, farBroadleaf, farConifer, bush, palm, lamps, tufts } = city;
    for (const plants of [broadleaf, conifer, farBroadleaf, farConifer, bush, palm, lamps, tufts]) {
      expect(plants.some(({ x, z }) => isOnPlot(x, z))).toBe(false);
    }
  });

  test('dům nezakrývá silnici, která vede za ním, a stojí na suchu', () => {
    const [x, z] = [plot.x, plot.z];
    expect(houseModel(id).h).toBeLessThanOrEqual(roadClearance(x, z, 0));
    for (const [cx, cz] of outline(x, z, plot.w, plot.d, plot.rotation)) {
      expect(shore(cx, cz)).toBeGreaterThan(plot.isBeach ? 0.5 : 8);
    }
  });

  test('vlajka stojí na své parcele', () => {
    const [x, z] = houseModel(id).flag;
    const mast = onPlot(plot, x, z);
    expect(isOnPlot(mast.x, mast.z)).toBe(true);
  });
});

test('dům leží ve své čtvrti blízko trasy', () => {
  const region = { countryside: 'country' } as const;
  for (const house of content.houses) {
    const placement = city.placements.find((spot) => spot.houseId === house.id);
    const wanted = house.district === 'countryside' ? region.countryside : house.district;
    expect(placement?.region, house.id).toBe(wanted);
    expect(distanceToRoad(placement?.x ?? 0, placement?.z ?? 0, 20)).toBeLessThan(12);
  }
});

test('volné parcely jsou lehké: celá mapa na prodej pod 1 500 trojúhelníků', () => {
  const kit = new Kit();
  for (const plot of Object.values(PLOTS)) drawLot(kit, plot);
  expect(kit.triangles).toBeLessThan(1500);
});

test('každá renovace změní vzhled každého domu', () => {
  for (const id of ids) {
    const shapes = STATES.map((state) =>
      String(build(id, state).build().getAttribute('position').array),
    );
    expect(new Set(shapes).size, id).toBe(STATES.length);
  }
});

test('vlajky rozlišuje barva i tvar a víc majitelů má vlajky pod sebou', () => {
  const shapes = EMBLEMS.map((points) => JSON.stringify(points));
  expect(new Set(shapes).size).toBe(MAX_PLAYERS);
  const [red, blue] = [
    { color: 'red', seat: 0 },
    { color: 'blue', seat: 1 },
  ] as const;
  const [one, two] = [flagGeometry([red]), flagGeometry([red, blue])];
  expect(two.index?.count ?? 0).toBeGreaterThan((one.index?.count ?? 0) + CLOTH_INDICES);
  expect((one.index?.count ?? 0) / 3).toBeLessThan(160);
});

test('stejný dům se staví jen jednou', () => {
  const details = { houseId: 'villa', color: 'red', renovations: [], rotation: 0 } as const;
  expect(houseGeometry(details)).toBe(houseGeometry({ ...details }));
});

test('severní stěny leží na okrajích indexu, takže jdou vynechat jedním rozsahem', () => {
  const kit = new Kit({ shadeGround: false });
  kit.box(0, 0, 0, 1, 1, 1, '#ffffff', { bevel: 0 });
  const still = kit.build({ isStill: true });
  expect(still.userData).toEqual({ casters: 30, southStart: 6, southCount: 24 });
  expect(kit.build().userData).toEqual({ casters: 30, southStart: 0, southCount: 30 });
});

test('animace stavby začíná plackou, překmitne a skončí přesně v měřítku 1', () => {
  expect(popAt(0).tall).toBeLessThan(0.05);
  const peak = Math.max(
    ...Array.from({ length: 40 }, (_, i) => popAt((i / 40) * POP_SECONDS).tall),
  );
  expect(peak).toBeGreaterThan(1.03);
  expect(peak).toBeLessThan(1.3);
  for (const age of [POP_SECONDS, 100, Number.POSITIVE_INFINITY]) {
    expect(popAt(age)).toEqual({ wide: 1, tall: 1 });
  }
  expect(puffAt(0, 0).size).toBeCloseTo(0);
  expect(puffAt(DUST_SECONDS, 0).size).toBeLessThan(0.2);
});
