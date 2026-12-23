import { type Kit, mixHex, type Paint } from '../kit/Kit.ts';
import { between, pickOne, type Random } from '../kit/random.ts';
import { parasol } from './buildings.ts';
import type { Region } from './terrain.ts';

/**
 * Malá místa mezi domy a silnicí: kavárna, zastávka, trh, kašna, slunečnice. Bez nich zbyly
 * po městě prázdné plochy. Kreslí se jen zblízka, přehled mapy nic nestojí.
 */
export interface Corner {
  w: number;
  d: number;
  h: number;
  /** Místa pro strom, který vyroste, jen když nezakryje silnici. */
  trees?: readonly (readonly [number, number])[];
  draw: (kit: Kit, random: Random) => void;
}

const FLAT = { bevel: 0 } as const;
const IRON = '#4b5663';
const WHITE = '#fbfbf8';
const TIMBER: Paint = { color: '#b9824f', top: '#d3a271' };
const LAWN: Paint = { color: '#84b862', top: '#a3d07c' };
const SOIL = '#8a6a50';
const SHRUB: Paint = { color: '#5f8f55', top: '#a3cc88' };
const KERB: Paint = { color: '#d9d5ca', surface: 'stone' };
const GLASS: Paint = { color: '#8fb4c8', top: '#d5e8f1', glow: 0.7 };
const ACCENTS = ['#d9604f', '#2f8f9d', '#e0a52e', '#5a78b8', '#6f9a4e'] as const;
const BLOOMS = ['#e9566f', '#f7c325', '#ffffff', '#a873d6', '#f0783c'] as const;

function bench(kit: Kit, x: number, z: number, turn = 0): void {
  kit.at(x, 0, z, turn, () => {
    kit.box(0, 0.2, 0, 1, 0.05, 0.3, TIMBER, FLAT);
    kit.box(0, 0.32, -0.16, 1, 0.2, 0.045, TIMBER, FLAT);
    for (const side of [-0.4, 0.4]) kit.box(side, 0, 0, 0.05, 0.2, 0.26, IRON, FLAT);
  });
}

/** Květy jsou malé jehlánky; z výšky auta splynou v barevný záhon. */
function blooms(kit: Kit, random: Random, w: number, d: number, y: number, gap = 0.2): void {
  const [first, second] = [pickOne(random, BLOOMS), pickOne(random, BLOOMS)];
  for (let x = -w / 2 + gap / 2; x < w / 2; x += gap) {
    for (let z = -d / 2 + gap / 2; z < d / 2; z += gap) {
      const [px, pz] = [x + between(random, -0.05, 0.05), z + between(random, -0.05, 0.05)];
      const h = between(random, 0.1, 0.17);
      const color = Math.abs(z) < d / 5 ? second : first;
      kit.triangle([px - 0.08, y, pz + 0.05], [px + 0.08, y, pz + 0.05], [px, y + h, pz], color);
      kit.triangle([px + 0.08, y, pz + 0.05], [px, y, pz - 0.09], [px, y + h, pz], color);
    }
  }
}

const flowerBed: Corner = {
  w: 2.6,
  d: 1.3,
  h: 0.4,
  draw: (kit, random) => {
    kit.box(0, 0, 0, 2.5, 0.16, 1.2, KERB, FLAT);
    kit.box(0, 0.05, 0, 2.3, 0.14, 1, SHRUB, FLAT);
    blooms(kit, random, 2.2, 0.9, 0.19);
  },
};

const pocketPark: Corner = {
  w: 4.4,
  d: 3.2,
  h: 0.5,
  trees: [
    [-1.3, -0.7],
    [1.3, -0.7],
  ],
  draw: (kit, random) => {
    kit.box(0, 0, 0, 4.3, 0.12, 3.1, KERB, FLAT);
    kit.box(0, 0.03, 0, 4.06, 0.12, 2.86, LAWN, FLAT);
    bench(kit, 0, -0.7);
    kit.at(-1.2, 0, 0.85, 0, () => blooms(kit, random, 1.2, 0.5, 0.15));
    kit.at(1.2, 0, 0.85, 0, () => blooms(kit, random, 1.2, 0.5, 0.15));
    for (const x of [-1.95, 1.95]) kit.box(x, 0.1, 0, 0.24, 0.32, 2.7, SHRUB, { bevel: 0.05 });
  },
};

