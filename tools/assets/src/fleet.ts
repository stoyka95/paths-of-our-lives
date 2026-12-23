import type { Kit, Vec } from '../../../apps/web/src/scene/kit/Kit.ts';
import { CAR_LIGHTS } from '../../../apps/web/src/scene/palette.ts';
import { type Car, type CarSpec, CHROME, DARK, RUBBER } from './car.ts';

const LEATHER = '#b9774a';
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

function mirrors(kit: Kit, x: number, y: number, z: number): void {
  for (const side of [-1, 1]) kit.box(side * x, y, z, 0.06, 0.042, 0.03, CHROME, { bevel: 0.01 });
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
function panels(kit: Kit, car: Car, seams: readonly number[], y: readonly [number, number]): void {
  sideBand(kit, car, [-0.27, 0.27], [0.095, 0.122], DARK);
  for (const z of seams) {
    const cut = car.at(z);
    for (const side of [-1, 1]) {
      const [low, high] = [onSide(cut, y[0]), onSide(cut, y[1])];
      const [a, b] = [side * low[0], side * high[0]];
      const quad: [Vec, Vec, Vec, Vec] = [
        [a, low[1], z + side * 0.004],
        [a, low[1], z - side * 0.004],
        [b, high[1], z - side * 0.004],
        [b, high[1], z + side * 0.004],
      ];
      kit.quad(...quad, DARK);
    }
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
    base: { y: 0.332, z: -0.12, half: 0.27 },
    top: { y: 0.482, z: 0, half: 0.225 },
  },
  backrests: { z: [0.12, 0.285, 0.45], y: 0.225, color: LEATHER },
  fittings: (kit, car) => {
    hoodStripes(kit, car, [-0.61, -0.14], 0.03, 0.075);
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
    mirrors(kit, 0.325, 0.355, -0.11);
    // Mřížka chladiče a rámeček
    kit.box(0, 0.12, -0.652, 0.34, 0.062, 0.024, DARK, { bevel: 0.008 });
    for (let i = 0; i < 3; i++)
      kit.box(0, 0.13 + i * 0.016, -0.665, 0.3, 0.004, 0.006, CHROME, { bevel: 0 });
    kit.box(0, 0.1, -0.64, 0.46, 0.016, 0.06, DARK, { bevel: 0.004 });
    kit.box(0, 0.105, 0.6, 0.4, 0.05, 0.09, RUBBER, { bevel: 0.015 });
    steering(kit, -0.13, 0.32, -0.035);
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
    base: { y: 0.388, z: -0.27, half: 0.285 },
    top: { y: 0.585, z: -0.15, half: 0.24 },
  },
  backrests: { z: [-0.02, 0.18, 0.375], y: 0.285, color: '#e8e2d4' },
  fittings: (kit, car) => {
    sideBand(kit, car, [-0.25, 0.25], [0.105, 0.145], '#3fb6a8');
    panels(kit, car, [-0.24, 0.05], [0.15, 0.35]);
    doors(kit, car, [-0.02, 0.2], 0.33);
    kit.box(0, 0.262, -0.644, 0.46, 0.022, 0.03, LAMP, { bevel: 0.006 });
    kit.box(0, 0.292, 0.644, 0.44, 0.022, 0.03, REAR, { bevel: 0.006 });
    for (const side of [-1, 1]) {
      slimLamp(kit, side, [0.255, 0.238, -0.618], [0.13, 0.055], LAMP);
      slimLamp(kit, side, [0.25, 0.272, 0.622], [0.13, 0.05], REAR);
    }
    kit.box(0, 0.135, -0.645, 0.3, 0.05, 0.024, DARK, { bevel: 0.008 });
    kit.box(0, 0.15, 0.645, 0.22, 0.05, 0.02, WHITE, { bevel: 0.006 });
    mirrors(kit, 0.33, 0.41, -0.25);
    steering(kit, -0.15, 0.385, -0.17);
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
    base: { y: 0.404, z: -0.29, half: 0.295 },
    top: { y: 0.625, z: -0.2, half: 0.265 },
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
      kit.box(side * 0.285, 0.2, 0.645, 0.055, 0.12, 0.024, REAR, { bevel: 0.008 });
    }
    // Kufry přivázané na zádi
    kit.box(-0.14, 0.4, 0.555, 0.25, 0.17, 0.12, '#a9714b', { bevel: 0.02 });
    kit.box(-0.14, 0.56, 0.555, 0.07, 0.02, 0.03, DARK, { bevel: 0 });
    kit.box(0.14, 0.4, 0.555, 0.23, 0.12, 0.12, '#6fa3a8', { bevel: 0.02 });
    kit.box(0.14, 0.52, 0.555, 0.17, 0.05, 0.1, '#e5b84f', { bevel: 0.02 });
    for (const x of [-0.2, -0.08])
      kit.box(x, 0.4, 0.555, 0.018, 0.176, 0.126, '#5a4634', { bevel: 0 });
    mirrors(kit, 0.335, 0.42, -0.28);
    steering(kit, -0.15, 0.405, -0.19);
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
    mirrors(kit, 0.345, 0.49, -0.54);
    steering(kit, -0.16, 0.475, -0.41);
  },
};

export const FLEET = { ev, wagon, van, coupe } as const;
