import type { Board } from '@paths/engine';
import type { BufferGeometry } from 'three';
import { Kit } from '../kit/Kit.ts';
import { ROAD } from '../palette.ts';
import { crossings, type Street } from '../world/streets.ts';
import {
  ROAD_IDS,
  type RoadId,
  type RoadPoint,
  roadPoint,
  sampleSegment,
  segmentLength,
} from './curves.ts';
import { layoutOf, type PlacedNode } from './layout.ts';
import { STALL_DEPTH, STALL_WIDTH } from './planMoves.ts';

const HALF_ROAD = 1.42;
const BAY_OUTER = 1.5 + STALL_DEPTH + 0.08;
const KERB = 0.2;
const JUNCTION = 4.1;

// Vrstvy nad sebou: napojené silnice se tak překryjí bez blikání.
const Y = {
  streetKerb: 0.034,
  street: 0.042,
  kerb: 0.05,
  asphalt: 0.09,
  bay: 0.1,
  line: 0.125,
} as const;

/** Značení se vynechá tam, kde přes silnici vede jiný úsek. */
function crossesOther(id: RoadId, point: RoadPoint): boolean {
  return ROAD_IDS.some(
    (other) =>
      other !== id &&
      (ends.get(other) ?? []).some((end) => Math.hypot(end.x - point.x, end.z - point.z) < 6),
  );
}
const ends = new Map(
  ROAD_IDS.map((id) => [id, [roadPoint(id, 0), roadPoint(id, segmentLength(id))]] as const),
);

function side(point: RoadPoint, offset: number, y: number): [number, number, number] {
  return [point.x - point.dz * offset, y, point.z + point.dx * offset];
}

function ribbon(
  kit: Kit,
  points: readonly RoadPoint[],
  from: number,
  to: number,
  y: number,
  color: string,
) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    if (!a || !b) continue;
    kit.quad(side(a, to, y), side(b, to, y), side(b, from, y), side(a, from, y), color);
  }
}

/** Vozovka jako pás; stopy kol a prach u krajnice do ní kreslí shader. */
function carriageway(kit: Kit, points: readonly RoadPoint[]) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    if (!a || !b) continue;
    const [left, right, y] = [HALF_ROAD, -HALF_ROAD, Y.asphalt];
    kit.lane(
      side(a, left, y),
      side(b, left, y),
      side(b, right, y),
      side(a, right, y),
      ROAD.asphalt,
      HALF_ROAD,
    );
  }
}

/** Kousek silnice jako čára; `s` je vzdálenost od začátku úseku. */
function strip(
  kit: Kit,
  id: RoadId,
  s0: number,
  s1: number,
  from: number,
  to: number,
  y: number,
  color: string,
) {
  const steps = Math.max(1, Math.ceil((s1 - s0) / 1.2));
  const points = Array.from({ length: steps + 1 }, (_, i) =>
    roadPoint(id, s0 + ((s1 - s0) * i) / steps),
  );
  ribbon(kit, points, from, to, y, color);
}

function disc(kit: Kit, x: number, z: number, r: number, y: number, color: string) {
  const segments = 28;
  for (let i = 0; i < segments; i++) {
    const [a, b] = [(i / segments) * Math.PI * 2, ((i + 1) / segments) * Math.PI * 2];
    kit.triangle(
      [x, y, z],
      [x + Math.sin(a) * r, y, z + Math.cos(a) * r],
      [x + Math.sin(b) * r, y, z + Math.cos(b) * r],
      color,
    );
  }
}

/** Obdélník v rovné soustavě políčka: stání se nekroutí se zatáčkou, stejně jako auta. */
function bay(
  kit: Kit,
  node: PlacedNode,
  s0: number,
  s1: number,
  sign: number,
  near: number,
  far: number,
  y: number,
  color: string,
) {
  const at = (s: number, offset: number): [number, number, number] => [
    node.x + node.dx * s - node.dz * offset * sign,
    y,
    node.z + node.dz * s + node.dx * offset * sign,
  ];
  if (sign > 0) kit.quad(at(s0, far), at(s1, far), at(s1, near), at(s0, near), color);
  else kit.quad(at(s0, near), at(s1, near), at(s1, far), at(s0, far), color);
}

const DASH = 0.9;
const DASH_GAP = 1.1;
const LINE = 0.07;

