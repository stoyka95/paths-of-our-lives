import type { BufferGeometry } from 'three';
import { Kit, mixHex } from '../kit/Kit.ts';

const kitOf = (draw: (kit: Kit) => void): BufferGeometry => {
  const kit = new Kit({ shadeGround: false });
  draw(kit);
  return kit.build();
};

/** Bříza má světlejší listí a bílý kmen, topol je štíhlý a tmavší. */
const BIRCH = { color: '#6d9a4c', top: '#cbe59a', sway: 1.2, leaf: true } as const;
const POPLAR = { color: '#3f7348', top: '#93c67c', sway: 0.8, leaf: true } as const;
const CROWN = { color: '#4f8145', top: '#b0d88c', sway: 1, leaf: true } as const;
const NEEDLES = { color: '#3f7053', top: '#7fb184' } as const;
const SHRUB = { color: '#558549', top: '#aed492', sway: 0.4, leaf: true } as const;

/** Strom hned u silnice: rozvětvený kmen a koruna ze šesti shluků. */
export const nearBroadleafGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.17, 0.09, 1.2, 7, { color: '#7d6350', top: '#a3866c' }, null);
    for (const [axis, angle] of [
      ['x', 0.62],
      ['z', -0.66],
      ['x', -0.6],
    ] as const) {
      kit.tilt(0, 0.72, 0, axis, angle, () =>
        kit.cylinder(0, 0, 0, 0.06, 0.03, 0.8, 5, '#957860', null),
      );
    }
    kit.crown(
      [
        [0, 2.12, 0, 0.78, 1],
        [0.55, 1.62, 0.22, 0.6, 1],
        [-0.5, 1.7, 0.32, 0.58, 1],
        [0.08, 1.52, -0.56, 0.6, 1],
        [-0.36, 2.2, -0.34, 0.5, 0],
        [0.42, 2.24, -0.2, 0.48, 0],
      ],
      CROWN,
      { count: 58, size: 0.17 },
    );
  });

export const broadleafGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.14, 0.09, 1.1, 4, '#907660', null);
    kit.crown(
      [
        [0, 1.95, 0, 0.9, 1],
        [0.5, 1.62, 0.24, 0.6, 0],
        [-0.48, 1.66, -0.12, 0.62, 0],
      ],
      CROWN,
      { count: 16, size: 0.26 },
    );
  });

export const farBroadleafGeometry = () => kitOf((kit) => kit.crown([[0, 1.75, 0, 1.08, 0]], CROWN));

const birchLobes = [
  [0, 2.35, 0, 0.5, 0],
  [0.32, 1.85, 0.1, 0.42, 0],
  [-0.3, 1.95, -0.08, 0.42, 0],
  [0.02, 1.5, 0.22, 0.4, 0],
] as const;

export const nearBirchGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.09, 0.05, 1.7, 7, { color: '#e9e6dd', top: '#f7f5ee' }, null);
    // Tmavé pruhy na kůře
    for (const [y, turn] of [
      [0.28, 0.4],
      [0.55, 2.6],
      [0.82, 5],
      [1.08, 1.2],
      [1.3, 3.6],
    ] as const) {
      kit.at(0, y, 0, turn, () => {
        const r = 0.094 - y * 0.02;
        kit.quad([-0.05, 0, r], [0.05, 0, r], [0.04, 0.045, r], [-0.05, 0.03, r], '#4d4a48');
      });
    }
    kit.crown(birchLobes, BIRCH, { count: 62, size: 0.13 });
  });

export const birchGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.08, 0.05, 1.4, 4, '#ece9e1', null);
    kit.crown(birchLobes.slice(0, 3), BIRCH, { count: 15, size: 0.22 });
  });

export const farBirchGeometry = () => kitOf((kit) => kit.crown([[0, 1.95, 0, 0.76, 0]], BIRCH));

export const nearPoplarGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.13, 0.08, 0.8, 6, '#7d6350', null);
    kit.crown(
      [
        [0, 1.15, 0, 0.42, 0],
        [0.05, 1.75, 0.03, 0.5, 0],
        [-0.04, 2.4, 0, 0.44, 0],
        [0.02, 3, -0.02, 0.33, 0],
        [0, 3.5, 0, 0.2, 0],
      ],
      POPLAR,
      { count: 46, size: 0.17 },
    );
  });

