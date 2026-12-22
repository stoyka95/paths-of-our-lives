import { CatmullRomCurve3, Vector3 } from 'three';

/** Trať z tunelu na východě kolem nádraží na jih, kde zmizí v mlze. */
const RAIL = new CatmullRomCurve3(
  [
    [272, 26],
    [272, 60],
    [272, 100],
    [272, 134],
    [267, 156],
    [254, 172],
    [234, 180],
    [208, 184],
    [184, 188],
    [164, 199],
    [152, 218],
    [148, 244],
    [148, 290],
  ].map(([x = 0, z = 0]) => new Vector3(x, 0, z)),
  false,
  'centripetal',
);

export const RAIL_LENGTH = RAIL.getLength();
/** Severně od této hranice vede trať tunelem, terén se nad ní nesnižuje. */
export const TUNNEL_Z = 74;

const samples = RAIL.getSpacedPoints(Math.round(RAIL_LENGTH / 3));

export function railSamples(): readonly Vector3[] {
  return samples;
}

export function distanceToRail(x: number, z: number): number {
  if (x < 130 || z < 10) return 99;
  let best = 99 * 99;
  for (const point of samples) {
    const [dx, dz] = [point.x - x, point.z - z];
    best = Math.min(best, dx * dx + dz * dz);
  }
  return Math.sqrt(best);
}

/** Poloha na trati ve vzdálenosti `s` od tunelu. */
export function railPoint(s: number, out: Vector3): Vector3 {
  return RAIL.getPointAt(Math.min(1, Math.max(0, s / RAIL_LENGTH)), out);
}

export const TRAM = { x: 132, from: 52, to: 118 } as const;
