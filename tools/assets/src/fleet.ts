import type { Kit, Vec } from '../../../apps/web/src/scene/kit/Kit.ts';
import { CAR_LIGHTS } from '../../../apps/web/src/scene/palette.ts';
import { SLIM } from '../../../apps/web/src/scene/vehicles/vehicles.ts';
import { type Car, type CarSpec, CHROME, DARK, RUBBER } from './car.ts';

const LEATHER = '#b9774a';
/** Chrom o něco tmavší než lak: lišty musí být vidět i na bílém autě. */
const STEEL = '#b3bfca';
const { front: LAMP, rear: REAR } = CAR_LIGHTS;
const WHITE = '#ffffff';

/** Bod těsně nad kapotou ve vzdálenosti `x` od středu vozu. */
function onHood(cut: readonly Vec[], x: number): Vec {
  const [side, middle] = [cut.at(-2), cut.at(-1)];
  if (!side || !middle) throw new Error('Řez nemá kapotu.');
  const share = Math.abs(x) / side[0];
  return [x, middle[1] + (side[1] - middle[1]) * share + 0.003, middle[2]];
}

/** Bok je mezi řezy vypouklý, o méně by pruh místy zajel pod lak. */
const SIDE_LIFT = 0.007;

/** Bod těsně před bokem ve výšce `y`. */
function onSide(cut: readonly Vec[], y: number): Vec {
  for (let i = 3; i < cut.length - 1; i++) {
    const [low, high] = [cut[i], cut[i + 1]];
    if (!low || !high || y > high[1] || high[1] <= low[1]) continue;
    const share = Math.max(0, (y - low[1]) / (high[1] - low[1]));
    return [low[0] + (high[0] - low[0]) * share + SIDE_LIFT, y, low[2]];
  }
  throw new Error(`Bok nesahá do výšky ${y}.`);
}

/** Pruh po obou bocích; bere stejné řezy jako karoserie, proto na ní přesně leží. */
function sideBand(
  kit: Kit,
  car: Car,
  z: readonly [number, number],
  y: readonly [number, number],
  color: string,
): void {
  const cuts = car.cuts(...z);
  for (const [i, near] of cuts.entries()) {
    const far = cuts[i + 1];
    if (!far) continue;
    const [a, b, c, d] = [
      onSide(near, y[0]),
      onSide(near, y[1]),
      onSide(far, y[1]),
      onSide(far, y[0]),
    ];
    kit.quad(a, b, c, d, color);
    const flip = ([x, py, pz]: Vec): Vec => [-x, py, pz];
    kit.quad(flip(b), flip(a), flip(d), flip(c), color);
  }
}

const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec): Vec => {
  const size = Math.hypot(...a) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
};
type Quad = readonly [Vec, Vec, Vec, Vec];

/** Čtyřúhelník lícem ke směru `out`, ať jsou rohy zadané kterýmkoli směrem. */
function facet(kit: Kit, [a, b, c, d]: Quad, out: Vec, color: string): void {
  if (dot(cross(minus(c, a), minus(d, b)), out) >= 0) kit.quad(a, b, c, d, color);
  else kit.quad(d, c, b, a, color);
}

/** Totéž s vlastní normálou v každém rohu, aby oblý díl neměl hrany. */
function softFacet(kit: Kit, corners: Quad, normals: Quad, color: string): void {
  const [a, b, c, d] = corners;
  const [i, j, k, l] = normals;
  const isFront = dot(cross(minus(c, a), minus(d, b)), i) >= 0;
  const half = (p: Vec, q: Vec, r: Vec, n: readonly [Vec, Vec, Vec]) => {
    if (Math.hypot(...cross(minus(q, p), minus(r, p))) < 1e-9) return;
    if (isFront) kit.triangle(p, q, r, color, n);
    else kit.triangle(r, q, p, color, [n[2], n[1], n[0]]);
  };
  half(a, b, c, [i, j, k]);
  half(a, c, d, [i, k, l]);
}

type Facing = 'front' | 'rear' | 'left' | 'right';
type Ring = readonly [reach: number, radius: number, color: string];

/**
 * Rotační díl s vodorovnou osou: světlomet, rezerva, výfuk. Vyrovná zúžení karoserie,
 * takže zůstane kulatý. Barva kroužku platí pro plochu od předchozího kroužku k němu.
 */
function turned(kit: Kit, [x, y, z]: Vec, facing: Facing, rings: readonly Ring[], segments = 12) {
  const isLong = facing === 'front' || facing === 'rear';
  const way = facing === 'front' || facing === 'left' ? -1 : 1;
  const point = (reach: number, radius: number, i: number): Vec => {
    const angle = (i / segments) * Math.PI * 2;
    const [flat, up] = [Math.sin(angle) * radius, Math.cos(angle) * radius];
    return isLong
      ? [x + flat / SLIM.x, y + up, z + (way * reach) / SLIM.z]
      : [x + (way * reach) / SLIM.x, y + up, z + flat / SLIM.z];
  };
  for (const [band, near] of rings.entries()) {
    const far = rings[band + 1];
    if (!far) continue;
    const [forward, outward] = [near[1] - far[1], far[0] - near[0]];
    const normal = (i: number): Vec => {
      const angle = (i / segments) * Math.PI * 2;
      const [flat, up] = [Math.sin(angle) * outward, Math.cos(angle) * outward];
      return unit(isLong ? [flat, up, way * forward] : [way * forward, up, flat]);
    };
    for (let i = 0; i < segments; i++) {
      softFacet(
        kit,
        [
          point(near[0], near[1], i),
          point(near[0], near[1], i + 1),
          point(far[0], far[1], i + 1),
          point(far[0], far[1], i),
        ],
        [normal(i), normal(i + 1), normal(i + 1), normal(i)],
        far[2],
      );
    }
  }
}

/** Trubka lomenou čarou; ohyb vznikne ze dvou až tří bodů. */
function tube(kit: Kit, points: readonly Vec[], radius: number, color: string, sides = 5): void {
  const ways = points.map((p, i) => {
    const [before, after] = [points[i - 1] ?? p, points[i + 1] ?? p];
    const [inward, outward] = [unit(minus(p, before)), unit(minus(after, p))];
    return unit([inward[0] + outward[0], inward[1] + outward[1], inward[2] + outward[2]]);
  });
  // Pomocná osa, na kterou je trubka celou dobu co nejvíc kolmá, jinak by se průřez překroutil.
  const axes: readonly Vec[] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  const along = (axis: Vec) => Math.max(...ways.map((way) => Math.abs(dot(way, axis))));
  const [guide] = [...axes].sort((a, b) => along(a) - along(b));
  if (!guide) return;
  const ringAt = (i: number, side: number): [Vec, Vec] => {
    const [p, way] = [points[i], ways[i]];
    if (!p || !way) throw new Error('Trubka nemá body.');
    const u = unit(cross(way, guide));
    const v = cross(way, u);
    const angle = (side / sides) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const n: Vec = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
    return [[p[0] + n[0] * radius, p[1] + n[1] * radius, p[2] + n[2] * radius], n];
  };
  for (let i = 0; i < points.length - 1; i++) {
    for (let side = 0; side < sides; side++) {
      const [a, b] = [ringAt(i, side), ringAt(i, side + 1)];
      const [c, d] = [ringAt(i + 1, side + 1), ringAt(i + 1, side)];
      softFacet(kit, [a[0], b[0], c[0], d[0]], [a[1], b[1], c[1], d[1]], color);
    }
  }
}

type Point = readonly [number, number];

/**
 * Hranol z obrysu. `x`: obrys [z, y] protažený napříč vozem, `y`: obrys [x, z] protažený
 * na výšku. Obrys musí být vidět celý ze svého středu.
 */
function prism(
  kit: Kit,
  axis: 'x' | 'y',
  outline: readonly Point[],
  ends: Point,
  color: string,
): void {
  const [from, to] = [Math.min(...ends), Math.max(...ends)];
  const at = ([p, q]: Point, t: number): Vec => (axis === 'x' ? [t, q, p] : [p, t, q]);
  const count = outline.length;
  const middle: Point = [
    outline.reduce((sum, [p]) => sum + p, 0) / count,
    outline.reduce((sum, [, q]) => sum + q, 0) / count,
  ];
  const cap: Vec = axis === 'x' ? [1, 0, 0] : [0, 1, 0];
  for (const [i, a] of outline.entries()) {
    const b = outline[(i + 1) % count];
    if (!b) continue;
    const side: Point = [(a[0] + b[0]) / 2 - middle[0], (a[1] + b[1]) / 2 - middle[1]];
    const [along, across]: Point = [b[0] - a[0], b[1] - a[1]];
    const turn = Math.sign(across * side[0] - along * side[1]) || 1;
    facet(
      kit,
      [at(a, from), at(b, from), at(b, to), at(a, to)],
      minus(at([across * turn, -along * turn], 0), [0, 0, 0]),
      color,
    );
    for (const [t, out] of [
      [from, -1],
      [to, 1],
    ] as const) {
      const [p, q, r] = [at(middle, t), at(a, t), at(b, t)];
      const isFront = dot(cross(minus(q, p), minus(r, p)), cap) * out > 0;
      if (isFront) kit.triangle(p, q, r, color);
      else kit.triangle(p, r, q, color);
    }
  }
}

