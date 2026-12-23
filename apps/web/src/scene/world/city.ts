import type { SegmentId } from '@paths/engine';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { isOnPlot, PLOTS } from '../houses/plots.ts';
import { Kit, type Paint, type Vec } from '../kit/Kit.ts';
import { between, fractal, pickOne, type Random, seeded, smoothstep } from '../kit/random.ts';
import { railSamples, TRAM } from '../life/rail.ts';
import { walks } from '../life/walks.ts';
import { CAR_LIGHTS, PAVEMENT } from '../palette.ts';
import { ROAD_IDS, roadPoint, sampleSegment, segmentLength } from '../road/curves.ts';
import { distanceToRoad } from '../road/layout.ts';
import { ARENA, drawArena, drawAudience } from './arena.ts';
import {
  type Building,
  barn,
  cityBlock,
  familyHouse,
  geodome,
  greenhouse,
  library,
  lighthouse,
  parasol,
  resort,
  rowHouses,
  school,
  solarRows,
  station,
  techHall,
  tower,
  townHall,
} from './buildings.ts';
import { CORNERS, emptyLot } from './corners.ts';
import { cabin, camp, jetty, party, researchStation, solarField, TURBINES } from './countryside.ts';
import { GARDEN, terrace } from './facades.ts';
import { clinic, shelter } from './family.ts';
import { drawBridge, drawMarina, sailHotel } from './island.ts';
import { MONUMENTS } from './monuments.ts';
import { gapsBetweenTiles, hasPavement, PAVEMENT_END, type Street } from './streets.ts';
import {
  heightAt,
  pondEdge,
  REGION_OF,
  type Region,
  regionAt,
  regionWeights,
  shore,
} from './terrain.ts';

/** Nejmenší vzdálenost stavby od osy silnice (DESIGN.md kap. 5). */
export const MIN_ROAD_DISTANCE = 5;

export interface Placement {
  x: number;
  z: number;
  rotation: number;
  w: number;
  d: number;
  h: number;
  region: Region;
  /** Parcela, na které si dům postaví hráč. */
  houseId?: string;
}

export interface Plant {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotation: number;
  tint: number;
}

/** Domy, které ve čtvrti přibudou, až dosáhne daného stupně. */
export interface GrowingDistrict {
  region: Region;
  level: 1 | 2;
  kit: Kit;
}

/** Blok drobností; bez `level` patří domům, které stojí od začátku. */
export interface FacadeBlock {
  region: Region;
  level: 0 | 1 | 2;
  kit: Kit;
}

export interface CityPlan {
  placements: Placement[];
  streets: Street[];
  kits: Map<string, Kit>;
  /** Lavičky, květináče a zaparkovaná auta; kreslí se jen zblízka. */
  details: Kit;
  /** Drobnosti na domech po blocích, aby karta kreslila jen ty v záběru. */
  facades: ReadonlyMap<string, FacadeBlock>;
  growing: readonly GrowingDistrict[];
  broadleaf: Plant[];
  conifer: Plant[];
  /** Stromy daleko od silnice, kam se kamera nikdy nepřiblíží; mají jednodušší tvar. */
  farBroadleaf: Plant[];
  farConifer: Plant[];
  bush: Plant[];
  palm: Plant[];
  lamps: Plant[];
  tufts: Plant[];
  /** Luční květiny; odstín určí barvu celého záhonu. */
  flowers: Plant[];
}

const SEED = 20261222;

/** Velikost bloku drobností; `Facades` kreslí jen bloky blízko kamery. */
const FACADE_CELL = 32;

/** Vlastní náhoda místa: přidaná drobnost nesmí změnit zbytek města. */
const seededAt = (x: number, z: number) => seeded(Math.round(x * 131 + z * 977));

class CityBuilder {
  readonly placements: Placement[] = [];
  readonly kits = new Map<string, Kit>();
  readonly facades = new Map<string, FacadeBlock>();
  readonly growing: GrowingDistrict[] = [];
  private readonly random: Random = seeded(SEED);

  kit(name: string): Kit {
    let kit = this.kits.get(name);
    if (!kit) {
      kit = new Kit();
      this.kits.set(name, kit);
    }
    return kit;
  }

  private facade(x: number, z: number, region: Region, level: 0 | 1 | 2): Kit {
    const place = `${Math.floor(x / FACADE_CELL)} ${Math.floor(z / FACADE_CELL)}`;
    // Rostoucí domy mají vlastní bloky, aby se jejich zábradlí neukázalo dřív než zeď.
    const cell = level === 0 ? place : `${place} ${region} ${level}`;
    const block = this.facades.get(cell) ?? { region, level, kit: new Kit() };
    this.facades.set(cell, block);
    return block.kit;
  }

  growingKit(region: Region, level: 1 | 2): Kit {
    const known = this.growing.find((one) => one.region === region && one.level === level);
    if (known) return known.kit;
    const kit = new Kit();
    this.growing.push({ region, level, kit });
    return kit;
  }

  /** Volné místo: dost daleko od silnice, od moře i od ostatních staveb. */
  isFree(x: number, z: number, w: number, d: number, rotation: number, gap = 0.5): boolean {
    // Obsazené místo je nejčastější důvod odmítnutí a pozná se nejrychleji.
    const wanted = { x, z, w: w + gap, d: d + gap, rotation };
    if (this.placements.some((other) => rectanglesTouch(wanted, other))) return false;
    for (const [cx, cz] of outline(x, z, w, d, rotation)) {
      if (distanceToRoad(cx, cz, 12) < MIN_ROAD_DISTANCE + 0.2) return false;
      if (shore(cx, cz) < 8 || pondEdge(cx, cz) < 1.5) return false;
    }
    return true;
  }

  add(
    building: Building,
    x: number,
    z: number,
    rotation: number,
    region: Region,
    level: 0 | 1 | 2 = 0,
  ): Kit {
    this.placements.push({ x, z, rotation, w: building.w, d: building.d, h: building.h, region });
    const kit = level === 0 ? this.kit(region) : this.growingKit(region, level);
    kit.at(x, baseHeight(x, z), z, rotation, () => building.draw(kit, this.random));
    const { detail } = building;
    if (!detail) return kit;
    const random = seededAt(x, z);
    const facade = this.facade(x, z, region, level);
    facade.at(x, baseHeight(x, z), z, rotation, () => detail(facade, random));
    return kit;
  }

  /** Zabere místo bez stavby (náměstí, hřiště, pole). */
  reserve(x: number, z: number, w: number, d: number, rotation: number, region: Region): void {
    this.placements.push({ x, z, rotation, w, d, h: 0, region });
  }

  /** Parcely domů hráčů zůstanou volné, zbytek města vyroste kolem nich. */
  reservePlots(): void {
    for (const [houseId, plot] of Object.entries(PLOTS)) {
      const region = regionAt(plot.x, plot.z);
      this.placements.push({ ...plot, h: 0, region, houseId });
    }
  }
}

