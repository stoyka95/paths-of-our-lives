import { content } from '@paths/content';
import {
  type Board,
  boardFor,
  type NodeId,
  type PlayerColor,
  type VehicleKind,
} from '@paths/engine';
import { HOUSE_IDS } from '../houses/model.ts';
import { PLOTS } from '../houses/plots.ts';
import { layoutOf } from '../road/layout.ts';
import { FIRST_ROUND, FULLY_GROWN, type Growth, type PillarLevel } from '../stage/growth.ts';
import type { CarView, HouseView, Passenger, Shot } from '../stage/store.ts';
import { Traffic } from '../stage/traffic.ts';

export interface Fixture {
  board: Board;
  traffic: Traffic;
  cars: CarView[];
  houses: HouseView[];
  shot: Shot;
  progress: number;
  growth: Growth;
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
  ['PARTNER', 'CHILD', 'dog'],
  ['PARTNER'],
  [],
  ['PARTNER', 'CHILD', 'CHILD', 'CHILD', 'dog', 'cat', 'parrot'],
  ['turtle'],
  ['PARTNER', 'CHILD', 'CHILD'],
  ['CHILD', 'cat'],
  [],
];

const RENOVATIONS = [null, 'SOLAR', 'GARDEN', 'LIBRARY'] as const;

/** Domy rozdané hráčům; `every` = 2 nechá každou druhou parcelu na prodej. */
const owned = (every = 1): HouseView[] =>
  HOUSE_IDS.flatMap((houseId, i) => {
    if (i % every > 0) return [];
    const seat = i % COLORS.length;
    const renovation = RENOVATIONS[(i + Math.floor(i / 4)) % RENOVATIONS.length] ?? null;
    return [{ houseId, seat, color: COLORS[seat] ?? 'red', renovation }];
  });

