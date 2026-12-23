import type { ThrowForce } from '@paths/engine';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { seeded } from '../kit/random.ts';
import { type Body, STEPS_PER_SECOND, step, TRAY } from './physics.ts';
import { FLIGHT_SECONDS, forceOfThrow, PICK_UP_SECONDS, THROW_COUNT } from './timing.ts';

/** Směr stěny s daným počtem ok; protilehlé stěny dávají součet 7 jako u skutečné kostky. */
export const FACES: Readonly<Record<number, Vector3>> = {
  1: new Vector3(0, 1, 0),
  2: new Vector3(0, 0, 1),
  3: new Vector3(1, 0, 0),
  4: new Vector3(-1, 0, 0),
  5: new Vector3(0, 0, -1),
  6: new Vector3(0, -1, 0),
};

const UP = new Vector3(0, 1, 0);

export interface DiePose {
  position: Vector3;
  rotation: Quaternion;
}

/** Snímky pohybu za sekundu; mezi nimi se prolíná. */
const FRAME_RATE = 60;
/** Jak rychle kostky vyletí a kolik děje hod musí mít, aby nebyl odbytý. */
const FORCES: Readonly<Record<ThrowForce, { power: number; shortest: number }>> = {
  SOFT: { power: 0.5, shortest: 0.6 },
  NORMAL: { power: 1, shortest: 1.1 },
  HARD: { power: 2.0, shortest: 1.25 },
};
const TRIES = 400;
/** Hlubší průnik by byl vidět. */
const DEEPEST = 0.07;
/** Slabší nárazy a nárazy těsně po sobě splynou. */
const LOUD = 1.3;
const HIT_GAP = 0.045;

interface Recording {
  seconds: number;
  /** Nárazy: čas od začátku hodu a síla 0 až 1. */
  hits: readonly { at: number; force: number }[];
  frames: readonly [DiePose[], DiePose[]];
  /** Natočení, které má kostka mít, aby stěna `n` skončila nahoře. */
  settled: readonly [Vector3, Vector3];
}

const poseOf = ({ position, rotation }: DiePose): DiePose => ({
  position: position.clone(),
  rotation: rotation.clone(),
});

/** Kostky vylétnou z ruky vpředu vlevo, každá trochu jinak a s vlastní rotací. */
function launch(random: () => number, power: number): [Body, Body] {
  const between = (low: number, high: number) => MathUtils.lerp(low, high, random());
  const die = (side: number): Body => ({
    position: new Vector3(
      -1.5 + side * 0.72 + between(-0.12, 0.12),
      between(2.2, 2.7) + side * 0.25,
      TRAY.halfDepth + between(0.5, 0.8),
    ),
    rotation: new Quaternion(
      between(-1, 1),
      between(-1, 1),
      between(-1, 1),
      between(-1, 1),
    ).normalize(),
    speed: new Vector3(between(3.4, 6.2) * power, between(-1.5, 1.2), between(-7.4, -4.8) * power),
    // Osa rotace leží napříč letem, kostka se proto valí dopředu.
    spin: new Vector3(between(-19, -9) * power, between(-7, 7) * power, between(-15, -6) * power),
  });
  return [die(-1), die(1)];
}

/** Která strana tělesa míří po dopadu vzhůru; `null`, když kostka stojí opřená. */
function upward(rotation: Quaternion): Vector3 | null {
  const local = UP.clone().applyQuaternion(rotation.clone().invert());
  return Object.values(FACES).find((face) => face.dot(local) > 0.9995) ?? null;
}

const isStill = ({ speed, spin }: Body): boolean => speed.length() < 0.12 && spin.length() < 0.16;

