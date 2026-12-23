import type { Kit } from '../kit/Kit.ts';
import { mixHex } from '../kit/Kit.ts';
import { hedge, pane, SKIN } from '../world/buildings.ts';
import type { HouseModel } from './model.ts';
import {
  awning,
  type Body,
  bar,
  bicycle,
  DECK,
  disc,
  entrance,
  flowers,
  glass,
  ground,
  IRON,
  LAWN,
  LEAVES,
  lounger,
  onWall,
  opening,
  PAVING,
  parasolAt,
  patch,
  path,
  railing,
  shrub,
  solid,
  tree,
  WHITE,
  WOOD,
} from './parts.ts';

const COPPER = { color: '#4f9a8b', top: '#86c4b2' } as const;

/** Úzký dům s kavárnou a podkrovní garsonkou s velkým ateliérovým oknem. */
const studio: HouseModel = {
  h: 6.2,
  solar: [{ x: -1.35, y: 5.44, z: -0.62, w: 1.9, d: 1.15, tilt: 0.12 }],
  annex: { x: 2.1, y: 0.05, z: 0, w: 2.6, d: 5 },
  flag: [-3.25, 2.75],
  annexWall: '#f6c3ab',
  draw(kit, { random, accent }) {
    const wall = { color: '#f0a98d', surface: 'plaster' } as const;
    ground(kit, 7.4, 6.4, '#dcd8cd');
    const shop = solid(kit, { x: -1.35, y: 0, z: -0.6, w: 2.4, h: 1.2, d: 2.5 }, '#5b6f78', 0.04);
    onWall(kit, shop, 0, () => {
      opening(kit, random, -0.42, 0.2, 1.1, 0.72, { columns: 2 });
      entrance(kit, random, 0.72, 0, accent, 0.44);
      awning(kit, -0.02, 0.98, 2.3, 0.62, accent);
    });
    kit.box(-1.35, 1.2, -0.6, 2.56, 0.1, 2.66, WHITE, { bevel: 0.03 });
    const body = solid(kit, { x: -1.35, y: 1.3, z: -0.6, w: 2.3, h: 2.75, d: 2.4 }, wall);
    onWall(kit, body, 0, () => {
      for (let floor = 0; floor < 3; floor++) {
        const y = 0.1 + floor * 0.9;
        for (const x of [-0.56, 0.56]) {
          opening(kit, random, x, y, 0.42, 0.66, { columns: 2 });
          for (const side of [-1, 1]) {
            pane(kit, x + side * 0.345, y - 0.03, 0.13, 0.72, '#4f8a86', SKIN * 2);
          }
        }
        kit.at(0, y - 0.06, 0, 0, () => {
          bar(kit, 0, 0, 0.17, 2.02, 0.05, 0.34, WHITE);
          bar(kit, 0, 0.05, 0.33, 2.02, 0.05, 0.03, IRON);
          bar(kit, 0, 0.24, 0.33, 2.02, 0.03, 0.03, IRON);
          for (let i = 0; i < 9; i++) {
            pane(kit, -0.96 + i * 0.24, 0.05, 0.025, 0.2, IRON, 0.35);
          }
          flowers(kit, random, floor % 2 === 0 ? -0.56 : 0.56, 0.05, 0.36, 0.7, 0.14, {
            box: '#b9674f',
            h: 0.1,
            count: 5,
          });
        });
      }
    });
    onWall(kit, body, 1, () => {
      disc(kit, 0, 1.45, 0.62, '#f7d27a', SKIN);
      disc(kit, 0, 1.45, 0.4, '#f08a63', SKIN * 2);
      for (let i = 0; i < 3; i++) pane(kit, 0, 0.3 + i * 0.16, 1.9, 0.08, '#5fa7a3', SKIN * 3);
    });
    onWall(kit, body, 3, () => {
      for (let floor = 0; floor < 3; floor++)
        opening(kit, random, 0, 0.16 + floor * 0.9, 0.4, 0.56);
    });
    // Mansarda s ateliérem
    kit.box(-1.35, 4.05, -0.6, 2.54, 0.12, 2.64, WHITE, { bevel: 0.03 });
    kit.frustum(-1.35, 4.17, -0.6, [2.4, 2.5], [2, 1.7], 1.2, { color: '#4b6673', top: '#6d8b97' });
    kit.at(-1.35, 4.22, 0.32, 0, () => {
      const loft: Body = { x: 0, y: 0, z: 0, w: 1.36, h: 1.02, d: 0.56 };
      solid(kit, loft, WHITE, 0.04);
      onWall(kit, loft, 0, () => {
        pane(kit, 0, 0.12, 1.16, 0.78, { color: '#f0d9a4', top: '#a9c6d4', glow: 0.95 }, SKIN);
        for (const x of [-0.29, 0, 0.29]) pane(kit, x, 0.12, 0.035, 0.78, WHITE, SKIN * 2);
        pane(kit, 0, 0.5, 1.16, 0.035, WHITE, SKIN * 2);
      });
      kit.box(0, 1.02, 0.02, 1.52, 0.09, 0.72, COPPER.color, { bevel: 0.03 });
    });
    kit.box(-0.55, 4.6, -1.3, 0.34, 1.5, 0.34, '#c98672', { bevel: 0.03 });
    kit.box(-0.55, 6.1, -1.3, 0.44, 0.09, 0.44, IRON, { bevel: 0.02 });
    // Zahrádka kavárny
    for (const [x, z] of [
      [-2.15, 1.75],
      [-0.75, 2.05],
    ] as const) {
      parasolAt(kit, x, 0.05, z, accent, 0.58);
      kit.cylinder(x, 0.05, z, 0.05, 0.05, 0.34, 5, WHITE, null);
      kit.cylinder(x, 0.38, z, 0.26, 0.26, 0.04, 9, WHITE);
      for (const side of [-0.42, 0.42]) bar(kit, x + side, 0.05, z, 0.2, 0.24, 0.2, WOOD);
    }
    tree(kit, -3.15, 0.5, 0.52, { h: 1.05 });
    flowers(kit, random, -3.1, 0.05, -1.3, 0.34, 1.6);
  },
  idle(kit) {
    bicycle(kit, 1.1, 1.9, 0.25, '#e9bd55');
    tree(kit, 2.5, -1.2, 0.72, { leaves: { color: '#d989a0', top: '#ffd3da' } });
    bar(kit, 2.5, 0.05, -1.2, 1.1, 0.16, 1.1, '#cfc7b6');
    bar(kit, 2.45, 0.28, 0.6, 1.1, 0.06, 0.34, WOOD);
    for (const x of [2.05, 2.85]) bar(kit, x, 0.05, 0.6, 0.07, 0.24, 0.28, IRON);
  },
};

