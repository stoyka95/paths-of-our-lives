import { content } from '@paths/content';
import {
  type Board,
  boardFor,
  type NodeId,
  type PlayerColor,
  type VehicleKind,
} from '@paths/engine';
import { layoutOf } from '../road/layout.ts';
import type { CarView, Passenger, Shot } from '../stage/store.ts';
import { Traffic } from '../stage/traffic.ts';

export interface Fixture {
  board: Board;
  traffic: Traffic;
  cars: CarView[];
  shot: Shot;
  progress: number;
  activeIds: string[];
}

const COLORS: readonly PlayerColor[] = [
  'red',
  'blue',
  'yellow',
  'green',
  'purple',
  'orange',
  'teal',
  'pink',
];
const KINDS: readonly VehicleKind[] = ['ev', 'wagon', 'van', 'coupe', 'scooter'];
const CREW: readonly (readonly Passenger[])[] = [
  ['PARTNER', 'CHILD', 'PET'],
  ['PARTNER'],
  [],
  ['PARTNER', 'CHILD', 'CHILD', 'CHILD', 'PET', 'PET', 'PET'],
  ['PET'],
  ['PARTNER', 'CHILD', 'CHILD'],
  ['CHILD', 'PET'],
  [],
];

function stage(nodes: readonly NodeId[], shot: Shot, progress: number): Fixture {
  const board = boardFor(content, false);
  const traffic = new Traffic(layoutOf(board));
  const cars = nodes.map((node, seat): CarView => {
    const id = `p${seat}`;
    traffic.park(id, seat, node);
    return {
      id,
      seat,
      color: COLORS[seat] ?? 'red',
      vehicle: KINDS[seat % KINDS.length] ?? 'ev',
      passengers: CREW[seat] ?? [],
    };
  });
  return { board, traffic, cars, shot, progress, activeIds: ['p0'] };
}

const same = (node: NodeId) => Array.from({ length: 8 }, () => node);
const SPREAD = [
  'CITY1:09',
  'CITY1:12',
  'CITY2:06',
  'FAMILY:05',
  'URBAN:08',
  'MID:04',
  'COUNTRY:06',
  'COAST:05',
];

/** Pevné stavy pro snímky; popis v DESIGN.md kap. 10. */
export const fixtures: Readonly<Record<string, () => Fixture>> = {
  'overview-8': () => stage(SPREAD, { mode: 'OVERVIEW' }, 0.5),
  'same-tile-8': () => stage(same('CITY1:11'), { mode: 'TILE', node: 'CITY1:11' }, 0.3),
  'follow-morning': () => stage(['UNI:06', 'JOB:04'], { mode: 'FOLLOW', playerId: 'p0' }, 0.05),
  'follow-center': () => stage(['CITY1:06', 'CITY1:08'], { mode: 'FOLLOW', playerId: 'p0' }, 0.3),
  'follow-finance': () => stage(['CITY2:05'], { mode: 'FOLLOW', playerId: 'p0' }, 0.35),
  'follow-outskirts': () => stage(['MID:04'], { mode: 'FOLLOW', playerId: 'p0' }, 0.65),
  'follow-suburb': () => stage(['FAMILY:07', 'FAMILY:09'], { mode: 'FOLLOW', playerId: 'p0' }, 0.5),
  'follow-tech': () => stage(['URBAN:09'], { mode: 'FOLLOW', playerId: 'p0' }, 0.55),
  'follow-country': () => stage(['COUNTRY:08'], { mode: 'FOLLOW', playerId: 'p0' }, 0.8),
  'follow-evening': () => stage(['COAST:08', 'COAST:10'], { mode: 'FOLLOW', playerId: 'p0' }, 0.97),
  'junction-route': () =>
    stage(['CITY2:11', 'CITY2:11'], { mode: 'JUNCTION', node: 'CITY2:11' }, 0.45),
  vehicles: () => stage(['COAST:13'], { mode: 'TILE', node: 'COUNTRY:08' }, 0.4),
  finish: () => stage(same('COAST:13'), { mode: 'FINISH' }, 1),
  title: () => stage(['COAST:04', 'JOB:05', 'CITY1:03'], { mode: 'TITLE' }, 0.9),
};