function baseHeight(x: number, z: number): number {
  return Math.max(0, heightAt(x, z) - 0.05);
}

interface Rectangle {
  x: number;
  z: number;
  w: number;
  d: number;
  rotation: number;
}

export function outline(
  x: number,
  z: number,
  w: number,
  d: number,
  rotation: number,
): [number, number][] {
  const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
  const result: [number, number][] = [];
  for (const i of [-1, 0, 1]) {
    for (const j of [-1, 0, 1]) {
      const [px, pz] = [(i * w) / 2, (j * d) / 2];
      result.push([x + px * cos + pz * sin, z - px * sin + pz * cos]);
    }
  }
  return result;
}

export function rectanglesTouch(a: Rectangle, b: Rectangle): boolean {
  const [dx, dz, far] = [a.x - b.x, a.z - b.z, (a.w + a.d + b.w + b.d) / 2];
  if (dx * dx + dz * dz > far * far) return false;
  const reach = (r: Rectangle, x: number, z: number) => {
    const [cos, sin] = [Math.cos(r.rotation), Math.sin(r.rotation)];
    return (Math.abs(cos * x - sin * z) * r.w + Math.abs(sin * x + cos * z) * r.d) / 2;
  };
  return [a.rotation, a.rotation + Math.PI / 2, b.rotation, b.rotation + Math.PI / 2].every(
    (angle) => {
      const [x, z] = [Math.cos(angle), -Math.sin(angle)];
      return Math.abs((b.x - a.x) * x + (b.z - a.z) * z) < reach(a, x, z) + reach(b, x, z);
    },
  );
}

const CAMERA_SLOPE = 0.74;
/** Dál už sousedi parcelu nezakrývají. */
const PLOT_VIEW = 14;

/** Kamera stojí na jihu: co stojí jižně od silnice nebo parcely, je nesmí zakrýt. */
export function allowedHeight(x: number, z: number, d: number): number {
  // Z domu hráče stačí vidět horní patro, střecha a vlajka.
  const plot = heightBehind(d, PLOT_VIEW, 2, (at) => isOnPlot(x, z - at));
  return Math.min(roadClearance(x, z, d), plot);
}

export const roadClearance = (x: number, z: number, d: number): number =>
  heightBehind(d, 30, 0.6, (at) => distanceToRoad(x, z - at, 6) < 3.4);

/** Výška, která ještě nezakryje nejbližší místo na severu splňující `isKept`. */
function heightBehind(
  d: number,
  reach: number,
  hidden: number,
  isKept: (distance: number) => boolean,
): number {
  for (let distance = 0; distance < reach; distance += 1) {
    if (isKept(distance)) return Math.max(0, distance - d / 2) * CAMERA_SLOPE + hidden;
  }
  return 99;
}

type Maker = (random: Random, limit: number) => Building | null;

const fit = (building: Building, limit: number) => (building.h <= limit ? building : null);

function blockFor(random: Random, limit: number, max: number, brick: boolean): Building | null {
  const floors = Math.min(max, Math.floor((limit - 2.2) / 0.92));
  if (floors < 1) return null;
  return cityBlock(random, Math.max(1, floors - Math.floor(random() * 2)), brick);
}

const MAKERS: Readonly<Record<Region, Maker>> = {
  campus: (random, limit) =>
    random() < 0.62 ? blockFor(random, limit, 3, true) : fit(familyHouse(random), limit),
  center: (random, limit) =>
    blockFor(random, limit, 6, random() < 0.3) ?? fit(familyHouse(random), limit),
  finance: (random, limit) =>
    limit > 11 && random() < 0.4
      ? tower(random, between(random, 9, Math.min(13, limit)), pickOne(random, [0, 1, 2] as const))
      : blockFor(random, limit, 7, false),
  suburb: (random, limit) =>
    fit(random() < 0.3 ? rowHouses(random, 3) : familyHouse(random), limit),
  techpark: (random, limit) => fit(techHall(random), limit),
  outskirts: (random, limit) =>
    random() < 0.35 ? blockFor(random, limit, 3, true) : fit(familyHouse(random), limit),
  country: (random, limit) =>
    fit(random() < 0.35 ? barn(random) : familyHouse(random, 'country'), limit),
  coast: (random, limit) => fit(familyHouse(random, 'coast'), limit),
  island: (random, limit) =>
    fit(random() < 0.3 ? cabin(random) : familyHouse(random, 'coast'), limit),
};

/** Kolik řad domů stojí podél silnice a jak jsou husté. */
const DENSITY: Readonly<Record<Region, { rows: number; chance: number; gap: number }>> = {
  campus: { rows: 1, chance: 0.6, gap: 1.6 },
  center: { rows: 3, chance: 0.97, gap: 0.5 },
  finance: { rows: 2, chance: 0.92, gap: 1.2 },
  suburb: { rows: 2, chance: 0.92, gap: 0.9 },
  techpark: { rows: 2, chance: 0.8, gap: 1.8 },
  outskirts: { rows: 1, chance: 0.75, gap: 1.6 },
  country: { rows: 1, chance: 0.22, gap: 5 },
  coast: { rows: 1, chance: 0.55, gap: 2.2 },
  island: { rows: 1, chance: 0.5, gap: 2.6 },
};

const TRIES = 5;

/** Jak často odbočuje vedlejší ulice: každá kolikátá mezera mezi políčky. */
const STREET_EVERY: Partial<Record<Region, number>> = {
  campus: 3,
  center: 3,
  finance: 3,
  suburb: 2,
  techpark: 3,
  outskirts: 3,
  coast: 4,
};
const STREET_FROM = 5.7;
const STREET_LENGTHS = [15, 13, 11, 9] as const;
const STREET_WIDTH = 2.7;