/** Zateplený panelák: lodžie, barevné pruhy, klepadlo na koberce. */
const coop: HouseModel = {
  h: 6.5,
  solar: [
    { x: -2.35, y: 5.6, z: -0.7, w: 1.4, d: 1.1, tilt: 0.42 },
    { x: 0.35, y: 5.6, z: -0.7, w: 1.4, d: 1.1, tilt: 0.42 },
  ],
  annex: { x: 2.65, y: 0.05, z: 0, w: 2.4, d: 5 },
  flag: [-3.55, 2.85],
  annexWall: '#f3ead6',
  draw(kit, { random, accent }) {
    ground(kit, 8, 6.6, LAWN);
    const [base, stripe] = ['#f6efe0', '#f0b85c'];
    const body = solid(kit, { x: -1.1, y: 0.35, z: -0.9, w: 4.6, h: 5, d: 2 }, base, 0.05);
    kit.box(-1.1, 0, -0.9, 4.66, 0.4, 2.06, '#8b98a0', { bevel: 0.03 });
    const floor = 0.98;
    onWall(kit, body, 0, () => {
      for (const x of [-1.72, 1.72]) pane(kit, x, 0, 0.98, 5, stripe);
      for (let i = 0; i < 5; i++) {
        const y = 0.1 + i * floor;
        pane(kit, 0, y + floor - 0.12, 4.56, 0.03, '#d8cdb8', SKIN * 2);
        for (const x of [-1.72, 1.72])
          opening(kit, random, x, y + 0.18, 0.66, 0.52, { columns: 2 });
        for (const x of [-0.58, 0.58]) {
          pane(kit, x, y, 0.98, 0.84, '#7f98a4', SKIN * 2);
          pane(kit, x, y + 0.02, 0.78, 0.76, glass(random), SKIN * 3);
          pane(kit, x + 0.1, y + 0.02, 0.04, 0.76, WHITE, SKIN * 4);
        }
      }
    });
    // Lodžie vystupují před fasádu, každá má jinou výplň zábradlí.
    const rails = ['#6fb0ad', '#f0b85c', '#e88968'];
    for (let i = 0; i < 5; i++) {
      const y = 0.35 + 0.04 + i * floor;
      for (const [j, x] of [-1.68, -0.52].entries()) {
        bar(kit, x, y, 0.33, 1.1, 0.06, 0.5, WHITE);
        bar(kit, x, y + 0.06, 0.57, 1.06, 0.3, 0.04, rails[(i + j) % 3] ?? stripe);
        if ((i * 2 + j) % 3 === 0) {
          flowers(kit, random, x, y + 0.28, 0.63, 0.7, 0.12, { box: WHITE, h: 0.08, count: 4 });
        }
      }
    }
    for (const x of [-2.25, -1.1, 0.05]) bar(kit, x, 0.35, 0.33, 0.07, 5, 0.5, WHITE);
    onWall(kit, body, 1, () => {
      for (let i = 0; i < 5; i++) opening(kit, random, 0, 0.28 + i * floor, 0.44, 0.52);
    });
    onWall(kit, body, 3, () => {
      for (let i = 0; i < 5; i++) opening(kit, random, 0, 0.28 + i * floor, 0.44, 0.52);
    });
    kit.box(-1.1, 5.35, -0.9, 4.76, 0.18, 2.16, WHITE, { bevel: 0.04 });
    solid(kit, { x: -1, y: 5.53, z: -1.05, w: 1, h: 0.62, d: 1 }, stripe, 0.04);
    kit.box(-1, 6.15, -1.05, 1.14, 0.08, 1.14, WHITE, { bevel: 0.02 });
    // Televizní antény k paneláku patří.
    for (const [x, h] of [
      [-2.95, 0.95],
      [0.95, 0.75],
    ] as const) {
      bar(kit, x, 5.53, -1.5, 0.04, h, 0.04, IRON);
      for (let i = 0; i < 3; i++)
        bar(kit, x, 5.53 + h - 0.08 - i * 0.14, -1.5, 0.5 - i * 0.1, 0.03, 0.03, IRON);
    }
    // Vchod pod stříškou
    kit.at(-1.1, 0, 0.12, 0, () => {
      solid(kit, { x: 0, y: 0, z: 0.35, w: 1.05, h: 1.06, d: 0.75 }, '#eaf1f2', 0.03);
      kit.at(0, 0, 0.725, 0, () => entrance(kit, random, 0, 0.04, accent, 0.62));
      kit.box(0, 1.06, 0.5, 1.4, 0.09, 1.2, accent, { bevel: 0.03 });
    });
    path(kit, -1.1, 1.0, 3.2, 0.8);
    hedge(kit, -2.7, 1.25, 1.6, 0.3, 0.3);
    hedge(kit, 0.45, 1.25, 1.2, 0.3, 0.3);
    tree(kit, -3.2, 2.05, 0.5, { h: 0.95 });
  },
  idle(kit) {
    // Klepadlo s kobercem a pískoviště
    for (const x of [2, 3.3]) bar(kit, x, 0, -0.9, 0.09, 1.05, 0.09, '#5fa7a3');
    bar(kit, 2.65, 1, -0.9, 1.5, 0.08, 0.08, '#5fa7a3');
    bar(kit, 2.65, 0.42, -0.9, 0.8, 0.68, 0.05, '#c2553f');
    bar(kit, 2.65, 0.5, -0.9, 0.56, 0.5, 0.07, '#f0c878');
    kit.box(2.6, 0, 1.3, 1.5, 0.2, 1.5, WOOD, { bevel: 0.03 });
    patch(kit, 2.6, 1.3, 1.26, 1.26, 0.21, '#f3dfae');
    kit.cylinder(2.35, 0.2, 1.5, 0.2, 0.12, 0.22, 7, '#ecd49a');
    bar(kit, 2.95, 0.2, 1.1, 0.16, 0.16, 0.16, '#e4574a');
    tree(kit, 3.2, -2.4, 0.62);
  },
};

