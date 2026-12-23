import type { Kit, Paint, Surface } from '../kit/Kit.ts';
import { mixHex } from '../kit/Kit.ts';
import { between, pickOne, type Random } from '../kit/random.ts';
import { WINDOW } from '../palette.ts';
import { blockFront, hallFront, houseFront, roofDetail, rowFront, towerFront } from './facades.ts';

export const SKIN = 0.015;
const FLOOR = 0.92;

const WALLS = {
  city: ['#f6e3b8', '#f0b483', '#bfd8c6', '#e8967a', '#a9cbe2', '#f5cb6b', '#f7efe2', '#eeb9b4'],
  brick: ['#c06a4c', '#a8553f', '#cc8058', '#96574a'],
  suburb: ['#fdf4e0', '#f9dc9c', '#bfe0da', '#f6c0a2', '#b3d2ec', '#d9e6b2'],
  country: ['#f8ecd2', '#f0d5ac', '#e9e6d4'],
  coast: ['#ffffff', '#bfe6ee', '#ffdf9e', '#fbc2ae'],
  tech: ['#eef3f4', '#dfe8ea', '#f5f6f3'],
} as const;
const ROOFS = {
  tile: ['#cc7556', '#bd644c', '#d88a62', '#a9604f'],
  slate: ['#6f7d8c', '#7e8a96', '#64717f'],
  coast: ['#5f9bb3', '#d88a62', '#78aba2', '#e0a878'],
} as const;
const SHOPS = ['#d9826f', '#6fa3a8', '#d8b262', '#7f98b8', '#93a878'] as const;
/** Povrch stěn; barva zůstává, kresbu přidá shader. */
const clad = (color: string, surface: Surface): Paint => ({ color, surface });
const WHITE = '#fbfbf8';
const TRIM = '#ffffff';
const HEDGE = { color: '#6f9a63', top: '#93b97e' } as const;
const DARK = '#59646f';
const PAVING = '#e6e3da';

export type Side = 0 | 1 | 2 | 3;

export const window = (random: Random): Paint => ({
  color: WINDOW.bottom,
  top: WINDOW.top,
  glow: 0.02 + random() * 0.98,
  hasRoom: true,
});

/** Nakreslí do roviny stěny; strana 0 je průčelí (+z), dál proti směru hodin. */
export function onSide(
  kit: Kit,
  side: Side,
  w: number,
  d: number,
  draw: (span: number) => void,
): void {
  const depth = side % 2 === 0 ? d : w;
  const span = side % 2 === 0 ? w : d;
  const angle = (side * Math.PI) / 2;
  kit.at(Math.sin(angle) * (depth / 2), 0, Math.cos(angle) * (depth / 2), angle, () => draw(span));
}

export function pane(
  kit: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  paint: Paint | string,
  out = SKIN,
) {
  kit.flat(() =>
    kit.quad(
      [x - w / 2, y, out],
      [x + w / 2, y, out],
      [x + w / 2, y + h, out],
      [x - w / 2, y + h, out],
      paint,
    ),
  );
}

interface GridOptions {
  y: number;
  floors: number;
  floor?: number;
  width?: number;
  height?: number;
  gap?: number;
  framed?: boolean;
  sides?: readonly Side[];
}

export function windowGrid(
  kit: Kit,
  random: Random,
  w: number,
  d: number,
  options: GridOptions,
): void {
  const { y, floors, floor = FLOOR, width = 0.34, height = 0.5, gap = 0.72 } = options;
  for (const side of options.sides ?? ([0, 1, 2, 3] as const)) {
    onSide(kit, side, w, d, (span) => {
      const columns = Math.max(1, Math.floor((span - 0.35) / gap));
      for (let row = 0; row < floors; row++) {
        for (let column = 0; column < columns; column++) {
          const x = (column - (columns - 1) / 2) * gap;
          const base = y + row * floor + (floor - height) / 2;
          if (options.framed) pane(kit, x, base - 0.05, width + 0.11, height + 0.14, TRIM);
          pane(kit, x, base, width, height, window(random), options.framed ? SKIN * 2 : SKIN);
        }
      }
    });
  }
}

/** Souvislé pásy oken jako na kancelářských domech. */
export function windowBands(
  kit: Kit,
  random: Random,
  w: number,
  d: number,
  y: number,
  floors: number,
  floor: number,
  height: number,
): void {
  for (const side of [0, 1, 2, 3] as const) {
    onSide(kit, side, w, d, (span) => {
      const parts = Math.max(1, Math.round(span / 1.4));
      const size = (span - 0.24) / parts;
      for (let row = 0; row < floors; row++) {
        for (let part = 0; part < parts; part++) {
          pane(
            kit,
            (part - (parts - 1) / 2) * size,
            y + row * floor + (floor - height) / 2,
            size - 0.06,
            height,
            window(random),
          );
        }
      }
    });
  }
}

export function chimney(kit: Kit, x: number, y: number, z: number, h: number): void {
  kit.box(x, y, z, 0.26, h, 0.26, clad('#b26a52', 'brick'), { bevel: 0 });
  kit.box(x, y + h, z, 0.34, 0.07, 0.34, DARK, { bevel: 0 });
}

