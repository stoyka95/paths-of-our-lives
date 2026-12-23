import type { SegmentId } from '@paths/engine';
import { BufferAttribute, BufferGeometry, Color } from 'three';
import { fractal, noise, smoothstep } from '../kit/random.ts';
import { distanceToRail, TUNNEL_Z } from '../life/rail.ts';
import { GROUND } from '../palette.ts';
import { ROAD_IDS, sampleSegment } from '../road/curves.ts';
import { distanceToRoad } from '../road/layout.ts';

export type Region =
  | 'campus'
  | 'center'
  | 'finance'
  | 'suburb'
  | 'techpark'
  | 'outskirts'
  | 'country'
  | 'coast'
  | 'island';

export const REGION_OF: Readonly<Record<SegmentId | 'START', Region>> = {
  START: 'campus',
  JOB: 'campus',
  COURSE: 'campus',
  UNI: 'campus',
  CITY1: 'center',
  CITY2: 'finance',
  FAMILY: 'suburb',
  URBAN: 'techpark',
  MID: 'outskirts',
  STUDY: 'outskirts',
  WORK: 'outskirts',
  CROSS: 'country',
  LAKE: 'country',
  WIND: 'country',
  COUNTRY: 'country',
  COAST: 'coast',
  ISLAND: 'island',
};

export const WATER_LEVEL = -0.5;

/** Hřbet ostrova; pobřeží kolem něj je zvlněné. */
const ISLAND = { left: 12, right: 82, z: 222, radius: 26 } as const;

function islandShore(x: number, z: number): number {
  const along = Math.min(ISLAND.right, Math.max(ISLAND.left, x));
  const wobble = 2 * Math.sin(x * 0.16 + 1) + 1.4 * Math.sin(z * 0.21 + x * 0.05);
  return ISLAND.radius + wobble - Math.hypot(x - along, z - ISLAND.z);
}

/** Vzdálenost od pobřeží: kladná na pevnině a na ostrově, záporná v moři. */
export function shore(x: number, z: number): number {
  return Math.max(mainlandShore(x, z), islandShore(x, z));
}

export function mainlandShore(x: number, z: number): number {
  const west = x + 26 + 4 * Math.sin(z * 0.071) + 2 * Math.sin(z * 0.19 + 1);
  const bay = 178 + 2.5 * Math.sin(x * 0.083 + 0.6) + 1.5 * Math.sin(x * 0.21);
  const south = bay + Math.max(0, x - 88) * 1.12 - z;
  // Hladké minimum zaoblí roh pevniny.
  const k = 14;
  const h = Math.min(1, Math.max(0, 0.5 + (south - west) / (2 * k)));
  return south * (1 - h) + west * h - k * h * (1 - h);
}

const PONDS: readonly (readonly [x: number, z: number, r: number])[] = [
  [52, 52, 13],
  [206, 66, 7],
  [157, 175, 12],
];

/** Vzdálenost od břehu nejbližšího jezírka, uvnitř záporná. */
export function pondEdge(x: number, z: number): number {
  let edge = 99;
  for (const [px, pz, r] of PONDS) {
    const angle = Math.atan2(z - pz, x - px);
    const wobble = 1 + 0.13 * Math.sin(angle * 3 + px) + 0.07 * Math.sin(angle * 5);
    edge = Math.min(edge, Math.hypot(x - px, z - pz) - r * wobble);
  }
  return edge;
}

export function heightAt(x: number, z: number): number {
  const coast = shore(x, z);
  if (coast < 8) {
    // Pláž klesá pod hladinu.
    return coast < 0 ? Math.max(-3, coast * 0.16 - 0.35) : -0.35 + smoothstep(0, 8, coast) * 0.35;
  }
  const road = distanceToRoad(x, z);
  const open = smoothstep(13, 42, road) * smoothstep(8, 34, coast);
  const hills = (fractal(x * 0.022 + 3, z * 0.022 + 9) - 0.34) * 15;
  const outside = Math.max(0, 14 - z, x - 268, (z - 246) * 0.7);
  const ridges = 1 - Math.abs(fractal(x * 0.013, z * 0.013 + 40, 5) * 2 - 1);
  const mountains = smoothstep(4, 95, outside) * (10 + ridges ** 2 * 46);
  const pond = pondEdge(x, z);
  const basin = pond < 5 ? smoothstep(-1, 5, pond) : 1;
  const rail = Math.max(
    smoothstep(3, 13, distanceToRail(x, z)),
    smoothstep(TUNNEL_Z + 8, TUNNEL_Z, z),
  );
  const land = rail * open * (Math.max(-0.2, hills) + mountains) * basin;
  return pond < 0 ? Math.max(-1.6, pond * 0.5) - 0.35 : land;
}

const REGIONS: readonly Region[] = [...new Set(ROAD_IDS.map((id) => REGION_OF[id]))];

/** Body cest každé čtvrti za sebou: x, z, x, z… */
const regionPoints = REGIONS.map((region) =>
  Float64Array.from(
    ROAD_IDS.filter((id) => REGION_OF[id] === region).flatMap((id) =>
      sampleSegment(id, 6).flatMap(({ x, z }) => [x, z]),
    ),
  ),
);