/** Bod na horní ploše karoserie ve vzdálenosti `x` od středu. */
function onTop(cut: readonly Vec[], x: number, lift: number): Vec {
  for (let i = cut.length - 1; i > 4; i--) {
    const [near, far] = [cut[i], cut[i - 1]];
    if (!near || !far || Math.abs(x) > far[0]) continue;
    const share = (Math.abs(x) - near[0]) / (far[0] - near[0]);
    return [x, near[1] + (far[1] - near[1]) * share + lift, near[2]];
  }
  throw new Error(`Karoserie není široká ${x}.`);
}

/** Příčný řádek plochy na laku: místo a rozsah napříč nebo na výšku. */
type Row = readonly [z: number, from: number, to: number];
interface PatchOptions {
  lift?: number;
  /** Na kolik dílů se plocha rozdělí, aby kopírovala oblý lak. */
  steps?: number;
}
/** Hustší řezy by jen přidávaly trojúhelníky, odchylku schová zdvih plochy. */
const ROW_GAP = 0.03;

/** Doplní řádky tam, kde se láme karoserie, jinak by plocha místy zajela pod lak. */
function denser(
  car: Car,
  rows: readonly Row[],
): { cut: readonly Vec[]; from: number; to: number }[] {
  return rows.flatMap((row, i) => {
    const next = rows[i + 1];
    const own = { cut: car.at(row[0]), from: row[1], to: row[2] };
    if (!next) return [own];
    let last = row[0];
    const between = car.cuts(row[0], next[0]).flatMap((cut) => {
      const z = cut[0]?.[2] ?? 0;
      if (z - last < ROW_GAP || next[0] - z < ROW_GAP) return [];
      last = z;
      const share = (z - row[0]) / (next[0] - row[0]);
      const mix = (from: number, to: number) => from + (to - from) * share;
      return [{ cut, from: mix(row[1], next[1]), to: mix(row[2], next[2]) }];
    });
    return [own, ...between];
  });
}

/** Plocha na laku po obou stranách vozu; `put` převede vzdálenost v řádku na bod. */
function patch(
  kit: Kit,
  car: Car,
  rows: readonly Row[],
  color: string,
  steps: number,
  put: (cut: readonly Vec[], at: number) => Vec,
  out: (side: number) => Vec,
): void {
  const lines = denser(car, rows).map(({ cut, from, to }) =>
    Array.from({ length: steps + 1 }, (_, i) => put(cut, from + ((to - from) * i) / steps)),
  );
  for (const [i, near] of lines.entries()) {
    const far = lines[i + 1];
    if (!far) continue;
    for (let k = 0; k < steps; k++) {
      const [a, b, c, d] = [near[k], near[k + 1], far[k + 1], far[k]];
      if (!a || !b || !c || !d) continue;
      for (const side of [-1, 1]) {
        const flip = ([x, y, z]: Vec): Vec => [side * x, y, z];
        facet(kit, [flip(a), flip(b), flip(c), flip(d)], out(side), color);
      }
    }
  }
}

/** Plochy na kapotě a zádi; řádek je [z, od osy, k boku]. */
function topShape(
  kit: Kit,
  car: Car,
  rows: readonly Row[],
  color: string,
  { lift = 0.005, steps = 1 }: PatchOptions = {},
): void {
  patch(
    kit,
    car,
    rows,
    color,
    steps,
    (cut, x) => onTop(cut, x, lift),
    () => [0, 1, 0],
  );
}

/** Tvar na obou bocích; řádek je [z, spodek, vršek]. */
function sideShape(
  kit: Kit,
  car: Car,
  rows: readonly Row[],
  color: string,
  { lift = 0, steps = 1 }: PatchOptions = {},
): void {
  const put = (cut: readonly Vec[], y: number): Vec => {
    const [x, , z] = onSide(cut, y);
    return [x + lift, y, z];
  };
  patch(kit, car, rows, color, steps, put, (side) => [side, 0, 0]);
}

/** Dva pruhy po kapotě. */
function hoodStripes(
  kit: Kit,
  car: Car,
  z: readonly [number, number],
  from: number,
  to: number,
): void {
  const cuts = car.cuts(...z);
  for (const [i, near] of cuts.entries()) {
    const far = cuts[i + 1];
    if (!far) continue;
    for (const side of [-1, 1]) {
      const [left, right] = side < 0 ? [-to, -from] : [from, to];
      kit.quad(
        onHood(near, right),
        onHood(near, left),
        onHood(far, left),
        onHood(far, right),
        WHITE,
      );
    }
  }
}

function mirrors(kit: Kit, x: number, y: number, z: number, color = CHROME, bevel = 0.01): void {
  for (const side of [-1, 1]) kit.box(side * x, y, z, 0.06, 0.042, 0.03, color, { bevel });
}

function steering(kit: Kit, x: number, y: number, z: number): void {
  kit.tilt(x, y, z, 'x', -1.1, () => kit.cylinder(0, 0, 0, 0.052, 0.052, 0.012, 9, DARK));
}

/** Tmavý světlomet s úzkým svítícím proužkem místo kulaté baňky. */
function slimLamp(kit: Kit, side: number, at: Vec, size: readonly [number, number], color: string) {
  const [x, y, z] = at;
  kit.at(side * x, y, z, side * (z < 0 ? -0.42 : 0.42), () => {
    kit.box(0, 0, 0, size[0], size[1], 0.05, DARK, { bevel: 0.01 });
    const front = z < 0 ? -0.026 : 0.026;
    kit.box(0, size[1] * 0.52, front, size[0] * 0.86, size[1] * 0.24, 0.006, color, { bevel: 0 });
    kit.box(
      side * size[0] * 0.2,
      size[1] * 0.14,
      front,
      size[0] * 0.36,
      size[1] * 0.26,
      0.006,
      color,
      {
        bevel: 0,
      },
    );
  });
}

/** Spáry dveří a tmavý práh; bez nich vypadá bok jako z jednoho kusu. */
function panels(
  kit: Kit,
  car: Car,
  seams: readonly number[],
  y: readonly [number, number],
  sill: readonly [number, number] = [0.095, 0.122],
): void {
  const reach = 0.25;
  sideShape(
    kit,
    car,
    [
      [-reach, ...sill],
      [reach, ...sill],
    ],
    DARK,
  );
  for (const z of seams) {
    // Bok je vypouklý, spára z jednoho kusu by uprostřed zmizela pod lakem.
    sideShape(
      kit,
      car,
      [
        [z - 0.004, ...y],
        [z + 0.004, ...y],
      ],
      DARK,
      { steps: 3 },
    );
  }
}

/** Lišta s klikou na každých dveřích. */
function doors(kit: Kit, car: Car, seams: readonly number[], y: number): void {
  for (const z of seams) sideBand(kit, car, [z - 0.09, z + 0.09], [y - 0.012, y], CHROME);
}

const coupe: CarSpec = {
  kind: 'coupe',
  stations: [
    [-0.66, 0.2, 0.165, 0.185, 0.188],
    [-0.645, 0.265, 0.135, 0.205, 0.215],
    [-0.61, 0.315, 0.108, 0.24, 0.245],
    [-0.54, 0.352, 0.095, 0.292, 0.272],
    [-0.42, 0.374, 0.09, 0.334, 0.298],
    [-0.28, 0.368, 0.086, 0.328, 0.322],
    [-0.14, 0.354, 0.084, 0.318, 0.338],
    [0.05, 0.35, 0.084, 0.316, 0.336],
    [0.24, 0.36, 0.086, 0.33, 0.334],
    [0.42, 0.378, 0.09, 0.356, 0.344],
    [0.54, 0.364, 0.1, 0.352, 0.352],
    [0.61, 0.33, 0.125, 0.336, 0.348],
    [0.645, 0.28, 0.15, 0.302, 0.318],
    [0.66, 0.22, 0.18, 0.262, 0.27],
  ],
  arch: { y: 0.13, radius: 0.166 },
  cabin: { from: -0.1, to: 0.545, half: 0.262, floor: 0.215 },
  windshield: {
    base: { y: 0.332, z: -0.21, half: 0.27 },
    top: { y: 0.482, z: -0.1, half: 0.225 },
    bend: 0.03,
  },
  backrests: { z: [0.12, 0.285, 0.45], y: 0.225, color: LEATHER },
  fittings: (kit, car) => {
    hoodStripes(kit, car, [-0.61, -0.2], 0.03, 0.075);
    for (const side of [-1, 1]) {
      // Světlomety v blatnících, zadní světla a výfuky.
      slimLamp(kit, side, [0.238, 0.205, -0.612], [0.15, 0.05], LAMP);
      slimLamp(kit, side, [0.225, 0.235, 0.63], [0.16, 0.045], REAR);
      kit.tilt(side * 0.13, 0.135, 0.63, 'x', Math.PI / 2, () =>
        kit.cylinder(0, 0, 0, 0.022, 0.022, 0.035, 8, CHROME, DARK),
      );
    }
    panels(kit, car, [-0.14, 0.24], [0.13, 0.3]);
    doors(kit, car, [0.18], 0.285);
    mirrors(kit, 0.325, 0.322, -0.17);
    // Mřížka chladiče a rámeček
    kit.box(0, 0.12, -0.652, 0.34, 0.062, 0.024, DARK, { bevel: 0.008 });
    for (let i = 0; i < 3; i++)
      kit.box(0, 0.13 + i * 0.016, -0.665, 0.3, 0.004, 0.006, CHROME, { bevel: 0 });
    kit.box(0, 0.1, -0.64, 0.46, 0.016, 0.06, DARK, { bevel: 0.004 });
    kit.box(0, 0.105, 0.6, 0.4, 0.05, 0.09, RUBBER, { bevel: 0.015 });
    steering(kit, -0.14, 0.375, -0.095);
  },
};

