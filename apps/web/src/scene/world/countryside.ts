import type { Kit } from '../kit/Kit.ts';
import { mixHex } from '../kit/Kit.ts';
import { between, pickOne, type Random } from '../kit/random.ts';
import type { Building } from './buildings.ts';
import { onSide, pane, parasol, SKIN, solarRows } from './buildings.ts';

const WHITE = '#fbfbf8';
const TIMBER = ['#b9875c', '#a97850', '#c4966a'] as const;
const DECK = '#d9bd94';
const CANVAS = ['#d9826f', '#d8b262', '#6fa3a8', '#e9e2d6'] as const;
const WARM = '#ffe2a6';

/** Větrné turbíny: x, z, měřítko. Ty u cest stojí vždy mezi políčky, aby stožár nezakryl auto. */
export const TURBINES = [
  [230.5, 176, 1.15],
  [214, 170, 1],
  [263, 183, 1.3],
  [268, 224, 1.3],
  [266, 165, 1.1],
  [290, 200, 1.5],
  [244, 8, 1.1],
  [262, 2, 1],
  [226, 0, 1],
] as const;

/** Dřevěná chata s verandou do údolí. */
export function cabin(random: Random): Building {
  const wall = pickOne(random, TIMBER);
  const roof = pickOne(random, ['#7f8b98', '#6f8a6a', '#a3634f'] as const);
  return {
    w: 5.2,
    d: 5,
    h: 3.4,
    draw: (kit) => {
      kit.box(0, 0, 0.3, 4.6, 0.3, 4.4, DECK, { bevel: 0.03 });
      kit.box(0, 0.3, -0.5, 3.8, 1.35, 2.8, wall, { bevel: 0.04 });
      kit.gable(0, 1.65, -0.5, 3.8, 1.35, 2.8, roof, mixHex(wall, '#ffffff', 0.12), {
        overhang: 0.35,
      });
      kit.box(1.1, 1.9, -1, 0.45, 1.5, 0.45, '#b7aea2', { bevel: 0.04 });
      kit.at(0, 0.3, -0.5, 0, () =>
        onSide(kit, 0, 3.8, 2.8, () => {
          pane(kit, 0, 0, 0.72, 1.12, mixHex(wall, '#3f3029', 0.45));
          for (const x of [-1.15, 1.15]) {
            pane(kit, x, 0.35, 0.9, 0.72, WHITE);
            pane(kit, x, 0.41, 0.76, 0.6, { color: '#7fa0b3', glow: 0.8 }, SKIN * 2);
          }
        }),
      );
      for (let i = 0; i < 4; i++) {
        kit.box(-2.1 + i * 1.4, 0.3, 2.35, 0.09, 0.5, 0.09, WHITE, { bevel: 0 });
      }
      kit.box(-1.4, 0.76, 2.35, 1.5, 0.07, 0.07, WHITE, { bevel: 0 });
      kit.box(1.4, 0.76, 2.35, 1.5, 0.07, 0.07, WHITE, { bevel: 0 });
    },
  };
}

function tent(kit: Kit, x: number, z: number, rotation: number, color: string): void {
  kit.at(x, 0, z, rotation, () => {
    kit.gable(0, 0, 0, 1.9, 1.25, 1.7, color, mixHex(color, '#ffffff', 0.35), {
      overhang: 0.08,
      thickness: 0.04,
    });
  });
}