function stage(
  nodes: readonly NodeId[],
  shot: Shot,
  progress: number,
  houses: HouseView[] = owned(),
): Fixture {
  const board = boardFor(content);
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
  return { board, traffic, cars, houses, shot, progress, growth: FULLY_GROWN, activeIds: ['p0'] };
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

/** Dům na své parcele, jak ho hráč vidí po koupi. */
function atHouse(houseId: string, progress: number, houses?: HouseView[]): Fixture {
  const plot = PLOTS[houseId];
  const layout = Object.values(layoutOf(boardFor(content)));
  if (!plot) throw new Error(`Dům ${houseId} nemá parcelu.`);
  const away = (node: { x: number; z: number }) =>
    Math.hypot(node.x - plot.x, (node.z - plot.z) * 1.3);
  const [nearest] = layout.sort((a, b) => away(a) - away(b));
  const node = nearest?.id ?? 'START';
  return stage([node], { mode: 'PLOT', houseId }, progress, houses);
}

const PLOT_FIXTURES = Object.fromEntries(
  HOUSE_IDS.flatMap((id) => [
    [`house-${id}`, () => atHouse(id, 0.4)],
    [`house-${id}-evening`, () => atHouse(id, 0.97)],
    [`house-${id}-sale`, () => atHouse(id, 0.4, [])],
  ]),
);

const showroom = (progress = 0.4) =>
  stage(['ISLAND:32'], { mode: 'TILE', node: 'COUNTRY:08' }, progress, []);

const halfGrown = (level: PillarLevel): Growth => ({
  pillars: { wealth: level, happiness: level, knowledge: level },
  districts: { ...FULLY_GROWN.districts, coast: 1, outskirts: 1, suburb: 1, techpark: 1 },
});

/** Stavby pilířů zblízka v každém stupni: `tower-0` až `tower-4` a podobně. */
const MONUMENT_FIXTURES = Object.fromEntries(
  Object.entries({ tower: 'CITY2:03', wheel: 'COAST:01', observatory: 'UNI:08' }).flatMap(
    ([name, node]) =>
      ([0, 1, 2, 3, 4] as const).map((level) => [
        `${name}-${level}`,
        () => ({ ...stage([node], { mode: 'TILE', node }, 0.4), growth: halfGrown(level) }),
      ]),
  ),
);

/** Pevné stavy pro snímky; popis v DESIGN.md kap. 10. */
export const fixtures: Readonly<Record<string, () => Fixture>> = {
  'overview-8': () => stage(SPREAD, { mode: 'OVERVIEW' }, 0.5),
  'overview-start': () => ({
    ...stage(SPREAD, { mode: 'OVERVIEW' }, 0.5, []),
    growth: FIRST_ROUND,
  }),
  'overview-middle': () => ({
    ...stage(SPREAD, { mode: 'OVERVIEW' }, 0.5, owned(3)),
    growth: halfGrown(2),
  }),
  ...MONUMENT_FIXTURES,
  'same-tile-8': () => stage(same('CITY1:11'), { mode: 'TILE', node: 'CITY1:11' }, 0.3),
  meet: () => stage(['START', 'START', 'START', 'START'], { mode: 'MEET', playerId: 'p0' }, 0),
  'follow-morning': () => stage(['UNI:06', 'JOB:04'], { mode: 'FOLLOW', playerId: 'p0' }, 0.05),
  'follow-center': () => stage(['CITY1:06', 'CITY1:08'], { mode: 'FOLLOW', playerId: 'p0' }, 0.3),
  'follow-finance': () => stage(['CITY2:05'], { mode: 'FOLLOW', playerId: 'p0' }, 0.35),
  'follow-outskirts': () => stage(['MID:04'], { mode: 'FOLLOW', playerId: 'p0' }, 0.65),
  'follow-suburb': () => stage(['FAMILY:07', 'FAMILY:09'], { mode: 'FOLLOW', playerId: 'p0' }, 0.5),
  'follow-tech': () => stage(['URBAN:09'], { mode: 'FOLLOW', playerId: 'p0' }, 0.55),
  'follow-country': () => stage(['COUNTRY:08'], { mode: 'FOLLOW', playerId: 'p0' }, 0.8),
  'follow-lake': () => stage(['LAKE:10', 'LAKE:12'], { mode: 'FOLLOW', playerId: 'p0' }, 0.7),
  'follow-wind': () => stage(['WIND:05', 'WIND:07'], { mode: 'FOLLOW', playerId: 'p0' }, 0.7),
  'follow-party': () => stage(['WIND:23', 'LAKE:23'], { mode: 'FOLLOW', playerId: 'p0' }, 0.75),
  'junction-second': () =>
    stage(['CROSS:03', 'CROSS:03'], { mode: 'JUNCTION', node: 'CROSS:03' }, 0.65),
  clinic: () => stage(['FAMILY:01', 'FAMILY:03'], { mode: 'FOLLOW', playerId: 'p0' }, 0.45),
  'clinic-evening': () => stage(['FAMILY:01'], { mode: 'FOLLOW', playerId: 'p0' }, 0.97),
  shelter: () => stage(['FAMILY:12', 'FAMILY:14'], { mode: 'FOLLOW', playerId: 'p0' }, 0.45),
  'clinic-city': () => stage(['CITY1:11'], { mode: 'FOLLOW', playerId: 'p0' }, 0.3),
  'shelter-lake': () => stage(['LAKE:10'], { mode: 'FOLLOW', playerId: 'p0' }, 0.6),
  arena: () => stage(['CITY1:06', 'CITY1:08'], { mode: 'DICE', playerId: 'p0' }, 0.4),
  'arena-evening': () => stage(['CITY1:06', 'CITY1:08'], { mode: 'DICE', playerId: 'p0' }, 0.97),
  'follow-evening': () => stage(['COAST:08', 'COAST:10'], { mode: 'FOLLOW', playerId: 'p0' }, 0.97),
  bridge: () => stage(['ISLAND:03', 'ISLAND:05'], { mode: 'FOLLOW', playerId: 'p0' }, 0.6),
  'follow-island': () => stage(['ISLAND:24', 'ISLAND:31'], { mode: 'FOLLOW', playerId: 'p0' }, 0.7),
  'island-evening': () =>
    stage(['ISLAND:14', 'ISLAND:31'], { mode: 'FOLLOW', playerId: 'p0' }, 0.97),
  'junction-route': () =>
    stage(['CITY2:11', 'CITY2:11'], { mode: 'JUNCTION', node: 'CITY2:11' }, 0.45),
  ...PLOT_FIXTURES,
  vehicles: () => showroom(),
  'houses-map': () => stage(SPREAD, { mode: 'OVERVIEW' }, 0.5, owned(2)),
  'houses-1': () => showroom(),
  'houses-2': () => showroom(),
  'houses-3': () => showroom(),
  'houses-4': () => showroom(),
  'houses-5': () => showroom(),
  'houses-evening': () => showroom(0.97),
  finish: () => stage(same('ISLAND:32'), { mode: 'FINISH' }, 1),
  title: () => stage(['COAST:04', 'JOB:05', 'CITY1:03'], { mode: 'TITLE' }, 0.9),
};