export function door(kit: Kit, x: number, color: string): void {
  pane(kit, x, 0, 0.5, 0.86, TRIM, SKIN);
  pane(kit, x, 0, 0.38, 0.78, color, SKIN * 2);
  kit.box(x, 0.98, 0.16, 0.7, 0.06, 0.4, TRIM, { bevel: 0 });
  kit.box(x, 0, 0.18, 0.6, 0.08, 0.36, PAVING, { bevel: 0 });
}

export function hedge(kit: Kit, x: number, z: number, w: number, d: number, h = 0.34): void {
  kit.box(x, 0, z, w, h, d, HEDGE.color, { bevel: 0.1, roof: HEDGE.top });
}

export interface Size {
  w: number;
  d: number;
  h: number;
}

/** Stavba kreslená kolem počátku, průčelím k +z. */
export interface Building extends Size {
  draw: (kit: Kit, random: Random) => void;
  /** Drobnosti viditelné jen zblízka; kreslí se zvlášť. */
  detail?: (kit: Kit, random: Random) => void;
  /** Barva obchodu v přízemí, má-li dům nějaký. */
  shop?: string;
}

export function familyHouse(
  random: Random,
  style: 'suburb' | 'country' | 'coast' = 'suburb',
): Building {
  const w = between(random, 2.7, 3.4);
  const d = between(random, 2.3, 2.7);
  const floors = random() < 0.55 ? 2 : 1;
  const wallHeight = floors * 0.95 + 0.15;
  const roofHeight = between(random, 0.95, 1.25);
  const wall = pickOne(random, WALLS[style]);
  const roof = pickOne(random, style === 'coast' ? ROOFS.coast : ROOFS.tile);
  const hasWing = random() < 0.6;
  const doorColor = pickOne(random, SHOPS);
  const skin = clad(wall, style === 'coast' || random() < 0.45 ? 'planks' : 'plaster');
  return {
    w: w + 1.6,
    d: d + 1.8,
    h: wallHeight + roofHeight + 0.4,
    detail: (kit, r) => {
      houseFront(kit, r, { w, d, floors, wallHeight, accent: doorColor });
      roofDetail(kit, { w, d, y: wallHeight, h: roofHeight, overhang: 0.22, color: roof });
    },
    draw: (kit, r) => {
      kit.box(0, 0, 0, w + 1.5, 0.05, d + 1.7, style === 'coast' ? '#e9dfc2' : '#a9cb94', {
        bevel: 0,
      });
      kit.box(0, 0, d / 2 + 0.4, 0.55, 0.07, 0.95, PAVING, { bevel: 0 });
      kit.box(0, 0, 0, w + 0.12, 0.16, d + 0.12, clad('#c3beb2', 'stone'), { bevel: 0.03 });
      kit.box(0, 0.1, 0, w, wallHeight - 0.1, d, skin);
      kit.gable(
        0,
        wallHeight,
        0,
        w,
        roofHeight,
        d,
        { color: roof, top: mixHex(roof, '#ffffff', 0.12) },
        skin,
        { overhang: 0.22 },
      );
      chimney(kit, w * 0.28, wallHeight + roofHeight * 0.45, -d * 0.18, roofHeight * 0.75);
      windowGrid(kit, r, w, d, {
        y: 0.12,
        floors,
        framed: true,
        gap: 0.95,
        width: 0.4,
        height: 0.48,
        sides: [1, 2, 3],
      });
      onSide(kit, 0, w, d, () => {
        door(kit, 0, doorColor);
        for (const x of [-w * 0.31, w * 0.31]) {
          for (let floor = 0; floor < floors; floor++) {
            pane(kit, x, 0.32 + floor * 0.95, 0.56, 0.58, TRIM);
            pane(kit, x, 0.37 + floor * 0.95, 0.45, 0.48, window(r), SKIN * 2);
          }
        }
        if (floors === 2) {
          pane(kit, 0, 1.27, 0.5, 0.58, TRIM);
          pane(kit, 0, 1.32, 0.39, 0.48, window(r), SKIN * 2);
        }
      });
      if (hasWing) {
        kit.at(-w / 2 - 0.3, 0, -0.1, 0, () => {
          kit.box(0, 0, 0, 1, 1, d * 0.66, skin);
          kit.box(0, 1, 0, 1.14, 0.1, d * 0.66 + 0.14, TRIM, { bevel: 0.03 });
          onSide(kit, 0, 1, d * 0.66, () => pane(kit, 0, 0.02, 0.76, 0.76, '#c4cbd0'));
        });
      }
      hedge(kit, w / 2 + 0.55, 0, 0.26, d + 1.2);
      hedge(kit, w * 0.36, d / 2 + 0.68, w * 0.42, 0.24, 0.26);
      hedge(kit, -w * 0.36, d / 2 + 0.68, w * 0.42, 0.24, 0.26);
    },
  };
}

