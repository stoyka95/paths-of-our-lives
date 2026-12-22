import type { Board, BoardNode, NodeId, SegmentId } from '@paths/engine';
import {
  ROAD_IDS,
  type RoadId,
  type RoadPoint,
  roadPoint,
  sampleSegment,
  segmentLength,
} from './curves.ts';

export interface PlacedNode extends RoadPoint {
  id: NodeId;
  segment: RoadId;
  /** Vzdálenost od začátku úseku po ose silnice. */
  s: number;
}

export type Layout = Readonly<Record<NodeId, PlacedNode>>;

const layouts = new WeakMap<Board, Layout>();

// Před spojením a rozdělením cest poslední políčko ustoupí: stání sousedních úseků se
// nepřekryjí a auta mají místo na zatočení.
const JOIN_SETBACK = 9;
const FORK_SETBACK = 6;
const START_AT = 5;

function setback(board: Board, last: BoardNode): number {
  if (last.next.length > 1) return FORK_SETBACK;
  const next = last.next[0];
  const entries = board.order.filter((id) => next && board.nodes[id]?.next.includes(next));
  return entries.length > 1 ? JOIN_SETBACK : 0;
}

/** Středy políček: rovnoměrně po délce úseku, poslední na jeho konci (před spojením cest kousek dřív). */
export function layoutOf(board: Board): Layout {
  const cached = layouts.get(board);
  if (cached) return cached;
  const bySegment = new Map<SegmentId, NodeId[]>();
  const layout: Record<NodeId, PlacedNode> = {
    START: { id: 'START', segment: 'START', s: START_AT, ...roadPoint('START', START_AT) },
  };
  for (const id of board.order) {
    const segment = board.nodes[id]?.segment;
    if (!segment || segment === 'START') continue;
    bySegment.set(segment, [...(bySegment.get(segment) ?? []), id]);
  }
  for (const [segment, ids] of bySegment) {
    const last = board.nodes[ids.at(-1) ?? ''];
    const length = segmentLength(segment) - (last ? setback(board, last) : 0);
    ids.forEach((id, i) => {
      const s = (length * (i + 1)) / ids.length;
      layout[id] = { id, segment, s, ...roadPoint(segment, s) };
    });
  }
  layouts.set(board, layout);
  return layout;
}

export function placed(layout: Layout, id: NodeId): PlacedNode {
  const node = layout[id];
  if (!node) throw new Error(`Políčko ${id} nemá polohu.`);
  return node;
}

/** Část úseku, kterou auto projede; `length` se sčítá do dráhy celé jízdy. */
interface Stretch {
  segment: RoadId;
  from: number;
  to: number;
}

export interface Track {
  length: number;
  /** Vzdálenost od startu jízdy pro každé políčko cesty. */
  marks: number[];
  at: (distance: number) => RoadPoint;
}

/** Souvislá dráha po ose silnice přes všechna políčka `path`. */
export function trackAlong(layout: Layout, path: readonly NodeId[]): Track {
  const stretches: Stretch[] = [];
  const marks = [0];
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    const from = placed(layout, path[i - 1] as NodeId);
    const to = placed(layout, path[i] as NodeId);
    const segment = to.segment;
    const start = from.segment === segment ? from.s : 0;
    if (from.segment !== segment) {
      const end = segmentLength(from.segment);
      if (end > from.s) stretches.push({ segment: from.segment, from: from.s, to: end });
      length += end - from.s;
    }
    stretches.push({ segment, from: start, to: to.s });
    length += to.s - start;
    marks.push(length);
  }
  const raw = (distance: number): RoadPoint => {
    let rest = Math.min(length, Math.max(0, distance));
    for (const stretch of stretches) {
      const size = stretch.to - stretch.from;
      if (rest <= size) return roadPoint(stretch.segment, stretch.from + rest);
      rest -= size;
    }
    const last = stretches.at(-1);
    return last ? roadPoint(last.segment, last.to) : placed(layout, path[0] as NodeId);
  };
  const corners = cornersOf(stretches);
  const at = (distance: number): RoadPoint => {
    const corner = corners.find((mark) => Math.abs(distance - mark) < CORNER_REACH);
    return corner === undefined ? raw(distance) : roundCorner(raw, corner, distance);
  };
  return { length, marks, at };
}