/** Oblý městský elektromobil: svítící lišta místo masky, tyrkysové prahy. */
const ev: CarSpec = {
  kind: 'ev',
  stations: [
    [-0.66, 0.21, 0.17, 0.235, 0.245],
    [-0.642, 0.285, 0.135, 0.275, 0.29],
    [-0.595, 0.335, 0.11, 0.32, 0.335],
    [-0.51, 0.362, 0.096, 0.35, 0.366],
    [-0.38, 0.374, 0.09, 0.366, 0.386],
    [-0.2, 0.37, 0.088, 0.372, 0.396],
    [0.1, 0.366, 0.088, 0.372, 0.392],
    [0.35, 0.37, 0.09, 0.376, 0.392],
    [0.5, 0.364, 0.1, 0.374, 0.39],
    [0.595, 0.335, 0.12, 0.35, 0.37],
    [0.642, 0.28, 0.15, 0.31, 0.325],
    [0.66, 0.21, 0.185, 0.265, 0.27],
  ],
  arch: { y: 0.13, radius: 0.166 },
  cabin: { from: -0.22, to: 0.565, half: 0.275, floor: 0.27 },
  windshield: {
    base: { y: 0.388, z: -0.335, half: 0.285 },
    top: { y: 0.575, z: -0.245, half: 0.24 },
    bend: 0.03,
  },
  backrests: { z: [-0.02, 0.18, 0.375], y: 0.285, color: '#e8e2d4' },
  fittings: (kit, car) => {
    sideBand(kit, car, [-0.25, 0.25], [0.105, 0.145], '#3fb6a8');
    panels(kit, car, [-0.24, 0.05], [0.15, 0.35], [0.088, 0.105]);
    doors(kit, car, [-0.02, 0.2], 0.33);
    kit.box(0, 0.262, -0.644, 0.46, 0.022, 0.03, LAMP, { bevel: 0.006 });
    kit.box(0, 0.292, 0.644, 0.44, 0.022, 0.03, REAR, { bevel: 0.006 });
    for (const side of [-1, 1]) {
      slimLamp(kit, side, [0.255, 0.238, -0.618], [0.13, 0.055], LAMP);
      slimLamp(kit, side, [0.25, 0.272, 0.622], [0.13, 0.05], REAR);
    }
    kit.box(0, 0.135, -0.645, 0.3, 0.05, 0.024, DARK, { bevel: 0.008 });
    kit.box(0, 0.15, 0.645, 0.22, 0.05, 0.02, WHITE, { bevel: 0.006 });
    mirrors(kit, 0.34, 0.374, -0.3);
    steering(kit, -0.15, 0.435, -0.235);
  },
};

/** Hranaté kombi na výlety: dřevěné boky, nárazníky a zavazadla. */
const wagon: CarSpec = {
  kind: 'wagon',
  stations: [
    [-0.66, 0.31, 0.15, 0.315, 0.325],
    [-0.645, 0.342, 0.122, 0.352, 0.365],
    [-0.6, 0.362, 0.105, 0.376, 0.394],
    [-0.45, 0.372, 0.095, 0.386, 0.406],
    [-0.25, 0.374, 0.09, 0.39, 0.412],
    [0.2, 0.374, 0.09, 0.39, 0.41],
    [0.5, 0.374, 0.095, 0.39, 0.408],
    [0.6, 0.366, 0.108, 0.386, 0.404],
    [0.645, 0.344, 0.128, 0.364, 0.38],
    [0.66, 0.31, 0.155, 0.32, 0.33],
  ],
  arch: { y: 0.135, radius: 0.162 },
  cabin: { from: -0.24, to: 0.47, half: 0.275, floor: 0.285 },
  windshield: {
    base: { y: 0.404, z: -0.34, half: 0.295 },
    top: { y: 0.61, z: -0.27, half: 0.265 },
    bend: 0.02,
  },
  backrests: { z: [-0.05, 0.13, 0.31], y: 0.3, color: '#cfa77c' },
  fittings: (kit, car) => {
    sideBand(kit, car, [-0.27, 0.27], [0.19, 0.315], '#c0894f');
    for (const y of [0.18, 0.315]) sideBand(kit, car, [-0.27, 0.27], [y, y + 0.014], '#efd9b0');
    panels(kit, car, [-0.24, 0.02], [0.13, 0.375]);
    doors(kit, car, [-0.05, 0.2], 0.355);
    for (const [z, y] of [
      [-0.658, 0.125],
      [0.658, 0.13],
    ] as const) {
      kit.box(0, y, z * 0.99, 0.66, 0.055, 0.03, CHROME, { bevel: 0.012 });
    }
    kit.box(0, 0.215, -0.652, 0.38, 0.09, 0.02, CHROME, { bevel: 0.008 });
    for (let i = 0; i < 3; i++)
      kit.box(0, 0.23 + i * 0.024, -0.663, 0.34, 0.009, 0.006, DARK, { bevel: 0 });
    for (const side of [-1, 1]) {
      kit.tilt(side * 0.262, 0.262, -0.632, 'x', -Math.PI / 2, () =>
        kit.cylinder(0, 0, 0, 0.05, 0.044, 0.03, 12, CHROME, LAMP),
      );
      kit.box(side * 0.272, 0.2, 0.655, 0.055, 0.1, 0.024, REAR, { bevel: 0.008 });
    }
    // Kufry přivázané na zádi
    kit.box(-0.14, 0.4, 0.555, 0.25, 0.17, 0.12, '#a9714b', { bevel: 0.02 });
    kit.box(-0.14, 0.56, 0.555, 0.07, 0.02, 0.03, DARK, { bevel: 0 });
    kit.box(0.14, 0.4, 0.555, 0.23, 0.12, 0.12, '#6fa3a8', { bevel: 0.02 });
    kit.box(0.14, 0.52, 0.555, 0.17, 0.05, 0.1, '#e5b84f', { bevel: 0.02 });
    for (const x of [-0.2, -0.08])
      kit.box(x, 0.4, 0.555, 0.018, 0.176, 0.126, '#5a4634', { bevel: 0 });
    mirrors(kit, 0.34, 0.392, -0.31);
    steering(kit, -0.15, 0.445, -0.255);
  },
};

/** Cestovní dodávka ve stylu starých obytných vozů. */
const van: CarSpec = {
  kind: 'van',
  stations: [
    [-0.66, 0.26, 0.17, 0.36, 0.37],
    [-0.645, 0.315, 0.135, 0.41, 0.425],
    [-0.59, 0.355, 0.108, 0.444, 0.462],
    [-0.46, 0.373, 0.095, 0.452, 0.474],
    [-0.2, 0.376, 0.09, 0.452, 0.472],
    [0.3, 0.376, 0.09, 0.452, 0.47],
    [0.5, 0.373, 0.096, 0.45, 0.468],
    [0.6, 0.355, 0.112, 0.436, 0.454],
    [0.645, 0.315, 0.14, 0.4, 0.412],
    [0.66, 0.26, 0.175, 0.35, 0.36],
  ],
  arch: { y: 0.135, radius: 0.162 },
  cabin: { from: -0.47, to: 0.545, half: 0.28, floor: 0.35 },
  windshield: {
    base: { y: 0.464, z: -0.55, half: 0.3 },
    top: { y: 0.686, z: -0.47, half: 0.275 },
  },
  backrests: { z: [-0.21, 0.01, 0.23], y: 0.36, color: '#e9d9b4' },
  fittings: (kit, car) => {
    sideBand(kit, car, [-0.6, 0.6], [0.325, 0.395], WHITE);
    panels(kit, car, [-0.2, 0.08], [0.13, 0.43]);
    doors(kit, car, [-0.13, 0.15], 0.415);
    for (const side of [-1, 1]) {
      kit.tilt(side * 0.235, 0.27, -0.64, 'x', -Math.PI / 2, () => {
        kit.cylinder(0, 0, 0, 0.062, 0.056, 0.022, 10, CHROME);
        kit.cylinder(0, 0.022, 0, 0.046, 0.034, 0.014, 10, LAMP);
      });
      kit.box(side * 0.27, 0.235, 0.645, 0.05, 0.1, 0.024, REAR, { bevel: 0.01 });
    }
    // Znak na přídi
    kit.tilt(0, 0.305, -0.655, 'x', -Math.PI / 2, () => {
      kit.cylinder(0, 0, 0, 0.07, 0.07, 0.012, 10, CHROME);
      kit.cylinder(0, 0.012, 0, 0.055, 0.055, 0.004, 12, WHITE);
    });
    for (const z of [-0.655, 0.655])
      kit.box(0, 0.12, z, 0.62, 0.055, 0.03, WHITE, { bevel: 0.012 });
    // Rezervní kolo na zádi
    kit.tilt(0, 0.3, 0.652, 'x', Math.PI / 2, () => {
      kit.cylinder(0, 0, 0, 0.098, 0.098, 0.03, 10, RUBBER);
      kit.cylinder(0, 0.03, 0, 0.06, 0.056, 0.004, 10, WHITE);
    });
    mirrors(kit, 0.345, 0.45, -0.54);
    steering(kit, -0.15, 0.505, -0.435);
  },
};