export function rowHouses(random: Random, count: number): Building {
  const unit = 2.1;
  const d = 2.5;
  const w = unit * count;
  const colors = Array.from({ length: count }, () => pickOne(random, WALLS.suburb));
  const roof = pickOne(random, ROOFS.tile);
  return {
    w: w + 0.4,
    d: d + 1.4,
    h: 3.3,
    detail: (kit, r) => {
      colors.forEach((_, i) => {
        kit.at((i - (count - 1) / 2) * unit, 0, d / 2, 0, () =>
          rowFront(kit, r, unit, pickOne(r, SHOPS)),
        );
      });
      roofDetail(kit, { w, d, y: 2, h: 1, overhang: 0.04, color: roof });
    },
    draw: (kit, r) => {
      colors.forEach((color, i) => {
        const x = (i - (count - 1) / 2) * unit;
        kit.at(x, 0, 0, 0, () => {
          const skin = clad(color, i % 2 === 0 ? 'brick' : 'plaster');
          kit.box(0, 0, 0, unit - 0.02, 2, d, skin, { bevel: 0.03 });
          kit.gable(0, 2, 0, unit, 1, d, roof, skin, { overhang: 0.04 });
          if (i % 2 === 0) chimney(kit, unit / 2, 2.5, -0.3, 0.8);
          onSide(kit, 0, unit, d, () => {
            door(kit, -0.5, pickOne(r, SHOPS));
            for (const [wx, wy] of [
              [0.42, 0.34],
              [0.42, 1.24],
              [-0.5, 1.24],
            ] as const) {
              pane(kit, wx, wy, 0.62, 0.6, TRIM);
              pane(kit, wx, wy + 0.05, 0.5, 0.5, window(r), SKIN * 2);
            }
          });
          windowGrid(kit, r, unit, d, { y: 0.1, floors: 2, framed: true, gap: 0.9, sides: [2] });
          hedge(kit, 0.42, d / 2 + 0.45, 0.8, 0.24, 0.26);
        });
      });
    },
  };
}

/** Městský dům s obchodem v přízemí. */
export function cityBlock(random: Random, floors: number, brick = false): Building {
  const w = between(random, 3.6, 5.6);
  const d = between(random, 3.2, 4);
  const wall = pickOne(random, brick ? WALLS.brick : WALLS.city);
  const shop = pickOne(random, SHOPS);
  const top = 1.05 + floors * FLOOR;
  const kind = random();
  const skin = clad(wall, brick ? 'brick' : 'plaster');
  return {
    w: w + 0.3,
    d: d + 0.6,
    h: top + 1.1,
    shop,
    detail: (kit, r) =>
      blockFront(kit, r, {
        w,
        d,
        floors,
        floor: FLOOR,
        base: 1.1,
        top,
        wall,
        accent: shop,
        isFlat: kind >= 0.4,
      }),
    draw: (kit, r) => {
      kit.box(0, 0, 0, w, 1.05, d, clad(mixHex(wall, DARK, 0.22), 'stone'), { bevel: 0.04 });
      kit.box(0, 1.05, 0, w + 0.12, 0.09, d + 0.12, TRIM, { bevel: 0.03 });
      kit.box(0, 1.14, 0, w, top - 1.14, d, skin, { bevel: 0.05 });
      windowGrid(kit, r, w, d, {
        y: 1.1,
        floors,
        framed: true,
        gap: 0.74,
        width: 0.34,
        height: 0.52,
      });
      for (const side of [0, 1, 3] as const) {
        onSide(kit, side, w, d, (span) => {
          const parts = Math.max(1, Math.round(span / 1.3));
          for (let i = 0; i < parts; i++) {
            const x = (i - (parts - 1) / 2) * (span / parts);
            pane(kit, x, 0.12, span / parts - 0.26, 0.7, window(r));
          }
          if (side !== 0) return;
          const reach = 0.42;
          kit.quad(
            [-span / 2 + 0.15, 0.82, reach],
            [span / 2 - 0.15, 0.82, reach],
            [span / 2 - 0.15, 1.02, 0.02],
            [-span / 2 + 0.15, 1.02, 0.02],
            { color: shop, top: mixHex(shop, '#ffffff', 0.35) },
          );
          kit.quad(
            [-span / 2 + 0.15, 0.72, reach],
            [span / 2 - 0.15, 0.72, reach],
            [span / 2 - 0.15, 0.82, reach],
            [-span / 2 + 0.15, 0.82, reach],
            mixHex(shop, '#ffffff', 0.55),
          );
        });
      }
      kit.box(0, top, 0, w + 0.22, 0.14, d + 0.22, TRIM, { bevel: 0.04 });
      if (kind < 0.4) {
        const slate = pickOne(r, ROOFS.slate);
        kit.frustum(0, top + 0.14, 0, [w, d], [w - 1, d - 1], 0.85, clad(slate, 'tiles'));
        for (const x of [-w * 0.28, 0, w * 0.28]) {
          kit.box(x, top + 0.16, d / 2 - 0.34, 0.44, 0.52, 0.42, TRIM, { bevel: 0.03 });
          kit.at(x, top + 0.24, d / 2 - 0.13, 0, () => pane(kit, 0, 0, 0.28, 0.34, window(r)));
        }
      } else {
        kit.box(0, top + 0.14, 0, w - 0.1, 0.04, d - 0.1, '#c9cdcd', { bevel: 0 });
        for (const [x, z, sw, sd] of [
          [0, d / 2, w + 0.1, 0.12],
          [0, -d / 2, w + 0.1, 0.12],
          [w / 2, 0, 0.12, d],
          [-w / 2, 0, 0.12, d],
        ] as const) {
          kit.box(x, top + 0.1, z, sw, 0.24, sd, skin, { bevel: 0 });
        }
        if (kind < 0.72) roofGarden(kit, w, d, top + 0.18, r);
        else roofMachines(kit, w, d, top + 0.18, r);
      }
    },
  };
}