export const poplarGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.12, 0.08, 0.7, 4, '#7d6350', null);
    kit.crown(
      [
        [0, 1.4, 0, 0.5, 0],
        [0, 2.2, 0, 0.47, 0],
        [0, 3, 0, 0.34, 0],
      ],
      POPLAR,
      { count: 12, size: 0.24 },
    );
  });

export const farPoplarGeometry = () =>
  kitOf((kit) => kit.cylinder(0, 0.5, 0, 0.5, 0.06, 3.1, 5, { ...POPLAR, color: '#5b8f58' }, null));

interface Tier {
  y: number;
  h: number;
  r: number;
}

/** Patra větví: cípatý okraj dole, stín pod dalším patrem nahoře. */
function needles(kit: Kit, tiers: readonly Tier[], points: number, sag: number): void {
  tiers.forEach(({ y, h, r }, level) => {
    const paint = {
      color: mixHex(NEEDLES.color, NEEDLES.top, 0.15 + level * 0.12),
      top: mixHex(NEEDLES.color, NEEDLES.top, 0.35 + level * 0.14),
      sway: 0.3 + level * 0.2,
    };
    const rim = (i: number): readonly [number, number, number] => {
      const angle = (i / (points * 2)) * Math.PI * 2 + level * 0.7;
      const isTip = i % 2 === 0;
      const reach = r * (isTip ? 1 : 0.72);
      return [Math.sin(angle) * reach, y - (isTip ? sag : 0), Math.cos(angle) * reach];
    };
    for (let i = 0; i < points * 2; i++) {
      const [a, b] = [rim(i), rim(i + 1)];
      const normal = ([x, , z]: readonly [number, number, number]) => [x, r * 0.75, z] as const;
      kit.triangle(a, b, [0, y + h, 0], paint, [normal(a), normal(b), [0, 1, 0]]);
    }
  });
}

export const nearConiferGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.13, 0.08, 0.6, 6, '#7d6350', null);
    needles(
      kit,
      [
        { y: 0.5, h: 0.95, r: 0.98 },
        { y: 0.92, h: 0.9, r: 0.82 },
        { y: 1.34, h: 0.82, r: 0.65 },
        { y: 1.74, h: 0.72, r: 0.48 },
        { y: 2.1, h: 0.72, r: 0.31 },
      ],
      8,
      0.13,
    );
  });

export const coniferGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.12, 0.09, 0.5, 4, '#7d6350', null);
    needles(
      kit,
      [
        { y: 0.44, h: 1.25, r: 0.95 },
        { y: 1.08, h: 1.05, r: 0.72 },
        { y: 1.68, h: 1.1, r: 0.46 },
      ],
      5,
      0.1,
    );
  });

export const farConiferGeometry = () =>
  kitOf((kit) =>
    needles(
      kit,
      [
        { y: 0.35, h: 1.5, r: 0.95 },
        { y: 1.25, h: 1.45, r: 0.62 },
      ],
      3,
      0.05,
    ),
  );

export const bushGeometry = () =>
  kitOf((kit) =>
    kit.crown(
      [
        [0, 0.3, 0, 0.44, 0],
        [0.36, 0.22, 0.14, 0.3, 0],
        [-0.3, 0.2, 0.16, 0.27, 0],
      ],
      SHRUB,
      { count: 34, size: 0.12 },
    ),
  );

export const farBushGeometry = () => kitOf((kit) => kit.crown([[0.03, 0.26, 0.05, 0.5, 0]], SHRUB));

export const palmGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.13, 0.08, 2.1, 6, '#b79b78', null);
    for (let i = 0; i < 7; i++) {
      kit.at(0, 2.08, 0, (i / 7) * Math.PI * 2, () => {
        const paint = { color: '#6fa267', top: '#a3cc86', sway: 1.4 };
        kit.quad([-0.17, 0, 0.1], [0.17, 0, 0.1], [0.2, 0.24, 0.72], [-0.2, 0.24, 0.72], paint);
        kit.quad(
          [-0.2, 0.24, 0.72],
          [0.2, 0.24, 0.72],
          [0.02, -0.22, 1.42],
          [-0.02, -0.22, 1.42],
          paint,
        );
        kit.quad([0.17, 0, 0.1], [-0.17, 0, 0.1], [-0.2, 0.22, 0.72], [0.2, 0.22, 0.72], paint);
        kit.quad(
          [0.2, 0.22, 0.72],
          [-0.2, 0.22, 0.72],
          [-0.02, -0.24, 1.42],
          [0.02, -0.24, 1.42],
          paint,
        );
      });
    }
  });

