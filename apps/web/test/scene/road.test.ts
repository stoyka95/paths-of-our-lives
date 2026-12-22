import { content } from '@paths/content';
import { type Board, boardFor, type NodeId, walk } from '@paths/engine';
import { describe, expect, test } from 'vitest';
import { ROAD_IDS, sampleSegment } from '../../src/scene/road/curves.ts';
import { layoutOf, trackAlong } from '../../src/scene/road/layout.ts';
import { type Move, overlaps, planMoves, stallPose } from '../../src/scene/road/planMoves.ts';

const board = boardFor(content, false);
const layout = layoutOf(board);

describe('rozvržení silnic (DESIGN.md kap. 5)', () => {
  test('rozteč políček v úseku je 6 až 9', () => {
    for (const node of Object.values(board.nodes)) {
      for (const next of node.next) {
        if (board.nodes[next]?.segment !== node.segment) continue;
        const { length } = trackAlong(layout, [node.id, next]);
        expect(length, `${node.id} -> ${next}`).toBeGreaterThanOrEqual(6);
        expect(length, `${node.id} -> ${next}`).toBeLessThanOrEqual(9);
      }
    }
  });

  test('poloměr zatáčky je nejméně 6', () => {
    for (const segment of ROAD_IDS) {
      const points = sampleSegment(segment, 1);
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        if (!a || !b) continue;
        const angle = Math.acos(Math.min(1, a.dx * b.dx + a.dz * b.dz));
        const radius = Math.hypot(b.x - a.x, b.z - a.z) / Math.max(angle, 1e-6);
        expect(radius, `${segment} ${i}`).toBeGreaterThanOrEqual(6);
      }
    }
  });

  test('nenavazující úseky mají odstup nejméně 12', () => {
    const ends = (id: string) => {
      const points = sampleSegment(id as never, 1000);
      return [points[0], points.at(-1)].map((p) => `${p?.x.toFixed(0)},${p?.z.toFixed(0)}`);
    };
    for (const a of ROAD_IDS) {
      for (const b of ROAD_IDS) {
        if (a >= b || ends(a).some((end) => ends(b).includes(end))) continue;
        const other = sampleSegment(b, 1);
        const gap = Math.min(
          ...sampleSegment(a, 1).flatMap((p) => other.map((q) => Math.hypot(p.x - q.x, p.z - q.z))),
        );
        expect(gap, `${a}/${b}`).toBeGreaterThanOrEqual(12);
      }
    }
  });
});

describe('plánovač jízdy', () => {
  test('osm aut stojí na jednom políčku bez průniku', () => {
    for (const id of board.order) {
      const poses = Array.from({ length: 8 }, (_, seat) => stallPose(layout, id, seat));
      for (let i = 0; i < 8; i++) {
        for (let j = i + 1; j < 8; j++) {
          expect(overlaps(poses[i] as never, poses[j] as never, 0), `${id} ${i}/${j}`).toBe(false);
        }
      }
    }
  });

  test('stání různých políček se nepřekrývají', () => {
    const cars = board.order.flatMap((id) =>
      Array.from({ length: 8 }, (_, seat) => ({ id, pose: stallPose(layout, id, seat) })),
    );
    for (const a of cars) {
      for (const b of cars) {
        if (a.id >= b.id || Math.hypot(a.pose.x - b.pose.x, a.pose.z - b.pose.z) > 2) continue;
        expect(overlaps(a.pose, b.pose, 0), `${a.id} / ${b.id}`).toBe(false);
      }
    }
  });

  test('1000 náhodných kol: obrysy aut se nikdy neprotnou', { timeout: 60_000 }, () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    const any = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)] as T;
    let longest = 0;
    for (let round = 0; round < 1000; round++) {
      // Často blízko sebe, tam střety hrozí nejvíc.
      const base = round % 10 === 0 ? 0 : Math.floor(random() * (board.order.length - 1));
      const spread = round % 2 === 0 ? 4 : 140;
      const moves: Move[] = Array.from({ length: 8 }, (_, seat) => {
        const index = Math.min(board.order.length - 2, base + Math.floor(random() * spread));
        const start = board.order[index] as NodeId;
        return { playerId: `p${seat}`, seat, path: randomPath(board, start, any, random) };
      });
      const plans = planMoves(layout, moves);
      const end = Math.max(0, ...plans.map((plan) => plan.end));
      longest = Math.max(longest, end);
      for (let time = 0; time <= end; time += 0.05) {
        const poses = moves.map((move) => {
          const plan = plans.find((candidate) => candidate.playerId === move.playerId);
          return plan?.poseAt(time) ?? stallPose(layout, move.path[0] as NodeId, move.seat);
        });
        for (let i = 0; i < 8; i++) {
          for (let j = i + 1; j < 8; j++) {
            const [a, b] = [poses[i], poses[j]];
            if (!a || !b || Math.hypot(a.x - b.x, a.z - b.z) > 1.6) continue;
            if (overlaps(a, b, 0))
              throw new Error(
                `Kolo ${round}, čas ${time.toFixed(2)}, auta ${i}/${j}: ${[i, j].map((k) => `${moves[k]?.path.join(' ')} [${plans.find((p) => p.playerId === `p${k}`)?.start.toFixed(2)}–${plans.find((p) => p.playerId === `p${k}`)?.end.toFixed(2)}]`).join(' | ')}`,
              );
          }
        }
      }
    }
    expect(longest).toBeLessThan(9);
  });

  test('auto mine každé políčko své cesty a skončí ve svém stání', () => {
    const path = walk(board, 'CITY1:03', null, 6);
    const [plan] = planMoves(layout, [{ playerId: 'p0', seat: 2, path }]);
    expect(plan?.marks).toHaveLength(path.length);
    const last = plan?.poseAt(plan.end);
    const stall = stallPose(layout, path.at(-1) as NodeId, 2);
    expect(Math.hypot((last?.x ?? 0) - stall.x, (last?.z ?? 0) - stall.z)).toBeLessThan(1e-6);
  });
});

function randomPath(
  graph: Board,
  start: NodeId,
  any: <T>(items: readonly T[]) => T,
  random: () => number,
): NodeId[] {
  const next = graph.nodes[start]?.next ?? [];
  return walk(graph, start, next.length > 1 ? any(next) : null, 1 + Math.floor(random() * 10));
}