/** Nízký klín s motorem vzadu: kabina vpředu, vysoké zadní blatníky a křídlo. */
const sport: CarSpec = {
  kind: 'sport',
  stations: [
    [-0.66, 0.2, 0.1, 0.142, 0.148],
    [-0.64, 0.275, 0.09, 0.172, 0.172],
    [-0.59, 0.342, 0.084, 0.226, 0.205],
    [-0.5, 0.38, 0.08, 0.292, 0.244],
    [-0.42, 0.388, 0.078, 0.318, 0.27],
    [-0.27, 0.366, 0.076, 0.3, 0.302],
    [-0.1, 0.345, 0.075, 0.284, 0.312],
    [0.08, 0.35, 0.075, 0.29, 0.312],
    [0.24, 0.384, 0.076, 0.336, 0.33],
    [0.4, 0.398, 0.078, 0.366, 0.352],
    [0.54, 0.388, 0.09, 0.366, 0.36],
    [0.62, 0.362, 0.12, 0.35, 0.352],
    [0.65, 0.335, 0.14, 0.326, 0.332],
    [0.66, 0.31, 0.15, 0.306, 0.31],
  ],
  arch: { y: 0.13, radius: 0.165 },
  cabin: { from: -0.24, to: 0.45, half: 0.255, floor: 0.18 },
  windshield: {
    base: { y: 0.29, z: -0.375, half: 0.285 },
    top: { y: 0.45, z: -0.205, half: 0.225 },
    bend: 0.045,
    frame: DARK,
  },
  backrests: { z: [0, 0.17, 0.32], y: 0.19, color: '#c8463c' },
  wheel: {
    half: 0.056,
    rim: { radius: 0.82, lip: '#c9d1d8', dish: '#15191e', brake: '#d9453c' },
    spokes: { count: 7, twin: 0, near: 0.008, far: 0.017, color: '#c9d1d8' },
    hub: { radius: 0.026, color: '#c9d1d8' },
  },
  panels: (kit) => {
    // Křídlo má náběžnou hranu nízko a odtokovou vysoko, jako opravdové.
    prism(
      kit,
      'x',
      [
        [0.515, 0.482],
        [0.53, 0.497],
        [0.59, 0.51],
        [0.658, 0.528],
        [0.655, 0.514],
        [0.58, 0.49],
      ],
      [-0.352, 0.352],
      WHITE,
    );
  },
  fittings: (kit, car) => {
    for (const side of [-1, 1]) {
      prism(
        kit,
        'x',
        [
          [0.5, 0.455],
          [0.665, 0.47],
          [0.67, 0.552],
          [0.53, 0.522],
        ],
        [side * 0.352, side * 0.366],
        DARK,
      );
      prism(
        kit,
        'x',
        [
          [0.535, 0.34],
          [0.6, 0.34],
          [0.62, 0.505],
          [0.57, 0.495],
        ],
        [side * 0.165, side * 0.183],
        DARK,
      );
    }
    // Světla jako šikmý sek přes blatník
    topShape(
      kit,
      car,
      [
        [-0.618, 0.185, 0.258],
        [-0.565, 0.238, 0.296],
        [-0.46, 0.302, 0.324],
      ],
      DARK,
      { lift: 0.008, steps: 2 },
    );
    topShape(
      kit,
      car,
      [
        [-0.609, 0.21, 0.25],
        [-0.565, 0.254, 0.287],
        [-0.485, 0.295, 0.31],
      ],
      LAMP,
      { lift: 0.013, steps: 2 },
    );
    // Výdechy na kapotě a žebra nad motorem
    topShape(
      kit,
      car,
      [
        [-0.52, 0.075, 0.14],
        [-0.43, 0.055, 0.175],
      ],
      DARK,
    );
    for (const z of [0.49, 0.54, 0.59]) kit.box(0, 0.35, z, 0.27, 0.022, 0.03, DARK, { bevel: 0 });
    sideShape(
      kit,
      car,
      [
        [-0.06, 0.2, 0.212],
        [0.06, 0.162, 0.226],
        [0.16, 0.13, 0.256],
        [0.246, 0.112, 0.286],
      ],
      DARK,
      { steps: 2, lift: 0.002 },
    );
    // Sání v rozích nárazníku
    sideShape(
      kit,
      car,
      [
        [-0.64, 0.107, 0.134],
        [-0.6, 0.1, 0.178],
      ],
      DARK,
    );
    panels(kit, car, [-0.2], [0.13, 0.27]);
    mirrors(kit, 0.338, 0.3, -0.3, DARK, 0);
    // Sání v přídi, přítlačná lišta a difuzor
    prism(
      kit,
      'y',
      [
        [-0.3, -0.6],
        [-0.2, -0.672],
        [0.2, -0.672],
        [0.3, -0.6],
        [0.3, -0.5],
        [-0.3, -0.5],
      ],
      [0.066, 0.08],
      DARK,
    );
    kit.box(0, 0.1, -0.655, 0.3, 0.032, 0.02, DARK, { bevel: 0.006 });
    // Jediná široká koncovka; dvě kulaté vypadaly zezadu jako oči.
    kit.box(0, 0.168, 0.652, 0.25, 0.066, 0.02, DARK, { bevel: 0.01 });
    kit.box(0, 0.178, 0.662, 0.15, 0.042, 0.03, STEEL, { bevel: 0.01 });
    kit.box(0, 0.186, 0.675, 0.125, 0.025, 0.008, '#14181d', { bevel: 0 });
    kit.box(0, 0.262, 0.652, 0.58, 0.04, 0.024, DARK, { bevel: 0.008 });
    kit.box(0, 0.275, 0.662, 0.54, 0.013, 0.012, REAR, { bevel: 0 });
    kit.box(0, 0.085, 0.63, 0.46, 0.075, 0.06, DARK, { bevel: 0 });
    for (const x of [-0.18, -0.06, 0.06, 0.18])
      prism(
        kit,
        'x',
        [
          [0.6, 0.07],
          [0.672, 0.078],
          [0.672, 0.15],
          [0.6, 0.12],
        ],
        [x - 0.005, x + 0.005],
        '#59636e',
      );
    steering(kit, -0.14, 0.335, -0.205);
  },
};

