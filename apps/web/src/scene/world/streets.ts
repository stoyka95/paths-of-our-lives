import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import type { BufferGeometry } from 'three';
import { Kit } from '../kit/Kit.ts';
import { PAVEMENT } from '../palette.ts';
import { ROAD_IDS, type RoadId, type RoadPoint, roadPoint, sampleSegment } from '../road/curves.ts';
import { layoutOf } from '../road/layout.ts';
import { REGION_OF, type Region } from './terrain.ts';

/** Vedlejší ulice: začíná na ose hlavní silnice a míří od ní kolmo pryč. */
export interface Street {
  x: number;
  z: number;
  dx: number;
  dz: number;
  length: number;
  region: Region;
  /** Jezdí tu auta obyvatel; v ostatních ulicích parkují. */
  isBusy: boolean;
}

/** Místo mezi dvěma sousedními políčky, kam nezasahují stání. */
export interface Gap extends RoadPoint {
  road: RoadId;
  region: Region;
  index: number;
}

/** Mezery mezi políčky plné desky. */
export function gapsBetweenTiles(): Gap[] {
  const nodes = Object.values(layoutOf(boardFor(content)));
  return ROAD_IDS.flatMap((road) => {
    const marks = nodes
      .filter((node) => node.segment === road)
      .map((node) => node.s)
      .sort((a, b) => a - b);
    return marks.slice(1).map((s, index) => ({
      ...roadPoint(road, (s + (marks[index] ?? s)) / 2),
      road,
      region: REGION_OF[road],
      index,
    }));
  });
}

/** Přechody pro chodce jen ve čtvrtích, kde se chodí. */
const CROSSINGS: Partial<Record<Region, number>> = {
  campus: 5,
  center: 4,
  finance: 4,
  suburb: 5,
};

export const crossings = (): Gap[] =>
  gapsBetweenTiles().filter(({ region, index }) => {
    const every = CROSSINGS[region];
    return every !== undefined && index % every === 2;
  });

/** Od které do které vzdálenosti od osy silnice leží chodník; na venkově žádný není. */
const EDGE = 1.7;
const VERGE = 3.42;
export const PAVEMENT_END = 4.55;
const INNER: Partial<Record<Region, number>> = {
  center: EDGE,
  finance: EDGE,
  techpark: VERGE,
  campus: VERGE,
  suburb: VERGE,
  outskirts: VERGE,
  coast: VERGE,
  island: VERGE,
};
/** Venkov má místo chodníku ohrady. */
export const hasPavement = (region: Region): boolean => INNER[region] !== undefined;

/** Pod obrubníkem silnice, proto se křižovatky překryjí samy. */
const HEIGHT = 0.028;

/** Chodníky podél hlavní silnice. Ve městě sahají až k obrubníku, jinde je mezi nimi tráva. */
export function pavementGeometry(): BufferGeometry {
  const kit = new Kit({ shadeGround: false });
  for (const road of ROAD_IDS) {
    const region = REGION_OF[road];
    const inner = INNER[region];
    if (inner === undefined) continue;
    const points = sampleSegment(road, 1.6);
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      if (!a || !b) continue;
      for (const side of [-1, 1]) {
        const at = (point: RoadPoint, offset: number): [number, number, number] => [
          point.x - point.dz * offset * side,
          HEIGHT,
          point.z + point.dx * offset * side,
        ];
        const [near, far] = side > 0 ? [inner, PAVEMENT_END] : [PAVEMENT_END, inner];
        kit.quad(at(a, far), at(b, far), at(b, near), at(a, near), PAVEMENT[region]);
      }
    }
  }
  return kit.build();
}
