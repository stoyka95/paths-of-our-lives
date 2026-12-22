import type { BufferGeometry } from 'three';
import { Kit, mixHex } from '../kit/Kit.ts';

const kitOf = (draw: (kit: Kit) => void): BufferGeometry => {
  const kit = new Kit({ shadeGround: false });
  draw(kit);
  return kit.build();
};

export const broadleafGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.14, 0.09, 1, 5, '#a08469', null);
    kit.ball(
      0,
      1.75,
      0,
      1.02,
      { color: '#6d9b5f', top: '#a9d08e', sway: 1, leaf: true },
      { segments: 8, rings: 5, squash: 0.92 },
    );
  });

export const coniferGeometry = () =>
  kitOf((kit) => {
    kit.cylinder(0, 0, 0, 0.11, 0.09, 0.5, 5, '#94785f', null);
    kit.cylinder(
      0,
      0.38,
      0,
      0.92,
      0.18,
      1.25,
      8,
      { color: '#5c8a66', top: '#83b083', sway: 0.5 },
      null,
    );
    kit.cylinder(0, 1.25, 0, 0.64, 0, 1.45, 8, { color: '#6a9871', top: '#9cc497', sway: 1 }, null);
  });

export const farBroadleafGeometry = () =>
  kitOf((kit) => {
    // Spodek koruny je shora vždy zakrytý, proto koule začíná až v třetině.
    const crown = {
      color: mixHex('#6d9b5f', '#a9d08e', 1 / 3),
      top: '#a9d08e',
      sway: 1,
      leaf: true,
    };
    kit.ball(0, 1.6, 0, 1.06, crown, { segments: 6, rings: 2, squash: 0.92, from: 1 / 3 });
  });

export const farConiferGeometry = () =>
  kitOf((kit) => {
    const lower = { color: '#5c8a66', top: '#83b083', sway: 0.5 };
    const upper = { color: '#6a9871', top: '#9cc497', sway: 1 };
    kit.cylinder(0, 0.2, 0, 0.92, 0.18, 1.4, 6, lower, null);
    kit.cylinder(0, 1.25, 0, 0.64, 0, 1.45, 6, upper, null);
  });

export const bushGeometry = () =>
  kitOf((kit) => {
    const [large, small] = [
      { color: '#6f9d62', top: '#a6cc8b', sway: 0.4, leaf: true },
      { color: '#79a669', top: '#b0d394', sway: 0.4, leaf: true },
    ];
    kit.ball(0, 0.26, 0, 0.46, large, { segments: 6, rings: 3, squash: 0.8 });
    kit.ball(0.36, 0.2, 0.14, 0.3, small, { segments: 5, rings: 2, squash: 0.85 });
  });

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
    { build: broadleafGeometry, until: 70 },
    { build: farBroadleafGeometry, until: EVERYWHERE },
  ],
  conifer: [
    { build: coniferGeometry, until: 70 },
    { build: farConiferGeometry, until: EVERYWHERE },
  ],
  bush: [{ build: bushGeometry, until: EVERYWHERE }],
  palm: [{ build: palmGeometry, until: EVERYWHERE }],
  lamp: [{ build: lampGeometry, until: EVERYWHERE }],
  tuft: [{ build: tuftGeometry, until: EVERYWHERE }],
} as const;
