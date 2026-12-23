import type { Kit } from '../kit/Kit.ts';
import { mixHex } from '../kit/Kit.ts';
import { hedge, pane, SKIN } from '../world/buildings.ts';
import type { HouseModel } from './model.ts';
import {
  type Body,
  bar,
  bicycle,
  DECK,
  disc,
  entrance,
  fence,
  flowers,
  glass,
  ground,
  IRON,
  LAWN,
  lounger,
  mailbox,
  onWall,
  opening,
  PAVING,
  parasolAt,
  patch,
  path,
  railing,
  shrub,
  solid,
  steps,
  tree,
  WHITE,
  WOOD,
} from './parts.ts';

/** Tři vysoké domky v řadě, každý s jiným štítem; hráči patří prostřední. */
const rowhouse: HouseModel = {
  h: 4.9,
  solar: [
    { x: -1.98, y: 4.02, z: -0.75, w: 2.2, d: 0.86, tilt: 0.92, turn: -Math.PI / 2 },
    { x: -0.82, y: 4.02, z: -0.75, w: 2.2, d: 0.86, tilt: 0.92, turn: Math.PI / 2 },
  ],
  annex: { x: 2.65, y: 0.05, z: 0, w: 2.4, d: 5 },
  flag: [-3.6, 2.9],
  annexWall: '#fbf1dc',
  draw(kit, { random, accent }) {
    ground(kit, 8, 6.6, LAWN);
    const roof = { color: '#a8584a', top: '#c97a66' };
    const units = [
      { x: -2.95, h: 2.75, wall: '#7fada4', door: '#f0c878' },
      { x: -1.4, h: 3.35, wall: '#fbf1dc', door: accent },
      { x: 0.15, h: 2.75, wall: '#e08d74', door: '#4f7f8c' },
    ] as const;
    for (const [i, { x, h, wall, door }] of units.entries()) {
      const isOwned = i === 1;
      const front = isOwned ? 0.12 : 0;
      const body: Body = { x, y: 0.24, z: -0.75 + front / 2, w: 1.52, h, d: 2.6 + front };
      const skin = { color: wall, surface: i === 1 ? 'plaster' : 'brick' } as const;
      solid(kit, body, skin, 0.03);
      bar(kit, x, 0, -0.75 + front / 2, 1.54, 0.26, 2.66 + front, '#a9a49b');
      const top = 0.24 + h;
      if (isOwned) {
        kit.at(x, top, -0.75, Math.PI / 2, () =>
          kit.gable(0, 0, 0, 2.7, 1.02, 1.52, roof, skin, { overhang: 0.1 }),
        );
      } else {
        kit.at(x, top, -0.85, Math.PI / 2, () =>
          kit.gable(0, 0, 0, 2.3, 0.86, 1.5, roof, skin, { overhang: 0.02 }),
        );
        // Stupňovitý štít
        for (const [step, w] of [1.52, 1.1, 0.66, 0.3].entries()) {
          bar(kit, x, top + step * 0.26, 0.47, w, 0.26, 0.2, wall);
          bar(kit, x, top + step * 0.26 + 0.24, 0.47, w + 0.05, 0.05, 0.25, WHITE);
        }
      }
      onWall(kit, body, 0, () => {
        entrance(kit, random, -0.38, 0, door, 0.42);
        // Arkýř v přízemí, nad ním okna s truhlíky
        opening(kit, random, 0.34, 0.24, 0.52, 0.72, { columns: 2, rows: 2 });
        for (const y of isOwned ? [1.28, 2.28] : [1.28, 2.08]) {
          for (const wx of [-0.38, 0.34]) opening(kit, random, wx, y, 0.4, 0.6, { rows: 2 });
        }
        if (isOwned) {
          disc(kit, 0, h + 0.4, 0.23, WHITE, SKIN);
          disc(kit, 0, h + 0.4, 0.17, glass(random), SKIN * 2);
          for (const wx of [-0.38, 0.34]) {
            flowers(kit, random, wx, 1.12, 0.1, 0.52, 0.15, { box: WHITE, h: 0.09, count: 4 });
          }
        }
      });
      onWall(kit, body, i === 0 ? 3 : 1, () => {
        if (isOwned) return;
        for (const y of [0.4, 1.4]) opening(kit, random, 0, y, 0.4, 0.6, { rows: 2 });
      });
      steps(kit, x - 0.38, 0.72 + front, 0.62, 2, PAVING);
      path(kit, x - 0.38, 1.15, 3.15, 0.5);
      kit.box(x + 0.42, top + 0.2, -1.5, 0.34, 1.05, 0.34, mixHex(wall, '#6a4a40', 0.35), {
        bevel: 0,
      });
      hedge(kit, x + 0.3, 2.85, 0.7, 0.26, 0.32);
      shrub(kit, x + 0.38, 1.25, 0.26);
    }
    mailbox(kit, -2.12, 2.85, accent);
    tree(kit, -3.45, 1.9, 0.36, { h: 0.75, leaves: { color: '#d989a0', top: '#ffd3da' } });
  },
  idle(kit, { random }) {
    // Zahrádka se sušákem na prádlo
    for (const x of [1.75, 3.5]) bar(kit, x, 0, -0.5, 0.07, 1.05, 0.07, WHITE);
    bar(kit, 2.62, 0.98, -0.5, 1.8, 0.025, 0.025, IRON);
    for (const [i, color] of ['#e88968', WHITE, '#6fb0ad', '#f0c878'].entries()) {
      bar(kit, 2.02 + i * 0.4, 0.5 + (i % 2) * 0.1, -0.5, 0.32, 0.48 - (i % 2) * 0.1, 0.03, color);
    }
    flowers(kit, random, 2.6, 0.03, 1.2, 1.7, 0.5, { box: WOOD });
    tree(kit, 3.1, -2.2, 0.7, { fruit: '#e4574a' });
    shrub(kit, 3.5, 2.6, 0.32);
  },
};