function roofGarden(kit: Kit, w: number, d: number, y: number, random: Random): void {
  kit.box(-w * 0.16, y, 0, w * 0.52, 0.08, d * 0.66, '#9cc48a', { bevel: 0.02 });
  for (let i = 0; i < 4; i++) {
    const [x, z] = [between(random, -w * 0.36, w * 0.06), between(random, -d * 0.24, d * 0.24)];
    kit.ball(x, y + 0.24, z, 0.22, { color: '#6d9c62', top: '#a3c98b' }, { segments: 6, rings: 3 });
  }
  kit.box(w * 0.3, y, -d * 0.12, 0.9, 0.62, 0.9, '#e4e2da', { bevel: 0.04 });
}

function roofMachines(kit: Kit, w: number, d: number, y: number, random: Random): void {
  kit.box(-w * 0.22, y, -d * 0.1, 1, 0.66, 1, '#dcdedd', { bevel: 0.04 });
  for (let i = 0; i < 3; i++) {
    kit.box(w * 0.12 + i * 0.5, y, between(random, -0.6, 0.6), 0.36, 0.26, 0.5, '#b9c1c6', {
      bevel: 0.03,
    });
  }
  kit.cylinder(-w * 0.22, y + 0.66, -d * 0.1, 0.02, 0.01, 0.9, 4, DARK, null);
}

const GLASS = ['#bcd2de', '#c9dbe3', '#b3cbd6', '#cfdcdd'] as const;

/** Výšková budova finanční čtvrti ve třech podobách. */
export function tower(random: Random, h: number, kind: 0 | 1 | 2): Building {
  const w = between(random, 4.2, 5.2);
  const d = between(random, 4, 4.8);
  const glass = pickOne(random, GLASS);
  return {
    w: w + 1,
    d: d + 1,
    h,
    ...(kind !== 2 && { detail: (kit: Kit) => towerFront(kit, w, d) }),
    draw: (kit, r) => {
      kit.box(0, 0, 0, w + 0.9, 0.12, d + 0.9, PAVING, { bevel: 0.03 });
      if (kind === 0) {
        const floors = Math.floor((h - 2.4) / 0.8);
        kit.box(0, 0, 0, w, 1.2, d, '#8fa5b3', { bevel: 0.1 });
        kit.box(0, 1.2, 0, w - 0.2, h - 2.4, d - 0.2, glass, { bevel: 0.24 });
        windowBands(kit, r, w - 0.2, d - 0.2, 1.3, floors, 0.8, 0.56);
        kit.box(0, h - 1.2, 0, w - 1.2, 0.8, d - 1.2, '#e9eef0', { bevel: 0.1 });
        kit.cylinder(0, h - 0.4, 0, 0.1, 0.02, 2.4, 6, WHITE, null);
        for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) {
          for (const z of [-d / 2 + 0.1, d / 2 - 0.1])
            kit.box(x, 0, z, 0.22, h - 1.1, 0.22, WHITE, { bevel: 0.03 });
        }
      } else if (kind === 1) {
        let y = 0;
        [0.46, 0.32, 0.22].forEach((share, i) => {
          const [tw, td, th] = [w - i * 0.95, d - i * 0.9, h * share];
          kit.box(0, y, 0, tw, th, td, i % 2 === 0 ? WHITE : '#eef1f0', { bevel: 0.08 });
          const floors = Math.floor((th - 0.3) / 0.78);
          windowGrid(kit, r, tw, td, {
            y: y + 0.15,
            floors,
            floor: 0.78,
            gap: 0.5,
            width: 0.32,
            height: 0.6,
          });
          y += th;
          kit.box(0, y - 0.04, 0, tw + 0.14, 0.12, td + 0.14, '#d5dcdf', { bevel: 0.03 });
        });
        roofGarden(kit, w - 1.9, d - 1.8, y + 0.06, r);
      } else {
        const radius = Math.min(w, d) / 2;
        kit.cylinder(0, 0, 0, radius + 0.1, radius + 0.1, 1.1, 24, '#8fa5b3', WHITE);
        kit.cylinder(0, 1.1, 0, radius, radius * 0.86, h - 2, 24, {
          color: glass,
          top: mixHex(glass, '#ffffff', 0.4),
        });
        const floors = Math.floor((h - 2.4) / 0.9);
        for (let i = 0; i <= floors; i++) {
          const y = 1.1 + i * 0.9;
          const size = radius * (1 - 0.14 * (i / floors)) + 0.09;
          kit.cylinder(0, y, 0, size, size, 0.13, 24, WHITE);
        }
        kit.cylinder(0, h - 0.9, 0, radius * 0.6, radius * 0.5, 0.7, 20, '#e4eaec');
      }
    },
  };
}

