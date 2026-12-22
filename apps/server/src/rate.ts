import type { Clock } from './clock.ts';

/** Počítá pokusy v pevných oknech; se začátkem okna zapomene všechny, takže paměť neroste. */
export class RateLimiter {
  private readonly clock: Clock;
  private readonly windowMs: number;
  private readonly counts = new Map<string, number>();
  private startedAt: number;

  constructor(clock: Clock, windowMs: number) {
    this.clock = clock;
    this.windowMs = windowMs;
    this.startedAt = clock.now();
  }

  /** Kolikátý pokus v okně to je. */
  hit(key: string): number {
    const now = this.clock.now();
    if (now - this.startedAt >= this.windowMs) {
      this.counts.clear();
      this.startedAt = now;
    }
    const count = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, count);
    return count;
  }
}