const linear = Object.fromEntries(
  Object.entries(GROUND).map(([key, hex]) => [key, new Color(hex)]),
) as Record<keyof typeof GROUND, Color>;

export function regionWeights(x: number, z: number): Map<Region, number> {
  const raw = regionPoints.map((points) => {
    let best = Number.POSITIVE_INFINITY;
    for (let i = 0; i < points.length; i += 2) {
      const dx = (points[i] ?? 0) - x;
      const dz = (points[i + 1] ?? 0) - z;
      best = Math.min(best, dx * dx + dz * dz);
    }
    return 1 / (Math.sqrt(best) + 4) ** 4;
  });
  const total = raw.reduce((sum, weight) => sum + weight, 0);
  return new Map(REGIONS.map((region, i) => [region, (raw[i] ?? 0) / total]));
}

export function regionAt(x: number, z: number): Region {
  let best: Region = 'campus';
  let bestWeight = 0;
  for (const [region, weight] of regionWeights(x, z)) {
    if (weight > bestWeight) {
      best = region;
      bestWeight = weight;
    }
  }
  return best;
}

const blended = new Color();

function groundColor(x: number, z: number, height: number, slope: number): Color {
  blended.setRGB(0, 0, 0);
  for (const [region, weight] of regionWeights(x, z)) {
    const color = linear[region];
    blended.r += color.r * weight;
    blended.g += color.g * weight;
    blended.b += color.b * weight;
  }
  const green = 1 - (blended.b / Math.max(blended.g, 0.01)) ** 2;
  const damp = fractal(x * 0.034 + 5, z * 0.034 + 11, 3);
  blended.lerp(linear.lush, smoothstep(0.48, 0.68, damp) * 0.5 * green);
  blended.lerp(linear.dry, smoothstep(0.46, 0.3, damp) * 0.45 * green);
  const road = distanceToRoad(x, z);
  blended.lerp(linear.forest, smoothstep(16, 44, road) * 0.85);
  blended.lerp(linear.rock, smoothstep(0.55, 1.05, slope) * smoothstep(7, 16, height));
  blended.lerp(linear.snow, smoothstep(27, 34, height + noise(x * 0.2, z * 0.2) * 5));
  const coast = shore(x, z);
  const edge = noise(x * 0.17, z * 0.17) * 3;
  blended.lerp(linear.sand, 1 - smoothstep(6 + edge, 9 + edge, coast));
  blended.lerp(linear.wetSand, (1 - smoothstep(-0.5, 1.4, coast)) * 0.8);
  blended.lerp(linear.wetSand, (1 - smoothstep(0, 1.3, pondEdge(x, z))) * 0.75);
  return blended;
}

/** Souřadnice sítě: hustá uvnitř hracího území, směrem k obzoru řídne. */
function axis(from: number, to: number, step: number, reach: number): number[] {
  const inner: number[] = [];
  for (let value = from; value <= to; value += step) inner.push(value);
  const outer: number[] = [];
  let gap = step;
  for (let distance = gap; distance < reach; distance += gap) {
    outer.push(distance);
    gap *= 1.16;
  }
  outer.push(reach);
  return [
    ...outer.map((distance) => from - distance).reverse(),
    ...inner,
    ...outer.map((distance) => (inner.at(-1) ?? to) + distance),
  ];
}

const DEEP = -14;

export function terrainGeometry(step = 3): BufferGeometry {
  const xs = axis(-36, 285, step, 330);
  const zs = axis(0, 252, step, 330);
  const heights = xs.map((x) => zs.map((z) => heightAt(x, z)));
  const positions = new Float32Array(xs.length * zs.length * 3);
  const colors = new Float32Array(xs.length * zs.length * 3);
  const height = (i: number, j: number) =>
    heights[Math.min(xs.length - 1, Math.max(0, i))]?.[Math.min(zs.length - 1, Math.max(0, j))] ??
    0;
  xs.forEach((x, i) => {
    zs.forEach((z, j) => {
      const at = (i * zs.length + j) * 3;
      const y = height(i, j);
      const gapX = (xs[i + 1] ?? x + step) - (xs[i - 1] ?? x - step);
      const gapZ = (zs[j + 1] ?? z + step) - (zs[j - 1] ?? z - step);
      const slope = Math.hypot(
        (height(i + 1, j) - height(i - 1, j)) / gapX,
        (height(i, j + 1) - height(i, j - 1)) / gapZ,
      );
      positions.set([x, y, z], at);
      const color = groundColor(x, z, y, slope);
      colors.set([color.r, color.g, color.b], at);
    });
  });
  const index: number[] = [];
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      const x = ((xs[i] ?? 0) + (xs[i + 1] ?? 0)) / 2;
      const z = ((zs[j] ?? 0) + (zs[j + 1] ?? 0)) / 2;
      if (shore(x, z) < DEEP) continue;
      const a = i * zs.length + j;
      const [b, c, d] = [a + 1, a + zs.length + 1, a + zs.length];
      index.push(a, b, c, a, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setAttribute(
    'aEffect',
    new BufferAttribute(new Float32Array(xs.length * zs.length * 3), 3),
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