/** Vedlejší ulice se zakládají před domy, zástavba se jim pak vyhne. */
function openStreets(city: CityBuilder, random: Random, plan: CityPlan): void {
  for (const gap of gapsBetweenTiles()) {
    const every = STREET_EVERY[gap.region];
    if (every === undefined || gap.index % every !== 1) continue;
    for (const side of [-1, 1]) {
      const [dx, dz] = [-gap.dz * side, gap.dx * side];
      const rotation = Math.atan2(dx, dz);
      const length = STREET_LENGTHS.find((candidate) => {
        const middle = STREET_FROM + candidate / 2;
        const [x, z] = [gap.x + dx * middle, gap.z + dz * middle];
        // Ulice je rovná deska, do kopce by se propadla.
        const isFlat = [0.5, 1].every((part) => {
          const s = STREET_FROM + candidate * part;
          return Math.abs(heightAt(gap.x + dx * s, gap.z + dz * s)) < 0.02;
        });
        return isFlat && city.isFree(x, z, STREET_WIDTH, candidate, rotation, 0.4);
      });
      if (length === undefined) continue;
      const middle = STREET_FROM + length / 2;
      const [mx, mz] = [gap.x + dx * middle, gap.z + dz * middle];
      city.reserve(mx, mz, STREET_WIDTH, length, rotation, gap.region);
      // V každé druhé ulici se jezdí, ve zbylých se parkuje.
      const isBusy = plan.streets.length % 2 === 0;
      plan.streets.push({
        x: gap.x,
        z: gap.z,
        dx,
        dz,
        length: STREET_FROM + length - 1.6,
        region: gap.region,
        isBusy,
      });
      if (isBusy) continue;
      for (
        let s = STREET_FROM + 1.5;
        s < STREET_FROM + length - 4;
        s += between(random, 1.9, 4.5)
      ) {
        if (random() < 0.4) continue;
        const [cx, cz] = [gap.x + dx * s + dz * 0.45, gap.z + dz * s - dx * 0.45];
        residentCar(plan.details, cx, cz, rotation, pickOne(random, PAINTS));
      }
    }
  }
}

const FORECOURT = STREET_FROM - PAVEMENT_END + 0.1;

/** Cesta od dveří k chodníku; před většími domy je vydlážděná celá šířka. */
function forecourt(
  kit: Kit,
  building: Building,
  x: number,
  z: number,
  rotation: number,
  region: Region,
): void {
  if (region === 'center' || region === 'finance' || region === 'country') return;
  const isHouse = building.w < 5.2 && building.h < 5;
  const width = isHouse ? 0.55 : building.w;
  kit.at(x, 0, z, rotation, () =>
    slab(kit, 0, building.d / 2 + FORECOURT / 2 - 0.1, width, FORECOURT, 0.04, PAVEMENT[region]),
  );
}

const GARDEN_SIZE = 1.9;
const GARDENS = 0.75;

/** Za rodinné domy patří houpačka, záhon nebo bazén, pokud tam je místo. */
function gardens(city: CityBuilder, random: Random, kit: Kit): void {
  for (const { x, z, rotation, w, d, h, region } of [...city.placements]) {
    if (h === 0 || h > 5 || w > 5.2 || region === 'techpark' || random() > GARDENS) continue;
    const back = d / 2 + GARDEN_SIZE / 2 + 0.3;
    for (const [dx, dz] of [
      [w / 2 + GARDEN_SIZE / 2 + 0.3, 0],
      [-w / 2 - GARDEN_SIZE / 2 - 0.3, 0],
      [0, -back],
    ] as const) {
      const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
      const [gx, gz] = [x + dx * cos + dz * sin, z - dx * sin + dz * cos];
      if (Math.abs(heightAt(gx, gz)) > 0.02) continue;
      if (!city.isFree(gx, gz, GARDEN_SIZE, GARDEN_SIZE, rotation, 0.2)) continue;
      city.reserve(gx, gz, GARDEN_SIZE, GARDEN_SIZE, rotation, region);
      const toy = pickOne(random, GARDEN);
      kit.at(gx, 0, gz, rotation, () => toy(kit, random));
      break;
    }
  }
}

/** Rozestup pokusů o malé místo podél silnice a podíl těch, které zůstanou volné. */
const CORNER_STEP = 2.6;
const CORNER_REST: Readonly<Record<Region, number>> = {
  campus: 0.3,
  center: 0.05,
  finance: 0.1,
  suburb: 0.5,
  techpark: 0.25,
  outskirts: 0.45,
  country: 0.6,
  coast: 0.35,
  island: 0.4,
};
/** Jak daleko za chodníkem místo leží. Dál od silnice už kamera drobnosti skoro nevidí. */
const CORNER_ROWS = [0.3, 2.4, 5, 8] as const;
const STREET_TREE = { height: 2.7, scale: 0.72 };

/** Kavárny, zastávky, malé parky a venkovské drobnosti na místech, která po domech zbyla. */
function fillCorners(city: CityBuilder, random: Random, plan: CityPlan): void {
  for (const id of ROAD_IDS) {
    const region = REGION_OF[id];
    const kinds = CORNERS[region];
    const length = segmentLength(id);
    // Tentýž druh se vrátí, až když se vystřídají ostatní.
    let turn = Math.floor(random() * kinds.length);
    for (const side of [-1, 1]) {
      for (const row of CORNER_ROWS) {
        for (let s = 1.5; s < length; s += CORNER_STEP) {
          if (random() < CORNER_REST[region]) continue;
          const corner = kinds[turn % kinds.length];
          if (!corner) continue;
          const point = roadPoint(id, s);
          const offset = MIN_ROAD_DISTANCE + 0.25 + row + corner.d / 2;
          const x = point.x - point.dz * offset * side;
          const z = point.z + point.dx * offset * side;
          const toRoad = Math.atan2(point.dz * side, -point.dx * side);
          // Kamera stojí na jihu, místo se k ní proto otočí čelem.
          const rotation = Math.cos(toRoad) < 0 ? toRoad + Math.PI : toRoad;
          if (Math.abs(heightAt(x, z)) > 0.02) continue;
          if (allowedHeight(x, z, corner.d) < corner.h) continue;
          if (!city.isFree(x, z, corner.w, corner.d, rotation, 0.35)) continue;
          turn += 1;
          city.reserve(x, z, corner.w, corner.d, rotation, region);
          plan.details.at(x, 0, z, rotation, () => corner.draw(plan.details, random));
          for (const [tx, tz] of corner.trees ?? []) {
            const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
            const [px, pz] = [x + tx * cos + tz * sin, z - tx * sin + tz * cos];
            if (allowedHeight(px, pz, 1) < STREET_TREE.height) continue;
            plan.broadleaf.push({
              x: px,
              y: 0.1,
              z: pz,
              scale: STREET_TREE.scale * between(random, 0.9, 1.1),
              rotation: random() * Math.PI * 2,
              tint: random(),
            });
          }
        }
      }
    }
  }
}

/** Poklopy a vpusti mezi políčky: silnice pak nevypadá jako čistý pruh barvy. */
function roadFittings(random: Random, kit: Kit): void {
  const iron = { color: '#4a525a', surface: 'stone' } as const;
  for (const gap of gapsBetweenTiles()) {
    if (gap.region === 'country' || gap.index % 2 === 1) continue;
    const at = (along: number, across: number) =>
      [gap.x + gap.dx * along - gap.dz * across, gap.z + gap.dz * along + gap.dx * across] as const;
    const heading = Math.atan2(gap.dx, gap.dz);
    const [mx, mz] = at(between(random, 0.8, 1.2), between(random, 0.5, 0.9));
    kit.cylinder(mx, ROAD_TOP - 0.02, mz, 0.26, 0.26, 0.028, 14, '#3d444b', '#58616a');
    kit.cylinder(mx, ROAD_TOP, mz, 0.17, 0.17, 0.011, 12, '#3d444b', iron);
    for (const side of [-1, 1]) {
      const [x, z] = at(-1, side * 1.3);
      kit.at(x, 0, z, heading, () => {
        kit.box(0, ROAD_TOP - 0.02, 0, 0.18, 0.026, 0.44, '#59626a', { bevel: 0 });
        for (let i = 0; i < 4; i++)
          kit.box(0, ROAD_TOP, -0.15 + i * 0.1, 0.13, 0.01, 0.045, '#23292f', { bevel: 0 });
      });
    }
  }
}

