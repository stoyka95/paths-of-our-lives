import type { BufferGeometry } from 'three';
import { Kit, mixHex } from '../kit/Kit.ts';

const kitOf = (draw: (kit: Kit) => void): BufferGeometry => {
  const kit = new Kit({ shadeGround: false });
  draw(kit);
  return kit.build();
};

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
    );
  });

export const farBroadleafGeometry = () => kitOf((kit) => kit.crown([[0, 1.75, 0, 1.08, 0]], CROWN));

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

/** Trs trávy se třemi květy. */
export const tuftGeometry = () =>
  kitOf((kit) => {
    for (let i = 0; i < 6; i++) {
      const angle = i * 2.4;
      const [x, z] = [Math.sin(angle) * 0.2, Math.cos(angle) * 0.2];
      kit.at(x, 0, z, angle, () => {
        const paint = { color: '#7fae66', top: '#b7d98f', sway: 0.5 };
        kit.triangle([-0.05, 0, 0], [0.05, 0, 0], [0, 0.34, 0.1], paint);
        kit.triangle([0.05, 0, 0], [-0.05, 0, 0], [0, 0.34, 0.1], paint);
      });
    }
    for (const [x, y, z, color] of [
      [0.12, 0.27, 0.1, '#ffffff'],
      [-0.16, 0.31, 0.02, '#ffd76a'],
      [0.02, 0.24, -0.18, '#f5a596'],
    ] as const) {
      const paint = { color, sway: 0.4 };
      kit.quad([x - 0.06, y, z], [x, y, z + 0.06], [x + 0.06, y, z], [x, y, z - 0.06], paint);
      kit.triangle(
        [x - 0.05, y - 0.05, z + 0.02],
        [x + 0.05, y - 0.05, z + 0.02],
        [x, y + 0.02, z],
        paint,
      );
    }
  });

const EVERYWHERE = Number.POSITIVE_INFINITY;

/** Tvary podle vzdálenosti od kamery. */
export const PLANTS = {
  broadleaf: [
    { build: nearBroadleafGeometry, until: 42 },
    { build: broadleafGeometry, until: 95 },
    { build: farBroadleafGeometry, until: EVERYWHERE },
  ],
  conifer: [
    { build: nearConiferGeometry, until: 42 },
    { build: coniferGeometry, until: 95 },
    { build: farConiferGeometry, until: EVERYWHERE },
  ],
  bush: [
    { build: bushGeometry, until: 60 },
    { build: farBushGeometry, until: EVERYWHERE },
  ],
  palm: [{ build: palmGeometry, until: EVERYWHERE }],
  lamp: [{ build: lampGeometry, until: EVERYWHERE }],
  tuft: [{ build: tuftGeometry, until: EVERYWHERE }],
} as const;