/** Dlouhá hranatá kapota, široký pruh a boční výfuky. */
const muscle: CarSpec = {
  kind: 'muscle',
  stations: [
    [-0.66, 0.335, 0.135, 0.292, 0.3],
    [-0.645, 0.358, 0.108, 0.32, 0.33],
    [-0.58, 0.372, 0.096, 0.334, 0.348],
    [-0.44, 0.38, 0.09, 0.34, 0.358],
    [-0.2, 0.362, 0.088, 0.338, 0.364],
    [0, 0.352, 0.086, 0.332, 0.356],
    [0.18, 0.36, 0.086, 0.342, 0.352],
    [0.29, 0.39, 0.088, 0.37, 0.366],
    [0.42, 0.398, 0.09, 0.38, 0.374],
    [0.54, 0.39, 0.1, 0.374, 0.372],
    [0.63, 0.366, 0.12, 0.358, 0.366],
    [0.66, 0.34, 0.15, 0.332, 0.342],
  ],
  arch: { y: 0.13, radius: 0.168 },
  shoulder: [0.992, 0.96, 0.89],
  cabin: { from: -0.045, to: 0.572, half: 0.262, floor: 0.21 },
  windshield: {
    base: { y: 0.353, z: -0.155, half: 0.285 },
    top: { y: 0.51, z: -0.06, half: 0.245 },
    bend: 0.03,
  },
  backrests: { z: [0.16, 0.32, 0.465], y: 0.225, color: LEATHER },
  wheel: {
    half: 0.056,
    rim: { radius: 0.72, lip: CHROME, dish: '#20262d' },
    spokes: { count: 5, twin: 0, near: 0.013, far: 0.02, color: CHROME },
    hub: { radius: 0.03, color: CHROME },
  },
  fittings: (kit, car) => {
    // Bílý pás s tmavým lemem je vidět na každém laku.
    for (const [from, to] of [
      [-0.64, -0.12],
      [0.572, 0.63],
    ] as const) {
      const band = (near: number, far: number, color: string) =>
        topShape(
          kit,
          car,
          [
            [from, near, far],
            [to, near, far],
          ],
          color,
          { lift: 0.004 },
        );
      band(0, 0.118, WHITE);
      band(0.127, 0.143, DARK);
    }
    // Sání nad kapotou
    prism(
      kit,
      'x',
      [
        [-0.475, 0.35],
        [-0.485, 0.398],
        [-0.45, 0.408],
        [-0.25, 0.376],
        [-0.23, 0.35],
      ],
      [-0.082, 0.082],
      DARK,
    );
    kit.box(0, 0.362, -0.484, 0.13, 0.03, 0.012, CHROME, { bevel: 0 });
    kit.box(0, 0.367, -0.489, 0.115, 0.02, 0.01, '#0f1216', { bevel: 0 });
    // Maska přes celou příď se čtyřmi světly
    kit.box(0, 0.206, -0.652, 0.64, 0.09, 0.03, CHROME, { bevel: 0.01 });
    kit.box(0, 0.214, -0.662, 0.61, 0.074, 0.02, '#14181d', { bevel: 0 });
    for (const y of [0.232, 0.25, 0.268])
      kit.box(0, y, -0.672, 0.3, 0.005, 0.004, CHROME, { bevel: 0 });
    for (const side of [-1, 1]) {
      for (const x of [0.2, 0.268])
        turned(
          kit,
          [side * x, 0.251, -0.664],
          'front',
          [
            [0, 0.032, CHROME],
            [0.012, 0.026, CHROME],
            [0.016, 0, LAMP],
          ],
          10,
        );
      kit.box(side * 0.2, 0.276, 0.655, 0.25, 0.054, 0.024, DARK, { bevel: 0 });
      for (const x of [0.115, 0.2, 0.285])
        kit.box(side * x, 0.286, 0.667, 0.07, 0.034, 0.008, REAR, { bevel: 0 });
      // Výfuk podél prahu
      tube(
        kit,
        [
          [side * 0.33, 0.115, -0.26],
          [side * 0.372, 0.105, -0.22],
          [side * 0.372, 0.1, 0.17],
          [side * 0.377, 0.1, 0.21],
        ],
        0.02,
        CHROME,
        6,
      );
    }
    kit.box(0, 0.145, -0.655, 0.7, 0.042, 0.034, CHROME, { bevel: 0.012 });
    kit.box(0, 0.145, 0.655, 0.7, 0.045, 0.034, CHROME, { bevel: 0.012 });
    kit.box(0, 0.086, -0.625, 0.6, 0.03, 0.07, DARK, { bevel: 0.008 });
    // Malý spoiler
    prism(
      kit,
      'x',
      [
        [0.605, 0.355],
        [0.655, 0.405],
        [0.668, 0.405],
        [0.665, 0.35],
      ],
      [-0.3, 0.3],
      DARK,
    );
    panels(kit, car, [-0.06, 0.2], [0.14, 0.31]);
    doors(kit, car, [0.12], 0.3);
    mirrors(kit, 0.336, 0.336, -0.13);
    steering(kit, -0.14, 0.375, -0.05);
  },
};

/** Bod oblouku; `skirt` zkrátí zahnutý okraj tam, kde blatník přechází do stupačky. */
type ArcPoint = readonly [z: number, y: number, skirt?: number];

/** Blatník: průřez [x, zdvih] tažený obloukem nad kolem, po obou stranách vozu. */
function fender(
  kit: Kit,
  path: readonly ArcPoint[],
  across: readonly Point[],
  color: string,
  { hasEnds = false } = {},
): void {
  const normals = path.map((p, i): Point => {
    const [a, b] = [path[i - 1] ?? p, path[i + 1] ?? p];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / size, (b[0] - a[0]) / size];
  });
  for (const side of [-1, 1]) {
    const at = (i: number, [x, lift]: Point): Vec => {
      const [z, y, skirt = 1] = path[i] ?? [0, 0];
      const [forward, up] = normals[i] ?? [0, 1];
      const rise = lift < 0 ? lift * skirt : lift;
      return [side * x, y + up * rise, z + forward * rise];
    };
    for (let i = 0; i < path.length - 1; i++) {
      const n = normals[i] ?? [0, 1];
      for (const [k, a] of across.entries()) {
        const b = across[k + 1];
        if (!b) continue;
        const [flat, rise] = [b[0] - a[0], b[1] - a[1]];
        const out: Vec = [-rise * side, flat * n[1], flat * n[0]];
        facet(kit, [at(i, a), at(i, b), at(i + 1, b), at(i + 1, a)], out, color);
      }
    }
    if (!hasEnds) continue;
    const last = path.length - 1;
    for (const [i, way] of [
      [0, -1],
      [last, 1],
    ] as const) {
      const n = normals[i] ?? [0, 1];
      const [first, ...rest] = across;
      for (const [k, b] of rest.entries()) {
        const c = rest[k + 1];
        if (!first || !c) continue;
        const [p, q, r] = [at(i, first), at(i, b), at(i, c)];
        // Čelo míří ven ve směru oblouku.
        const isFront = dot(cross(minus(q, p), minus(r, p)), [0, -n[0] * way, n[1] * way]) > 0;
        if (isFront) kit.triangle(p, q, r, color);
        else kit.triangle(p, r, q, color);
      }
    }
  }
}

/** Tmavý lem nad kolem; leží na boku karoserie. */
function archTrim(
  kit: Kit,
  car: Car,
  centers: readonly number[],
  y: number,
  [inner, outer]: Point,
  color = DARK,
): void {
  const steps = 7;
  for (const center of centers) {
    const at = (i: number, radius: number): Vec => {
      const angle = (i / steps) * Math.PI;
      const z = center - Math.cos(angle) * radius;
      const height = Math.max(y - 0.02, y + Math.sin(angle) * radius);
      return onSide(car.at(z), height);
    };
    for (let i = 0; i < steps; i++) {
      const quad = [at(i, inner), at(i, outer), at(i + 1, outer), at(i + 1, inner)] as const;
      for (const side of [-1, 1]) {
        const flip = ([x, py, z]: Vec): Vec => [side * x, py, z];
        const [a, b, c, d] = quad;
        facet(kit, [flip(a), flip(b), flip(c), flip(d)], [side, 0, 0], color);
      }
    }
  }
}

/** Kulatý světlomet v chromovém kroužku; tmavá spára ho oddělí i od světlého laku. */
function roundLamp(kit: Kit, at: Vec, radius: number, segments = 12): void {
  turned(
    kit,
    at,
    'front',
    [
      [0, radius, STEEL],
      [0.024, radius * 0.92, STEEL],
      [0.022, radius * 0.76, DARK],
      [0.034, 0, LAMP],
    ],
    segments,
  );
}