const BLUE_ROOF = { color: '#3f6d8f', top: '#6f9dbb' } as const;

/** Dům jako z dětského obrázku: žluté stěny, modrá střecha, veranda, garáž a laťkový plot. */
const family: HouseModel = {
  h: 4.2,
  solar: [{ x: 0.06, y: 2.98, z: -0.13, w: 1.45, d: 1.35, tilt: 0.75 }],
  annex: { x: 2.75, y: 0.05, z: -0.15, w: 2.5, d: 5.1 },
  flag: [-3.85, 3.1],
  annexWall: '#fae4a6',
  draw(kit, { random, accent }) {
    const wall = { color: '#f8d687', surface: 'planks' } as const;
    ground(kit, 8.4, 7, LAWN);
    // Garáž s příjezdem
    const garage = solid(kit, { x: -3.2, y: 0, z: -0.75, w: 1.5, h: 1.3, d: 2.6 }, wall);
    kit.at(-3.2, 1.3, -0.75, Math.PI / 2, () =>
      kit.gable(0, 0, 0, 2.6, 0.62, 1.5, BLUE_ROOF, wall, { overhang: 0.1 }),
    );
    onWall(kit, garage, 0, () => {
      pane(kit, 0, 0, 1.2, 1.1, WHITE);
      for (let i = 0; i < 4; i++) pane(kit, 0, 0.03 + i * 0.255, 1.06, 0.235, '#dbe4e8', SKIN * 2);
      disc(kit, 0, 1.52, 0.12, WHITE, SKIN, 10);
    });
    patch(kit, -3.2, 2, 1.25, 2.9, 0.062, '#d9d4c8');
    // Hlavní dům
    kit.box(-0.85, 0, -0.95, 3.3, 0.18, 2.8, '#c8beae', { bevel: 0.03 });
    const main = solid(kit, { x: -0.85, y: 0.14, z: -0.95, w: 3.2, h: 2.06, d: 2.7 }, wall);
    kit.gable(-0.85, 2.2, -0.95, 3.2, 1.28, 2.7, BLUE_ROOF, wall, { overhang: 0.2 });
    // Rizalit se štítem do ulice
    const bay = solid(kit, { x: -1.62, y: 0.14, z: 0.35, w: 1.46, h: 2.06, d: 1.3 }, wall);
    kit.at(-1.62, 2.2, 0, Math.PI / 2, () =>
      kit.gable(0, 0, 0, 2, 0.98, 1.46, BLUE_ROOF, WHITE, { overhang: 0.14 }),
    );
    onWall(kit, bay, 0, () => {
      opening(kit, random, 0, 0.36, 0.86, 0.66, { columns: 3, rows: 2 });
      opening(kit, random, 0, 1.34, 0.74, 0.56, { columns: 2, rows: 2 });
      disc(kit, 0, 2.4, 0.2, '#e9d3a0', SKIN);
      disc(kit, 0, 2.4, 0.15, glass(random), SKIN * 2);
      flowers(kit, random, 0, 0.12, 0.1, 0.96, 0.16, { box: WHITE, h: 0.13, count: 6 });
    });
    onWall(kit, main, 0, () => {
      entrance(kit, random, 0.32, 0.04, accent, 0.5);
      opening(kit, random, 1.12, 0.36, 0.5, 0.56, { columns: 2 });
      for (const x of [0.36, 1.12])
        opening(kit, random, x, 1.36, 0.46, 0.52, { columns: 2, rows: 2 });
    });
    onWall(kit, main, 1, () => {
      for (const y of [0.36, 1.36]) {
        for (const x of [-0.65, 0.65])
          opening(kit, random, x, y, 0.46, 0.54, { columns: 2, rows: 2 });
      }
    });
    // Veranda
    bar(kit, -0.08, 0, 0.92, 1.66, 0.16, 1.06, '#e9dcc3');
    kit.quad(
      [-0.95, 1.24, 1.56],
      [0.86, 1.24, 1.56],
      [0.86, 1.46, 0.4],
      [-0.95, 1.46, 0.4],
      BLUE_ROOF,
    );
    bar(kit, -0.045, 1.15, 1.5, 1.8, 0.1, 0.08, WHITE);
    for (const x of [-0.8, 0, 0.7]) kit.cylinder(x, 0.16, 1.4, 0.06, 0.05, 1, 6, WHITE, null);
    railing(kit, 0.36, 0.2, 1.4, 0.62, 0, WHITE, 0.26);
    kit.box(0.2, 2.75, -1.7, 0.42, 1.25, 0.42, '#c97a62', { bevel: 0.03 });
    kit.box(0.2, 4, -1.7, 0.52, 0.1, 0.52, WHITE, { bevel: 0.02 });
    // Zahrada před domem
    path(kit, -0.52, 1.5, 3.3, 0.62);
    fence(kit, -1.68, 3.3, 1.6, 0);
    fence(kit, 1.9, 3.3, 4, 0);
    mailbox(kit, 0.02, 3.12, accent);
    shrub(kit, -2.2, 1.35, 0.27);
    shrub(kit, 0.9, 1.85, 0.3);
    flowers(kit, random, 1.02, 0.03, 0.55, 0.3, 1.5, { box: '#c8beae' });
  },
  idle(kit) {
    // Houpačky a strom s pneumatikou
    const red = '#e4574a';
    for (const x of [1.95, 3.55]) {
      for (const side of [-1, 1]) {
        kit.tilt(x, 0, -0.4 + side * 0.42, 'x', -side * 0.3, () =>
          bar(kit, 0, 0, 0, 0.08, 1.42, 0.08, red),
        );
      }
    }
    bar(kit, 2.75, 1.33, -0.4, 1.72, 0.08, 0.08, red);
    for (const [x, z] of [
      [2.4, -0.4],
      [3.1, -0.25],
    ] as const) {
      for (const side of [-0.13, 0.13]) bar(kit, x + side, 0.42, z, 0.02, 0.92, 0.02, IRON);
      bar(kit, x, 0.38, z, 0.36, 0.05, 0.2, '#f0b85c');
    }
    kit.cylinder(2.7, 0.03, 1.55, 0.72, 0.72, 0.13, 10, '#6fb0ad', '#f3dfae');
    kit.cylinder(2.5, 0.14, 1.6, 0.2, 0.08, 0.2, 7, '#ecd49a');
    tree(kit, 3.3, -2.4, 0.85, { fruit: '#e4574a' });
  },
};