/** Výška asfaltu v `roadGeometry.ts`. */
const ROAD_TOP = 0.09;

const FENCE = 4.3;
const POST_GAP = 1.5;
const WOOD = '#b08a62';

/** Dřevěné ohrady podél venkovské silnice. */
function fences(random: Random, kit: Kit): void {
  for (const id of ROAD_IDS) {
    if (REGION_OF[id] !== 'country') continue;
    const length = segmentLength(id);
    for (const side of [-1, 1]) {
      for (let s = 3; s < length - 3; ) {
        const posts = 4 + Math.floor(random() * 9);
        for (let i = 0; i < posts && s < length - 3; i++, s += POST_GAP) {
          const [a, b] = [roadPoint(id, s), roadPoint(id, s + POST_GAP)];
          const at = (point: { x: number; z: number; dx: number; dz: number }) => [
            point.x - point.dz * FENCE * side,
            point.z + point.dx * FENCE * side,
          ];
          const [[ax = 0, az = 0], [bx = 0, bz = 0]] = [at(a), at(b)];
          if (isOnPlot(ax, az, PLOT_MARGIN) || distanceToRoad(ax, az, 12) < FENCE - 0.3) continue;
          kit.box(ax, 0, az, 0.1, 0.62, 0.1, WOOD, { bevel: 0 });
          if (i === posts - 1) continue;
          const rotation = Math.atan2(bx - ax, bz - az);
          kit.at((ax + bx) / 2, 0, (az + bz) / 2, rotation, () => {
            for (const y of [0.24, 0.46]) {
              kit.box(0, y, 0, 0.045, 0.08, Math.hypot(bx - ax, bz - az), WOOD, { bevel: 0 });
            }
          });
        }
        s += between(random, 2, 8);
      }
    }
  }
}

/** Podíl domů, které přibudou v prvním a ve druhém kroku růstu čtvrti. */
const [FIRST_WAVE, SECOND_WAVE] = [0.24, 0.48];

function growthLevel(x: number, z: number): 0 | 1 | 2 {
  // Skupina stojí na rovině, aby se mohla celá zvednout ze země.
  if (baseHeight(x, z) > 0) return 0;
  const chance = seeded(Math.round(x * 53 + z * 389))();
  if (chance < FIRST_WAVE) return 1;
  return chance < SECOND_WAVE ? 2 : 0;
}

function lineRoads(city: CityBuilder, random: Random, plan: CityPlan): void {
  for (const id of ROAD_IDS) {
    const region = REGION_OF[id];
    const { rows, chance, gap } = DENSITY[region];
    const length = segmentLength(id);
    for (let row = 0; row < rows; row++) {
      for (const side of [-1, 1]) {
        let s = 2 + random() * 2;
        while (s < length) {
          let advance = 2.5;
          for (let i = 0; i < TRIES; i++) {
            if (random() > chance) break;
            const draft = MAKERS[region](random, 99);
            if (!draft) break;
            const point = roadPoint(id, Math.min(length, s + draft.w / 2));
            const offset = 5.6 + draft.d / 2 + row * 6.4;
            const x = point.x - point.dz * offset * side;
            const z = point.z + point.dx * offset * side;
            // Průčelí (+z) se dívá na silnici.
            const rotation = Math.atan2(point.dz * side, -point.dx * side);
            const limit = allowedHeight(x, z, Math.max(draft.w, draft.d));
            const building = draft.h <= limit ? draft : MAKERS[region](random, limit);
            if (!building) continue;
            if (!city.isFree(x, z, building.w, building.d, rotation, gap * 0.5)) continue;
            const level = growthLevel(x, z);
            const kit = city.add(building, x, z, rotation, region, level);
            if (row === 0 && level === 0 && building.shop && seededAt(x, z)() < 0.4) {
              plan.details.at(x, 0, z, rotation, () =>
                terrace(plan.details, 0, building.d / 2 + 0.3, building.shop ?? ''),
              );
            }
            // Ve třetí řadě a dál je zakryjí domy vpředu.
            if (level > 0 && row < 2) {
              plan.details.at(x, 0, z, rotation, () =>
                emptyLot(plan.details, seededAt(x, z), building.w, building.d),
              );
            }
            if (row === 0) forecourt(kit, building, x, z, rotation, region);
            advance = building.w + gap * (0.7 + random() * 0.6);
            break;
          }
          s += advance;
        }
      }
    }
  }
}

// ---- Ručně umístěné celky ----

function place(
  city: CityBuilder,
  building: Building,
  x: number,
  z: number,
  rotation: number,
  region: Region,
) {
  if (!city.isFree(x, z, building.w, building.d, rotation, 0.3)) return;
  city.add(building, x, z, rotation, region);
}

/** Najde nejbližší volné místo kolem zadaného bodu. */
function placeNear(city: CityBuilder, building: Building, x: number, z: number, region: Region) {
  for (let r = 0; r < 24; r += 1) {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const [px, pz] = [x + Math.cos(angle) * r, z + Math.sin(angle) * r];
      if (!city.isFree(px, pz, building.w, building.d, 0, 0.3)) continue;
      city.add(building, px, pz, 0, region);
      return;
    }
  }
  throw new Error(`Pro stavbu u ${x}, ${z} není místo.`);
}

function rails(city: CityBuilder): void {
  const kit = city.kit('outskirts');
  const points = railSamples();
  points.forEach((point, i) => {
    city.reserve(point.x, point.z, 3.4, 3.4, 0, 'outskirts');
    const next = points[i + 1];
    if (!next) return;
    const length = Math.hypot(next.x - point.x, next.z - point.z);
    const rotation = Math.atan2(next.x - point.x, next.z - point.z);
    kit.at((point.x + next.x) / 2, 0, (point.z + next.z) / 2, rotation, () => {
      kit.box(0, -0.2, 0, 2, 0.28, length + 0.2, '#c9c3b6', { bevel: 0 });
      for (const x of [-0.36, 0.36])
        kit.box(x, 0.08, 0, 0.07, 0.07, length + 0.02, '#7d8894', { bevel: 0 });
      for (let j = 0; j < 4; j++) {
        slab(kit, 0, ((j + 0.5) / 4 - 0.5) * length, 1.2, 0.2, 0.11, '#8d7b68');
      }
    });
  });
  // Portál tunelu
  kit.box(272, 0, 77, 4.6, 2.9, 1.2, '#cfc8ba', { bevel: 0.1 });
  kit.at(272, 0, 77.62, 0, () => kit.box(0, 0.05, 0, 2.1, 2, 0.06, '#2b323b', { bevel: 0 }));
}

