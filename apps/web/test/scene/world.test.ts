import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import type { BufferGeometry } from 'three';
import { expect, test } from 'vitest';
import { distanceToRoad } from '../../src/scene/road/layout.ts';
import { roadGeometry } from '../../src/scene/road/roadGeometry.ts';
import { buildCity, MIN_ROAD_DISTANCE, outline } from '../../src/scene/world/city.ts';
import {
  broadleafGeometry,
  bushGeometry,
  coniferGeometry,
  farBroadleafGeometry,
  farConiferGeometry,
  lampGeometry,
  palmGeometry,
} from '../../src/scene/world/plants.ts';
import { terrainGeometry } from '../../src/scene/world/terrain.ts';
import { waterGeometry } from '../../src/scene/world/water.ts';

const city = buildCity();

test('5 žádná stavba není blíž než 5 od osy silnice', () => {
  for (const spot of city.placements) {
    const corners = outline(spot.x, spot.z, spot.w, spot.d, spot.rotation);
    const nearest = Math.min(...corners.map(([x, z]) => distanceToRoad(x, z, 20)));
    expect(
      nearest,
      `${spot.region} ${spot.x.toFixed(0)},${spot.z.toFixed(0)}`,
    ).toBeGreaterThanOrEqual(MIN_ROAD_DISTANCE);
  }
});

/** Limit 300 tisíc bez rezervy na auta, políčka a dopravu. Trávu a lavičky přehled nekreslí. */
const ROOM = 275_000;

test('9 (architektura) geometrie světa se vejde do rozpočtu', () => {
  const kits = Object.fromEntries([...city.kits].map(([name, kit]) => [name, kit.triangles]));
  const of = (plants: readonly unknown[], build: () => BufferGeometry) =>
    (plants.length * (build().index?.count ?? 0)) / 3;
  const counts = {
    ...kits,
    terrain: (terrainGeometry().index?.count ?? 0) / 3,
    water: (waterGeometry().index?.count ?? 0) / 3,
    road: (roadGeometry(boardFor(content, false), 4).index?.count ?? 0) / 3,
    broadleaf: of(city.broadleaf, broadleafGeometry),
    conifer: of(city.conifer, coniferGeometry),
    farBroadleaf: of(city.farBroadleaf, farBroadleafGeometry),
    farConifer: of(city.farConifer, farConiferGeometry),
    bush: of(city.bush, bushGeometry),
    palm: of(city.palm, palmGeometry),
    lamps: of(city.lamps, lampGeometry),
  };
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  expect(total, JSON.stringify(counts, null, 1)).toBeLessThan(ROOM);
});