const BRICK = '#c4735c';

/** Bývalá továrna: pilová střecha, ocelová okna, komín a vodojem. */
const loft: HouseModel = {
  h: 5.6,
  solar: [
    { x: -2.72, y: 2.89, z: -0.7, w: 2.7, d: 1.1, tilt: 0.52, turn: -Math.PI / 2 },
    { x: -1.22, y: 2.89, z: -0.7, w: 2.7, d: 1.1, tilt: 0.52, turn: -Math.PI / 2 },
    { x: 0.28, y: 2.89, z: -0.7, w: 2.7, d: 1.1, tilt: 0.52, turn: -Math.PI / 2 },
  ],
  annex: { x: 2.65, y: 0.05, z: 0.1, w: 2.4, d: 5 },
  flag: [-3.6, 2.9],
  annexWall: BRICK,
  draw(kit, { random, accent }) {
    ground(kit, 8, 6.6, '#d8d5cc');
    const body = solid(kit, { x: -1.2, y: 0, z: -0.7, w: 4.5, h: 2.4, d: 3.2 }, BRICK, 0.05);
    bar(kit, -1.2, 0, -0.7, 4.6, 0.22, 3.3, '#8d8a86');
    onWall(kit, body, 0, () => {
      for (const x of [-1.5, 0, 1.5]) {
        const isDoor = x === 0;
        const [w, h, y] = [1.06, 1.36, isDoor ? 0.62 : 0.5];
        pane(kit, x, y - 0.09, w + 0.22, h + 0.1, '#ecd9c4');
        disc(kit, x, y + h - 0.02, w / 2 + 0.11, '#ecd9c4', SKIN, 16);
        disc(kit, x, y + h - 0.02, w / 2, glass(random), SKIN * 2, 16);
        pane(kit, x, y, w, h, glass(random), SKIN * 3);
        for (const bx of [-0.27, 0, 0.27]) pane(kit, x + bx, y, 0.035, h + 0.42, IRON, SKIN * 4);
        for (const by of [0.45, 0.9, 1.34]) pane(kit, x, y + by, w, 0.035, IRON, SKIN * 4);
      }
      // Rampa s vraty v barvě hráče
      bar(kit, 0, 0, 0.42, 1.7, 0.2, 0.84, '#a9a49b');
      pane(kit, 0, 0.2, 1.02, 0.98, accent, SKIN * 5);
      for (const x of [-0.25, 0, 0.25])
        pane(kit, x, 0.2, 0.03, 0.98, mixHex(accent, '#1f2a37', 0.35), SKIN * 6);
      bar(kit, 0, 1.26, 0.36, 1.6, 0.07, 0.72, IRON);
    });
    for (const side of [1, 3] as const) {
      onWall(kit, body, side, () => {
        for (const x of [-0.85, 0.85])
          opening(kit, random, x, 0.55, 0.98, 1.3, { frame: IRON, columns: 3, rows: 3 });
      });
    }
    kit.box(-1.2, 2.32, -0.7, 4.64, 0.12, 3.34, '#ecd9c4', { bevel: 0.03 });
    // Pilové světlíky: svislé sklo k východu, plný svah k západu
    const [tooth, rise] = [1.5, 0.86];
    for (let i = 0; i < 3; i++) {
      const [x0, x1] = [-3.45 + i * tooth, -3.45 + (i + 1) * tooth - 0.02];
      const [z0, z1, y] = [-2.28, 0.88, 2.44];
      kit.quad([x0, y, z1], [x1, y + rise, z1], [x1, y + rise, z0], [x0, y, z0], '#6d7f8c');
      kit.triangle([x0, y, z1], [x1, y, z1], [x1, y + rise, z1], BRICK);
      kit.triangle([x1, y, z0], [x0, y, z0], [x1, y + rise, z0], BRICK);
      kit.quad([x1, y, z1], [x1, y, z0], [x1, y + rise, z0], [x1, y + rise, z1], IRON);
      for (let j = 0; j < 4; j++) {
        const [a, b] = [z1 - 0.1 - j * 0.76, z1 - 0.1 - j * 0.76 - 0.68];
        kit.flat(() =>
          kit.quad(
            [x1 + 0.02, y + 0.12, a],
            [x1 + 0.02, y + 0.12, b],
            [x1 + 0.02, y + rise - 0.08, b],
            [x1 + 0.02, y + rise - 0.08, a],
            glass(random),
          ),
        );
      }
      bar(kit, x1, y + rise - 0.02, (z0 + z1) / 2, 0.12, 0.07, z1 - z0 + 0.14, WHITE);
    }
    // Komín se světlými pruhy
    kit.box(-3.35, 0, -2.45, 0.9, 1.5, 0.9, BRICK, { bevel: 0.04 });
    kit.cylinder(-3.35, 1.5, -2.45, 0.36, 0.25, 4, 12, BRICK, IRON);
    for (const y of [4.5, 4.95])
      kit.cylinder(-3.35, y, -2.45, 0.305, 0.295, 0.2, 12, '#f7efe2', null);
    kit.cylinder(-3.35, 5.42, -2.45, 0.33, 0.33, 0.14, 12, IRON);
    patch(kit, -1.2, 2.2, 1.5, 1.9, 0.06, '#bdb8ac');
    for (const [x, turn] of [
      [-2.9, 0.12],
      [-2.75, -0.1],
    ] as const) {
      kit.at(x, 0.05, 1.9, turn, () => kit.box(0, 0, 0, 0.62, 0.52, 0.62, WOOD, { bevel: 0.03 }));
    }
    flowers(kit, random, 0.75, 0.05, 1.7, 0.9, 0.42, { box: '#59646f', h: 0.24 });
  },
  idle(kit, { random }) {
    // Vodojem na nohách a ohniště s křesly z palet
    for (const [x, z] of [
      [2.15, -2],
      [3.15, -2],
      [2.15, -1],
      [3.15, -1],
    ] as const) {
      bar(kit, x, 0, z, 0.09, 1.7, 0.09, IRON);
    }
    bar(kit, 2.65, 1.66, -1.5, 1.4, 0.09, 1.4, IRON);
    kit.cylinder(2.65, 1.75, -1.5, 0.66, 0.62, 1.05, 12, WOOD, null);
    for (const y of [1.95, 2.5]) kit.cylinder(2.65, y, -1.5, 0.68, 0.67, 0.06, 12, IRON, null);
    kit.cylinder(2.65, 2.8, -1.5, 0.76, 0.02, 0.5, 12, '#6d7f8c', null);
    flowers(kit, random, 2.65, 0.05, 1.1, 1.5, 0.5, { box: WOOD, h: 0.26 });
    shrub(kit, 3.3, 2.2, 0.36);
  },
};