/** Tábořiště: stany kolem ohně, lavice z klád a obytný vůz. */
export const camp: Building = {
  w: 10,
  d: 8,
  h: 2,
  draw: (kit, random) => {
    CANVAS.forEach((color, i) => {
      const angle = Math.PI * (0.62 + i * 0.27);
      tent(kit, Math.cos(angle) * 3.3, -Math.sin(angle - Math.PI / 2) * 1.6 - 1, i * 0.4, color);
    });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      kit.ball(0.6 + Math.cos(a) * 0.42, 0.05, 1 + Math.sin(a) * 0.42, 0.13, '#a7a59f', {
        segments: 6,
        rings: 4,
      });
    }
    kit.cylinder(0.6, 0, 1, 0.22, 0.02, 0.62, 6, { color: '#f2a14a', glow: 1 });
    for (const [x, z, rotation] of [
      [-0.7, 1.6, 1.1],
      [1.9, 1.7, -1.1],
    ] as const) {
      kit.at(x, 0, z, rotation, () => kit.box(0, 0, 0, 1.4, 0.3, 0.32, '#9c7350', { bevel: 0.1 }));
    }
    kit.at(3.5, 0, 1.6, -0.35, () => {
      kit.box(0, 0.28, 0, 2.6, 1.25, 1.35, WHITE, { bevel: 0.18 });
      kit.box(0, 0.62, 0, 2.62, 0.16, 1.37, pickOne(random, CANVAS), { bevel: 0 });
      onSide(kit, 0, 2.6, 1.35, () => {
        pane(kit, -0.5, 0.95, 1.1, 0.42, { color: '#7fa0b3', glow: 0.7 }, SKIN * 2);
        pane(kit, 0.75, 0.34, 0.5, 1.05, '#dfe5e7');
      });
      for (const x of [-0.75, 0.75]) kit.box(x, 0, 0, 0.42, 0.42, 1.2, '#4b4f55', { bevel: 0.12 });
    });
  },
};

/** Výzkumná stanice větrné farmy: hala s panely na střeše a kopule hvězdárny. */
export const researchStation: Building = {
  w: 11,
  d: 7,
  h: 4.2,
  draw: (kit) => {
    kit.box(0, 0, 0, 10.6, 0.08, 6.6, '#e6e3da', { bevel: 0 });
    kit.box(-1.8, 0.08, -0.6, 6, 1.9, 4, '#eef3f4', { bevel: 0.1 });
    kit.box(-1.8, 1.98, -0.6, 5.4, 0.12, 3.4, '#cfd8da', { bevel: 0 });
    kit.at(-1.8, 2.1, -0.6, 0, () => solarRows(kit, 4.8, 3, 0.05, 3));
    kit.at(-1.8, 0.08, -0.6, 0, () =>
      onSide(kit, 0, 6, 4, () => {
        for (let i = 0; i < 6; i++) {
          pane(kit, -2.4 + i * 0.96, 0.45, 0.82, 0.95, { color: '#7fa0b3', glow: 0.85 });
        }
      }),
    );
    kit.cylinder(3.3, 0.08, 0, 1.75, 1.75, 1.7, 20, '#f5f6f3');
    kit.ball(3.3, 1.78, 0, 1.75, '#dbe4e6', { segments: 18, rings: 6, from: 0.5 });
    kit.at(3.3, 1.78, 0, 0.35, () =>
      kit.tilt(0, 0, 0, 'x', 0.5, () => kit.box(0, 0.2, 1.62, 0.7, 1.5, 0.12, '#59646f')),
    );
    kit.box(3.3, 0.08, 1.7, 0.7, 1.15, 0.2, '#3f8f95', { bevel: 0.03 });
  },
};

/** Pole solárních panelů na louce. */
export const solarField: Building = {
  w: 13,
  d: 8,
  h: 1.4,
  draw: (kit) => {
    for (const x of [-3.2, 3.2]) kit.at(x, 0, 0, 0, () => solarRows(kit, 5.8, 7.4, 0.35, 4));
    kit.box(0, 0, 0, 0.7, 0.75, 1.2, '#e3eaec', { bevel: 0.05 });
  },
};