const LOG = '#80563a';
const JOINT = '#efe0c2';

/** Roubenka: tmavé trámy se světlými spárami, vyřezávaný štít a muškáty v oknech. */
const cottage: HouseModel = {
  h: 4.1,
  solar: [{ x: -0.62, y: 2.55, z: -0.75, w: 2.7, d: 1.5, tilt: 0.88, turn: Math.PI / 2 }],
  annex: { x: 2.7, y: 0.05, z: 0, w: 2.3, d: 5 },
  flag: [-3.6, 3],
  annexWall: '#9a6b49',
  draw(kit, { random, accent }) {
    ground(kit, 8, 6.8, '#a6c97e');
    const [x, z, w, d] = [-1.45, -0.75, 2.9, 3.5];
    kit.box(x, 0, z, w + 0.14, 0.34, d + 0.14, '#ece5d6', { bevel: 0.04 });
    const body: Body = { x, y: 0.34, z, w, h: 1.22, d };
    solid(kit, body, LOG, 0.03);
    for (const side of [0, 1, 3] as const) {
      onWall(kit, body, side, (span) => {
        for (let i = 0; i < 5; i++) pane(kit, 0, 0.16 + i * 0.225, span - 0.02, 0.055, JOINT, SKIN);
      });
    }
    onWall(kit, body, 0, () => {
      for (const wx of [-0.92, 0.92]) {
        cottageWindow(kit, random, wx, 0.36);
      }
      pane(kit, 0, 0, 0.66, 1.06, JOINT, SKIN * 2);
      pane(kit, 0, 0, 0.52, 0.98, accent, SKIN * 3);
      disc(kit, 0, 0.72, 0.1, '#ffeec2', SKIN * 4, 8);
    });
    onWall(kit, body, 1, () => {
      for (const wx of [-0.95, 0.35]) cottageWindow(kit, random, wx, 0.36);
    });
    // Lomenice: prkna štítu kladená do vzoru
    const [y, h] = [1.56, 2.1];
    const roof = { color: '#6b5848', top: '#94806a' };
    kit.at(x, y, z, Math.PI / 2, () =>
      kit.gable(
        0,
        0,
        0,
        d,
        h,
        w,
        roof,
        { color: '#a87447', surface: 'planks' },
        { overhang: 0.34, thickness: 0.15 },
      ),
    );
    kit.at(x, y, z + d / 2, 0, () => {
      kit.flat(() => {
        for (let i = 0; i < 6; i++) {
          const [t0, t1] = [i / 6.4, (i + 0.5) / 6.4];
          const at = (t: number, side: number) => (w / 2) * (1 - t) * side * 0.96;
          for (const side of [-1, 1]) {
            const [a, b, c, e] = [
              [0, t0 * h * 0.9, SKIN],
              [at(t0, side), t0 * h * 0.62, SKIN],
              [at(t1, side), t1 * h * 0.62, SKIN],
              [0, t1 * h * 0.9, SKIN],
            ] as [number, number, number][];
            if (!a || !b || !c || !e) continue;
            if (side > 0) kit.quad(a, b, c, e, JOINT);
            else kit.quad(b, a, e, c, JOINT);
          }
        }
      });
      bar(kit, 0, -0.06, 0.05, w + 0.1, 0.12, 0.12, JOINT);
      cottageWindow(kit, random, 0, 0.42, 0.34);
    });
    kit.box(x - 0.55, 2.5, z - 0.8, 0.46, 1.5, 0.46, '#f0e8da', { bevel: 0.03 });
    kit.box(x - 0.55, 4, z - 0.8, 0.58, 0.1, 0.58, '#a8584a', { bevel: 0.02 });
    // Studna se stříškou
    const [sx, sz] = [-3.25, 1.75];
    kit.cylinder(sx, 0, sz, 0.42, 0.4, 0.45, 9, '#c9c3b6', '#4f8da0');
    for (const side of [-0.4, 0.4]) bar(kit, sx + side, 0.3, sz, 0.08, 1, 0.08, LOG);
    kit.gable(sx, 1.24, sz, 0.9, 0.36, 0.86, roof, LOG, { overhang: 0.1, thickness: 0.05 });
    bar(kit, sx, 0.72, sz, 0.18, 0.2, 0.18, WOOD);
    // Dříví pod přesahem střechy, slunečnice a plot
    for (let i = 0; i < 5; i++) {
      for (let row = 0; row < 3 - (i % 2); row++) {
        kit.at(0.3, 0.12 + row * 0.2, -1.9 + i * 0.22, Math.PI / 2, () =>
          kit.tilt(0, 0, 0, 'x', 0, () =>
            bar(kit, 0, 0, 0, 0.19, 0.18, 0.5, i % 2 ? '#d9b283' : WOOD),
          ),
        );
      }
    }
    path(kit, x, 1.15, 3.2, 0.7);
    fence(kit, -2.95, 3.2, 1.9, 0, '#b48a5f', 0.38);
    fence(kit, 1.45, 3.2, 4.6, 0, '#b48a5f', 0.38);
    for (const [fx, fh] of [
      [-0.35, 0.95],
      [0.05, 1.15],
      [0.45, 0.88],
    ] as const) {
      bar(kit, fx, 0, 2.55, 0.05, fh, 0.05, '#6d9f5c');
      kit.at(fx, fh, 2.6, 0, () => {
        disc(kit, 0, 0, 0.2, '#f6c13c', 0.02, 9);
        disc(kit, 0, 0, 0.1, '#7a4f2c', 0.035, 7);
      });
      shrub(kit, fx, 2.55, 0.13, 0.12);
    }
  },
  idle(kit, { random }) {
    tree(kit, 2.9, -1.6, 0.92, { fruit: '#e4574a', h: 1.1 });
    tree(kit, 2.1, 0.9, 0.62, { fruit: '#e4574a', h: 0.85 });
    flowers(kit, random, 3.1, 0.03, 2.2, 1.1, 0.7, { box: '#8b6a4a' });
    kit.at(3.35, 0, 0.55, 0.4, () => {
      kit.box(0, 0, 0, 0.52, 0.4, 0.52, WOOD, { bevel: 0.02 });
      for (const [dx, dz] of [
        [-0.12, 0.1],
        [0.13, 0.08],
        [0, -0.12],
      ] as const) {
        kit.ball(dx, 0.42, dz, 0.12, '#e4574a', { segments: 6, rings: 3 });
      }
    });
  },
};