/** Jak daleko před napojením úseků a za ním se jede obloukem místo ostrého rohu. */
const CORNER_REACH = 4.5;

function cornersOf(stretches: readonly Stretch[]): number[] {
  const corners: number[] = [];
  let length = 0;
  stretches.forEach((stretch, i) => {
    const previous = stretches[i - 1];
    if (previous && previous.segment !== stretch.segment) corners.push(length);
    length += stretch.to - stretch.from;
  });
  return corners;
}

function roundCorner(
  raw: (distance: number) => RoadPoint,
  corner: number,
  distance: number,
): RoadPoint {
  const a = raw(corner - CORNER_REACH);
  const c = raw(corner + CORNER_REACH);
  const b = raw(corner);
  const t = (distance - corner + CORNER_REACH) / (2 * CORNER_REACH);
  const bezier = (p: number, q: number, r: number) =>
    (1 - t) ** 2 * p + 2 * t * (1 - t) * q + t * t * r;
  const slope = (p: number, q: number, r: number) => (1 - t) * (q - p) + t * (r - q);
  const dx = slope(a.x, b.x, c.x);
  const dz = slope(a.z, b.z, c.z);
  const size = Math.hypot(dx, dz) || 1;
  return { x: bezier(a.x, b.x, c.x), z: bezier(a.z, b.z, c.z), dx: dx / size, dz: dz / size };
}

// ---- Vzdálenost od silnice ----

const CELL = 8;

interface Grid {
  left: number;
  top: number;
  columns: number;
  rows: number;
  /** Souřadnice bodů osy v buňce: x, z, x, z… */
  cells: readonly number[][];
}

let grid: Grid | null = null;

function buildGrid(): Grid {
  const points = ROAD_IDS.flatMap((segment) => sampleSegment(segment, 1)).map(({ x, z }) => ({
    x,
    z,
    column: Math.floor(x / CELL),
    row: Math.floor(z / CELL),
  }));
  const left = Math.min(...points.map(({ column }) => column));
  const top = Math.min(...points.map(({ row }) => row));
  const columns = Math.max(...points.map(({ column }) => column)) - left + 1;
  const rows = Math.max(...points.map(({ row }) => row)) - top + 1;
  const cells = Array.from({ length: columns * rows }, (): number[] => []);
  for (const { x, z, column, row } of points) {
    cells[(row - top) * columns + column - left]?.push(x, z);
  }
  return { left, top, columns, rows, cells };
}

/**
 * Vzdálenost bodu od nejbližší osy silnice, přesná do `limit`.
 * Při stavbě světa se volá statisíckrát, proto bez alokací a odmocnin uvnitř smyčky.
 */
export function distanceToRoad(x: number, z: number, limit = 48): number {
  grid ??= buildGrid();
  const { left, top, columns, rows, cells } = grid;
  const reach = Math.ceil(limit / CELL);
  const column = Math.floor(x / CELL) - left;
  const row = Math.floor(z / CELL) - top;
  let best = limit * limit;
  for (let ring = 0; ring <= reach; ring++) {
    const near = (ring - 1) * CELL;
    if (near > 0 && near * near > best) break;
    for (let j = Math.max(0, row - ring); j <= Math.min(rows - 1, row + ring); j++) {
      // Uvnitř kruhu už se hledalo, z prostředních řad zbývají jen oba kraje.
      const isEdge = Math.abs(j - row) === ring;
      const step = isEdge || ring === 0 ? 1 : 2 * ring;
      for (let i = column - ring; i <= column + ring; i += step) {
        if (i < 0 || i >= columns) continue;
        const cell = cells[j * columns + i];
        if (!cell) continue;
        for (let k = 0; k < cell.length; k += 2) {
          const dx = (cell[k] ?? 0) - x;
          const dz = (cell[k + 1] ?? 0) - z;
          best = Math.min(best, dx * dx + dz * dz);
        }
      }
    }
  }
  return Math.sqrt(best);
}
