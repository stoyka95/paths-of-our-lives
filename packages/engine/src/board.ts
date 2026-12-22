import type {
  Board,
  BoardNode,
  Content,
  NodeId,
  NodeType,
  SegmentDef,
  SegmentId,
  StopKind,
} from './types.ts';

const TILE_TYPES: Readonly<Record<string, NodeType>> = {
  P: 'PAYDAY',
  A: 'ACTION',
  A1: 'ACTION',
  A2: 'ACTION',
  H: 'HOUSE',
  C: 'CAREER',
  F: 'FAMILY',
  L: 'LOTTERY',
  E: 'EXPENSE',
};
const STOPS: Readonly<Record<string, StopKind>> = {
  Sg: 'GRADUATION',
  Sw: 'WEDDING',
  Sr: 'ROUTE',
  Sl: 'LEARNING',
  Sx: 'RETIREMENT',
};
const START_SEGMENTS: readonly SegmentId[] = ['JOB', 'COURSE', 'UNI'];
const START: NodeId = 'START';

export function nodeId(segment: SegmentId, index: number): NodeId {
  return `${segment}:${String(index + 1).padStart(2, '0')}`;
}

function tilesOf(segment: SegmentDef, turbo: boolean): string[] {
  return ((turbo && segment.turboTiles) || segment.tiles).split(' ');
}

export function buildBoard(content: Content, turbo: boolean): Board {
  const incoming = new Map<SegmentId, number>();
  for (const segment of content.segments) {
    for (const next of segment.next) incoming.set(next, (incoming.get(next) ?? 0) + 1);
  }

  const nodes: Record<NodeId, BoardNode> = {
    [START]: {
      id: START,
      segment: 'START',
      type: 'START',
      stop: null,
      bonusKnowledge: 0,
      isJunction: false,
      next: START_SEGMENTS.map((segment) => nodeId(segment, 0)),
    },
  };
  for (const segment of content.segments) {
    const tiles = tilesOf(segment, turbo);
    tiles.forEach((code, index) => {
      const stop = STOPS[code] ?? null;
      const type = stop ? 'STOP' : TILE_TYPES[code];
      if (!type) throw new Error(`Neznámý kód políčka ${code} v úseku ${segment.id}`);
      const isLast = index === tiles.length - 1;
      const id = nodeId(segment.id, index);
      nodes[id] = {
        id,
        segment: segment.id,
        type,
        stop,
        bonusKnowledge: code === 'A1' ? 1 : code === 'A2' ? 2 : 0,
        isJunction: stop !== null || (index === 0 && (incoming.get(segment.id) ?? 0) > 1),
        next: isLast
          ? segment.next.map((next) => nodeId(next, 0))
          : [nodeId(segment.id, index + 1)],
      };
    });
  }
  return { nodes, order: Object.keys(nodes), start: START };
}

const cache = new WeakMap<Content, { normal?: Board; turbo?: Board }>();

export function boardFor(content: Content, turbo: boolean): Board {
  const entry = cache.get(content) ?? {};
  cache.set(content, entry);
  const key = turbo ? 'turbo' : 'normal';
  entry[key] ??= buildBoard(content, turbo);
  return entry[key];
}

export function nodeOf(board: Board, id: NodeId): BoardNode {
  const node = board.nodes[id];
  if (!node) throw new Error(`Neznámé políčko ${id}`);
  return node;
}

/** Trasa po jednom políčku včetně počátku; na zastávce pohyb končí (RULES.md kap. 5). */
export function walk(
  board: Board,
  from: NodeId,
  chosenNext: NodeId | null,
  steps: number,
): NodeId[] {
  const path = [from];
  let current = nodeOf(board, from);
  for (let i = 0; i < steps; i++) {
    const next = (i === 0 ? chosenNext : null) ?? current.next[0];
    if (!next) break;
    path.push(next);
    current = nodeOf(board, next);
    if (current.type === 'STOP') break;
  }
  return path;
}

/** Počet políček do důchodu nejkratší cestou; určuje pořadí na trati. */
export function distanceToEnd(board: Board, from: NodeId): number {
  const node = nodeOf(board, from);
  if (node.next.length === 0) return 0;
  return 1 + Math.min(...node.next.map((next) => distanceToEnd(board, next)));
}