const STREET = 0.82;
const STREET_KERB = 0.2;
const STRIPES = 5;

/** Vedlejší ulice s točnou na konci. */
function sideStreet(kit: Kit, { x, z, dx, dz, length }: Street): void {
  const points = [0, length].map((s) => ({ x: x + dx * s, z: z + dz * s, dx, dz }));
  const [tx, tz] = [x + dx * length, z + dz * length];
  ribbon(kit, points, -STREET - STREET_KERB, STREET + STREET_KERB, Y.streetKerb, ROAD.kerb);
  disc(kit, tx, tz, STREET * 1.7 + STREET_KERB, Y.streetKerb, ROAD.kerb);
  ribbon(kit, points, -STREET, STREET, Y.street, ROAD.street);
  disc(kit, tx, tz, STREET * 1.7, Y.street, ROAD.street);
}

/** Celá silniční síť s parkovacími stáními jako jedna geometrie. */
export function roadGeometry(
  board: Board,
  stallRows: number,
  streets: readonly Street[] = [],
): BufferGeometry {
  const kit = new Kit({ shadeGround: false });
  const layout = layoutOf(board);
  const nodes = Object.values(layout);
  const shift = 2 - stallRows / 2;
  const zebras = crossings();
  for (const street of streets) sideStreet(kit, street);

  for (const id of ROAD_IDS) {
    const points = sampleSegment(id, 1.2);
    ribbon(kit, points, -HALF_ROAD - KERB, HALF_ROAD + KERB, Y.kerb, ROAD.kerb);
    carriageway(kit, points);
    const length = segmentLength(id);
    for (let s = 1; s + DASH < length; s += DASH + DASH_GAP) {
      const middle = roadPoint(id, s + DASH / 2);
      const onTile = nodes.some((node) => Math.hypot(node.x - middle.x, node.z - middle.z) < 1.9);
      const onZebra = zebras.some(
        (zebra) => Math.hypot(zebra.x - middle.x, zebra.z - middle.z) < 1.2,
      );
      if (onTile || onZebra || crossesOther(id, middle)) continue;
      strip(kit, id, s, s + DASH, -LINE / 2, LINE / 2, Y.line, ROAD.line);
    }
  }
  for (const [id, [start, end]] of ends) {
    for (const point of id === 'START' ? [end] : id === 'ISLAND' ? [start] : [start, end]) {
      if (!point) continue;
      disc(kit, point.x, point.z, JUNCTION * 0.5 + KERB, Y.kerb, ROAD.kerb);
      disc(kit, point.x, point.z, JUNCTION * 0.5, Y.asphalt, ROAD.asphalt);
    }
  }
  for (const zebra of zebras) {
    if (crossesOther(zebra.road, zebra)) continue;
    for (let i = 0; i < STRIPES; i++) {
      const offset = ((i + 0.5) / STRIPES - 0.5) * HALF_ROAD * 1.9;
      const [near, far] = [offset - 0.15, offset + 0.15];
      const at = (s: number, o: number): [number, number, number] => [
        zebra.x + zebra.dx * s - zebra.dz * o,
        Y.line,
        zebra.z + zebra.dz * s + zebra.dx * o,
      ];
      kit.quad(at(-0.55, far), at(0.55, far), at(0.55, near), at(-0.55, near), ROAD.line);
    }
  }
  for (const node of nodes) {
    const half = (stallRows / 2) * STALL_WIDTH;
    for (const sign of [-1, 1]) {
      bay(
        kit,
        node,
        shift - half - KERB,
        shift + half + KERB,
        sign,
        0,
        BAY_OUTER + KERB,
        Y.kerb,
        ROAD.kerb,
      );
      bay(
        kit,
        node,
        shift - half - 0.06,
        shift + half + 0.06,
        sign,
        HALF_ROAD - 0.1,
        BAY_OUTER,
        Y.bay,
        ROAD.bay,
      );
      for (let row = 0; row <= stallRows; row++) {
        const s = shift + (row - stallRows / 2) * STALL_WIDTH;
        bay(
          kit,
          node,
          s - LINE / 2,
          s + LINE / 2,
          sign,
          HALF_ROAD + 0.1,
          BAY_OUTER,
          Y.line,
          ROAD.line,
        );
      }
    }
  }
  return kit.build();
}