/** Malé okno s bílým rámem, okenicemi a muškáty. */
function cottageWindow(kit: Kit, random: () => number, x: number, y: number, size = 0.4): void {
  opening(kit, random, x, y, size, size * 1.18, { columns: 2, rows: 2, border: 0.06 });
  for (const side of [-1, 1]) {
    pane(
      kit,
      x + side * (size * 0.5 + 0.15),
      y - 0.04,
      0.15,
      size * 1.18 + 0.08,
      '#5d8f6b',
      SKIN * 3,
    );
  }
  bar(kit, x, y - 0.17, 0.08, size + 0.12, 0.1, 0.14, WOOD);
  for (let i = 0; i < 4; i++) {
    kit.ball(x + ((i + 0.5) / 4 - 0.5) * (size + 0.08), y - 0.03, 0.1, 0.075, '#ea4b43', {
      segments: 5,
      rings: 2,
      from: 0.3,
    });
  }
}

const TEAL = '#2f8f95';
const ORANGE = '#ee8a45';

/** Dva lodní kontejnery do kříže, na spodním je střešní terasa. */
const container: HouseModel = {
  h: 3.4,
  solar: [{ x: -0.55, y: 3.14, z: -0.55, w: 1.5, d: 2.7, tilt: 0.06 }],
  annex: { x: 2.7, y: 0.05, z: 0, w: 2.3, d: 5 },
  flag: [-3.6, 2.9],
  annexWall: '#eadfcb',
  draw(kit, { random, accent }) {
    ground(kit, 8, 6.6, '#b3cd86');
    const lower: Body = { x: -1.35, y: 0.22, z: -0.95, w: 4.7, h: 1.4, d: 1.75 };
    for (const x of [-3.3, -1.35, 0.6]) bar(kit, x, 0, -0.95, 0.4, 0.24, 1.6, '#a9a49b');
    crate(kit, lower, TEAL, [0, 1, 3]);
    onWall(kit, lower, 0, () => {
      opening(kit, random, -1.05, 0.12, 1.5, 1.08, { columns: 3, border: 0.07 });
      pane(kit, 1.72, 0.02, 0.76, 1.24, WHITE, SKIN * 3);
      pane(kit, 1.72, 0.02, 0.6, 1.12, accent, SKIN * 4);
      disc(kit, 1.72, 0.8, 0.13, glass(random), SKIN * 5, 10);
    });
    onWall(kit, lower, 3, () => opening(kit, random, 0, 0.36, 0.8, 0.66, { columns: 2 }));
    const upper: Body = { x: -0.55, y: 1.64, z: -0.4, w: 1.8, h: 1.42, d: 4 };
    crate(kit, upper, ORANGE, [1, 3]);
    onWall(kit, upper, 0, () => {
      pane(kit, 0, 0.1, 1.56, 1.2, WHITE);
      pane(kit, 0, 0.16, 1.44, 1.08, { color: '#f0d9a4', top: '#a9c6d4', glow: 0.96 }, SKIN * 2);
      for (const x of [-0.24, 0.24]) pane(kit, x, 0.16, 0.04, 1.08, WHITE, SKIN * 3);
    });
    onWall(kit, upper, 3, () => opening(kit, random, -0.6, 0.3, 1.1, 0.8, { columns: 2 }));
    onWall(kit, upper, 1, () => opening(kit, random, 0.7, 0.3, 1, 0.8, { columns: 2 }));
    // Podpora předsunutého pokoje a terasa z prken
    for (const x of [-1.32, 0.22]) kit.cylinder(x, 0.1, 1.42, 0.06, 0.06, 1.56, 6, WHITE, null);
    kit.box(-0.95, 0, 0.95, 4.2, 0.16, 2, DECK, { bevel: 0.03 });
    for (let i = 1; i < 6; i++) patch(kit, -0.95, -0.05 + i * 0.33, 4.15, 0.025, 0.167, '#b98f62');
    // Střešní terasa na spodním kontejneru
    patch(kit, -2.6, -0.95, 2.1, 1.62, 1.635, DECK);
    railing(kit, -2.6, 1.63, -0.12, 2.1, 0, { color: '#a9c9d6', top: '#dcebf0' }, 0.32);
    railing(kit, -3.64, 1.63, -0.95, 1.66, Math.PI / 2, { color: '#a9c9d6', top: '#dcebf0' }, 0.32);
    parasolAt(kit, -2.75, 1.63, -1.05, '#f6c64f', 0.68);
    lounger(kit, -2.05, 1.64, -0.8, 0.15, WHITE);
    // Schodiště nahoru podél boku
    for (let i = 0; i < 7; i++) {
      bar(kit, 1.18 + 0.02, 0.18 + i * 0.21, 0.72 - i * 0.26, 0.42, 0.06, 0.27, IRON);
    }
    for (const [x, r] of [
      [-2.75, 0.24],
      [-2.2, 0.18],
    ] as const) {
      kit.cylinder(x, 0.16, 1.6, 0.15, 0.2, 0.26, 7, WHITE, '#7a5b45');
      shrub(kit, x, 1.6, r, 0.38);
    }
    bicycle(kit, 0.62, 1.55, 0.2, '#e4574a');
    path(kit, 0.36, 2, 3.2, 0.62);
    tree(kit, -3.35, -2.5, 0.62);
  },
  idle(kit) {
    // Ohniště s kládami a houpací síť
    kit.cylinder(2.6, 0.03, 1.4, 0.46, 0.42, 0.18, 9, '#a9a49b', '#4b4038');
    for (const [dx, turn] of [
      [-0.05, 0.4],
      [0.05, -0.7],
    ] as const) {
      kit.at(2.6 + dx, 0.2, 1.4, turn, () => bar(kit, 0, 0, 0, 0.6, 0.09, 0.09, '#8b6242'));
    }
    kit.cylinder(
      2.6,
      0.26,
      1.4,
      0.15,
      0,
      0.36,
      5,
      { color: '#ff8a3c', top: '#ffd76a', glow: 0.9 },
      null,
    );
    for (const [x, z, turn] of [
      [1.85, 1.75, 1.2],
      [3.3, 1.75, -1.2],
      [2.6, 2.35, 0],
    ] as const) {
      kit.at(x, 0.03, z, turn, () =>
        kit.box(0, 0, 0, 0.75, 0.22, 0.24, '#9a7350', { bevel: 0.06 }),
      );
    }
    tree(kit, 2, -2, 0.62);
    tree(kit, 3.45, -1.2, 0.7);
    kit.quad(
      [2.1, 0.75, -1.8],
      [2.75, 0.42, -1.3],
      [2.85, 0.42, -1.75],
      [2.15, 0.75, -2],
      '#f6c64f',
    );
    kit.quad(
      [2.75, 0.42, -1.3],
      [3.35, 0.75, -1.1],
      [3.4, 0.75, -1.3],
      [2.85, 0.42, -1.75],
      '#ef7d6b',
    );
  },
};

