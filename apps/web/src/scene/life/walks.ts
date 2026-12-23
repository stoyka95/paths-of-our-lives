import { between, type Random, seeded } from '../kit/random.ts';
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
  /** Na které straně silnice chodník leží. */
  side: number;
}

/** Souvislé úseky chodníku podél silnice, které nikde nekříží jinou silnici. */
export function walks(): Walk[] {
  const result: Walk[] = [];
  for (const id of ROAD_IDS) {
    if (id === 'START') continue;
    for (const side of [-1, 1]) {
      let run: { x: number; z: number }[] = [];
      const close = () => {
        if (run.length * STEP >= MIN_WALK)
          result.push({ points: run, region: REGION_OF[id], side });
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

/** Cesta k dalšímu cíli a zastavení u něj. */
interface Errand {
  from: number;
  to: number;
  walking: number;
  pause: number;
}

export interface Walker {
  walk: Walk;
  phase: number;
  look: number;
  errands: readonly Errand[];
  /** Za jak dlouho obejde všechny cíle. */
  round: number;
}

/** Kolik cílů má chodec na své trase: obchod, lavička, vyhlídka. */
const GOALS = 4;
/** Kratší cesta by vypadala jako přešlapování. */
const MIN_ERRAND = 2.5;

function errandsAlong(length: number, random: Random): Errand[] {
  const goals = Array.from({ length: GOALS }, () => random() * length);
  const kept = goals.filter((goal, i) => Math.abs(goal - (goals[i - 1] ?? 0)) > MIN_ERRAND);
  const stops = kept.length > 1 ? kept : [0, length];
  const speed = between(random, 0.45, 0.8);
  return stops.map((to, i) => {
    const from = stops.at(i - 1) ?? 0;
    return { from, to, walking: Math.abs(to - from) / speed, pause: between(random, 2, 9) };
  });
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
  island: 0.03,
};

export function crowd(looks: number): Walker[] {
  const random = seeded(77);
  return walks().flatMap((walk) => {
    const length = (walk.points.length - 1) * STEP;
    const count = Math.round(length * CROWD[walk.region]);
    return Array.from({ length: count }, () => {
      const errands = errandsAlong(length, random);
      const round = errands.reduce((sum, { walking, pause }) => sum + walking + pause, 0);
      return { walk, errands, round, phase: random() * round, look: Math.floor(random() * looks) };
    });
  });
}

/** Jdoucí chodec se drží kousek nad zemí: podle toho shader pozná, že má hýbat nohama. */
const WALKING_LIFT = 0.012;

/** Chodec obchází své cíle; poloha je funkcí času, takže se nehromadí chyba. */
export function walkerAt({ walk, errands, round, phase }: Walker, time: number) {
  let t = (time + phase) % round;
  const errand = errands.find(({ walking, pause }) => {
    if (t < walking + pause) return true;
    t -= walking + pause;
    return false;
  });
  if (!errand) return null;
  const { from, to, walking } = errand;
  const isWalking = t < walking;
  const s = isWalking ? from + ((to - from) * t) / walking : to;
  const i = Math.min(walk.points.length - 2, Math.floor(s / STEP));
  const [a, b] = [walk.points[i], walk.points[i + 1]];
  if (!a || !b) return null;
  const k = s / STEP - i;
  const [tx, tz] = [b.x - a.x, b.z - a.z];
  const sign = to < from ? -1 : 1;
  // U cíle se chodec otočí od silnice k domům.
  const [fx, fz] = isWalking ? [tx * sign, tz * sign] : [-tz * walk.side, tx * walk.side];
  return {
    x: a.x + tx * k,
    z: a.z + tz * k,
    heading: Math.atan2(-fx, -fz),
    step: isWalking ? WALKING_LIFT + Math.abs(Math.sin(s * 5)) * 0.045 : 0,
  };
}