/** Kolej z režného zdiva s nárožní věží, jako kousek univerzity. */
const campusflat: HouseModel = {
  h: 5.8,
  solar: [{ x: 0, y: 3.74, z: -0.1, w: 1.7, d: 1.4, tilt: 0.87 }],
  annex: { x: 2.65, y: 0.05, z: 0.1, w: 2.4, d: 5 },
  flag: [-3.6, 2.9],
  annexWall: '#d59a82',
  draw(kit, { random, accent }) {
    const [brick, stone] = ['#cf8a72', '#f7ebd8'];
    const slate = { color: '#5d7085', top: '#8497a8' };
    ground(kit, 8, 6.6, LAWN);
    const body = solid(kit, { x: -0.8, y: 0, z: -0.8, w: 3.6, h: 2.85, d: 2.7 }, brick);
    bar(kit, -0.8, 0, -0.8, 3.72, 0.2, 2.82, stone);
    kit.box(-0.8, 1.42, -0.8, 3.7, 0.1, 2.8, stone, { bevel: 0 });
    kit.gable(-0.8, 2.85, -0.8, 3.6, 1.6, 2.7, slate, brick, { overhang: 0.14 });
    onWall(kit, body, 0, () => {
      for (const x of [0.12, 0.72, 1.32]) {
        opening(kit, random, x, 1.75, 0.36, 0.74, {
          frame: stone,
          columns: 2,
          rows: 2,
          border: 0.08,
        });
      }
      opening(kit, random, 1.2, 0.46, 0.66, 0.72, {
        frame: stone,
        columns: 3,
        rows: 2,
        border: 0.08,
      });
      pane(kit, 0.28, 0.02, 0.86, 1.22, stone);
      entrance(kit, random, 0.28, 0.06, accent, 0.54);
      // Břečťan
      for (const [x, y, r] of [
        [1.72, 0.3, 0.34],
        [1.68, 0.85, 0.3],
        [1.76, 1.35, 0.26],
        [1.58, 0.55, 0.26],
      ] as const) {
        disc(kit, x, y, r, { color: '#6d9f5c', top: '#8fbd76' }, 0.05, 7);
      }
    });
    onWall(kit, body, 1, () => {
      for (const x of [-0.7, 0.1, 0.9]) {
        for (const y of [0.46, 1.75])
          opening(kit, random, x, y, 0.36, 0.7, { frame: stone, rows: 2, border: 0.08 });
      }
      disc(kit, 0, 3.35, 0.3, stone, SKIN);
      disc(kit, 0, 3.35, 0.22, glass(random), SKIN * 2);
    });
    // Nárožní věž s měděnou špicí
    const [tx, tz] = [-2.45, 0.35];
    kit.cylinder(tx, 0, tz, 1, 1, 0.24, 14, stone);
    kit.cylinder(tx, 0, tz, 0.9, 0.9, 3.7, 14, brick, null);
    for (const y of [1.42, 2.6]) kit.cylinder(tx, y, tz, 0.95, 0.95, 0.1, 14, stone);
    kit.cylinder(tx, 3.7, tz, 1.05, 1.05, 0.14, 14, stone);
    kit.cylinder(tx, 3.84, tz, 1.08, 0, 1.75, 14, COPPER, null);
    kit.cylinder(tx, 5.4, tz, 0.03, 0.03, 0.4, 4, '#e9bd55', null);
    kit.ball(tx, 5.62, tz, 0.1, '#e9bd55', { segments: 6, rings: 3 });
    for (const angle of [-0.95, 0, 0.95]) {
      kit.at(tx, 0, tz, angle, () =>
        kit.at(0, 0, 0.885, 0, () => {
          for (const [y, h] of [
            [0.46, 0.7],
            [1.7, 0.7],
            [2.85, 0.6],
          ] as const) {
            opening(kit, random, 0, y, 0.34, h, { frame: stone, border: 0.06, rows: 2 });
          }
        }),
      );
    }
    kit.box(0.55, 3.5, -1.5, 0.4, 1.35, 0.4, brick, { bevel: 0.03 });
    kit.box(0.55, 4.85, -1.5, 0.5, 0.1, 0.5, stone, { bevel: 0.02 });
    path(kit, -0.52, 0.62, 3.2, 0.72);
    for (const x of [-1.05, 0.95]) hedge(kit, x, 0.95, x < 0 ? 0.5 : 1.3, 0.3, 0.28);
    // Stojan na kola
    for (const [i, color] of ['#e9bd55', '#e88968', '#5fa7a3'].entries()) {
      bicycle(kit, 0.35 + i * 0.42, 2.15, 1.15, color);
    }
    tree(kit, -3.3, -2.3, 0.7);
  },
  idle(kit) {
    // Koš na basketbal a lavička
    patch(kit, 2.6, 0.4, 2.2, 3.4, 0.06, '#d98f70');
    patch(kit, 2.6, 0.4, 0.05, 3.4, 0.07, WHITE);
    patch(kit, 2.6, -0.4, 1.1, 0.06, 0.07, WHITE);
    bar(kit, 2.6, 0, -1.55, 0.1, 1.75, 0.1, IRON);
    bar(kit, 2.6, 1.35, -1.45, 0.86, 0.6, 0.06, WHITE);
    bar(kit, 2.6, 1.45, -1.4, 0.34, 0.26, 0.03, '#e0523f');
    kit.cylinder(2.6, 1.42, -1.2, 0.19, 0.19, 0.05, 9, '#ef6c3a', null);
    kit.ball(3.1, 0.18, 0.9, 0.13, '#ee7a3c', { segments: 7, rings: 5 });
    tree(kit, 3.35, -2.5, 0.55);
  },
};

