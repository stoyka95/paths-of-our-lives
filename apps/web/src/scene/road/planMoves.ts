import type { NodeId } from '@paths/engine';
import type { RoadPoint } from './curves.ts';
import { type Layout, placed, type Track, trackAlong } from './layout.ts';

// Rozměry z DESIGN.md kap. 5.
export const STALL_WIDTH = 1;
export const STALL_DEPTH = 1.6;
export const LANE_OFFSET = 0.62;
export const STALL_CENTER = 1.5 + STALL_DEPTH / 2;
export const CAR_LENGTH = 1.45;
export const CAR_WIDTH = 0.75;

const PULL_TIME = 0.35;
/** Otáčení na místě v pruhu při rozjezdu a před couváním do stání. */
const TURN_TIME = 0.3;
const EXIT_BLEND = 4;
const CRUISE_SPEED = 14;
const MIN_DRIVE = 1.2;
const MAX_DRIVE = 4;
const START_GAP = 0.25;
/** Nejmenší rozestup středů aut jedoucích stejným pruhem. */
const SAFE_DISTANCE = 1.9;
const SAMPLE = 0.05;

export interface Pose {
  x: number;
  z: number;
  /** Směr, kam míří předek auta. */
  dx: number;
  dz: number;
}

export interface Move {
  playerId: string;
  seat: number;
  path: readonly NodeId[];
}

export interface Timeline {
  playerId: string;
  /** Vše v sekundách od začátku kola jízdy. */
  start: number;
  end: number;
  /** Čas průjezdu každým políčkem cesty. */
  marks: number[];
  track: Track;
  side: 1 | -1;
  isDriving: (time: number) => boolean;
  poseAt: (time: number) => Pose;
}

/** Lichá místa (1, 3, 5, 7) stojí vlevo, sudá vpravo. */
export function sideOf(seat: number): 1 | -1 {
  return seat % 2 === 0 ? -1 : 1;
}

function offset(point: RoadPoint, side: number, along = 0): Pose {
  // Pravá strana silnice je směr otočený o 90° po směru hodin.
  return {
    x: point.x + point.dx * along - point.dz * side,
    z: point.z + point.dz * along + point.dx * side,
    dx: point.dx,
    dz: point.dz,
  };
}

/** Posun stání od středu políčka po směru jízdy. */
function stallShift(seat: number): number {
  return (1.5 - Math.floor(seat / 2)) * STALL_WIDTH;
}

/** Pevné stání hráče u políčka, předkem k silnici. */
export function stallPose(layout: Layout, nodeId: NodeId, seat: number): Pose {
  const side = sideOf(seat);
  const pose = offset(placed(layout, nodeId), side * STALL_CENTER, stallShift(seat));
  return { ...pose, dx: pose.dz * side, dz: -pose.dx * side };
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Natočí auto mezi dvěma kolmými směry kratší cestou. */
function turn(from: Pose, toward: Pose, t: number, place: Pose): Pose {
  const k = smooth(clamp01(t));
  const dx = from.dx * Math.cos((k * Math.PI) / 2) + toward.dx * Math.sin((k * Math.PI) / 2);
  const dz = from.dz * Math.cos((k * Math.PI) / 2) + toward.dz * Math.sin((k * Math.PI) / 2);
  const size = Math.hypot(dx, dz) || 1;
  return { x: place.x, z: place.z, dx: dx / size, dz: dz / size };
}

/** Rovný výjezd ze stání do pruhu: předek míří pořád k silnici. */
function slide(stall: Pose, lane: Pose, t: number): Pose {
  const k = smooth(clamp01(t));
  return {
    ...stall,
    x: stall.x + (lane.x - stall.x) * k,
    z: stall.z + (lane.z - stall.z) * k,
  };
}

/** Dráha ujetá v čase: rozjezd, stálá rychlost a brzdění (S-křivka). */
function progress(t: number): number {
  const ramp = 0.22;
  const speed = 1 / (1 - ramp);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < ramp) return (speed * t * t) / (2 * ramp);
  if (t > 1 - ramp) return 1 - (speed * (1 - t) ** 2) / (2 * ramp);
  return speed * (t - ramp / 2);
}