const cafe: Corner = {
  w: 3.8,
  d: 2.6,
  h: 1.4,
  draw: (kit, random) => {
    const accent = pickOne(random, ACCENTS);
    kit.box(0, 0, 0, 3.7, 0.07, 2.5, { color: '#c39a6b', top: '#d9b78a', surface: 'planks' }, FLAT);
    for (const [x, z] of [
      [-1.15, -0.45],
      [0.1, 0.45],
      [1.25, -0.45],
    ] as const) {
      parasol(kit, x, 0.07, z, accent);
      kit.cylinder(x, 0.37, z, 0.25, 0.25, 0.03, 10, WHITE);
      for (let i = 0; i < 3; i++) {
        const angle = i * 2.1 + x;
        kit.at(x + Math.sin(angle) * 0.42, 0.07, z + Math.cos(angle) * 0.42, angle, () => {
          kit.box(0, 0.15, 0, 0.18, 0.03, 0.18, accent, FLAT);
          kit.box(0, 0.18, 0.08, 0.18, 0.2, 0.025, accent, FLAT);
          kit.box(0, 0, 0, 0.03, 0.15, 0.03, IRON, FLAT);
        });
      }
    }
    for (const x of [-1.72, 1.72]) {
      kit.box(x, 0.07, 0, 0.2, 0.24, 2.2, WHITE, FLAT);
      kit.box(x, 0.28, 0, 0.18, 0.16, 2.1, SHRUB, { bevel: 0.04 });
    }
  },
};

const busStop: Corner = {
  w: 2.8,
  d: 1.2,
  h: 1.45,
  draw: (kit, random) => {
    const accent = pickOne(random, ACCENTS);
    kit.box(0, 0, 0, 2.7, 0.05, 1.1, '#cfd3d2', FLAT);
    for (const x of [-1.05, 1.05]) kit.box(x, 0.05, -0.38, 0.06, 1.3, 0.06, IRON, FLAT);
    // Jen odraz oblohy; kdyby zástěna večer svítila, vypadala by jako plátno.
    kit.box(0, 0.25, -0.4, 2.04, 0.95, 0.03, { ...GLASS, glow: 0.01 }, FLAT);
    kit.box(0, 1.34, -0.05, 2.4, 0.07, 0.95, { color: accent, top: mixHex(accent, WHITE, 0.2) });
    kit.box(-0.25, 0.3, -0.2, 1.2, 0.05, 0.26, TIMBER, FLAT);
    // Svítící plakát
    kit.box(1.05, 0.2, 0.05, 0.1, 1, 0.66, IRON, FLAT);
    kit.box(1.05, 0.27, 0.05, 0.12, 0.86, 0.54, { color: '#fff3d6', glow: 1 }, FLAT);
    kit.box(1.05, 0.4, 0.05, 0.13, 0.34, 0.4, pickOne(random, ACCENTS), FLAT);
    kit.cylinder(-1.28, 0, 0.3, 0.025, 0.025, 1.4, 5, IRON, null);
    kit.box(-1.28, 1.1, 0.3, 0.3, 0.3, 0.04, accent, FLAT);
  },
};