/** Kontejner: rám s rohovými kostkami a trapézové vlny na stěnách. */
function crate(kit: Kit, body: Body, color: string, sides: readonly (0 | 1 | 3)[]): void {
  solid(kit, body, color, 0.02);
  const dark = mixHex(color, '#1f2a37', 0.22);
  for (const side of sides) {
    onWall(kit, body, side, (span) => {
      const waves = Math.round(span / 0.21);
      for (let i = 0; i < waves; i++) {
        pane(kit, ((i + 0.5) / waves - 0.5) * (span - 0.2), 0.12, 0.085, body.h - 0.24, dark);
      }
    });
  }
  const { x, y, z, w, h, d } = body;
  for (const level of [y, y + h - 0.1]) {
    for (const sz of [-1, 1]) bar(kit, x, level, z + (sz * d) / 2, w + 0.05, 0.1, 0.07, dark);
    for (const sx of [-1, 1]) bar(kit, x + (sx * w) / 2, level, z, 0.07, 0.1, d + 0.05, dark);
  }
}

const RED = '#c2503f';

/** Červená stodola s lomenou střechou, silo, vodní čerpadlo na vítr a zelená střecha statku. */
const farm: HouseModel = {
  h: 5,
  solar: [{ x: 0.35, y: 2.2, z: 0.03, w: 2.1, d: 1.15, tilt: 0.55 }],
  annex: { x: 3.05, y: 0.05, z: 0.2, w: 2.5, d: 5.2 },
  flag: [-4.05, 3.3],
  annexWall: '#f8f0e0',
  draw(kit, { random, accent }) {
    ground(kit, 9, 7.4, '#adcb7c');
    // Stodola: lomená střecha, štítem k silnici
    const [bx, bz, bw, bd] = [-2.35, -0.7, 2.7, 3.7];
    const barn = solid(kit, { x: bx, y: 0, z: bz, w: bw, h: 1.55, d: bd }, RED, 0.03);
    bar(kit, bx, 0, bz, bw + 0.08, 0.16, bd + 0.08, '#b9b2a5');
    const roof = { color: '#5f6d79', top: '#8694a0' };
    const profile = [
      [bw / 2 + 0.16, 1.44],
      [bw / 2 - 0.42, 2.62],
      [0, 3.3],
    ] as const;
    const [zf, zb] = [bz + bd / 2, bz - bd / 2];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const [[x0, y0], [x1, y1]] = [profile[i] ?? [0, 0], profile[i + 1] ?? [0, 0]];
        const [f, b] = [zf + 0.2, zb - 0.2];
        const [near, far] = side > 0 ? [f, b] : [b, f];
        kit.quad(
          [bx + x0 * side, y0, near],
          [bx + x0 * side, y0, far],
          [bx + x1 * side, y1, far],
          [bx + x1 * side, y1, near],
          i === 0 ? roof : { color: '#77858f', top: '#9aa7b1' },
        );
        // Bílá závětrná prkna kreslí siluetu štítu
        const [l, r] = side > 0 ? [1, 0] : [0, 1];
        const ends = [
          [bx + x0 * side, y0],
          [bx + x1 * side, y1],
        ] as const;
        const [p, q] = [ends[l] ?? [0, 0], ends[r] ?? [0, 0]];
        kit.quad(
          [p[0], p[1] - 0.13, f],
          [q[0], q[1] - 0.13, f],
          [q[0], q[1] + 0.03, f],
          [p[0], p[1] + 0.03, f],
          WHITE,
        );
      }
    }
    for (const [z, s] of [
      [zf, 1],
      [zb, -1],
    ] as const) {
      const [x0, x1] = [(bw / 2) * s, (bw / 2 - 0.42) * s];
      kit.quad([bx - x0, 1.55, z], [bx + x0, 1.55, z], [bx + x1, 2.6, z], [bx - x1, 2.6, z], RED);
      kit.triangle([bx - x1, 2.6, z], [bx + x1, 2.6, z], [bx, 3.27, z], RED);
    }
    onWall(kit, barn, 0, () => {
      pane(kit, 0, 0, 1.52, 1.42, WHITE);
      for (const side of [-1, 1]) {
        const cx = side * 0.36;
        pane(kit, cx, 0.05, 0.66, 1.3, mixHex(RED, '#5a2018', 0.35), SKIN * 2);
        kit.flat(() => {
          const [a, b, z] = [cx - 0.33, cx + 0.33, SKIN * 3];
          kit.quad([a, 0.05, z], [a + 0.1, 0.05, z], [b, 1.35, z], [b - 0.1, 1.35, z], WHITE);
          kit.quad([b - 0.1, 0.05, z], [b, 0.05, z], [a + 0.1, 1.35, z], [a, 1.35, z], WHITE);
        });
      }
      pane(kit, 0, 1.9, 0.6, 0.62, WHITE);
      pane(kit, 0, 1.95, 0.48, 0.5, { color: '#5d4636', glow: 0.7 }, SKIN * 2);
      bar(kit, 0, 2.66, 0.3, 0.07, 0.07, 0.6, WOOD);
    });
    // Statek s trávou na střeše
    const home = solid(kit, { x: 0.35, y: 0, z: -0.55, w: 2.5, h: 1.4, d: 2.1 }, '#fbf3e4');
    kit.gable(0.35, 1.4, -0.55, 2.5, 0.72, 2.1, { color: '#6fa257', top: '#a5cf7e' }, '#c79a6a', {
      overhang: 0.2,
      thickness: 0.16,
    });
    onWall(kit, home, 0, () => {
      entrance(kit, random, 0, 0, accent, 0.48);
      for (const x of [-0.78, 0.78]) {
        opening(kit, random, x, 0.42, 0.48, 0.56, { columns: 2, rows: 2 });
        flowers(kit, random, x, 0.26, 0.08, 0.6, 0.14, { box: WOOD, h: 0.09, count: 4 });
      }
    });
    onWall(kit, home, 1, () => opening(kit, random, 0, 0.42, 0.6, 0.56, { columns: 2, rows: 2 }));
    // Silo
    const [sx, sz] = [-0.4, -2.55];
    kit.cylinder(sx, 0, sz, 0.62, 0.62, 3, 12, '#eef0ec', null);
    for (const y of [0.75, 1.5, 2.25])
      kit.cylinder(sx, y, sz, 0.635, 0.635, 0.06, 12, '#b9c3c8', null);
    kit.ball(
      sx,
      3,
      sz,
      0.62,
      { color: '#8fa1ac', top: '#c9d4da' },
      { segments: 12, rings: 3, from: 0.5 },
    );
    windPump(kit, 1.15, -2.75);
    // Záhony a slepice před statkem
    for (const [i, color] of ['#7fb26c', '#e98a44', '#5f9455'].entries()) {
      const z = 1.6 + i * 0.6;
      bar(kit, 0.85, 0, z, 1.7, 0.13, 0.36, '#8b6a4a');
      for (let j = 0; j < 6; j++) {
        kit.ball(0.15 + j * 0.28, 0.13, z, 0.115, color, { segments: 5, rings: 2, from: 0.4 });
      }
    }
    path(kit, -2.35, 1.3, 3.5, 1.1);
    for (const [x, z, turn] of [
      [-0.85, 1.4, 0.6],
      [-1.15, 2.3, -0.9],
      [-0.7, 2.75, 2.1],
    ] as const) {
      hen(kit, x, z, turn);
    }
    kit.box(-3.95, 0, 1.6, 0.62, 0.56, 0.86, '#e8c86f', { bevel: 0.1 });
  },
  idle(kit) {
    // Ohrada s ovcemi
    const rail = '#b48a5f';
    fence(kit, 3.05, 2.5, 2.4, 0, rail, 0.44);
    fence(kit, 1.9, 0.9, 3.2, Math.PI / 2, rail, 0.44);
    for (const [x, z, turn] of [
      [2.7, 1.4, 0.5],
      [3.5, 0.6, -0.7],
      [2.95, -0.4, 1.4],
    ] as const) {
      kit.at(x, 0, z, turn, () => {
        kit.ball(
          0,
          0.36,
          0,
          0.27,
          { color: '#e9e4d8', top: '#ffffff' },
          { segments: 7, rings: 4, squash: 0.85 },
        );
        kit.box(0.27, 0.36, 0, 0.17, 0.17, 0.15, '#4b4640', { bevel: 0.03 });
        for (const lx of [-0.12, 0.12]) bar(kit, lx, 0, 0, 0.06, 0.2, 0.2, '#4b4640');
      });
    }
    tree(kit, 3.3, -2.5, 0.95, { fruit: '#f0a04b' });
  },
};