/** Vysoký hranatý teréňák: rám nad kabinou, blatníky do stran, rezerva na zádi. */
const CAGE = '#d3dae0';
const offroad: CarSpec = {
  kind: 'offroad',
  stations: [
    [-0.61, 0.285, 0.18, 0.382, 0.395],
    [-0.595, 0.305, 0.172, 0.4, 0.418],
    [-0.5, 0.318, 0.17, 0.41, 0.43],
    [-0.28, 0.326, 0.165, 0.414, 0.435],
    [-0.1, 0.33, 0.165, 0.416, 0.428],
    [0.5, 0.33, 0.17, 0.416, 0.428],
    [0.575, 0.325, 0.185, 0.41, 0.42],
    [0.59, 0.31, 0.2, 0.395, 0.405],
  ],
  arch: { y: 0.135, radius: 0.166, steps: 5 },
  shoulder: [0.998, 0.985, 0.94],
  cabin: { from: -0.235, to: 0.55, half: 0.272, floor: 0.29, rim: 0.83 },
  windshield: {
    base: { y: 0.43, z: -0.31, half: 0.285 },
    top: { y: 0.628, z: -0.29, half: 0.275 },
    bend: 0,
    frame: DARK,
  },
  backrests: { z: [-0.03, 0.155, 0.325], y: 0.32, color: '#4a5560' },
  wheel: {
    half: 0.062,
    isKnobby: true,
    rim: { radius: 0.62, lip: '#c9d1d8', dish: '#3a434d' },
    spokes: { count: 6, twin: 0, near: 0.016, far: 0.014, color: '#c9d1d8' },
    hub: { radius: 0.03, color: '#d9453c' },
  },
  panels: (kit) => {
    for (const z of [-0.42, 0.42]) fender(kit, flarePath(z), FLARE, WHITE, { hasEnds: true });
    // Vyvýšený střed kapoty
    prism(
      kit,
      'x',
      [
        [-0.585, 0.41],
        [-0.56, 0.44],
        [-0.35, 0.45],
        [-0.33, 0.42],
      ],
      [-0.17, 0.17],
      WHITE,
    );
  },
  fittings: (kit, car) => {
    for (const z of [-0.42, 0.42])
      fender(
        kit,
        flarePath(z),
        [
          [0.395, -0.044],
          [0.3, -0.044],
        ],
        RUBBER,
      );
    // Ochranný rám vede podél boků a mezi řadami, nad hlavami posádky
    for (const side of [-1, 1]) {
      const x = side * 0.285;
      tube(
        kit,
        [
          [x, 0.42, -0.302],
          [x, 0.72, -0.286],
          [x * 0.96, 0.775, -0.256],
          [x * 0.96, 0.785, 0.44],
          [x, 0.74, 0.505],
          [x, 0.41, 0.56],
        ],
        0.0155,
        CAGE,
      );
      tube(
        kit,
        [
          [side * 0.352, 0.2, -0.24],
          [side * 0.385, 0.16, -0.21],
          [side * 0.385, 0.16, 0.21],
          [side * 0.352, 0.2, 0.24],
        ],
        0.017,
        DARK,
      );
      // Světla a koncovky
      roundLamp(kit, [side * 0.225, 0.315, -0.602], 0.044, 10);
      kit.box(side * 0.285, 0.29, 0.59, 0.045, 0.085, 0.024, REAR, { bevel: 0 });
      kit.box(side * 0.24, 0.432, -0.44, 0.05, 0.006, 0.12, DARK, { bevel: 0 });
    }
    for (const z of [-0.256, 0.147, 0.44])
      kit.box(0, 0.77, z, 0.55, 0.024, 0.024, CAGE, { bevel: 0 });
    // Mezera v řadě světel patří hlavě řidiče a jeho partnera.
    for (const x of [-0.24, -0.05, 0.05, 0.24])
      turned(
        kit,
        [x, 0.815, -0.24],
        'front',
        [
          [0, 0.02, DARK],
          [0.028, 0.034, DARK],
          [0.036, 0, LAMP],
        ],
        8,
      );
    // Maska se svislými otvory, nárazník s navijákem a rám před maskou
    kit.box(0, 0.255, -0.603, 0.3, 0.12, 0.02, DARK, { bevel: 0 });
    for (const x of [-0.11, -0.066, -0.022, 0.022, 0.066, 0.11])
      kit.box(x, 0.265, -0.614, 0.016, 0.1, 0.01, CAGE, { bevel: 0 });
    kit.box(0, 0.125, -0.625, 0.74, 0.066, 0.07, DARK, { bevel: 0.014 });
    kit.box(0, 0.185, -0.632, 0.2, 0.012, 0.05, '#8d969e', { bevel: 0 });
    kit.box(0, 0.145, -0.664, 0.05, 0.03, 0.012, '#e0662a', { bevel: 0 });
    tube(
      kit,
      [
        [-0.17, 0.17, -0.655],
        [-0.15, 0.34, -0.65],
        [-0.12, 0.37, -0.648],
        [0.12, 0.37, -0.648],
        [0.15, 0.34, -0.65],
        [0.17, 0.17, -0.655],
      ],
      0.014,
      CAGE,
    );
    kit.box(0, 0.14, 0.6, 0.7, 0.06, 0.05, DARK, { bevel: 0 });
    // Rezerva
    turned(
      kit,
      [0, 0.385, 0.585],
      'rear',
      [
        [0, 0.13, RUBBER],
        [0.05, 0.13, RUBBER],
        [0.062, 0.114, RUBBER],
        [0.06, 0.078, RUBBER],
        [0.066, 0, '#c9d1d8'],
      ],
      12,
    );
    kit.box(0, 0.37, 0.65, 0.05, 0.03, 0.012, '#d9453c', { bevel: 0 });
    panels(kit, car, [-0.23, 0.03], [0.2, 0.39]);
    doors(kit, car, [-0.03, 0.17], 0.375);
    mirrors(kit, 0.36, 0.42, -0.29, DARK, 0);
    steering(kit, -0.15, 0.47, -0.24);
  },
};

/** Lomený blatník teréňáku kolem kola se středem v `z`. */
function flarePath(z: number): Point[] {
  return [
    [z - 0.2, 0.2],
    [z - 0.165, 0.285],
    [z - 0.115, 0.338],
    [z + 0.115, 0.338],
    [z + 0.165, 0.285],
    [z + 0.2, 0.2],
  ];
}
const FLARE: readonly Point[] = [
  [0.3, 0],
  [0.375, 0],
  [0.397, -0.01],
  [0.397, -0.046],
];

/** Vystouplý lem kolem podběhu pickupu. */
function lipPath(z: number): Point[] {
  const steps = 6;
  return Array.from({ length: steps + 1 }, (_, i): Point => {
    const angle = Math.PI * (0.04 + (0.92 * i) / steps);
    return [z - Math.cos(angle) * 0.19, 0.133 + Math.sin(angle) * 0.19];
  });
}
const LIP: readonly Point[] = [
  [0.33, 0.012],
  [0.397, -0.001],
  [0.396, -0.022],
];

/** Pickup: vysoká příď, kabina se dvěma řadami a za ní korba s lavicemi. */
const pickup: CarSpec = {
  kind: 'pickup',
  stations: [
    [-0.66, 0.335, 0.18, 0.4, 0.41],
    [-0.645, 0.356, 0.155, 0.426, 0.44],
    [-0.57, 0.372, 0.14, 0.438, 0.456],
    [-0.42, 0.386, 0.13, 0.44, 0.462],
    [-0.28, 0.374, 0.128, 0.436, 0.458],
    [0.1, 0.37, 0.128, 0.435, 0.444],
    [0.128, 0.37, 0.128, 0.435, 0.444],
    [0.142, 0.366, 0.128, 0.386, 0.392],
    [0.22, 0.368, 0.128, 0.386, 0.392],
    [0.42, 0.386, 0.13, 0.386, 0.392],
    [0.6, 0.368, 0.145, 0.386, 0.392],
    [0.645, 0.358, 0.16, 0.384, 0.39],
    [0.655, 0.35, 0.17, 0.376, 0.38],
  ],
  arch: { y: 0.133, radius: 0.168, steps: 6 },
  shoulder: [0.995, 0.975, 0.92],
  cabin: { from: -0.27, to: 0.61, half: 0.275, floor: 0.29, rim: 0.78 },
  windshield: {
    base: { y: 0.455, z: -0.37, half: 0.3 },
    top: { y: 0.64, z: -0.285, half: 0.264 },
    bend: 0.025,
    frame: DARK,
  },
  backrests: { z: [-0.075, 0.095, 0.34], y: 0.32, color: LEATHER },
  wheel: {
    half: 0.058,
    rim: { radius: 0.7, lip: CHROME, dish: '#2b323b' },
    spokes: { count: 8, twin: 0, near: 0.012, far: 0.016, color: CHROME },
    hub: { radius: 0.032, color: CHROME },
  },
  panels: (kit) => {
    for (const z of [-0.42, 0.42]) fender(kit, lipPath(z), LIP, WHITE);
    // Zadní stěna kabiny
    kit.box(0, 0.29, 0.135, 0.6, 0.2, 0.026, WHITE, { bevel: 0.008 });
  },
  fittings: (kit, car) => {
    for (const z of [-0.42, 0.42])
      fender(
        kit,
        lipPath(z),
        [
          [0.394, -0.018],
          [0.33, -0.018],
        ],
        RUBBER,
      );
    // Oblouk za kabinou se vzpěrami do korby
    tube(
      kit,
      [
        [-0.312, 0.39, 0.165],
        [-0.3, 0.7, 0.15],
        [-0.262, 0.745, 0.148],
        [0.262, 0.745, 0.148],
        [0.3, 0.7, 0.15],
        [0.312, 0.39, 0.165],
      ],
      0.019,
      CAGE,
      6,
    );
    for (const side of [-1, 1]) {
      tube(
        kit,
        [
          [side * 0.3, 0.69, 0.155],
          [side * 0.318, 0.4, 0.34],
        ],
        0.014,
        CAGE,
      );
      // Lem korby
      kit.box(side * 0.322, 0.386, 0.39, 0.075, 0.02, 0.46, DARK, { bevel: 0 });
      kit.box(side * 0.29, 0.29, -0.65, 0.105, 0.085, 0.03, DARK, { bevel: 0 });
      kit.box(side * 0.29, 0.336, -0.664, 0.085, 0.026, 0.012, LAMP, { bevel: 0 });
      kit.box(side * 0.29, 0.302, -0.664, 0.085, 0.022, 0.012, LAMP, { bevel: 0 });
      kit.box(side * 0.325, 0.245, 0.652, 0.045, 0.12, 0.024, REAR, { bevel: 0.008 });
      kit.box(side * 0.365, 0.12, -0.02, 0.06, 0.022, 0.4, DARK, { bevel: 0 });
    }
    kit.box(0, 0.392, 0.632, 0.72, 0.016, 0.05, DARK, { bevel: 0 });
    kit.box(0, 0.3, 0.655, 0.36, 0.04, 0.01, DARK, { bevel: 0 });
    // Vysoká maska v chromovém rámu
    kit.box(0, 0.23, -0.652, 0.46, 0.165, 0.024, CHROME, { bevel: 0.012 });
    kit.box(0, 0.246, -0.662, 0.42, 0.132, 0.014, '#14181d', { bevel: 0 });
    kit.box(0, 0.3, -0.67, 0.42, 0.024, 0.012, CHROME, { bevel: 0 });
    for (const x of [-0.105, 0.105])
      kit.box(x, 0.25, -0.668, 0.012, 0.125, 0.008, CHROME, { bevel: 0 });
    kit.box(0, 0.118, -0.652, 0.75, 0.072, 0.045, CHROME, { bevel: 0.016 });
    kit.box(0, 0.118, 0.652, 0.75, 0.066, 0.045, CHROME, { bevel: 0.016 });
    kit.box(0, 0.732, 0.17, 0.12, 0.022, 0.012, REAR, { bevel: 0 });
    topShape(
      kit,
      car,
      [
        [-0.56, 0.1, 0.13],
        [-0.4, 0.1, 0.13],
      ],
      DARK,
    );
    panels(kit, car, [-0.25, -0.05, 0.135], [0.15, 0.38]);
    doors(kit, car, [-0.12, 0.03], 0.4);
    mirrors(kit, 0.37, 0.438, -0.33, STEEL, 0);
    steering(kit, -0.15, 0.47, -0.285);
  },
};