/** Stánek s pruhovanou markýzou a zbožím v bedýnkách. */
const stall: Corner = {
  w: 2.4,
  d: 1.7,
  h: 1.5,
  draw: (kit, random) => {
    const accent = pickOne(random, ACCENTS);
    for (const x of [-1, 1])
      for (const z of [-0.6, 0.6]) kit.box(x, 0, z, 0.06, 1.15, 0.06, TIMBER, FLAT);
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      const [a, b] = [-1.15 + (i / stripes) * 2.3, -1.15 + ((i + 1) / stripes) * 2.3];
      const color = i % 2 === 0 ? accent : WHITE;
      kit.quad([a, 1.1, 0.85], [b, 1.1, 0.85], [b, 1.48, 0], [a, 1.48, 0], color);
      kit.quad([b, 1.1, -0.85], [a, 1.1, -0.85], [a, 1.48, 0], [b, 1.48, 0], color);
      kit.triangle([a, 1.1, 0.85], [(a + b) / 2, 0.97, 0.85], [b, 1.1, 0.85], color);
    }
    kit.box(0, 0, 0.2, 2, 0.42, 0.75, TIMBER, FLAT);
    for (let i = 0; i < 4; i++) {
      const x = -0.75 + i * 0.5;
      const fruit = pickOne(random, [
        '#e2574c',
        '#f2a93b',
        '#8dbb4c',
        '#f7d354',
        '#9a5fb0',
      ] as const);
      kit.box(x, 0.42, 0.25, 0.44, 0.07, 0.6, '#d9b78a', FLAT);
      for (let j = 0; j < 4; j++) {
        const [fx, fz] = [x + (j % 2 === 0 ? -0.1 : 0.1), 0.12 + (j < 2 ? 0 : 0.24)];
        kit.ball(fx, 0.52, fz, 0.1, fruit, { segments: 5, rings: 3, from: 0.4 });
      }
    }
  },
};

const kiosk: Corner = {
  w: 1.7,
  d: 1.7,
  h: 2,
  draw: (kit, random) => {
    const accent = pickOne(random, ACCENTS);
    const dark = mixHex(accent, '#26323c', 0.35);
    kit.cylinder(0, 0, 0, 0.72, 0.72, 0.5, 8, dark, null);
    kit.cylinder(0, 0.5, 0, 0.68, 0.68, 0.72, 8, GLASS, null);
    kit.cylinder(0, 1.22, 0, 0.86, 0.86, 0.12, 8, WHITE);
    kit.cylinder(0, 1.34, 0, 0.8, 0.06, 0.45, 8, { color: accent, surface: 'metal' }, null);
    kit.ball(0, 1.84, 0, 0.08, '#e8c35a', { segments: 6, rings: 4 });
    kit.box(0, 0.46, 0.72, 0.9, 0.05, 0.26, WHITE, FLAT);
    for (let i = 0; i < 4; i++)
      kit.box(-0.3 + i * 0.2, 0.51, 0.74, 0.15, 0.12, 0.03, pickOne(random, BLOOMS), FLAT);
  },
};

const posterColumn: Corner = {
  w: 1,
  d: 1,
  h: 1.9,
  draw: (kit, random) => {
    kit.cylinder(0, 0, 0, 0.42, 0.42, 0.16, 12, '#8b8f90', null);
    kit.cylinder(0, 0.16, 0, 0.36, 0.36, 1.25, 12, '#f3ead8', null);
    for (let i = 0; i < 5; i++) {
      kit.at(0, 0.3 + (i % 2) * 0.12, 0, (i / 5) * Math.PI * 2, () => {
        const color = pickOne(random, ACCENTS);
        kit.quad(
          [-0.18, 0, 0.365],
          [0.18, 0, 0.365],
          [0.18, 0.72, 0.365],
          [-0.18, 0.72, 0.365],
          color,
        );
        kit.quad(
          [-0.11, 0.38, 0.37],
          [0.11, 0.38, 0.37],
          [0.11, 0.6, 0.37],
          [-0.11, 0.6, 0.37],
          WHITE,
        );
      });
    }
    kit.cylinder(0, 1.41, 0, 0.46, 0.42, 0.1, 12, '#4f7a68');
    kit.ball(
      0,
      1.5,
      0,
      0.36,
      { color: '#4f7a68', top: '#86b39d' },
      { segments: 10, rings: 4, from: 0.5 },
    );
  },
};