/** Nízká hala s pilovou nebo solární střechou. */
export function techHall(random: Random): Building {
  const w = between(random, 5, 7);
  const d = between(random, 3.6, 4.6);
  const h = between(random, 1.5, 2.1);
  const wall = pickOne(random, WALLS.tech);
  const solar = random() < 0.62;
  const accent = pickOne(random, SHOPS);
  return {
    w: w + 0.5,
    d: d + 0.9,
    h: h + 0.8,
    detail: (kit) => hallFront(kit, w, d, h, accent),
    draw: (kit, r) => {
      kit.box(0, 0, 0, w + 0.5, 0.06, d + 0.8, PAVING, { bevel: 0 });
      kit.box(0, 0, 0, w, h, d, wall, { bevel: 0.09 });
      onSide(kit, 0, w, d, () => {
        const parts = Math.round(w / 0.8);
        for (let i = 0; i < parts; i++) {
          pane(
            kit,
            (i - (parts - 1) / 2) * (w / parts),
            0.14,
            w / parts - 0.08,
            h - 0.5,
            window(r),
          );
        }
        kit.box(0, h - 0.3, 0.2, w * 0.5, 0.1, 0.55, accent, { bevel: 0.02 });
      });
      windowBands(kit, r, w, d, 0.3, 1, h - 0.4, 0.36);
      if (solar) solarRows(kit, w - 0.7, d - 0.7, h, 3);
      else {
        for (let i = 0; i < 4; i++) {
          const x = (i - 1.5) * (w / 4.4);
          const s = w / 4.6;
          kit.quad(
            [x - s / 2, h, d / 2 - 0.2],
            [x + s / 2, h, d / 2 - 0.2],
            [x + s / 2, h + 0.62, d / 2 - 0.2],
            [x + s / 2, h + 0.62, d / 2 - 0.2],
            wall,
          );
          kit.quad(
            [x - s / 2, h, d / 2 - 0.2],
            [x + s / 2, h + 0.62, d / 2 - 0.2],
            [x + s / 2, h + 0.62, -d / 2 + 0.2],
            [x - s / 2, h, -d / 2 + 0.2],
            '#d7dfe0',
          );
          kit.quad(
            [x + s / 2, h, d / 2 - 0.2],
            [x + s / 2, h, -d / 2 + 0.2],
            [x + s / 2, h + 0.62, -d / 2 + 0.2],
            [x + s / 2, h + 0.62, d / 2 - 0.2],
            window(r),
          );
        }
      }
    },
  };
}

export function solarRows(kit: Kit, w: number, d: number, y: number, rows: number): void {
  for (let i = 0; i < rows; i++) {
    const z = (i - (rows - 1) / 2) * (d / rows);
    const depth = (d / rows) * 0.72;
    const rise = depth * 0.42;
    kit.quad(
      [-w / 2, y + 0.08, z + depth / 2],
      [w / 2, y + 0.08, z + depth / 2],
      [w / 2, y + 0.08 + rise, z - depth / 2],
      [-w / 2, y + 0.08 + rise, z - depth / 2],
      { color: '#4c6788', top: '#7694b4' },
    );
    kit.quad(
      [w / 2, y, z - depth / 2],
      [-w / 2, y, z - depth / 2],
      [-w / 2, y + 0.08 + rise, z - depth / 2],
      [w / 2, y + 0.08 + rise, z - depth / 2],
      '#dfe4e5',
    );
  }
}

export function barn(random: Random): Building {
  const wall = pickOne(random, ['#b5553f', '#c99a68', '#9c5a48'] as const);
  const skin = clad(wall, 'planks');
  return {
    w: 6.2,
    d: 4.4,
    h: 3.6,
    draw: (kit) => {
      kit.box(0, 0, 0, 4.4, 1.7, 3.2, skin, { bevel: 0.04 });
      kit.gable(0, 1.7, 0, 4.4, 1.5, 3.2, clad('#7d8a94', 'metal'), skin, { overhang: 0.25 });
      onSide(kit, 0, 4.4, 3.2, () => {
        pane(kit, 0, 0, 1.4, 1.35, WHITE);
        pane(kit, 0, 0.05, 1.22, 1.22, mixHex(wall, '#3f3029', 0.25), SKIN * 2);
      });
      kit.cylinder(2.9, 0, -0.4, 0.62, 0.62, 2.6, 14, '#e8e8e2');
      kit.ball(2.9, 2.6, -0.4, 0.62, '#b9c3c8', { segments: 14, rings: 4, from: 0.5 });
      for (const [x, z] of [
        [-2.8, 1.1],
        [-2.8, 0.2],
        [-2.75, 0.65],
      ] as const) {
        const y = x === -2.75 ? 0.62 : 0;
        kit.box(x, y, z, 0.7, 0.62, 0.8, '#e4c77c', { bevel: 0.12 });
      }
    },
  };
}