function hen(kit: Kit, x: number, z: number, turn: number): void {
  kit.at(x, 0.05, z, turn, () => {
    kit.ball(0, 0.13, 0, 0.12, WHITE, { segments: 6, rings: 3 });
    bar(kit, 0.1, 0.19, 0, 0.08, 0.12, 0.08, WHITE);
    bar(kit, 0.1, 0.3, 0, 0.07, 0.04, 0.03, '#e4574a');
    bar(kit, 0.16, 0.23, 0, 0.05, 0.03, 0.04, '#f0b85c');
  });
}

/** Větrné čerpadlo: příhradový stožár a kolo s lopatkami. */
function windPump(kit: Kit, x: number, z: number): void {
  const h = 4;
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    kit.at(x + dx * 0.36, 0, z + dz * 0.36, 0, () =>
      kit.tilt(0, 0, 0, 'z', dx * 0.085, () =>
        kit.tilt(0, 0, 0, 'x', -dz * 0.085, () => bar(kit, 0, 0, 0, 0.06, h, 0.06, WHITE)),
      ),
    );
  }
  for (const y of [1, 2, 3]) {
    const s = 0.78 - y * 0.17;
    bar(kit, x, y, z + s / 2, s, 0.05, 0.05, WHITE);
    bar(kit, x + s / 2, y, z, 0.05, 0.05, s, WHITE);
  }
  kit.at(x, h, z + 0.26, 0, () => {
    for (let i = 0; i < 10; i++) {
      const [a, b] = [(i / 10) * Math.PI * 2, ((i + 0.62) / 10) * Math.PI * 2];
      const point = (angle: number, r: number, out: number): [number, number, number] => [
        Math.cos(angle) * r,
        Math.sin(angle) * r,
        out,
      ];
      const color = i % 5 === 0 ? '#e4574a' : '#e6ebec';
      kit.quad(
        point(a, 0.16, 0),
        point(a, 0.68, 0),
        point(b, 0.68, 0.06),
        point(b, 0.16, 0.06),
        color,
      );
    }
    disc(kit, 0, 0, 0.17, '#e4574a', 0.08, 8);
  });
  bar(kit, x, h - 0.03, z - 0.18, 0.06, 0.06, 0.8, IRON);
  bar(kit, x, h - 0.17, z - 0.62, 0.04, 0.34, 0.36, '#e4574a');
}