const fountain: Corner = {
  w: 3.6,
  d: 3.6,
  h: 1.2,
  draw: (kit) => {
    const water: Paint = { color: '#58b9d6', top: '#a5e2ef' };
    kit.cylinder(0, 0, 0, 1.7, 1.64, 0.34, 16, KERB);
    kit.cylinder(0, 0.35, 0, 1.45, 1.45, 0.01, 16, water);
    kit.cylinder(0, 0.3, 0, 0.2, 0.15, 0.6, 8, KERB, null);
    kit.cylinder(0, 0.84, 0, 0.3, 0.66, 0.16, 12, KERB, null);
    kit.cylinder(0, 0.99, 0, 0.6, 0.6, 0.01, 12, water);
    // Prameny přepadají přes okraj horní mísy.
    for (let i = 0; i < 10; i++) {
      kit.at(0, 0, 0, (i / 10) * Math.PI * 2, () => {
        const stream = { color: '#c9eff7', sway: 0.25 };
        kit.quad(
          [-0.05, 0.36, 0.95],
          [0.05, 0.36, 0.95],
          [0.035, 1, 0.64],
          [-0.035, 1, 0.64],
          stream,
        );
      });
    }
    kit.cylinder(0, 1, 0, 0.09, 0.02, 0.4, 6, { color: '#e3f7fb', sway: 0.4 }, null);
  },
};

function bicycle(kit: Kit, x: number, color: string): void {
  kit.at(x, 0, 0, 0.12, () => {
    for (const z of [-0.27, 0.27]) {
      kit.tilt(0, 0.17, z, 'z', Math.PI / 2, () =>
        kit.cylinder(0, -0.015, 0, 0.17, 0.17, 0.03, 10, '#333b43', '#c9d0d3'),
      );
    }
    kit.box(0, 0.3, 0.02, 0.035, 0.035, 0.5, color, FLAT);
    kit.box(0, 0.17, 0.27, 0.03, 0.32, 0.03, color, FLAT);
    kit.box(0, 0.48, 0.27, 0.3, 0.03, 0.03, IRON, FLAT);
    kit.box(0, 0.3, -0.15, 0.03, 0.13, 0.03, color, FLAT);
    kit.box(0, 0.42, -0.15, 0.1, 0.04, 0.17, '#3a2f2a', FLAT);
  });
}

const bikes: Corner = {
  w: 2.3,
  d: 1,
  h: 0.6,
  draw: (kit, random) => {
    kit.box(0, 0, 0, 2.2, 0.03, 0.95, '#c7ccca', FLAT);
    for (let i = 0; i < 5; i++) {
      const x = -0.88 + i * 0.44;
      kit.box(x, 0, 0.32, 0.03, 0.36, 0.03, IRON, FLAT);
      if (random() < 0.75) bicycle(kit, x + 0.1, pickOne(random, ACCENTS));
    }
  },
};

const iceCream: Corner = {
  w: 1.9,
  d: 1.2,
  h: 1.6,
  draw: (kit, random) => {
    const accent = pickOne(random, ['#f08aa5', '#6fc3c9', '#f2b84b'] as const);
    kit.box(0, 0.16, 0, 1.2, 0.56, 0.66, { color: WHITE, top: '#ffffff' }, { bevel: 0.06 });
    kit.box(0, 0.24, 0.335, 1, 0.3, 0.02, accent, FLAT);
    for (const x of [-0.42, 0.42]) {
      kit.tilt(x, 0.17, 0.36, 'x', Math.PI / 2, () =>
        kit.cylinder(0, -0.03, 0, 0.17, 0.17, 0.05, 10, '#3a424a', '#c9d0d3'),
      );
    }
    parasol(kit, 0, 0.3, 0, accent);
    kit.at(0.78, 0, 0.1, 0, () => {
      kit.cylinder(0, 0.35, 0, 0.02, 0.13, 0.32, 8, '#d9a25c', null);
      kit.ball(0, 0.72, 0, 0.15, '#fff1dc', { segments: 8, rings: 5 });
      kit.ball(0, 0.88, 0, 0.11, accent, { segments: 8, rings: 5 });
      kit.box(0, 0, 0, 0.04, 0.36, 0.04, IRON, FLAT);
    });
  },
};

const picnic: Corner = {
  w: 2.2,
  d: 1.8,
  h: 0.6,
  draw: (kit, random) => {
    kit.box(0, 0.4, 0, 1.5, 0.06, 0.62, TIMBER, FLAT);
    for (const z of [-0.6, 0.6]) kit.box(0, 0.22, z, 1.5, 0.05, 0.26, TIMBER, FLAT);
    for (const x of [-0.55, 0.55]) {
      kit.box(x, 0, 0, 0.07, 0.4, 0.1, TIMBER, FLAT);
      kit.box(x, 0.14, 0, 0.06, 0.07, 1.36, TIMBER, FLAT);
    }
    kit.box(-0.1, 0.46, 0, 0.7, 0.012, 0.64, pickOne(random, ACCENTS), FLAT);
    kit.box(0.1, 0.47, 0.05, 0.28, 0.16, 0.2, '#a86f3c', { bevel: 0.02 });
  },
};