/** Malé oblé auto: tupý čumák, velká kulatá světla v blatnících a bílé doplňky. */
const mini: CarSpec = {
  kind: 'mini',
  stations: [
    [-0.64, 0.262, 0.15, 0.318, 0.335],
    [-0.624, 0.314, 0.12, 0.362, 0.386],
    [-0.57, 0.35, 0.1, 0.39, 0.42],
    [-0.46, 0.37, 0.092, 0.402, 0.438],
    [-0.28, 0.372, 0.09, 0.408, 0.444],
    [0, 0.366, 0.088, 0.408, 0.436],
    [0.3, 0.37, 0.09, 0.408, 0.432],
    [0.47, 0.37, 0.094, 0.404, 0.43],
    [0.57, 0.35, 0.105, 0.388, 0.414],
    [0.624, 0.316, 0.125, 0.352, 0.374],
    [0.64, 0.268, 0.155, 0.31, 0.322],
  ],
  arch: { y: 0.126, radius: 0.164 },
  shoulder: [0.97, 0.89, 0.79],
  cabin: { from: -0.24, to: 0.53, half: 0.272, floor: 0.29, rim: 0.74 },
  windshield: {
    base: { y: 0.436, z: -0.345, half: 0.28 },
    top: { y: 0.606, z: -0.265, half: 0.253 },
    bend: 0.03,
    frame: WHITE,
  },
  backrests: { z: [-0.04, 0.145, 0.315], y: 0.325, color: '#c8463c' },
  wheel: {
    half: 0.05,
    rim: { radius: 0.74, lip: WHITE, dish: '#2b323b' },
    spokes: { count: 8, twin: 0, near: 0.012, far: 0.015, color: WHITE },
    hub: { radius: 0.03, color: STEEL },
  },
  panels: (kit) => {
    // Světla vystupují z blatníků jako oči.
    for (const side of [-1, 1])
      turned(
        kit,
        [side * 0.24, 0.335, -0.4],
        'front',
        [
          [0, 0.07, WHITE],
          [0.235, 0.088, WHITE],
        ],
        12,
      );
  },
  fittings: (kit, car) => {
    archTrim(kit, car, [-0.455, 0.455], 0.126, [0.163, 0.18]);
    // Tmavý lem drží bílé pruhy i na bílém laku.
    for (const rows of [
      [-0.639, -0.624, -0.6, -0.26],
      [0.53, 0.57, 0.624, 0.639],
    ]) {
      const band = (near: number, far: number, color: string, lift: number) =>
        topShape(
          kit,
          car,
          rows.map((z): Row => [z, near, far]),
          color,
          { lift },
        );
      band(0.036, 0.132, DARK, 0.004);
      band(0.048, 0.12, WHITE, 0.008);
    }
    const belt = (low: number, high: number, color: string) =>
      sideShape(
        kit,
        car,
        [
          [-0.575, low, high],
          [0.57, low, high],
        ],
        color,
        { lift: 0.002 },
      );
    belt(0.345, 0.366, WHITE);
    belt(0.333, 0.342, DARK);
    for (const side of [-1, 1]) {
      roundLamp(kit, [side * 0.24, 0.335, -0.622], 0.083);
      kit.box(side * 0.235, 0.215, 0.636, 0.075, 0.11, 0.03, STEEL, { bevel: 0.012 });
      kit.box(side * 0.235, 0.228, 0.652, 0.048, 0.084, 0.008, REAR, { bevel: 0 });
    }
    // Usměvavá maska
    prism(
      kit,
      'y',
      [
        [-0.165, -0.63],
        [-0.13, -0.662],
        [0.13, -0.662],
        [0.165, -0.63],
      ],
      [0.212, 0.302],
      STEEL,
    );
    kit.box(0, 0.224, -0.661, 0.25, 0.066, 0.012, '#14181d', { bevel: 0 });
    for (const y of [0.24, 0.262]) kit.box(0, y, -0.668, 0.245, 0.007, 0.006, STEEL, { bevel: 0 });
    for (const z of [-0.642, 0.642])
      kit.box(0, 0.122, z, 0.62, 0.042, 0.05, STEEL, { bevel: 0.014 });
    kit.box(0, 0.175, 0.645, 0.17, 0.045, 0.012, WHITE, { bevel: 0 });
    panels(kit, car, [-0.24, 0.05], [0.13, 0.335]);
    doors(kit, car, [-0.02], 0.315);
    mirrors(kit, 0.348, 0.41, -0.31, WHITE);
    steering(kit, -0.15, 0.465, -0.245);
  },
};

const CREAM = '#efe4cd';

/** Dlouhý luxusní kabriolet: svislá maska, chrom po celém boku, složená střecha. */
const limo: CarSpec = {
  kind: 'limo',
  stations: [
    [-0.66, 0.285, 0.125, 0.272, 0.31],
    [-0.645, 0.318, 0.108, 0.298, 0.338],
    [-0.58, 0.35, 0.096, 0.318, 0.356],
    [-0.45, 0.368, 0.09, 0.326, 0.366],
    [-0.25, 0.366, 0.086, 0.322, 0.37],
    [0, 0.36, 0.084, 0.312, 0.35],
    [0.2, 0.362, 0.084, 0.314, 0.342],
    [0.4, 0.372, 0.088, 0.33, 0.348],
    [0.52, 0.362, 0.096, 0.32, 0.342],
    [0.61, 0.33, 0.115, 0.288, 0.308],
    [0.65, 0.29, 0.14, 0.258, 0.274],
    [0.66, 0.262, 0.155, 0.242, 0.254],
  ],
  arch: { y: 0.13, radius: 0.164 },
  shoulder: [0.985, 0.94, 0.86],
  cabin: { from: -0.16, to: 0.45, half: 0.262, floor: 0.22 },
  windshield: {
    base: { y: 0.362, z: -0.255, half: 0.28 },
    top: { y: 0.52, z: -0.16, half: 0.235 },
    bend: 0.03,
  },
  backrests: { z: [0.06, 0.215, 0.36], y: 0.225, color: CREAM },
  wheel: {
    half: 0.05,
    wall: '#f1efe8',
    rim: { radius: 0.66, lip: CHROME, dish: '#39434d' },
    spokes: { count: 10, twin: 0, near: 0.007, far: 0.011, color: CHROME },
    hub: { radius: 0.03, color: CHROME },
  },
  fittings: (kit, car) => {
    // Chromová lišta po celém boku, druhá u prahu a hřbet kapoty
    sideShape(
      kit,
      car,
      [
        [-0.64, 0.236, 0.249],
        [-0.2, 0.236, 0.249],
        [0.3, 0.228, 0.241],
        [0.61, 0.212, 0.223],
      ],
      STEEL,
    );
    sideBand(kit, car, [-0.27, 0.27], [0.125, 0.138], STEEL);
    topShape(
      kit,
      car,
      [
        [-0.64, 0, 0.014],
        [-0.2, 0, 0.014],
      ],
      CHROME,
    );
    // Maska se svislými žebry
    prism(
      kit,
      'x',
      [
        [-0.63, 0.135],
        [-0.668, 0.14],
        [-0.668, 0.355],
        [-0.652, 0.38],
        [-0.63, 0.38],
      ],
      [-0.128, 0.128],
      STEEL,
    );
    kit.box(0, 0.152, -0.668, 0.216, 0.19, 0.006, '#20262d', { bevel: 0 });
    for (let i = -3; i <= 3; i++)
      kit.box(i * 0.0305, 0.152, -0.672, 0.013, 0.19, 0.007, CHROME, { bevel: 0 });
    prism(
      kit,
      'x',
      [
        [-0.665, 0.38],
        [-0.645, 0.412],
        [-0.615, 0.38],
      ],
      [-0.007, 0.007],
      CHROME,
    );
    for (const side of [-1, 1]) {
      // Tenká světla
      kit.at(side * 0.232, 0.25, -0.65, side * -0.08, () => {
        kit.box(0, 0, 0, 0.17, 0.04, 0.03, STEEL, { bevel: 0 });
        kit.box(0, 0.006, -0.014, 0.158, 0.028, 0.006, DARK, { bevel: 0 });
        kit.box(0, 0.013, -0.018, 0.15, 0.013, 0.006, LAMP, { bevel: 0 });
      });
      kit.box(side * 0.215, 0.12, -0.65, 0.17, 0.022, 0.03, STEEL, { bevel: 0 });
      kit.box(side * 0.232, 0.165, 0.648, 0.03, 0.085, 0.03, STEEL, { bevel: 0 });
      kit.box(side * 0.232, 0.173, 0.663, 0.018, 0.068, 0.006, REAR, { bevel: 0 });
    }
    kit.box(0, 0.118, 0.652, 0.6, 0.024, 0.03, STEEL, { bevel: 0 });
    kit.box(0, 0.24, 0.668, 0.2, 0.01, 0.006, STEEL, { bevel: 0 });
    // Složená plátěná střecha za poslední řadou
    prism(
      kit,
      'x',
      [
        [0.458, 0.335],
        [0.462, 0.392],
        [0.485, 0.408],
        [0.545, 0.394],
        [0.57, 0.365],
        [0.575, 0.315],
      ],
      [-0.27, 0.27],
      CREAM,
    );
    for (const z of [0.497, 0.532])
      kit.box(0, 0.391, z, 0.5, 0.014, 0.008, '#c3b08c', { bevel: 0 });
    panels(kit, car, [-0.16, 0.045, 0.24], [0.14, 0.3]);
    doors(kit, car, [-0.02, 0.11], 0.29);
    mirrors(kit, 0.348, 0.318, -0.22, STEEL, 0);
    steering(kit, -0.14, 0.375, -0.155);
  },
};

