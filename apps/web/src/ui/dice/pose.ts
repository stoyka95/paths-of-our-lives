import type { ThrowForce } from '@paths/engine';

export type Vector = readonly [number, number, number];
/** Tři řádky matice, která převádí směr z kostky do pohledu (x vpravo, y nahoru, z k hráči). */
export type Turn = readonly [Vector, Vector, Vector];

export interface Pose {
  turn: Turn;
  /** Výška odskoku nad podložkou v polovinách hrany. */
  lift: number;
}

/** Kde na kostce leží která stěna; protilehlé dávají dohromady sedm. */
export const FACES: Readonly<Record<number, Vector>> = {
  1: [0, 0, 1],
  2: [0, 1, 0],
  3: [1, 0, 0],
  4: [-1, 0, 0],
  5: [0, -1, 0],
  6: [0, 0, -1],
};

/** Natočení ve stupních, při kterém je stěna s daným počtem ok vpředu. */
const TURNS: Readonly<Record<number, readonly [number, number]>> = {
  1: [0, 0],
  2: [90, 0],
  3: [0, -90],
  4: [0, 90],
  5: [-90, 0],
  6: [180, 0],
};
/** Celé otáčky navíc podle síly hodu. */
const TUMBLES: Readonly<Record<ThrowForce, number>> = { SOFT: 360, NORMAL: 720, HARD: 1440 };
/** Čekající kostky stojí rohem k hráči, dopadlé ukazují výsledek čelem. */
const WAITING = [
  [26, 34],
  [23, -31],
] as const;
const LANDED = [
  [22, 15],
  [22, -15],
] as const;
const SHOWN = [5, 3] as const;
const SWAY = 5;
const BOUNCE = 0.45;

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

function aroundX(degrees: number): Turn {
  const [s, c] = [Math.sin(radians(degrees)), Math.cos(radians(degrees))];
  return [
    [1, 0, 0],
    [0, c, -s],
    [0, s, c],
  ];
}

function aroundY(degrees: number): Turn {
  const [s, c] = [Math.sin(radians(degrees)), Math.cos(radians(degrees))];
  return [
    [c, 0, s],
    [0, 1, 0],
    [-s, 0, c],
  ];
}

export const rotate = (turn: Turn, [x, y, z]: Vector): Vector => {
  const row = ([a, b, c]: Vector) => a * x + b * y + c * z;
  return [row(turn[0]), row(turn[1]), row(turn[2])];
};

function multiply(a: Turn, b: Turn): Turn {
  const column = (i: 0 | 1 | 2): Vector => rotate(a, [b[0][i], b[1][i], b[2][i]]);
  const [x, y, z] = [column(0), column(1), column(2)];
  return [
    [x[0], y[0], z[0]],
    [x[1], y[1], z[1]],
    [x[2], y[2], z[2]],
  ];
}

/** Kostka čeká na hod a pomalu se pohupuje, aby bylo vidět, že je to těleso. */
export function waitingPose(index: 0 | 1, seconds: number): Pose {
  const [x, y] = WAITING[index];
  const sway = Math.sin(seconds * 1.3 + index * 2.1) * SWAY;
  const [faceX, faceY] = TURNS[SHOWN[index]] ?? TURNS[1] ?? [0, 0];
  const stand = multiply(aroundX(x + sway * 0.4), aroundY(y + sway));
  return { turn: multiply(stand, multiply(aroundX(faceX), aroundY(faceY))), lift: 0 };
}

/** Hod v čase 0 až 1: kostka zpomaluje, odskakuje a skončí stěnou s výsledkem vpředu. */
export function thrownPose(index: 0 | 1, value: number, force: ThrowForce, time: number): Pose {
  const [x, y] = LANDED[index];
  const [faceX, faceY] = TURNS[value] ?? TURNS[1] ?? [0, 0];
  const spin = (TUMBLES[force] + index * 360) * (1 - time) ** 3.6;
  const stand = multiply(aroundX(x), aroundY(y));
  return {
    turn: multiply(stand, multiply(aroundX(faceX - spin), aroundY(faceY + spin))),
    lift: BOUNCE * Math.abs(Math.sin(time * Math.PI * 3)) * (1 - time) ** 2,
  };
}