/** Louka velké oslavy: bílý stan, stoly, slunečníky a girlandy s praporky mezi sloupy. */
export const party: Building = {
  w: 13,
  d: 9,
  h: 3.6,
  draw: (kit, random) => {
    kit.at(-2.6, 0, -1.6, 0, () => {
      for (const [x, z] of [
        [-2.9, -1.7],
        [2.9, -1.7],
        [-2.9, 1.7],
        [2.9, 1.7],
      ] as const)
        kit.cylinder(x, 0, z, 0.07, 0.07, 1.75, 6, WHITE, null);
      kit.frustum(0, 1.75, 0, [6.4, 4], [0.1, 0.1], 1.5, { color: '#f1ece0', top: WHITE });
      for (let i = 0; i < 16; i++) {
        const x = -3 + i * 0.4;
        const color = pickOne(random, CANVAS);
        kit.triangle([x - 0.2, 1.75, 2.01], [x, 1.4, 2.03], [x + 0.2, 1.75, 2.01], color);
      }
      for (const z of [-0.8, 0.7]) kit.box(0, 0, z, 4.4, 0.6, 0.7, WHITE, { bevel: 0.03 });
      kit.cylinder(0, 0.6, 0.7, 0.3, 0.3, 0.22, 12, '#f0b8b0');
      kit.cylinder(0, 0.82, 0.7, 0.2, 0.2, 0.2, 12, WHITE);
    });
    parasol(kit, 3, 0, 2.6, '#d9826f');
    parasol(kit, 5, 0, 1.2, '#6fa3a8');
    for (const [x, z] of [
      [3, 2.6],
      [5, 1.2],
    ] as const)
      kit.cylinder(x, 0, z, 0.5, 0.5, 0.5, 12, WHITE);
    const poles = [
      [1.4, -3.6],
      [6, -3.4],
      [6.1, 3.8],
      [0.6, 3.9],
    ] as const;
    poles.forEach(([x, z], i) => {
      kit.cylinder(x, 0, z, 0.06, 0.05, 2.9, 6, '#a97850', null);
      const [nx, nz] = poles[(i + 1) % poles.length] ?? [x, z];
      const flags = 9;
      for (let j = 0; j < flags; j++) {
        const at = (k: number) => {
          const t = k / flags;
          return [x + (nx - x) * t, 2.85 - Math.sin(t * Math.PI) * 0.65, z + (nz - z) * t] as const;
        };
        const [a, b] = [at(j + 0.12), at(j + 0.88)];
        const tip = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.42, (a[2] + b[2]) / 2] as const;
        const color = CANVAS[j % CANVAS.length] ?? WHITE;
        // Praporek je vidět z obou stran.
        kit.triangle(a, tip, b, color);
        kit.triangle(b, tip, a, color);
        kit.ball(a[0], a[1], a[2], 0.05, { color: WARM, glow: 1 }, { segments: 5, rings: 3 });
      }
    });
    for (let i = 0; i < 9; i++) {
      const [x, z] = [1.2 + between(random, -0.35, 0.35), 0.2 + between(random, -0.35, 0.35)];
      const y = 1.5 + between(random, 0, 0.8);
      kit.ball(x, y, z, 0.24, pickOne(random, CANVAS), { segments: 8, rings: 6 });
      kit.cylinder(1.2, 0, 0.2, 0.012, 0.012, y - 0.1, 3, WHITE, null);
    }
  },
};

/** Molo do jezera s přivázanými loďkami; `z` roste od břehu na vodu. */
export function jetty(kit: Kit, x: number, z: number, length: number): void {
  kit.box(x, -0.05, z + length / 2, 1.3, 0.12, length, DECK, { bevel: 0.02 });
  kit.box(x, -0.05, z + length, 3.4, 0.12, 1.5, DECK, { bevel: 0.02 });
  for (let i = 0; i <= 3; i++) {
    for (const side of [-0.55, 0.55])
      kit.cylinder(
        x + side,
        -1.6,
        z + 0.6 + (i * length) / 3.4,
        0.07,
        0.07,
        1.9,
        6,
        '#a97850',
        null,
      );
  }
  CANVAS.slice(0, 3).forEach((color, i) => {
    const side = i === 1 ? 1 : -1;
    kit.at(x + side * 1.35, -0.55, z + 1.6 + i * 1.1, side * 0.12, () => {
      kit.frustum(0, 0, 0, [0.45, 1.3], [0.75, 1.75], 0.34, color);
      kit.box(0, 0.3, 0, 0.52, 0.05, 1.4, '#8d6a49', { bevel: 0 });
      for (const seat of [-0.35, 0.35]) kit.box(0, 0.34, seat, 0.62, 0.05, 0.2, DECK, { bevel: 0 });
    });
  });
}