// ---- Poznávací znaky čtvrtí ----

export const library: Building = {
  w: 13,
  d: 7,
  h: 9.5,
  draw: (kit, r) => {
    const brick = clad('#bb6f56', 'brick');
    kit.box(0, 0, 0, 12.4, 0.3, 6.6, PAVING, { bevel: 0.05 });
    kit.box(0, 0.3, 0, 11.2, 2.9, 4.8, brick, { bevel: 0.06 });
    kit.box(0, 3.2, 0, 11.5, 0.2, 5.1, TRIM, { bevel: 0.05 });
    kit.gable(0, 3.4, 0, 11.2, 1.7, 4.8, '#8b97a3', brick, { overhang: 0.2 });
    windowGrid(kit, r, 11.2, 4.8, {
      y: 0.5,
      floors: 2,
      floor: 1.3,
      gap: 0.95,
      width: 0.46,
      height: 0.86,
      framed: true,
    });
    kit.at(0, 0, 2.6, 0, () => {
      kit.box(0, 0.3, 0.2, 3.4, 3.4, 1.4, TRIM, { bevel: 0.05 });
      kit.at(0, 3.7, 0.2, Math.PI / 2, () =>
        kit.gable(0, 0, 0, 1.4, 1, 3.4, '#8b97a3', TRIM, { overhang: 0.15 }),
      );
      for (const x of [-1.2, -0.4, 0.4, 1.2])
        kit.cylinder(x, 0.3, 1.15, 0.14, 0.12, 3.1, 10, WHITE);
      kit.box(0, 3.4, 1.05, 3.4, 0.3, 0.5, TRIM, { bevel: 0.04 });
      onSide(kit, 0, 3.4, 1.8, () => pane(kit, 0, 0.32, 0.9, 1.7, '#7d5a49'));
    });
    kit.box(4.2, 0.3, -0.4, 2.2, 6.4, 2.2, brick, { bevel: 0.06 });
    kit.box(4.2, 6.7, -0.4, 2.5, 0.2, 2.5, TRIM, { bevel: 0.05 });
    kit.box(4.2, 6.9, -0.4, 1.8, 1, 1.8, WHITE, { bevel: 0.04 });
    kit.frustum(4.2, 7.9, -0.4, [2.2, 2.2], [0, 0], 2.2, '#7f9d99');
    clockFace(kit, 4.2, 5.8, 0.72, 0.62);
  },
};