const rocks: Corner = {
  w: 2.2,
  d: 1.6,
  h: 0.9,
  draw: (kit, random) => {
    for (const [x, z, r] of [
      [-0.35, 0, 0.58],
      [0.5, 0.2, 0.4],
      [0.1, -0.45, 0.3],
      [-0.85, 0.35, 0.2],
    ] as const) {
      const grey = pickOne(random, ['#a3a59c', '#b2afa3', '#959a98'] as const);
      kit.at(x, 0, z, random() * 3, () =>
        kit.ball(
          0,
          r * 0.35,
          0,
          r,
          { color: mixHex(grey, '#5c6157', 0.35), top: '#d4d3c6' },
          {
            segments: 6,
            rings: 4,
          },
        ),
      );
    }
  },
};

const hayBales: Corner = {
  w: 2.8,
  d: 1.8,
  h: 1,
  draw: (kit) => {
    const straw: Paint = { color: '#d2a745', top: '#efcf7c' };
    for (const [x, z, turn] of [
      [-0.65, 0, 0.3],
      [0.7, -0.25, 1.2],
    ] as const) {
      kit.at(x, 0, z, turn, () =>
        kit.tilt(0, 0.48, 0, 'x', Math.PI / 2, () => {
          kit.cylinder(0, -0.42, 0, 0.48, 0.48, 0.84, 14, straw, '#e3bd62');
          kit.cylinder(0, 0.421, 0, 0.3, 0.3, 0.004, 12, '#c89c3e');
          kit.cylinder(0, 0.426, 0, 0.14, 0.14, 0.004, 10, '#e8c66e');
        }),
      );
    }
  },
};

/** Řádky slunečnic; hlavy se otáčejí za sluncem na jih. */
const sunflowers: Corner = {
  w: 4,
  d: 2.6,
  h: 1.05,
  draw: (kit, random) => {
    kit.box(0, 0, 0, 3.9, 0.05, 2.5, SOIL, FLAT);
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 4; j++) {
        const [x, z] = [-1.7 + i * 0.425 + between(random, -0.06, 0.06), -0.95 + j * 0.63];
        const h = between(random, 0.68, 0.92);
        const stem = { color: '#5c8f41', top: '#86b85a', sway: 0.35 };
        kit.triangle([x - 0.03, 0.04, z], [x + 0.03, 0.04, z], [x, h, z], stem);
        kit.triangle([x, h * 0.35, z], [x + 0.22, h * 0.55, z + 0.08], [x, h * 0.55, z], stem);
        kit.triangle([x, h * 0.5, z], [x, h * 0.7, z], [x - 0.22, h * 0.68, z + 0.08], stem);
        kit.at(x, h, z, between(random, -0.3, 0.3), () => {
          const petals = 7;
          for (let k = 0; k < petals; k++) {
            const [a, b] = [(k / petals) * Math.PI * 2, ((k + 1) / petals) * Math.PI * 2];
            const at = (angle: number, r: number) =>
              [
                Math.sin(angle) * r,
                Math.cos(angle) * r * 0.8,
                0.02 - Math.cos(angle) * r * 0.6,
              ] as const;
            kit.triangle(at(b, 0.18), at(a, 0.18), [0, 0, 0.02], { color: '#f8bf24', sway: 0.35 });
            kit.triangle(at(b, 0.075), at(a, 0.075), [0, 0.012, 0.04], {
              color: '#6b4526',
              sway: 0.35,
            });
          }
        });
      }
    }
  },
};