export const lampGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.09, 0.09, 0.12, 6, '#6b7682', null);
    kit.cylinder(0, 0.1, 0, 0.045, 0.035, 1.95, 6, '#7d8894', null);
    kit.box(0, 2.02, 0.2, 0.07, 0.05, 0.5, '#7d8894', { bevel: 0 });
    kit.box(
      0,
      1.94,
      0.42,
      0.17,
      0.07,
      0.3,
      { color: '#fff4d6', glow: 1 },
      { bevel: 0, roof: '#7d8894' },
    );
  });

const GRASS = [
  { color: '#6f9f55', top: '#bfe08f', sway: 0.6 },
  { color: '#7fae5f', top: '#d3e8a0', sway: 0.7 },
] as const;

/** Trs trávy: ohnutá stébla různé výšky, z obou stran viditelná. */
export const tuftGeometry = () =>
  kitOf((kit) => {
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.4;
      const reach = 0.05 + (i % 4) * 0.06;
      const tall = 0.24 + ((i * 5) % 7) * 0.035;
      const paint = GRASS[i % 2] ?? GRASS[0];
      kit.at(Math.sin(angle) * reach, 0, Math.cos(angle) * reach, angle, () => {
        kit.triangle([-0.035, 0, 0], [0.035, 0, 0], [0.01, tall, 0.1 + reach], paint);
        kit.triangle([0.035, 0, 0], [-0.035, 0, 0], [0.01, tall, 0.1 + reach], paint);
      });
    }
  });

/** Trs lučních květin; barvu mu dá odstín rostliny. */
export const flowerGeometry = () =>
  kitOf((kit) => {
    for (let i = 0; i < 6; i++) {
      const angle = i * 2.4 + 0.5;
      const reach = 0.07 + (i % 3) * 0.08;
      const [x, z] = [Math.sin(angle) * reach, Math.cos(angle) * reach];
      const y = 0.2 + ((i * 3) % 5) * 0.03;
      const stem = { color: '#6f9f55', top: '#93bf6c', sway: 0.5 };
      kit.triangle([x * 0.6 - 0.015, 0, z * 0.6], [x * 0.6 + 0.015, 0, z * 0.6], [x, y, z], stem);
      const petal = { color: '#ffffff', sway: 0.5 };
      const r = 0.062;
      for (let k = 0; k < 5; k++) {
        const [a, b] = [(k / 5) * Math.PI * 2, ((k + 1) / 5) * Math.PI * 2];
        kit.triangle(
          [x, y, z],
          [x + Math.sin(a) * r, y + 0.025, z + Math.cos(a) * r],
          [x + Math.sin(b) * r, y + 0.025, z + Math.cos(b) * r],
          petal,
        );
      }
    }
  });

const EVERYWHERE = Number.POSITIVE_INFINITY;

/** Tvary podle vzdálenosti od kamery. */
export const PLANTS = {
  broadleaf: [
    { build: nearBroadleafGeometry, until: 32 },
    { build: broadleafGeometry, until: 95 },
    { build: farBroadleafGeometry, until: EVERYWHERE },
  ],
  conifer: [
    { build: nearConiferGeometry, until: 42 },
    { build: coniferGeometry, until: 95 },
    { build: farConiferGeometry, until: EVERYWHERE },
  ],
  birch: [
    { build: nearBirchGeometry, until: 32 },
    { build: birchGeometry, until: 95 },
    { build: farBirchGeometry, until: EVERYWHERE },
  ],
  poplar: [
    { build: nearPoplarGeometry, until: 32 },
    { build: poplarGeometry, until: 95 },
    { build: farPoplarGeometry, until: EVERYWHERE },
  ],
  bush: [
    { build: bushGeometry, until: 60 },
    { build: farBushGeometry, until: EVERYWHERE },
  ],
  palm: [{ build: palmGeometry, until: EVERYWHERE }],
  lamp: [{ build: lampGeometry, until: EVERYWHERE }],
  // Dál od kamery je tráva menší než obrazový bod, kresbu země převezme shader.
  tuft: [{ build: tuftGeometry, until: 46 }],
  flower: [{ build: flowerGeometry, until: 46 }],
} as const;