function clockFace(kit: Kit, x: number, y: number, z: number, r: number): void {
  const ring = (radius: number, out: number, color: string) => {
    for (let i = 0; i < 20; i++) {
      const [a, b] = [(i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2];
      kit.triangle(
        [x, y, z + out],
        [x + Math.sin(b) * -radius, y + Math.cos(b) * radius, z + out],
        [x + Math.sin(a) * -radius, y + Math.cos(a) * radius, z + out],
        color,
      );
    }
  };
  ring(r, 0.02, DARK);
  ring(r * 0.86, 0.035, WHITE);
  kit.quad(
    [x - 0.04, y, z + 0.05],
    [x + 0.04, y, z + 0.05],
    [x + 0.04, y + r * 0.7, z + 0.05],
    [x - 0.04, y + r * 0.7, z + 0.05],
    DARK,
  );
  kit.quad(
    [x, y - 0.04, z + 0.05],
    [x + r * 0.5, y - 0.04, z + 0.05],
    [x + r * 0.5, y + 0.04, z + 0.05],
    [x, y + 0.04, z + 0.05],
    DARK,
  );
}

export const townHall: Building = {
  w: 11,
  d: 7,
  h: 11,
  draw: (kit, r) => {
    const stone = clad('#eddcbd', 'stone');
    kit.box(0, 0, 0, 10.6, 0.35, 6.4, '#ddd8cb', { bevel: 0.05 });
    kit.box(0, 0.35, 0, 9.4, 3.4, 4.6, stone, { bevel: 0.06 });
    windowGrid(kit, r, 9.4, 4.6, {
      y: 0.55,
      floors: 2,
      floor: 1.5,
      gap: 0.98,
      width: 0.44,
      height: 1,
      framed: true,
    });
    kit.box(0, 3.75, 0, 9.8, 0.25, 5, TRIM, { bevel: 0.05 });
    kit.frustum(0, 4, 0, [9.4, 4.6], [6.6, 1.8], 1.4, clad('#6f9a92', 'metal'));
    kit.box(0, 0.35, 2.3, 3, 4.2, 0.9, stone, { bevel: 0.05 });
    onSide(kit, 0, 3, 5.52, () => {
      pane(kit, 0, 0.35, 1.1, 1.6, TRIM);
      pane(kit, 0, 0.35, 0.9, 1.5, '#7a5b4a', SKIN * 2);
      for (const x of [-0.75, 0, 0.75]) pane(kit, x, 2.35, 0.42, 1.2, window(r));
    });
    kit.box(0, 4.55, 1.6, 2.2, 3.2, 2.2, stone, { bevel: 0.06 });
    clockFace(kit, 0, 6.6, 2.7, 0.72);
    kit.box(0, 7.75, 1.6, 2.5, 0.2, 2.5, TRIM, { bevel: 0.05 });
    kit.cylinder(0, 7.95, 1.6, 0.95, 0.95, 0.9, 12, WHITE);
    kit.ball(
      0,
      8.85,
      1.6,
      1.05,
      { color: '#6f918d', top: '#9bbab4' },
      { segments: 14, rings: 5, from: 0.5 },
    );
    kit.cylinder(0, 9.85, 1.6, 0.06, 0.01, 1.3, 6, '#d8b262', null);
    for (let i = 0; i < 3; i++)
      kit.box(0, 0, 3.4 + i * 0.32, 3.4 - i * 0.2, 0.28 - i * 0.09, 0.34, '#ddd8cb', {
        bevel: 0.02,
      });
  },
};

export const school: Building = {
  w: 12,
  d: 8,
  h: 4,
  draw: (kit, r) => {
    const wall = clad('#f5d99c', 'plaster');
    kit.box(0, 0, 0, 11.6, 0.05, 7.6, '#d9ddd2', { bevel: 0 });
    kit.box(-1.6, 0, -1.6, 7.6, 2.3, 3, wall, { bevel: 0.06 });
    kit.box(3.6, 0, -0.4, 3, 2.9, 5.4, clad('#c97f5f', 'brick'), { bevel: 0.06 });
    kit.at(-1.6, 0, -1.6, 0, () =>
      windowGrid(kit, r, 7.6, 3, {
        y: 0.15,
        floors: 2,
        floor: 1.05,
        gap: 0.86,
        width: 0.5,
        height: 0.62,
        framed: true,
      }),
    );
    kit.at(3.6, 0, -0.4, 0, () =>
      windowGrid(kit, r, 3, 5.4, {
        y: 0.3,
        floors: 2,
        floor: 1.2,
        gap: 0.86,
        width: 0.5,
        height: 0.72,
        framed: true,
      }),
    );
    kit.box(-1.6, 2.3, -1.6, 7.9, 0.14, 3.3, TRIM, { bevel: 0.04 });
    kit.box(3.6, 2.9, -0.4, 3.3, 0.14, 5.7, TRIM, { bevel: 0.04 });
    solarRows(kit, 6.6, 2.2, 2.42, 2);
    // Hřiště
    kit.box(-2.6, 0, 2, 4.6, 0.08, 2.8, '#d99a7e', { bevel: 0 });
    kit.box(-2.6, 0, 2, 4.2, 0.09, 0.06, WHITE, { bevel: 0 });
    for (const x of [-4.6, -0.6]) {
      kit.box(x, 0, 2, 0.08, 1.2, 0.08, DARK, { bevel: 0 });
      kit.box(x, 0.95, 2, 0.1, 0.42, 0.6, WHITE, { bevel: 0 });
    }
  },
};

export const station: Building = {
  w: 6,
  d: 12,
  h: 3.4,
  draw: (kit, r) => {
    const wall = clad('#dba07c', 'brick');
    kit.box(0, 0, 0, 5.6, 0.22, 11.6, PAVING, { bevel: 0.04 });
    kit.box(-1, 0.22, 0, 2.6, 1.8, 6, wall, { bevel: 0.06 });
    kit.at(-1, 2.02, 0, Math.PI / 2, () =>
      kit.gable(0, 0, 0, 6, 1, 2.6, '#8b97a3', wall, { overhang: 0.2 }),
    );
    kit.at(-1, 0.22, 0, 0, () =>
      windowGrid(kit, r, 2.6, 6, {
        y: 0.2,
        floors: 1,
        floor: 1.4,
        gap: 0.85,
        width: 0.46,
        height: 0.86,
        framed: true,
      }),
    );
    kit.box(1.7, 2.1, 0, 2, 0.12, 9.6, '#7f98b8', { bevel: 0.03 });
    for (const z of [-4.2, -1.4, 1.4, 4.2])
      kit.cylinder(1.7, 0.22, z, 0.07, 0.07, 1.9, 8, WHITE, null);
  },
};

export const lighthouse: Building = {
  w: 4,
  d: 4,
  h: 9,
  draw: (kit) => {
    for (const [x, z, s] of [
      [1.6, 0.8, 1],
      [-1.4, 1.3, 0.8],
      [0.4, -1.7, 0.9],
      [-1.7, -0.7, 1.1],
    ] as const) {
      kit.ball(
        x,
        0,
        z,
        s,
        { color: '#a9aca4', top: '#c8cac2' },
        { segments: 7, rings: 3, squash: 0.7 },
      );
    }
    kit.cylinder(0, 0, 0, 1.5, 1.4, 0.7, 18, '#d9d6cb');
    const bands = ['#ffffff', '#d2614f', '#ffffff', '#d2614f', '#ffffff'];
    bands.forEach((color, i) => {
      const [r0, r1] = [1.08 - i * 0.1, 0.98 - i * 0.1];
      kit.cylinder(0, 0.7 + i * 1.18, 0, r0, r1, 1.18, 18, color, null);
    });
    kit.cylinder(0, 6.6, 0, 0.86, 0.86, 0.16, 18, DARK);
    kit.cylinder(0, 6.76, 0, 0.42, 0.42, 0.8, 12, { color: '#fff3cf', glow: 1 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      kit.cylinder(Math.sin(a) * 0.78, 6.76, Math.cos(a) * 0.78, 0.025, 0.025, 0.4, 4, DARK, null);
    }
    kit.cylinder(0, 7.56, 0, 0.62, 0.05, 0.62, 14, '#d2614f');
  },
};

/** Důchodový dům na konci trasy: terasa s výhledem na moře. */
export const resort: Building = {
  w: 16,
  d: 9,
  h: 5,
  draw: (kit, r) => {
    kit.box(0, 0, 0, 15.6, 0.3, 8.6, '#ece3d0', { bevel: 0.06 });
    const wings = [
      [-4.6, 5, 2.2],
      [0, 5.4, 3.4],
      [4.6, 5, 2.2],
    ] as const;
    for (const [x, w, h] of wings) {
      kit.box(x, 0.3, -1.6, w, h, 3.6, '#ffffff', { bevel: 0.08 });
      kit.box(x, 0.3 + h, -1.6, w + 0.36, 0.16, 4.1, '#f2ede2', { bevel: 0.05 });
      kit.at(x, 0.3, -1.6, 0, () =>
        windowGrid(kit, r, w, 3.6, {
          y: 0.1,
          floors: Math.round(h / 1.1),
          floor: 1.08,
          gap: 0.92,
          width: 0.6,
          height: 0.78,
          framed: true,
        }),
      );
    }
    kit.gable(0, 3.86, -1.6, 5.4, 1.1, 3.6, '#7fa9bb', '#ffffff', { overhang: 0.2 });
    kit.box(4.2, 0.3, 2.3, 4.6, 0.06, 1.9, '#7ccbd0', { bevel: 0.02 });
    kit.box(4.2, 0.3, 2.3, 5, 0.04, 2.3, WHITE, { bevel: 0 });
    for (const [x, z, color] of [
      [-5.6, 2, '#d9826f'],
      [-3, 2.7, '#d8b262'],
      [0.4, 2.2, '#6fa3a8'],
    ] as const) {
      parasol(kit, x, 0.3, z, color);
      kit.box(x - 0.5, 0.3, z + 0.35, 0.36, 0.2, 0.9, WHITE, { bevel: 0.04 });
      kit.box(x + 0.5, 0.3, z + 0.35, 0.36, 0.2, 0.9, WHITE, { bevel: 0.04 });
    }
  },
};

export function parasol(kit: Kit, x: number, y: number, z: number, color: string): void {
  kit.cylinder(x, y, z, 0.03, 0.03, 1.1, 5, WHITE, null);
  const segments = 8;
  for (let i = 0; i < segments; i++) {
    const [a, b] = [(i / segments) * Math.PI * 2, ((i + 1) / segments) * Math.PI * 2];
    const p = [x + Math.sin(a) * 0.72, y + 0.98, z + Math.cos(a) * 0.72] as const;
    const q = [x + Math.sin(b) * 0.72, y + 0.98, z + Math.cos(b) * 0.72] as const;
    kit.triangle(p, q, [x, y + 1.32, z], i % 2 === 0 ? color : WHITE);
  }
}

export function greenhouse(): Building {
  return {
    w: 5,
    d: 3,
    h: 2,
    draw: (kit, r) => {
      kit.box(0, 0, 0, 4.6, 0.25, 2.4, '#dcd8cc', { bevel: 0.03 });
      kit.box(0, 0.25, 0, 4.4, 0.8, 2.2, { color: '#b9d6cf', top: '#d9ece7' }, { bevel: 0 });
      kit.gable(0, 1.05, 0, 4.4, 0.7, 2.2, { color: '#cfe5df', glow: r() * 0.5 }, '#d9ece7', {
        overhang: 0.03,
        thickness: 0.04,
      });
      for (let i = 0; i <= 5; i++)
        kit.box(-2.2 + i * 0.88, 0.25, 1.11, 0.05, 0.8, 0.04, WHITE, { bevel: 0 });
    },
  };
}

export function geodome(): Building {
  return {
    w: 7,
    d: 7,
    h: 3.2,
    draw: (kit) => {
      kit.cylinder(0, 0, 0, 3.2, 3.2, 0.25, 28, PAVING);
      kit.ball(
        0,
        0.2,
        0,
        2.8,
        { color: '#a9c9cf', top: '#e6f1f1', glow: 0.35 },
        { segments: 18, rings: 6, from: 0.5 },
      );
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        for (let j = 0; j < 5; j++) {
          const p = (j / 5) * (Math.PI / 2);
          kit.at(0, 0.2, 0, a, () =>
            kit.tilt(0, 0, 0, 'x', p + Math.PI / 20, () =>
              kit.box(0, 0, 2.8, 0.07, 0.94, 0.05, WHITE, { bevel: 0 }),
            ),
          );
        }
      }
    },
  };
}