function tramLine(city: CityBuilder): void {
  const { x, from, to } = TRAM;
  const kit = city.kit('center');
  const [middle, length] = [(from + to) / 2, to - from];
  city.reserve(x, middle, 3, length + 2, 0, 'center');
  slab(kit, x, middle, 2.4, length, 0.04, '#c4cbc9');
  for (const dx of [-0.32, 0.32]) slab(kit, x + dx, middle, 0.09, length, 0.06, '#6b7682');
  for (let z = from + 2; z <= to; z += 9) {
    kit.cylinder(x + 1.35, 0, z, 0.05, 0.04, 2.3, 6, '#7d8894', null);
    kit.box(x + 0.7, 2.2, z, 1.35, 0.05, 0.05, '#7d8894', { bevel: 0 });
  }
  for (const z of [from + 6, to - 6]) {
    city.reserve(x - 2.6, z, 2, 6, 0, 'center');
    kit.box(x - 2.3, 0, z, 1.5, 0.12, 5.6, '#e6e3da', { bevel: 0.02 });
    kit.box(x - 2.5, 1.5, z, 1.2, 0.08, 3, '#6fa3a8', { bevel: 0.02 });
    for (const dz of [-1.35, 1.35])
      kit.box(x - 2.95, 0.1, z + dz, 0.07, 1.4, 0.07, '#7d8894', { bevel: 0 });
    kit.box(x - 2.85, 0.36, z, 0.36, 0.07, 1.8, '#c99a63', { bevel: 0.01 });
  }
}

export const PAINTS = ['#e9ecec', '#aebcc6', '#6f8294', '#d9c49a', '#8fae93', '#b98a7a'] as const;

const HEADLIGHT: Paint = { color: CAR_LIGHTS.front, surface: 'lamp' };
const TAILLIGHT: Paint = { color: CAR_LIGHTS.rear, surface: 'lamp' };

/** Průřezy auta obyvatel: místo, poloviční šířka, spodek a hrana pod okny. */
const SEDAN = [
  [-0.64, 0.25, 0.16, 0.235],
  [-0.58, 0.305, 0.11, 0.285],
  [-0.3, 0.33, 0.09, 0.33],
  [0.35, 0.33, 0.09, 0.35],
  [0.57, 0.31, 0.11, 0.335],
  [0.64, 0.265, 0.17, 0.28],
] as const;

