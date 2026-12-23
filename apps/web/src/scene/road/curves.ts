import type { SegmentId } from '@paths/engine';
import { CatmullRomCurve3, Vector3 } from 'three';

/** `START` je krátký příjezd ke kampusu před trojitou křižovatkou. */
export type RoadId = SegmentId | 'START';

export const CONTROL_POINTS: Readonly<Record<RoadId, readonly (readonly [number, number])[]>> = {
  START: [
    [-8, 122],
    [4, 120],
  ],
  JOB: [
    [4, 120],
    [16, 138],
    [50, 142],
    [75, 120],
  ],
  COURSE: [
    [4, 120],
    [28, 113],
    [52, 113],
    [75, 120],
  ],
  UNI: [
    [4, 120],
    [2, 96],
    [32, 80],
    [60, 86],
    [75, 120],
  ],
  CITY1: [
    [75, 120],
    [96, 126],
    [114, 114],
    [110, 92],
    [92, 78],
    [94, 58],
    [112, 46],
  ],
  CITY2: [
    [112, 46],
    [128, 32],
    [147, 33],
    [155, 48],
    [170, 56],
  ],
  FAMILY: [
    [170, 56],
    [186, 42],
    [203, 30],
    [224, 30],
    [239, 46],
    [238, 66],
    [226, 84],
  ],
  URBAN: [
    [170, 56],
    [170, 76],
    [154, 92],
    [153, 110],
    [168, 121],
    [188, 116],
    [204, 101],
    [226, 84],
  ],
  MID: [
    [226, 84],
    [246, 92],
    [256, 110],
    [250, 130],
  ],
  STUDY: [
    [250, 130],
    [257, 144],
    [248, 157],
    [230, 161],
    [212, 152],
  ],
  WORK: [
    [250, 130],
    [232, 136],
    [212, 152],
  ],
  CROSS: [
    [212, 152],
    [205, 161],
    [205, 174],
  ],
  LAKE: [
    [205, 174],
    [199, 184],
    [187, 188.5],
    [176, 179],
    [166, 160],
    [150, 154],
    [137, 166],
    [138, 184],
    [152, 195],
    [172, 198],
    [185, 208],
    [186, 224],
  ],
  WIND: [
    [205, 174],
    [212, 184],
    [226, 190],
    [244, 184],
    [259, 192],
    [262, 208],
    [252, 222],
    [236, 225],
    [220, 219],
    [204, 226],
    [186, 224],
  ],
  COUNTRY: [
    [186, 224],
    [168, 229],
    [150, 220],
    [136, 208],
    [123, 196],
    [119, 180],
    [116, 164],
    [102, 152],
    [86, 158],
  ],
  COAST: [
    [86, 158],
    [66, 166],
    [44, 160],
    [24, 166],
    [6, 162],
  ],
  // Most přes záliv a okruh po ostrově.
  ISLAND: [
    [6, 162],
    [-5, 166],
    [-9, 177],
    [-8, 192],
    [0, 207],
    [3, 222],
    [15, 234],
    [36, 239],
    [58, 236],
    [76, 238],
    [92, 232],
    [94, 217],
    [80, 208],
    [68, 209],
    [56, 215],
    [40, 219],
    [26, 214],
  ],
};

export const ROAD_IDS = Object.keys(CONTROL_POINTS) as RoadId[];

export interface RoadPoint {
  x: number;
  z: number;
  /** Jednotkový směr jízdy. */
  dx: number;
  dz: number;
}

const DIVISIONS = 400;
const curves = new Map<RoadId, CatmullRomCurve3>();

function curveOf(segment: RoadId): CatmullRomCurve3 {
  let curve = curves.get(segment);
  if (!curve) {
    const points = CONTROL_POINTS[segment].map(([x, z]) => new Vector3(x, 0, z));
    curve = new CatmullRomCurve3(points, false, 'centripetal');
    curve.arcLengthDivisions = DIVISIONS;
    curves.set(segment, curve);
  }
  return curve;
}

export function segmentLength(segment: RoadId): number {
  return curveOf(segment).getLength();
}

const point = new Vector3();
const tangent = new Vector3();

/** Bod na ose silnice ve vzdálenosti `s` od začátku úseku. */
export function roadPoint(segment: RoadId, s: number): RoadPoint {
  const curve = curveOf(segment);
  const u = Math.min(1, Math.max(0, s / curve.getLength()));
  curve.getPointAt(u, point);
  curve.getTangentAt(u, tangent);
  return { x: point.x, z: point.z, dx: tangent.x, dz: tangent.z };
}

/** Vzorky osy po přibližně `step` jednotkách, včetně obou konců. */
export function sampleSegment(segment: RoadId, step: number): RoadPoint[] {
  const length = segmentLength(segment);
  const count = Math.max(2, Math.ceil(length / step));
  return Array.from({ length: count + 1 }, (_, i) => roadPoint(segment, (length * i) / count));
}