function record(random: () => number, force: ThrowForce): Recording | null {
  const { power, shortest } = FORCES[force];
  const bodies = launch(random, power);
  const frames: [DiePose[], DiePose[]] = [[poseOf(bodies[0])], [poseOf(bodies[1])]];
  const every = STEPS_PER_SECOND / FRAME_RATE;
  const hits: { at: number; force: number }[] = [];
  let calm = 0;
  for (let i = 1; i <= FLIGHT_SECONDS * STEPS_PER_SECOND; i++) {
    const { speed, depth } = step(bodies);
    if (depth > DEEPEST) return null;
    const now = PICK_UP_SECONDS + i / STEPS_PER_SECOND;
    if (speed > LOUD && now - (hits.at(-1)?.at ?? 0) > HIT_GAP) {
      hits.push({ at: now, force: Math.min(1, speed / 11) });
    }
    if (i % every !== 0) continue;
    frames[0].push(poseOf(bodies[0]));
    frames[1].push(poseOf(bodies[1]));
    calm = bodies.every(isStill) ? calm + 1 : 0;
    if (calm < 4) continue;
    const [a, b] = bodies;
    const [upA, upB] = [upward(a.rotation), upward(b.rotation)];
    const seconds = i / STEPS_PER_SECOND;
    // Výsledek musí jít přečíst: kostky leží naplocho a vedle sebe, a hod měl nějaký děj.
    const isReadable = Math.abs(a.position.x - b.position.x) > 1.15;
    if (!upA || !upB || !isReadable || seconds < shortest) return null;
    return { seconds, hits, frames, settled: [upA, upB] };
  }
  return null;
}

const recordings = new Map<number, Recording>();

/** Spočítá hod dopředu. Nepovedené pokusy (opřená kostka, dlouhé dotáčení) zahodí. */
export function recordingOf(seed: number): Recording {
  const variant = ((seed % THROW_COUNT) + THROW_COUNT) % THROW_COUNT;
  const known = recordings.get(variant);
  if (known) return known;
  const random = seeded(variant * 7919 + 17);
  for (let i = 0; i < TRIES; i++) {
    const made = record(random, forceOfThrow(variant));
    if (!made) continue;
    recordings.set(variant, made);
    return made;
  }
  throw new Error(`Hod ${variant} se nepodařilo spočítat.`);
}

/** Kostky, které v podnosu čekají na hráče. */
const WAITING = [
  { x: -0.95, z: 0.2, yaw: 0.38 },
  { x: 0.75, z: -0.15, yaw: -0.5 },
] as const;

export function waitingPose(index: 0 | 1, into: DiePose): DiePose {
  const { x, z, yaw } = WAITING[index];
  into.position.set(x, 0.5, z);
  into.rotation.setFromAxisAngle(UP, yaw);
  if (index === 1) into.rotation.multiply(turned.setFromUnitVectors(FACES[4] ?? UP, UP));
  return into;
}

const turned = new Quaternion();
const lifted: DiePose = { position: new Vector3(), rotation: new Quaternion() };

/**
 * Poloha kostky `age` sekund od začátku hodu. Let je skutečná simulace a výsledek určil engine:
 * krychle vypadá ze všech stran stejně, stačí ji tedy předem natočit tak,
 * aby nahoře skončila správná stěna.
 */
export function poseAt(
  seed: number,
  index: 0 | 1,
  value: number,
  age: number,
  into: DiePose,
): DiePose {
  const { frames, settled } = recordingOf(seed);
  const track = frames[index];
  const flight = Math.min(track.length - 1, Math.max(0, age - PICK_UP_SECONDS) * FRAME_RATE);
  const at = Math.min(track.length - 2, Math.floor(flight));
  const from = track[at] as DiePose;
  const to = track[at + 1] as DiePose;
  into.position.lerpVectors(from.position, to.position, flight - at);
  into.rotation.slerpQuaternions(from.rotation, to.rotation, flight - at);
  into.rotation.multiply(turned.setFromUnitVectors(FACES[value] ?? UP, settled[index]));
  if (age < PICK_UP_SECONDS) {
    const k = MathUtils.smoothstep(age / PICK_UP_SECONDS, 0, 1);
    waitingPose(index, lifted);
    into.position.lerp(lifted.position, 1 - k);
    into.rotation.slerp(lifted.rotation, 1 - k);
  }
  return into;
}

/** Která stěna je nahoře; pro kontrolu, že kostka ukazuje to, co padlo. */
export function topFace(rotation: Quaternion): number {
  const up = new Vector3();
  let best = 0;
  let highest = -1;
  for (const [value, normal] of Object.entries(FACES)) {
    const { y } = up.copy(normal).applyQuaternion(rotation);
    if (y > highest) {
      highest = y;
      best = Number(value);
    }
  }
  return best;
}