/** Tři zaoblená patra s ozeleněnými terasami, nahoře přistává dron s nákupem. */
const smart: HouseModel = {
  h: 5,
  solar: [
    { x: -2.05, y: 4.38, z: -0.55, w: 1.05, d: 1.05, tilt: 0.42 },
    { x: -0.7, y: 4.38, z: -0.55, w: 1.05, d: 1.05, tilt: 0.42 },
  ],
  annex: { x: 2.7, y: 0.05, z: 0, w: 2.3, d: 5 },
  flag: [-3.6, 2.9],
  annexWall: '#eef3f4',
  draw(kit, { random, accent, hasSolar }) {
    ground(kit, 8, 6.6, '#b4d6ab');
    kit.cylinder(-1.35, 0, -0.45, 2.45, 2.45, 0.12, 20, PAVING);
    const levels = [
      [-1.35, -0.45, 1.8],
      [-1.15, -0.62, 1.62],
      [-1.4, -0.5, 1.4],
    ] as const;
    const storey = 1.28;
    levels.forEach(([x, z, r], i) => {
      const y = 0.12 + i * storey;
      ringOfGlass(kit, x, y, z, r, storey - 0.2, (k) =>
        i === 0 && k === 0 ? accent : glass(random),
      );
      const [cx, cz, slab] = [x, z, r + 0.36];
      kit.cylinder(cx, y + storey - 0.2, cz, slab - 0.06, slab, 0.1, 20, WHITE, null);
      kit.cylinder(cx, y + storey - 0.1, cz, slab, slab - 0.05, 0.12, 20, WHITE);
      // Světelný pásek v barvě hráče podél hrany patra
      kit.cylinder(
        cx,
        y + storey - 0.075,
        cz,
        slab + 0.012,
        slab + 0.012,
        0.045,
        20,
        { color: accent, glow: 0.9 },
        null,
      );
      if (i === 2) return;
      for (let k = 0; k < 5; k++) {
        const angle = -1.3 + k * 0.56 + i * 0.3;
        const reach = slab - 0.16;
        shrub(
          kit,
          cx + Math.sin(angle) * reach,
          cz + Math.cos(angle) * reach,
          0.17 + (k % 3) * 0.03,
          y + storey,
        );
      }
    });
    const roof = 0.12 + 3 * storey;
    if (!hasSolar) {
      kit.cylinder(-1.4, roof, -0.5, 0.95, 0.95, 0.07, 14, '#5d6f7c', '#6f8492');
      kit.cylinder(-1.4, roof + 0.07, -0.5, 0.62, 0.62, 0.01, 14, WHITE);
      kit.cylinder(-1.4, roof + 0.08, -0.5, 0.5, 0.5, 0.01, 14, '#6f8492');
    }
    drone(kit, -1.4, roof + (hasSolar ? 0.85 : 0.5), -0.5, accent);
    // Skleněný vchod a nabíječka
    path(kit, -1.35, 1.75, 3.2, 0.8);
    kit.box(0.75, 0, 2.2, 0.34, 0.95, 0.26, WHITE, { bevel: 0 });
    kit.at(0.75, 0, 2.33, 0, () => pane(kit, 0, 0.55, 0.2, 0.24, { color: '#5fd0c0', glow: 1 }));
    tree(kit, -3.45, -2.6, 0.55);
    shrub(kit, -3.3, 1.7, 0.34);
    shrub(kit, -2.85, 2.05, 0.26);
  },
  idle(kit, { random }) {
    // Chytré záhony a robotická sekačka
    for (const z of [-1.7, -0.7])
      flowers(kit, random, 2.7, 0.05, z, 1.7, 0.5, { box: WHITE, h: 0.3 });
    kit.ball(2.3, 0.08, 1.25, 0.26, WHITE, { segments: 9, rings: 3, from: 0.5, squash: 0.7 });
    patch(kit, 2.9, 1.25, 0.9, 0.5, 0.06, '#c3e2b6');
    tree(kit, 3.35, 2.3, 0.42, { h: 0.8 });
  },
};

