import { houseModel } from '../houses/model.ts';
import type { CityPlan, Placement } from '../world/city.ts';

/** Co může stát mezi kamerou a autem: půdorys a výška. */
export type Obstacle = Pick<Placement, 'x' | 'z' | 'w' | 'd' | 'h' | 'rotation'> & {
  isTree?: boolean;
};

/** Dál od auta už kamera nestojí. */
const REACH = 32;
/** Kolem auta zůstane kousek volna, ať se roh domu nedotýká obrysu. */
const MARGIN = 0.6;
/** Výška místa na autě, které musí být vidět. */
const EYE = 0.6;
const TREE = { height: 2.9, width: 1.6 } as const;

export function obstaclesOf(city: Pick<CityPlan, 'placements'> & Partial<CityPlan>): Obstacle[] {
  const trees = [city.broadleaf, city.conifer, city.palm].flatMap((plants) => plants ?? []);
  return [
    ...city.placements.flatMap((spot) => {
      // Parcelu zná město jen jako volné místo; dům na ní může vyrůst kdykoli.
      const h = spot.houseId ? houseModel(spot.houseId).h : spot.h;
      return h > 0 ? [{ ...spot, h }] : [];
    }),
    ...trees.map(({ x, z, scale }) => ({
      x,
      z,
      w: TREE.width * scale,
      d: TREE.width * scale,
      h: TREE.height * scale,
      rotation: 0,
      isTree: true,
    })),
  ];
}

/**
 * Nejmenší sklon kamery ve stupních, při kterém je místo vidět přes všechno, co stojí před ním.
 * `yaw` je natočení kamery ve stupních; 0 = kamera stojí jižně.
 */
export function clearPitch(
  obstacles: readonly Obstacle[],
  x: number,
  z: number,
  yaw: number,
): number {
  const angle = (yaw * Math.PI) / 180;
  const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
  let slope = 0;
  for (const spot of obstacles) {
    const [ox, oz] = [x - spot.x, z - spot.z];
    if (Math.abs(ox) > REACH + spot.w || Math.abs(oz) > REACH + spot.d) continue;
    const entry = entryOf(spot, ox, oz, dx, dz);
    if (entry !== null) slope = Math.max(slope, (spot.h - EYE) / Math.max(1, entry));
  }
  return (Math.atan(slope) * 180) / Math.PI;
}

/** Kolik země před autem směrem ke kameře má zůstat vidět a o kolik se kvůli ní smí kamera zvednout. */
const FOREGROUND = 3.6;
const MAX_FOREGROUND_PITCH = 38;

/** Sklon, při kterém střecha domu před kamerou nezakryje celý spodek obrazu. */
export function openPitch(
  obstacles: readonly Obstacle[],
  x: number,
  z: number,
  yaw: number,
): number {
  const angle = (yaw * Math.PI) / 180;
  const houses = obstacles.filter((obstacle) => !obstacle.isTree);
  const [nx, nz] = [x + Math.sin(angle) * FOREGROUND, z + Math.cos(angle) * FOREGROUND];
  return Math.min(MAX_FOREGROUND_PITCH, clearPitch(houses, nx, nz, yaw));
}

/** Vzdálenost, ve které paprsek vstoupí do půdorysu; `null`, když ho mine. */
function entryOf(
  { w, d, rotation }: Obstacle,
  ox: number,
  oz: number,
  dx: number,
  dz: number,
): number | null {
  const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
  let [near, far] = [0, REACH];
  const axes = [
    [ox * cos - oz * sin, dx * cos - dz * sin, w / 2 + MARGIN],
    [ox * sin + oz * cos, dx * sin + dz * cos, d / 2 + MARGIN],
  ] as const;
  for (const [from, step, half] of axes) {
    if (Math.abs(step) < 1e-6) {
      if (Math.abs(from) > half) return null;
      continue;
    }
    const a = (-half - from) / step;
    const b = (half - from) / step;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near < far ? near : null;
}