/** Bílé kvádry s přesahy, prosklené k moři, s terasou až na písek. */
const villa: HouseModel = {
  h: 3.3,
  solar: [
    { x: -0.6, y: 3.02, z: -1.05, w: 1.7, d: 1.2, tilt: 0.24 },
    { x: 1.2, y: 3.02, z: -1.05, w: 1.7, d: 1.2, tilt: 0.24 },
  ],
  annex: { x: 3.4, y: 0.24, z: 0.45, w: 2.3, d: 4 },
  flag: [-4.45, 2.4],
  annexWall: WHITE,
  draw(kit, { random, accent }) {
    // Podesta vyrovnává svah pláže, proto sahá pod úroveň země.
    kit.box(0, -0.6, -0.1, 9.3, 0.84, 5.5, '#efe6d5', { bevel: 0.05 });
    patch(kit, -0.3, 1.35, 8.4, 2.4, 0.25, DECK);
    for (let i = 1; i < 9; i++) patch(kit, -0.3, 0.15 + i * 0.27, 8.4, 0.025, 0.256, '#b98f62');
    const y = 0.24;
    const lower: Body = { x: -1.5, y, z: -1.05, w: 4.6, h: 1.25, d: 2.5 };
    solid(kit, lower, WHITE, 0.03);
    onWall(kit, lower, 0, () => seaGlass(kit, random, 0, 4.3, 1.08, 6));
    onWall(kit, lower, 3, () => opening(kit, random, 0, 0.3, 1.4, 0.7, { columns: 2 }));
    kit.box(-1.6, y + 1.25, -0.85, 5.3, 0.14, 3.3, WHITE, { bevel: 0.04 });
    // Horní patro přečnívá nad terasu.
    const upper: Body = { x: 0.35, y: y + 1.39, z: -0.75, w: 4.5, h: 1.12, d: 2.3 };
    solid(kit, upper, '#fdf8ef', 0.03);
    onWall(kit, upper, 0, () => seaGlass(kit, random, 0, 4.2, 0.96, 5));
    onWall(kit, upper, 1, () => seaGlass(kit, random, 0.3, 1.4, 0.96, 2));
    kit.box(0.35, y + 2.51, -0.6, 5.1, 0.15, 3, WHITE, { bevel: 0.05 });
    patch(kit, 0.35, -0.6, 4.8, 2.7, y + 2.67, '#e4e6e1');
    for (const x of [1.5, 2.45]) kit.cylinder(x, y, 0.3, 0.06, 0.06, 1.4, 6, WHITE, null);
    // Kamenná stěna prochází oběma patry a drží kompozici.
    kit.box(-2.15, 0, -0.8, 0.5, 3.25, 2.9, '#c7a987', { bevel: 0.04 });
    kit.at(-2.15, 0, 0.65, 0, () => {
      for (let row = 0; row < 9; row++) {
        const shift = row % 2 === 0 ? 0.08 : -0.08;
        pane(kit, shift, 0.32 + row * 0.32, 0.26, 0.15, row % 3 === 0 ? '#b8956f' : '#dcc3a2');
      }
    });
    // Terasa na střeše přízemí
    railing(kit, -3.35, y + 1.39, 0.7, 1.75, 0, { color: '#a9cfda', top: '#e2f1f4' }, 0.32);
    railing(kit, -4.2, y + 1.39, -0.8, 3, Math.PI / 2, { color: '#a9cfda', top: '#e2f1f4' }, 0.32);
    parasolAt(kit, -3.3, y + 1.39, -0.7, accent, 0.66);
    lounger(kit, -3.35, y + 1.39, 0.1, 0, accent);
    // Pohovka, lehátka a schody do písku
    bar(kit, -3.3, y, 1.15, 1.3, 0.22, 0.46, WHITE);
    bar(kit, -3.3, y + 0.2, 0.96, 1.3, 0.24, 0.12, accent);
    kit.cylinder(-3.3, y, 1.85, 0.26, 0.26, 0.2, 9, WOOD);
    lounger(kit, 0.1, y, 1.45, 0, accent);
    lounger(kit, 0.75, y, 1.45, 0, accent);
    for (let i = 0; i < 3; i++)
      bar(kit, -1.4, -0.42 + i * 0.2, 2.98 - i * 0.12, 2, 0.24, 0.36, WHITE);
    palm(kit, -4.1, -2.1, 2.7);
    palm(kit, 2.35, -2.2, 3.1);
    kit.box(1.75, y, 2.2, 0.8, 0.26, 0.42, WHITE, { bevel: 0.03 });
    shrub(kit, 1.55, 2.2, 0.2, y + 0.22);
    shrub(kit, 1.95, 2.2, 0.2, y + 0.22);
  },
  idle(kit) {
    // Loďka na souši a surfová prkna opřená o stojan
    const y = 0.24;
    palm(kit, 4, -1.4, 2.3);
    for (const [i, color] of ['#ef7d6b', '#f6c64f', '#4fb3b0'].entries()) {
      kit.at(2.95 + i * 0.42, y, -0.4, 0, () =>
        kit.tilt(0, 0, 0, 'x', -0.16, () => {
          kit.box(0, 0, 0, 0.3, 1.3, 0.07, color, { bevel: 0.03 });
          kit.frustum(0, 1.3, 0, [0.3, 0.07], [0.06, 0.04], 0.24, color);
          pane(kit, 0, 0.1, 0.05, 1.2, WHITE, 0.045);
        }),
      );
    }
    bar(kit, 3.35, y + 0.55, -0.62, 1.5, 0.08, 0.08, WOOD);
    kit.cylinder(3.35, y, 1.35, 0.42, 0.42, 0.2, 10, '#c7a987', '#4b4038');
    kit.cylinder(
      3.35,
      y + 0.2,
      1.35,
      0.17,
      0,
      0.36,
      5,
      { color: '#ff8a3c', top: '#ffd76a', glow: 0.9 },
      null,
    );
    for (const angle of [0.6, 2.5, 4.4]) {
      const [dx, dz] = [Math.sin(angle) * 0.82, Math.cos(angle) * 0.7];
      kit.at(3.35 + dx, y, 1.35 + dz, angle, () =>
        kit.box(0, 0, 0, 0.42, 0.24, 0.32, WHITE, { bevel: 0.05 }),
      );
    }
  },
};