/** Inverze `progress` půlením; přesnost na tisícinu stačí pro popisky. */
function timeOf(share: number): number {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 12; i++) {
    const middle = (low + high) / 2;
    if (progress(middle) < share) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export function driveTime(length: number): number {
  return Math.min(MAX_DRIVE, Math.max(MIN_DRIVE, length / CRUISE_SPEED + 0.6));
}

function timelineOf(layout: Layout, move: Move, start: number): Timeline {
  const track = trackAlong(layout, move.path);
  const side = sideOf(move.seat);
  const from = stallPose(layout, move.path[0] as NodeId, move.seat);
  const to = stallPose(layout, move.path.at(-1) as NodeId, move.seat);
  const drive = driveTime(track.length);
  const driveStart = start + PULL_TIME;
  const driveEnd = driveStart + drive;
  const shift = stallShift(move.seat);
  // Jede se od úrovně vlastního stání k úrovni cílového, tedy i kousek za středy políček.
  const lane = (distance: number) => {
    const over = distance < 0 ? distance : Math.max(0, distance - track.length);
    return offset(track.at(distance), side * LANE_OFFSET, over);
  };
  // Na křižovatce začíná další úsek jiným směrem, proto se první metry přechází plynule.
  const exit = offset(placed(layout, move.path[0] as NodeId), side * LANE_OFFSET, shift);
  const entry = lane(shift);
  const driven = (share: number) => {
    const pose = lane(shift + share * track.length);
    const rest = 1 - smooth(clamp01((share * track.length) / EXIT_BLEND));
    return {
      ...pose,
      x: pose.x + (exit.x - entry.x) * rest,
      z: pose.z + (exit.z - entry.z) * rest,
    };
  };
  return {
    playerId: move.playerId,
    start,
    end: driveEnd + PULL_TIME,
    marks: track.marks.map((mark) => driveStart + timeOf(mark / track.length) * drive),
    track,
    side,
    isDriving: (time) => time > driveStart && time < driveEnd,
    poseAt: (time) => {
      if (time <= start) return from;
      if (time < driveStart) return slide(from, driven(0), (time - start) / PULL_TIME);
      if (time > driveEnd) return slide(to, driven(1), 1 - (time - driveEnd) / PULL_TIME);
      const pose = driven(progress((time - driveStart) / drive));
      if (time < driveStart + TURN_TIME)
        return turn(from, pose, (time - driveStart) / TURN_TIME, pose);
      return turn(pose, to, (time - driveEnd + TURN_TIME) / TURN_TIME, pose);
    },
  };
}

function areClear(a: Timeline, b: Timeline): boolean {
  const until = Math.min(a.end, b.end);
  for (let time = Math.min(a.start, b.start); time <= until; time += SAMPLE) {
    // Dvě stojící auta mají pevná stání a potkat se nemohou.
    if (time <= a.start && time <= b.start) continue;
    const p = a.poseAt(time);
    const q = b.poseAt(time);
    if (Math.hypot(p.x - q.x, p.z - q.z) >= SAFE_DISTANCE) continue;
    if (a.side === b.side && a.isDriving(time) && b.isDriving(time)) return false;
    if (overlaps(p, q)) return false;
  }
  return true;
}

/** Průnik obrysů aut s malou rezervou (oddělující osy). */
export function overlaps(a: Pose, b: Pose, margin = 0.08): boolean {
  const halfLength = CAR_LENGTH / 2 + margin / 2;
  const halfWidth = CAR_WIDTH / 2 + margin / 2;
  const axes = [
    [a.dx, a.dz],
    [-a.dz, a.dx],
    [b.dx, b.dz],
    [-b.dz, b.dx],
  ] as const;
  const reach = (pose: Pose, x: number, z: number) =>
    halfLength * Math.abs(pose.dx * x + pose.dz * z) +
    halfWidth * Math.abs(-pose.dz * x + pose.dx * z);
  return axes.every(
    ([x, z]) => Math.abs((b.x - a.x) * x + (b.z - a.z) * z) < reach(a, x, z) + reach(b, x, z),
  );
}

const RETRY_DELAY = 0.15;
const MAX_TRIES = 200;

/**
 * Rozjezdy všech aut jednoho kola. V každém pruhu vyjíždí první to, které je nejdál;
 * hrozí-li střet s už naplánovaným autem, další počká.
 */
export function planMoves(layout: Layout, moves: readonly Move[]): Timeline[] {
  const order = moves
    .filter((move) => move.path.length > 1)
    .map((move) => ({ move, x: rankOf(layout, move.path[0] as NodeId) }))
    .sort((a, b) => b.x - a.x || a.move.seat - b.move.seat);
  const planned: Timeline[] = [];
  let start = 0;
  for (const { move } of order) {
    let time = start;
    let timeline = timelineOf(layout, move, time);
    for (let i = 0; i < MAX_TRIES && !planned.every((other) => areClear(other, timeline)); i++) {
      time += RETRY_DELAY;
      timeline = timelineOf(layout, move, time);
    }
    planned.push(timeline);
    start += START_GAP;
  }
  return planned;
}

const SEGMENT_RANK: Readonly<Record<string, number>> = {
  START: 0,
  JOB: 1,
  COURSE: 1,
  UNI: 1,
  CITY1: 2,
  CITY2: 3,
  FAMILY: 4,
  URBAN: 4,
  MID: 5,
  STUDY: 6,
  WORK: 6,
  CROSS: 7,
  LAKE: 8,
  WIND: 8,
  COUNTRY: 9,
  COAST: 10,
  ISLAND: 11,
};

function rankOf(layout: Layout, id: NodeId): number {
  const node = placed(layout, id);
  return (SEGMENT_RANK[node.segment] ?? 0) * 1000 + node.s;
}