const beehives: Corner = {
  w: 2.6,
  d: 1.1,
  h: 0.7,
  draw: (kit) => {
    ['#f3c64b', '#7fb7c9', '#e88b6d', '#a9c97a'].forEach((color, i) => {
      const x = -0.9 + i * 0.6;
      kit.box(x, 0, 0, 0.36, 0.1, 0.36, TIMBER, FLAT);
      kit.box(x, 0.1, 0, 0.42, 0.42, 0.42, { color, surface: 'planks' }, FLAT);
      kit.box(x, 0.52, 0, 0.5, 0.06, 0.5, '#8e989d', FLAT);
      kit.box(x, 0.14, 0.215, 0.2, 0.04, 0.02, '#3a3128', FLAT);
    });
  },
};

const rowingBoat: Corner = {
  w: 2.6,
  d: 1.3,
  h: 0.5,
  draw: (kit, random) => {
    const hull = { color: pickOne(random, ACCENTS), surface: 'planks' } as const;
    const rim = (side: number) =>
      [
        [-1.1, 0.42, 0],
        [-0.6, 0.36, side * 0.4],
        [0.5, 0.36, side * 0.42],
        [1.05, 0.4, side * 0.2],
      ] as const;
    for (const side of [-1, 1]) {
      const edge = rim(side);
      edge.slice(0, -1).forEach((a, i) => {
        const b = edge[i + 1] ?? a;
        const [low, next] = [a, b].map(([x, , z]) => [x * 0.85, 0.02, z * 0.5] as const);
        if (!low || !next) return;
        const [p, q] = side > 0 ? [a, b] : [b, a];
        const [r, s] = side > 0 ? [next, low] : [low, next];
        kit.quad(p, s, r, q, hull);
        kit.quad(q, r, s, p, '#d9b78a');
      });
    }
    for (const x of [-0.35, 0.35]) kit.box(x, 0.26, 0, 0.2, 0.04, 0.72, TIMBER, FLAT);
  },
};

const surfboards: Corner = {
  w: 2,
  d: 0.8,
  h: 1.4,
  draw: (kit) => {
    for (const y of [0.35, 0.85]) kit.box(0, y, -0.12, 1.9, 0.06, 0.06, TIMBER, FLAT);
    for (const x of [-0.92, 0.92]) kit.box(x, 0, -0.12, 0.07, 1, 0.07, TIMBER, FLAT);
    ACCENTS.forEach((color, i) => {
      kit.at(-0.7 + i * 0.35, 0, 0.02, 0, () => {
        kit.box(0, 0.05, 0, 0.26, 1, 0.045, color, { bevel: 0.02 });
        kit.triangle([-0.13, 1.05, 0.02], [0.13, 1.05, 0.02], [0, 1.32, 0], color);
        kit.box(0, 0.1, 0.03, 0.05, 0.9, 0.01, WHITE, FLAT);
      });
    });
  },
};

/** Nabíjecí stojany se stříškou; patří k technologickému parku. */
const chargers: Corner = {
  w: 3,
  d: 1.2,
  h: 1.5,
  draw: (kit) => {
    kit.box(0, 0, 0, 2.9, 0.04, 1.1, '#c3cccb', FLAT);
    for (const x of [-0.95, 0, 0.95]) {
      kit.box(x, 0.04, -0.2, 0.3, 0.82, 0.22, WHITE, { bevel: 0.03 });
      kit.box(x, 0.5, -0.085, 0.2, 0.2, 0.02, { color: '#49c6a5', glow: 1 }, FLAT);
      kit.box(x, 0.14, -0.085, 0.05, 0.3, 0.03, IRON, FLAT);
    }
    for (const x of [-1.3, 1.3]) kit.box(x, 0.04, -0.4, 0.07, 1.34, 0.07, IRON, FLAT);
    kit.box(0, 1.38, -0.1, 2.9, 0.06, 1, { color: '#2f4d73', top: '#5a86b8' }, FLAT);
  },
};

const PLANKS: Paint = { color: '#c9a06c', top: '#dcb988', surface: 'planks' };
const BED: Paint = { color: '#b9824f', top: SOIL };
const EARTH: Paint = { color: '#a98a68', top: '#c4a681' };