function seaGlass(kit: Kit, random: () => number, x: number, w: number, h: number, parts: number) {
  pane(kit, x, 0.06, w, h, IRON);
  const size = w / parts;
  for (let i = 0; i < parts; i++) {
    const lit = random() < 0.7;
    pane(
      kit,
      x + (i - (parts - 1) / 2) * size,
      0.1,
      size - 0.05,
      h - 0.08,
      { color: '#5f93a8', top: '#b9dbe4', glow: lit ? 0.97 : 0.4 },
      SKIN * 2,
    );
  }
}

function palm(kit: Kit, x: number, z: number, h: number): void {
  kit.cylinder(x, -0.3, z, 0.14, 0.08, h + 0.3, 6, '#b79b78', null);
  for (let i = 0; i < 7; i++) {
    kit.at(x, h - 0.04, z, (i / 7) * Math.PI * 2 + x, () => {
      const paint = { color: '#5fa05c', top: '#a9d486', sway: 1.2 };
      for (const side of [1, -1]) {
        const s = side;
        kit.quad(
          [-0.15 * s, 0, 0.06],
          [0.15 * s, 0, 0.06],
          [0.2 * s, 0.24, 0.6],
          [-0.2 * s, 0.24, 0.6],
          paint,
        );
        kit.quad(
          [-0.2 * s, 0.24, 0.6],
          [0.2 * s, 0.24, 0.6],
          [0.03 * s, -0.2, 1.25],
          [-0.03 * s, -0.2, 1.25],
          paint,
        );
      }
    });
  }
}

export const countryHomes = { cottage, container, rowhouse, family, farm, villa } as const;
