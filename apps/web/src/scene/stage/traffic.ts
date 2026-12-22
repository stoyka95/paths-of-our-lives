import type { NodeId } from '@paths/engine';
import type { Layout } from '../road/layout.ts';
import { type Move, type Pose, planMoves, stallPose, type Timeline } from '../road/planMoves.ts';

interface Car {
  seat: number;
  node: NodeId;
}

/**
 * Kde právě stojí a jede které auto. Čte se v každém snímku, proto není v React stavu.
 */
export class Traffic {
  private readonly cars = new Map<string, Car>();
  private plans: Timeline[] = [];
  private startedAt = 0;
  readonly layout: Layout;

  constructor(layout: Layout) {
    this.layout = layout;
  }

  /** Postaví auto rovnou na políčko, bez jízdy. */
  park(id: string, seat: number, node: NodeId): void {
    this.cars.set(id, { seat, node });
  }

  /** Spustí jízdu a vrátí její plán; auta se hned počítají jako zaparkovaná v cíli. */
  drive(moves: readonly Move[], now: number): Timeline[] {
    this.plans = planMoves(this.layout, moves);
    this.startedAt = now;
    for (const move of moves) {
      const target = move.path.at(-1);
      if (target) this.cars.set(move.playerId, { seat: move.seat, node: target });
    }
    return this.plans;
  }

  finish(): void {
    this.plans = [];
  }

  isMoving(id: string, now: number): boolean {
    const plan = this.plans.find((candidate) => candidate.playerId === id);
    return plan !== undefined && now - this.startedAt < plan.end;
  }

  /** Kde stojí auta zaparkovaná na políčku. */
  parkedAt(node: NodeId): Pose[] {
    return [...this.cars.values()].flatMap((car) =>
      car.node === node ? [stallPose(this.layout, node, car.seat)] : [],
    );
  }

  poseOf(id: string, now: number): Pose | null {
    const car = this.cars.get(id);
    if (!car) return null;
    const plan = this.plans.find((candidate) => candidate.playerId === id);
    return plan ? plan.poseAt(now - this.startedAt) : stallPose(this.layout, car.node, car.seat);
  }
}