function ringOfGlass(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  paint: (index: number) => ReturnType<typeof glass> | string,
): void {
  const count = 16;
  for (let i = 0; i < count; i++) {
    const half = Math.PI / count;
    kit.at(x, y, z, (i / count) * Math.PI * 2, () => {
      const [w, out] = [Math.sin(half) * r, Math.cos(half) * r];
      kit.quad([-w, 0, out], [w, 0, out], [w, h, out], [-w, h, out], paint(i));
      kit.at(-w, 0, out, 0, () => pane(kit, 0, 0, 0.06, h, WHITE, 0.03));
    });
  }
}

function drone(kit: Kit, x: number, y: number, z: number, accent: string): void {
  kit.box(x, y, z, 0.34, 0.14, 0.34, WHITE, { bevel: 0.05 });
  bar(kit, x, y - 0.24, z, 0.26, 0.22, 0.26, WOOD);
  for (const [dx, dz] of [
    [-0.36, -0.3],
    [0.36, -0.3],
    [-0.36, 0.3],
    [0.36, 0.3],
  ] as const) {
    bar(kit, x + dx / 2, y + 0.06, z + dz / 2, Math.abs(dx), 0.04, 0.05, IRON);
    kit.cylinder(x + dx, y + 0.12, z + dz, 0.21, 0.21, 0.025, 9, accent);
  }
}