/** Komunitní zahrádka: trávník, záhony a keře. Parcel je hodně, proto co nejméně tvarů. */
function lotGarden(kit: Kit, random: Random, w: number, d: number): void {
  kit.box(0, 0, 0, w, 0.12, d, KERB, FLAT);
  kit.box(0, 0.03, 0, w - 0.24, 0.12, d - 0.24, LAWN, FLAT);
  const beds = Math.max(1, Math.floor((w - 0.8) / 1.5));
  for (let i = 0; i < beds; i++) {
    const x = (i - (beds - 1) / 2) * 1.5;
    kit.box(x, 0.1, -d * 0.18, 1.1, 0.22, d * 0.36, BED, FLAT);
    kit.at(x, 0, -d * 0.18, 0, () => blooms(kit, random, 0.9, d * 0.3, 0.32, 0.36));
  }
  kit.box(0, 0.3, d * 0.28, 1, 0.06, 0.3, TIMBER, FLAT);
  kit.box(0, 0.15, d * 0.28, 0.8, 0.15, 0.1, IRON, FLAT);
  for (const side of [-1, 1])
    kit.cylinder(side * (w / 2 - 0.5), 0.12, d * 0.3, 0.36, 0.24, 0.44, 7, SHRUB);
}

/** Připravené staveniště: hlína, prkna, cihly a pytle pod plachtou. */
function lotSite(kit: Kit, random: Random, w: number, d: number): void {
  kit.box(0, 0, 0, w, 0.06, d, EARTH, FLAT);
  const [x, z] = [w * 0.26, d * 0.2];
  for (let i = 0; i < 2; i++) {
    kit.at(-x, 0.06 + i * 0.16, -z, between(random, -0.09, 0.09), () =>
      kit.box(0, 0, 0, Math.min(1.7, w * 0.42), 0.14, 0.6, PLANKS, FLAT),
    );
  }
  kit.box(x, 0.06, -z, 0.8, 0.1, 0.8, TIMBER, FLAT);
  kit.box(
    x,
    0.16,
    -z,
    0.72,
    0.5,
    0.72,
    { color: '#c0634b', top: '#d57f64', surface: 'brick' },
    FLAT,
  );
  kit.box(x, 0.06, z, 0.95, 0.42, 0.7, { color: pickOne(random, ACCENTS) }, { bevel: 0.08 });
  kit.cylinder(-x, 0.06, z, 0.62, 0.08, 0.42, 9, '#dcc48f');
  // Pásky na sloupcích drží místo pohromadě i z výšky auta.
  for (const [px, pz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    kit.box(px * (w / 2 - 0.08), 0, pz * (d / 2 - 0.08), 0.09, 0.62, 0.09, '#f2b134', FLAT);
  }
  for (const side of [-1, 1]) {
    kit.box(0, 0.5, side * (d / 2 - 0.08), w - 0.2, 0.08, 0.03, WHITE, FLAT);
    kit.box(side * (w / 2 - 0.08), 0.5, 0, 0.03, 0.08, d - 0.2, WHITE, FLAT);
  }
}

/**
 * Parcela, na které dům teprve vyroste. Všechno leží uvnitř jeho půdorysu a pod střechou,
 * takže hotový dům zahrádku i staveniště sám schová.
 */
export function emptyLot(kit: Kit, random: Random, w: number, d: number): void {
  const draw = random() < 0.6 ? lotGarden : lotSite;
  draw(kit, random, w - LOT_INSET, d - LOT_INSET);
}

const LOT_INSET = 0.7;

/** Čím častěji je místo v seznamu, tím častěji ve čtvrti vznikne. */
export const CORNERS: Readonly<Record<Region, readonly Corner[]>> = {
  campus: [pocketPark, bikes, picnic, flowerBed, posterColumn, busStop],
  center: [cafe, pocketPark, fountain, stall, kiosk, posterColumn, flowerBed, busStop, pocketPark],
  finance: [pocketPark, cafe, fountain, bikes, flowerBed, kiosk, busStop, pocketPark],
  suburb: [flowerBed, picnic, pocketPark, busStop, bikes],
  techpark: [chargers, bikes, pocketPark, flowerBed, picnic, cafe],
  outskirts: [pocketPark, flowerBed, picnic, busStop, stall, rocks],
  country: [hayBales, sunflowers, rocks, beehives, sunflowers, picnic],
  coast: [surfboards, iceCream, rowingBoat, picnic, rocks, cafe],
  island: [cafe, flowerBed, picnic, surfboards, rocks, pocketPark],
};