/** Oblouk předního blatníku veterána, od nárazníku až ke stupačce. */
const FRONT_WING: readonly ArcPoint[] = [
  [-0.628, 0.165],
  [-0.61, 0.25],
  [-0.555, 0.318],
  [-0.48, 0.346],
  [-0.4, 0.338],
  [-0.33, 0.29],
  [-0.275, 0.21, 0.8],
  [-0.225, 0.158, 0.55],
  [-0.175, 0.138, 0.25],
  [-0.12, 0.134, 0],
];
const REAR_WING: readonly ArcPoint[] = [
  [0.11, 0.134, 0],
  [0.165, 0.138, 0.25],
  [0.215, 0.158, 0.55],
  [0.262, 0.212, 0.8],
  [0.32, 0.298],
  [0.39, 0.342],
  [0.47, 0.346],
  [0.55, 0.312],
  [0.608, 0.24],
  [0.63, 0.165],
];
/** Průřez blatníku: od karoserie přes hřbet k zahnutému okraji. */
const WING: readonly Point[] = [
  [0.19, -0.012],
  [0.25, 0.006],
  [0.33, 0.006],
  [0.378, -0.014],
  [0.394, -0.05],
];

/** Předválečný tourer: úzká karoserie, blatníky a stupačky vedle ní, svislý chladič. */
const classic: CarSpec = {
  kind: 'classic',
  stations: [
    [-0.585, 0.112, 0.15, 0.362, 0.392],
    [-0.565, 0.118, 0.14, 0.368, 0.4],
    [-0.3, 0.182, 0.13, 0.385, 0.42],
    [-0.21, 0.225, 0.126, 0.392, 0.426],
    [-0.12, 0.284, 0.124, 0.398, 0.422],
    [0.02, 0.305, 0.122, 0.4, 0.41],
    [0.2, 0.296, 0.122, 0.4, 0.408],
    [0.36, 0.268, 0.13, 0.4, 0.408],
    [0.5, 0.25, 0.15, 0.394, 0.404],
    [0.58, 0.222, 0.175, 0.366, 0.38],
    [0.625, 0.175, 0.205, 0.32, 0.332],
    [0.64, 0.13, 0.235, 0.285, 0.292],
  ],
  arch: { y: 0.13, radius: 0 },
  shoulder: [0.99, 0.965, 0.92],
  cabin: { from: -0.115, to: 0.515, half: 0.27, floor: 0.27, rim: 0.86 },
  windshield: {
    base: { y: 0.42, z: -0.2, half: 0.25 },
    top: { y: 0.605, z: -0.175, half: 0.24 },
    bend: 0,
  },
  backrests: { z: [0.08, 0.245, 0.385], y: 0.31, color: LEATHER },
  wheel: {
    half: 0.038,
    wall: '#f1efe8',
    rim: { radius: 0.62, lip: CHROME, dish: '#2b323b' },
    spokes: { count: 14, twin: 0, near: 0.004, far: 0.006, color: CHROME },
    hub: { radius: 0.032, color: CHROME },
  },
  panels: (kit) => {
    fender(kit, FRONT_WING, WING, WHITE);
    fender(kit, REAR_WING, WING, WHITE);
  },
  fittings: (kit, car) => {
    const inside: readonly Point[] = [
      [0.383, -0.03],
      [0.2, -0.03],
    ];
    fender(kit, FRONT_WING, inside, RUBBER);
    fender(kit, REAR_WING, inside, RUBBER);
    // Chladič s chromovým rámem a mřížkou
    prism(
      kit,
      'x',
      [
        [-0.575, 0.14],
        [-0.625, 0.135],
        [-0.618, 0.41],
        [-0.6, 0.428],
        [-0.575, 0.42],
      ],
      [-0.125, 0.125],
      STEEL,
    );
    kit.tilt(0, 0.16, -0.6245, 'x', -0.026, () => {
      kit.box(0, 0, 0, 0.2, 0.225, 0.006, '#20262d', { bevel: 0 });
      for (const x of [-0.066, -0.033, 0, 0.033, 0.066])
        kit.box(x, 0, -0.005, 0.008, 0.225, 0.006, CHROME, { bevel: 0 });
    });
    turned(
      kit,
      [0, 0.442, -0.61],
      'front',
      [
        [0, 0.02, CHROME],
        [0.012, 0.02, CHROME],
        [0.014, 0, '#d9453c'],
      ],
      8,
    );
    for (const side of [-1, 1]) {
      // Světlomety na držáku mezi blatníkem a chladičem
      turned(
        kit,
        [side * 0.205, 0.402, -0.455],
        'front',
        [
          [0, 0.012, STEEL],
          [0.035, 0.05, STEEL],
          [0.066, 0.061, STEEL],
          [0.068, 0.048, DARK],
          [0.08, 0, LAMP],
        ],
        12,
      );
      // Žaluzie kapoty
      for (const z of [-0.47, -0.42, -0.37, -0.32])
        sideShape(
          kit,
          car,
          [
            [z, 0.24, 0.335],
            [z + 0.018, 0.24, 0.335],
          ],
          DARK,
        );
      // Stupačka a rezervní kolo v blatníku
      kit.box(side * 0.332, 0.112, 0, 0.13, 0.02, 0.4, DARK, { bevel: 0 });
      kit.box(side * 0.396, 0.111, 0, 0.008, 0.026, 0.4, STEEL, { bevel: 0 });
      turned(
        kit,
        [side * 0.285, 0.265, -0.228],
        side < 0 ? 'left' : 'right',
        [
          [0, 0.118, RUBBER],
          [0.045, 0.118, RUBBER],
          [0.052, 0.104, RUBBER],
          [0.05, 0.072, '#f1efe8'],
          [0.056, 0, STEEL],
        ],
        12,
      );
      kit.box(side * 0.29, 0.245, 0.602, 0.042, 0.045, 0.03, REAR, { bevel: 0 });
    }
    topShape(
      kit,
      car,
      [
        [-0.56, 0, 0.009],
        [-0.205, 0, 0.009],
      ],
      STEEL,
    );
    for (const x of [-0.247, 0, 0.247])
      tube(
        kit,
        [
          [x, 0.4, -0.204],
          [x * 0.97, 0.61, -0.176],
        ],
        0.008,
        STEEL,
        4,
      );
    for (const z of [-0.65, 0.65])
      kit.box(0, 0.132, z, 0.76, 0.03, 0.016, CHROME, { bevel: 0.005 });
    for (const side of [-1, 1])
      for (const z of [-0.625, 0.625])
        kit.box(side * 0.12, 0.138, z, 0.02, 0.018, 0.05, CHROME, { bevel: 0 });
    // Složená střecha
    prism(
      kit,
      'x',
      [
        [0.505, 0.39],
        [0.505, 0.45],
        [0.53, 0.468],
        [0.585, 0.45],
        [0.6, 0.415],
        [0.59, 0.37],
      ],
      [-0.215, 0.215],
      '#5b4336',
    );
    sideBand(kit, car, [-0.14, 0.6], [0.352, 0.363], STEEL);
    panels(kit, car, [-0.09, 0.1, 0.28], [0.16, 0.345]);
    steering(kit, -0.135, 0.455, -0.125);
  },
};

export const FLEET = {
  ev,
  wagon,
  van,
  coupe,
  sport,
  muscle,
  offroad,
  pickup,
  mini,
  limo,
  classic,
} as const;
