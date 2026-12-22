import { between, seeded } from '../kit/random.ts';
import { ROAD_IDS, roadPoint, segmentLength } from '../road/curves.ts';
import { distanceToRoad } from '../road/layout.ts';
import { REGION_OF, type Region } from '../world/terrain.ts';

const OFFSET = 4.15;
const CLEAR = 3.85;
const MIN_WALK = 9;
const STEP = 0.5;

export interface Walk {
  points: readonly { x: number; z: number }[];
  region: Region;
}

/** Souvislé úseky chodníku podél silnice, které nikde nekříží jinou silnici. */
export function walks(): Walk[] {
  const result: Walk[] = [];
  for (const id of ROAD_IDS) {
    if (id === 'START') continue;
    for (const side of [-1, 1]) {
      let run: { x: number; z: number }[] = [];
      const close = () => {
        if (run.length * STEP >= MIN_WALK) result.push({ points: run, region: REGION_OF[id] });
        run = [];
      };
      for (let s = 0; s <= segmentLength(id); s += STEP) {
        const point = roadPoint(id, s);
        const x = point.x - point.dz * OFFSET * side;
        const z = point.z + point.dx * OFFSET * side;
        if (distanceToRoad(x, z, 12) < CLEAR) close();
        else run.push({ x, z });
      }
      close();
    }
  }
  return result;
}

export interface Walker {
  walk: Walk;
  phase: number;
  speed: number;
  look: number;
}

const CROWD: Readonly<Record<Region, number>> = {
  campus: 0.09,
  center: 0.17,
  finance: 0.13,
  suburb: 0.05,
  techpark: 0.05,
  outskirts: 0.045,
  country: 0,
  coast: 0.08,
};

export function crowd(looks: number): Walker[] {
  const random = seeded(77);
  return walks().flatMap((walk) => {
    const length = walk.points.length * STEP;
    const count = Math.round(length * CROWD[walk.region]);
    return Array.from({ length: count }, () => ({
      walk,
      phase: random() * length * 2,
      speed: between(random, 0.45, 0.8),
      look: Math.floor(random() * looks),
    }));
  });
}

/** Chodec jde sem a tam; poloha je funkcí času, takže se nehromadí chyba. */
export function walkerAt(walker: Walker, time: number) {
  const { points } = walker.walk;
  const length = (points.length - 1) * STEP;
  const travelled = (walker.phase + time * walker.speed) % (length * 2);
  const isBack = travelled > length;
  const s = isBack ? length * 2 - travelled : travelled;
  const i = Math.min(points.length - 2, Math.floor(s / STEP));
  const k = s / STEP - i;
  const [a, b] = [points[i], points[i + 1]];
  if (!a || !b) return null;
  const sign = isBack ? -1 : 1;
  return {
    x: a.x + (b.x - a.x) * k,
    z: a.z + (b.z - a.z) * k,
    heading: Math.atan2(-(b.x - a.x) * sign, -(b.z - a.z) * sign),
    step: Math.abs(Math.sin(travelled * 5)) * 0.045,
  };
}