/** Podlaha terasy: nízká věž, aby byl byt na střeše vidět i z kamery za autem. */
const TERRACE = 4.6;

/** Skleněná věž, na jejíž střeše stojí byt s terasou nad městem. */
const penthouse: HouseModel = {
  h: 7,
  solar: [
    { x: -1.75, y: TERRACE + 1.62, z: -0.95, w: 1.5, d: 1.25, tilt: 0.36 },
    { x: -0.05, y: TERRACE + 1.62, z: -0.95, w: 1.5, d: 1.25, tilt: 0.36 },
  ],
  annex: { x: 1.75, y: TERRACE + 0.02, z: 0.05, w: 1.9, d: 3.7 },
  flag: [-3.6, 3.05],
  annexWall: WHITE,
  draw(kit, { random, accent }) {
    ground(kit, 8, 7, PAVING);
    const body: Body = { x: 0, y: 0, z: -0.5, w: 4.6, h: TERRACE - 0.18, d: 3.6 };
    solid(kit, body, '#b7cfdb', 0.16);
    onWall(kit, body, 0, () => {
      pane(kit, 0, 0.1, 3.2, 0.95, { color: '#f2d9a0', top: '#cfdfe4', glow: 0.95 });
      for (const x of [-0.95, -0.35, 0.35, 0.95]) pane(kit, x, 0.1, 0.05, 0.95, WHITE, SKIN * 2);
    });
    const floors = 4;
    for (const side of [0, 1, 3] as const) {
      onWall(kit, body, side, (span) => {
        const parts = side === 0 ? 5 : 4;
        const size = (span - 0.36) / parts;
        for (let floor = 0; floor < floors; floor++) {
          for (let i = 0; i < parts; i++) {
            pane(
              kit,
              (i - (parts - 1) / 2) * size,
              1.28 + floor * 0.79,
              size - 0.08,
              0.56,
              glass(random),
            );
          }
        }
      });
    }
    // Bílé lamely obepínají věž a drží ji pohromadě.
    for (let floor = 0; floor <= floors; floor++) {
      bar(kit, 0, 1.1 + floor * 0.79, -0.5, 4.8, 0.1, 3.8, WHITE);
    }
    kit.box(0, 1, 1.75, 2.5, 0.1, 1.3, accent, { bevel: 0.03 });
    for (const x of [-1.1, 1.1]) kit.cylinder(x, 0, 2.25, 0.05, 0.05, 1, 6, WHITE, null);
    kit.at(0, TERRACE, 0, 0, () => {
      // Terasa přesahuje věž, byt stojí na její levé polovině.
      kit.box(0, -0.2, -0.2, 5.6, 0.2, 4.5, WHITE, { bevel: 0.05 });
      patch(kit, 0, -0.2, 5.3, 4.2, 0.01, DECK);
      for (let i = 1; i < 9; i++) patch(kit, 0, -2.3 + i * 0.47, 5.3, 0.025, 0.02, '#b98f62');
      const glazing = { color: '#a9c9d6', top: '#dcebf0' };
      railing(kit, 0, 0, 1.98, 5.4, 0, glazing, 0.34);
      railing(kit, -2.72, 0, -0.2, 4.36, Math.PI / 2, glazing, 0.34);
      railing(kit, 2.72, 0, -0.2, 4.36, Math.PI / 2, glazing, 0.34);
      const home: Body = { x: -0.95, y: 0, z: -1, w: 3.1, h: 1.35, d: 2.1 };
      solid(kit, home, WHITE, 0.04);
      onWall(kit, home, 0, () => {
        for (let i = 0; i < 4; i++) {
          pane(kit, -1.14 + i * 0.76, 0.05, 0.7, 1.2, {
            color: '#f3dca6',
            top: '#b5d0dc',
            glow: 0.98,
          });
        }
      });
      onWall(kit, home, 1, () => pane(kit, 0.2, 0.05, 1.5, 1.2, glass(random)));
      kit.box(-0.85, 1.35, -0.8, 3.7, 0.16, 2.9, WHITE, { bevel: 0.05 });
      patch(kit, -0.85, -0.8, 3.4, 2.6, 1.52, '#dfe5e4');
      bar(kit, 0.75, 0, 0.45, 0.08, 1.36, 0.08, IRON);
      for (const [x, r] of [
        [-2.35, 0.4],
        [0.4, 0.34],
      ] as const) {
        bar(kit, x, 0, 1.5, 0.52, 0.32, 0.52, '#59646f');
        tree(kit, x, 1.5, r, { y: 0.27, h: 0.45 });
      }
      lounger(kit, -1.6, 0.01, 1.05, 0.2, accent);
      lounger(kit, -0.95, 0.01, 1.05, 0.05, accent);
    });
    for (const x of [-2.75, 2.75]) {
      bar(kit, x, 0, 2.5, 1.1, 0.24, 0.6, WHITE);
      tree(kit, x, 2.5, 0.5, { y: 0.2, h: 0.75 });
    }
  },
  idle(kit) {
    kit.at(0, TERRACE, 0, 0, () => {
      parasolAt(kit, 1.75, 0.01, 0.3, '#f0b85c', 0.66);
      kit.cylinder(1.75, 0.32, 0.3, 0.3, 0.3, 0.05, 10, WHITE);
      for (const [dx, dz] of [
        [-0.55, 0],
        [0.55, 0],
        [0, 0.55],
      ] as const) {
        bar(kit, 1.75 + dx, 0.01, 0.3 + dz, 0.26, 0.24, 0.26, WOOD);
      }
      bar(kit, 1.75, 0.01, -1.9, 1.5, 0.3, 0.42, '#59646f');
      for (const x of [1.25, 1.75, 2.25])
        kit.ball(x, 0.42, -1.9, 0.28, LEAVES, { segments: 6, rings: 3 });
    });
  },
};

export const cityHomes = { studio, coop, loft, campusflat, smart, penthouse } as const;