/** Karoserie hladce spojená z průřezů; hranatý kvádr vedle aut hráčů vypadal jako náhrada. */
function sedanBody(): BufferGeometry {
  const points: number[] = [];
  const quad = (...[a, b, c, d]: [Vec, Vec, Vec, Vec]) =>
    points.push(...a, ...b, ...c, ...a, ...c, ...d);
  const flip = ([x, y, z]: Vec): Vec => [-x, y, z];
  const cuts = SEDAN.map(([z, half, low, high]): Vec[] => [
    [half * 0.9, low, z],
    [half, low + (high - low) * 0.5, z],
    [half * 0.94, high, z],
    [half * 0.7, high + 0.014, z],
    [0, high + 0.018, z],
  ]);
  for (const [i, near] of cuts.entries()) {
    const far = cuts[i + 1];
    for (let k = 0; k < near.length - 1; k++) {
      const [a, b] = [near[k], near[k + 1]];
      if (!a || !b) continue;
      if (i === 0) quad(a, flip(a), flip(b), b);
      if (!far) quad(flip(a), a, b, flip(b));
      const [c, d] = [far?.[k + 1], far?.[k]];
      if (!c || !d) continue;
      quad(a, b, c, d);
      quad(flip(b), flip(a), flip(d), flip(c));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  return toCreasedNormals(geometry, 0.7);
}

/** Zaparkované auto obyvatel: schválně tlumené, aby se nepletlo s auty hráčů. */
export function residentCar(kit: Kit, x: number, z: number, rotation: number, color: string): void {
  const paint = { color, surface: 'gloss' } as const;
  kit.at(x, 0, z, rotation, () => {
    kit.shape(sedanBody(), paint);
    for (const side of [-1, 1]) {
      for (const wz of [-0.39, 0.39]) {
        kit.tilt(side * 0.24, 0.115, wz, 'z', (-side * Math.PI) / 2, () => {
          kit.cylinder(0, 0, 0, 0.115, 0.115, 0.1, 9, '#2b323b');
          kit.cylinder(0, 0.1, 0, 0.072, 0.066, 0.004, 7, '#c3cad0');
        });
      }
      kit.box(side * 0.2, 0.2, -0.63, 0.14, 0.045, 0.03, HEADLIGHT, { bevel: 0 });
      kit.box(side * 0.2, 0.235, 0.633, 0.15, 0.04, 0.03, TAILLIGHT, { bevel: 0 });
    }
    const glass = { color: '#3f5566', top: '#8fabbd', glow: 0.01 };
    kit.frustum(0, 0.335, 0.08, [0.58, 0.84], [0.45, 0.46], 0.17, glass);
    kit.box(0, 0.5, 0.08, 0.47, 0.022, 0.48, paint, { bevel: 0 });
  });
}

const FLOWERS = ['#e9826d', '#f0c95a', '#f7f3ea', '#b48ad0'] as const;

/** Lavičky a květináče podél chodníků; auta obyvatel stojí ve vedlejších ulicích. */
function furniture(city: CityBuilder, random: Random, kit: Kit): void {
  for (const { points, region } of walks()) {
    if (region === 'country') continue;
    const isUrban = region === 'center' || region === 'finance' || region === 'techpark';
    for (let i = 6; i < points.length - 6; i += Math.round(between(random, 7, 13))) {
      const [a, b] = [points[i], points[i + 1]];
      if (!a || !b) continue;
      // O kousek dál od silnice, než kudy se chodí.
      const [dx, dz] = [(b.x - a.x) / 0.5, (b.z - a.z) / 0.5];
      const away =
        distanceToRoad(a.x - dz, a.z + dx, 12) > distanceToRoad(a.x + dz, a.z - dx, 12) ? 1 : -1;
      const [x, z] = [a.x - dz * away * 0.75, a.z + dx * away * 0.75];
      if (
        city.placements.some(
          (other) =>
            other.h > 0 &&
            Math.hypot(other.x - x, other.z - z) < Math.max(other.w, other.d) / 2 + 0.7,
        )
      )
        continue;
      if (distanceToRoad(x, z, 12) < 4.6 || isOnPlot(x, z, PLOT_MARGIN)) continue;
      const rotation = Math.atan2(dz * away, -dx * away);
      const kind = random();
      kit.at(x, 0, z, rotation, () => {
        if (kind < 0.36) {
          kit.box(0, 0.2, 0, 1, 0.06, 0.32, '#c99a63', { bevel: 0 });
          kit.box(0, 0.32, -0.17, 1, 0.22, 0.05, '#c99a63', { bevel: 0 });
          for (const side of [-0.4, 0.4]) {
            kit.box(side, 0, 0, 0.06, 0.22, 0.28, '#59646f', { bevel: 0 });
          }
        } else if (isUrban || kind < 0.55) {
          kit.box(0, 0, 0, 1.3, 0.3, 0.46, '#e4e1d8', { bevel: 0.04 });
          for (let j = 0; j < 3; j++) {
            const spot = -0.4 + j * 0.4;
            const leaves = { color: '#6f9d62', top: '#a6cc8b' };
            kit.ball(spot, 0.34, 0, 0.21, leaves, { segments: 6, rings: 3, from: 0.4 });
            for (const [dx, dz] of [
              [-0.08, 0.06],
              [0.09, -0.03],
            ] as const) {
              const petal = pickOne(random, FLOWERS);
              const [fx, fy, r] = [spot + dx, 0.55, 0.075];
              kit.quad(
                [fx - r, fy, dz],
                [fx, fy, dz + r],
                [fx + r, fy, dz],
                [fx, fy, dz - r],
                petal,
              );
            }
          }
        }
      });
    }
  }
}

function slab(kit: Kit, x: number, z: number, w: number, d: number, y: number, color: string) {
  kit.flat(() =>
    kit.quad(
      [x - w / 2, y, z + d / 2],
      [x + w / 2, y, z + d / 2],
      [x + w / 2, y, z - d / 2],
      [x - w / 2, y, z - d / 2],
      color,
    ),
  );
}

function sportsField(city: CityBuilder, x: number, z: number): void {
  const kit = city.kit('campus');
  city.reserve(x, z, 19, 11, 0, 'campus');
  slab(kit, x, z, 18, 10, 0.05, '#d59a80');
  slab(kit, x, z, 14.6, 7.4, 0.07, '#8fbf7e');
  for (let i = 0; i < 4; i++) slab(kit, x - 5.5 + i * 3.65, z, 1.82, 7.4, 0.08, '#9dca8b');
  for (const [w, d, dx, dz] of [
    [13.4, 0.12, 0, 3.2],
    [13.4, 0.12, 0, -3.2],
    [0.12, 6.4, 6.7, 0],
    [0.12, 6.4, -6.7, 0],
    [0.12, 6.4, 0, 0],
  ] as const) {
    slab(kit, x + dx, z + dz, w, d, 0.1, '#ffffff');
  }
  for (const side of [-1, 1]) {
    kit.box(x + side * 6.7, 0, z - 0.8, 0.08, 0.7, 0.08, '#ffffff', { bevel: 0 });
    kit.box(x + side * 6.7, 0, z + 0.8, 0.08, 0.7, 0.08, '#ffffff', { bevel: 0 });
    kit.box(x + side * 6.7, 0.66, z, 0.08, 0.08, 1.68, '#ffffff', { bevel: 0 });
  }
  for (let i = 0; i < 3; i++)
    kit.box(x, 0, z - 5.6 - i * 0.5, 9, 0.35 + i * 0.32, 0.5, '#dfe3e4', { bevel: 0.03 });
}

function plaza(city: CityBuilder, x: number, z: number, w: number, d: number): void {
  const kit = city.kit('center');
  city.reserve(x, z, w, d, 0, 'center');
  slab(kit, x, z, w, d, 0.05, '#e7e2d6');
  for (let i = -3; i <= 3; i++) slab(kit, x + (i * w) / 7, z, 0.12, d, 0.06, '#d4cdbd');
  kit.cylinder(x, 0.05, z, 1.7, 1.7, 0.4, 24, '#d9d4c7');
  kit.cylinder(x, 0.42, z, 1.5, 1.5, 0.05, 24, '#9fd3d6');
  kit.cylinder(x, 0.4, z, 0.3, 0.22, 0.9, 10, '#d9d4c7');
  kit.cylinder(x, 1.3, z, 0.7, 0.6, 0.14, 14, '#d9d4c7', '#bfe4e4');
}

const CROPS = [
  ['#dccb7a', '#cfbd69'],
  ['#a9c878', '#98ba68'],
  ['#c7d08a', '#b8c279'],
  ['#e2d59a', '#d6c787'],
] as const;

function field(
  city: CityBuilder,
  random: Random,
  x: number,
  z: number,
  w: number,
  d: number,
  rotation: number,
) {
  if (!city.isFree(x, z, w, d, rotation, 0.6)) return;
  // Pole kopíruje rovinu, na kopcích by z něj čouhal terén.
  if (outline(x, z, w, d, rotation).some(([px, pz]) => Math.abs(heightAt(px, pz)) > 0.25)) return;
  city.reserve(x, z, w, d, rotation, 'country');
  const kit = city.kit('country');
  const [light, dark] = pickOne(random, CROPS);
  kit.at(x, 0.24, z, rotation, () => {
    const rows = Math.round(d / 0.7);
    for (let i = 0; i < rows; i++) {
      const rowZ = -d / 2 + (i + 0.5) * (d / rows);
      slab(kit, 0, rowZ, w, d / rows + 0.01, 0.02, i % 2 === 0 ? light : dark);
    }
    kit.box(0, -0.4, 0, w, 0.41, d, dark, { bevel: 0 });
  });
}

function landmarks(city: CityBuilder, random: Random): void {
  // Porodnice a útulky stojí u svých políček, ostatní stavby se jim vyhnou.
  placeNear(city, clinic, 176, 43, 'suburb');
  placeNear(city, clinic, 125, 97, 'center');
  placeNear(city, shelter, 244, 29, 'suburb');
  placeNear(city, shelter, 156, 145, 'country');
  place(city, library, 40, 99.5, 0, 'campus');
  sportsField(city, 30, 126.5);
  place(city, townHall, 95, 103, 0, 'center');
  plaza(city, 95, 111.5, 11, 7);
  const towers = [
    [118, 21, 15.5, 0],
    [139, 21.5, 18, 1],
    [158, 27.5, 14, 2],
    [149, 19, 12.5, 0],
  ] as const;
  for (const [x, z, h, kind] of towers) place(city, tower(random, h, kind), x, z, 0, 'finance');
  place(city, geodome(), 180, 98, 0, 'techpark');
  for (const [x, z] of [
    [182, 88],
    [191, 90],
    [172, 86],
  ] as const) {
    if (!city.isFree(x, z, 8, 6, 0)) continue;
    city.reserve(x, z, 8, 6, 0, 'techpark');
    const kit = city.kit('techpark');
    kit.at(x, 0, z, 0, () => solarRows(kit, 7, 5.4, 0.35, 4));
  }
  place(city, school, 228, 114, 0, 'outskirts');
  place(city, station, 268, 112, 0, 'outskirts');
  placeNear(city, resort, 8, 143, 'coast');
  // Maják stojí na výběžku, kam se běžné stavby nesmějí.
  city.add(lighthouse, -15, 158, 0, 'coast');
  // Hotel stojí na vlastním molu nad vodou; severně od něj nezakryje žádné políčko.
  city.add(sailHotel, 46, 203, 0, 'island');
  drawBridge(city.kit('island'));
  drawMarina(city.kit('island'), 78, 196);
  for (const [x, z] of [
    [124, 150],
    [168, 143],
    [186, 158],
    [206, 236],
  ] as const) {
    place(city, barn(random), x, z, 0.2, 'country');
  }
  place(city, greenhouse(), 176, 150, -0.1, 'country');
  lakeAndWind(city, random);
  for (let i = 0; i < 420; i++) {
    const [x, z] = [between(random, 78, 268), between(random, 122, 246)];
    const country = regionWeights(x, z).get('country') ?? 0;
    if (country < 0.5) continue;
    field(
      city,
      random,
      x,
      z,
      between(random, 8, 15),
      between(random, 6, 10),
      between(random, -0.3, 0.3),
    );
  }
}

/** Jezerní kraj a Větrná farma: každá cesta druhé poloviny života má vlastní tvář. */
function lakeAndWind(city: CityBuilder, random: Random): void {
  for (const [x, z] of TURBINES) city.reserve(x, z, 3, 3, 0, 'country');
  jetty(city.kit('country'), 157, 162.5, 6.5);
  placeNear(city, party, 196, 213, 'country');
  placeNear(city, camp, 187, 200, 'country');
  for (const [x, z] of [
    [130, 160],
    [160, 146],
    [129, 178],
    [146, 203],
    [176, 168],
  ] as const) {
    placeNear(city, cabin(random), x, z, 'country');
  }
  placeNear(city, researchStation, 238, 173, 'country');
  placeNear(city, solarField, 226, 206, 'country');
  placeNear(city, solarField, 246, 199, 'country');
}

const SUNSHADES = ['#d9826f', '#6fa3a8', '#d8b262', '#7f98b8'] as const;

function beach(city: CityBuilder, random: Random): void {
  const kit = city.kit('coast');
  let placed = 0;
  for (let i = 0; i < 1800 && placed < 54; i++) {
    const onIsland = i % 2 === 1;
    const [x, z] = onIsland
      ? [between(random, -14, 108), between(random, 196, 250)]
      : [between(random, -6, 98), between(random, 164, 184)];
    const edge = shore(x, z);
    if (edge < 2.4 || edge > 6.6 || distanceToRoad(x, z, 12) < 6) continue;
    if (city.placements.some((other) => Math.hypot(other.x - x, other.z - z) < 2.4 + other.w / 2))
      continue;
    city.reserve(x, z, 1, 1, 0, 'coast');
    const y = heightAt(x, z);
    parasol(kit, x, y, z, pickOne(random, SUNSHADES));
    slab(kit, x + 0.5, z + 0.3, 0.45, 1.05, y + 0.06, pickOne(random, SUNSHADES));
    placed += 1;
  }
  // Molo s altánem
  const [px, pz] = [56, 170.5];
  kit.box(px, -0.05, pz + 7, 1.7, 0.16, 15, '#d9bd94', { bevel: 0.02 });
  for (let i = 0; i < 7; i++) {
    for (const side of [-0.7, 0.7])
      kit.cylinder(px + side, -2.4, pz + 2 + i * 1.8, 0.09, 0.09, 2.5, 6, '#b69a75', null);
  }
  kit.box(px, -0.05, pz + 15.5, 5, 0.18, 4.2, '#d9bd94', { bevel: 0.02 });
  for (const [x, z] of [
    [-1.6, 14],
    [1.6, 14],
    [-1.6, 17],
    [1.6, 17],
  ] as const) {
    kit.cylinder(px + x, 0.1, pz + z, 0.08, 0.08, 1.7, 6, '#ffffff', null);
  }
  kit.frustum(px, 1.8, pz + 15.5, [4, 3.8], [0, 0], 1.3, { color: '#7fa9bb', top: '#a9c8d3' });
}

// ---- Zeleň a lampy ----

/** Koruna stromu u hranice parcely by jinak prorostla domem. */
const PLOT_MARGIN = 0.8;

const NATURE: Readonly<Record<Region, number>> = {
  campus: 0.34,
  center: 0.2,
  finance: 0.16,
  suburb: 0.36,
  techpark: 0.26,
  outskirts: 0.34,
  country: 0.16,
  coast: 0.13,
  island: 0.32,
};

function plant(city: CityBuilder, random: Random, plan: CityPlan): void {
  const spacing = 2.9;
  // Stavby už se nemění, natočení proto stačí spočítat jednou.
  const blocks = city.placements.map((other) => ({
    ...other,
    cos: Math.cos(other.rotation),
    sin: Math.sin(other.rotation),
    margin: other.houseId ? PLOT_MARGIN : 0,
  }));
  const isClear = (x: number, z: number, gap: number) =>
    blocks.every((other) => {
      const [dx, dz] = [x - other.x, z - other.z];
      const reach = gap + other.margin;
      const far = other.w + other.d + reach * 2;
      if (Math.abs(dx) > far || Math.abs(dz) > far) return true;
      return (
        Math.abs(dx * other.cos - dz * other.sin) > other.w / 2 + reach ||
        Math.abs(dx * other.sin + dz * other.cos) > other.d / 2 + reach
      );
    });
  for (let gx = -60; gx < 330; gx += spacing) {
    for (let gz = -62; gz < 290; gz += spacing) {
      const x = gx + between(random, -1.2, 1.2);
      const z = gz + between(random, -1.2, 1.2);
      const coast = shore(x, z);
      if (coast < 9.5 || pondEdge(x, z) < 1.2) continue;
      const road = distanceToRoad(x, z);
      if (road < 4.6) continue;
      let density = 0;
      for (const [region, weight] of regionWeights(x, z)) density += NATURE[region] * weight;
      const clump = fractal(x * 0.045 + 7, z * 0.045 + 3, 3);
      const wild = smoothstep(14, 34, road);
      density = density * (0.35 + clump * 1.2) + wild * smoothstep(0.42, 0.62, clump) * 0.64;
      const height = heightAt(x, z);
      density *= 1 - smoothstep(17, 27, height);
      // Mimo hrací území stačí řidší les, stejně ho halí mlha.
      const away = Math.max(0, -10 - z, x - 285, z - 250, -30 - x);
      density *= 1 - smoothstep(4, 42, away) * 0.85;
      if (random() > density) continue;
      const roadside = road < 7.5;
      const isFar = road > 17;
      if (!isClear(x, z, 0.5)) continue;
      const entry: Plant = {
        x,
        y: height - 0.05,
        z,
        scale: between(random, 0.75, 1.25) * (roadside ? 0.72 : 1),
        rotation: random() * Math.PI * 2,
        tint: random(),
      };
      // Vysoký strom na straně kamery by zakryl auta.
      if ((roadside || road < 14) && allowedHeight(x, z, 0) < (roadside ? 2.2 : 3)) {
        plan.bush.push({ ...entry, scale: entry.scale * 1.1 });
        continue;
      }
      const isMountain =
        smoothstep(4, 14, height) + smoothstep(0.55, 0.7, fractal(x * 0.03, z * 0.03 + 60, 2));
      if (coast < 26 && x < 110 && z > 120) {
        (random() < 0.5 ? plan.palm : plan.bush).push(entry);
      } else if (random() < isMountain * 0.8 + 0.12)
        (isFar ? plan.farConifer : plan.conifer).push(entry);
      else if (random() < 0.14) plan.bush.push(entry);
      else (isFar ? plan.farBroadleaf : plan.broadleaf).push(entry);
    }
  }
}

function lampRow(random: Random, plan: CityPlan): void {
  for (const id of ROAD_IDS) {
    const rural = id === 'COUNTRY';
    const length = segmentLength(id as SegmentId);
    const gap = rural ? 17 : 8.5;
    let side = random() < 0.5 ? 1 : -1;
    for (let s = 3; s < length - 1; s += gap) {
      const point = roadPoint(id, s);
      const x = point.x - point.dz * 3.9 * side;
      const z = point.z + point.dx * 3.9 * side;
      side *= -1;
      if (distanceToRoad(x, z, 12) < 3.5) continue;
      plan.lamps.push({
        x,
        y: 0,
        z,
        scale: 1,
        rotation: Math.atan2(point.dz * -side, point.dx * side),
        tint: random(),
      });
    }
  }
}

const NEAR = 12;

/** Trsy trávy a květin tam, kde kamera projíždí blízko země. */
function meadow(city: CityBuilder, random: Random, plan: CityPlan): void {
  // Trsů jsou desetitisíce a staveb stovky, proto se hledá jen mezi sousedy.
  const near = new Map<string, Placement[]>();
  const keyOf = (x: number, z: number) => `${Math.floor(x / NEAR)} ${Math.floor(z / NEAR)}`;
  for (const other of city.placements) {
    const reach = Math.hypot(other.w, other.d) / 2;
    for (let x = Math.floor((other.x - reach) / NEAR); x * NEAR <= other.x + reach; x++) {
      for (let z = Math.floor((other.z - reach) / NEAR); z * NEAR <= other.z + reach; z++) {
        const key = `${x} ${z}`;
        near.set(key, [...(near.get(key) ?? []), other]);
      }
    }
  }
  for (const id of ROAD_IDS) {
    const region = REGION_OF[id];
    if (region === 'center' || region === 'finance') continue;
    const length = segmentLength(id);
    for (let i = 0; i < length * 13; i++) {
      const point = roadPoint(id, random() * length);
      const offset = between(random, 3.9, 13) * (random() < 0.5 ? -1 : 1);
      const [x, z] = [point.x - point.dz * offset, point.z + point.dx * offset];
      // Kde je chodník, roste tráva až za ním.
      const clear = hasPavement(region) ? PAVEMENT_END + 0.3 : 3.8;
      if (distanceToRoad(x, z, clear) < clear) continue;
      if (fractal(x * 0.13, z * 0.13 + 20, 2) < 0.4) continue;
      if (shore(x, z) < 9 || pondEdge(x, z) < 0.6) continue;
      if (
        near
          .get(keyOf(x, z))
          ?.some(
            (other) =>
              4 * ((other.x - x) ** 2 + (other.z - z) ** 2) < other.w * other.w + other.d * other.d,
          )
      )
        continue;
      const entry: Plant = {
        x,
        y: heightAt(x, z) - 0.02,
        z,
        scale: between(random, 0.7, 1.35),
        rotation: random() * Math.PI * 2,
        tint: random(),
      };
      // Květiny rostou ve skupinách jedné barvy, tráva mezi nimi.
      const patch = fractal(x * 0.09 + 40, z * 0.09, 2);
      if (patch > 0.52 && random() < 0.55) {
        plan.flowers.push({ ...entry, tint: fractal(x * 0.05, z * 0.05 + 90, 1) });
      } else plan.tufts.push(entry);
    }
  }
}

let cached: CityPlan | null = null;

/** Postaví celý kraj. Se stejným seedem vždy stejně, proto stačí jednou. */
export function buildCity(): CityPlan {
  if (cached) return cached;
  const random = seeded(SEED + 1);
  const city = new CityBuilder();
  const plan: CityPlan = {
    placements: city.placements,
    streets: [],
    kits: city.kits,
    details: new Kit(),
    facades: city.facades,
    growing: city.growing,
    broadleaf: [],
    conifer: [],
    farBroadleaf: [],
    farConifer: [],
    bush: [],
    palm: [],
    lamps: [],
    tufts: [],
    flowers: [],
  };
  rails(city);
  tramLine(city);
  city.reservePlots();
  for (const { x, z, w, d, h } of Object.values(MONUMENTS)) {
    city.placements.push({ x, z, rotation: 0, w, d, h, region: regionAt(x, z) });
  }
  city.reserve(ARENA.x, ARENA.z, ARENA.radius * 2, ARENA.radius * 2, 0, 'center');
  city.kit('center').at(ARENA.x, ARENA.base, ARENA.z, 0, () => drawArena(city.kit('center')));
  plan.details.at(ARENA.x, ARENA.base, ARENA.z, 0, () => drawAudience(plan.details));
  landmarks(city, random);
  openStreets(city, random, plan);
  lineRoads(city, random, plan);
  gardens(city, seeded(SEED + 2), plan.details);
  fences(random, plan.details);
  roadFittings(seeded(SEED + 4), plan.details);
  beach(city, random);
  // Vlastní náhoda, aby přidané místo nezměnilo zbytek města.
  fillCorners(city, seeded(SEED + 3), plan);
  furniture(city, random, plan.details);
  plant(city, random, plan);
  lampRow(random, plan);
  meadow(city, random, plan);
  cached = plan;
  return plan;
}

export const roadSamples = () => ROAD_IDS.flatMap((id) => sampleSegment(id, 1));
