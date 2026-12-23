import type { Kit, Paint } from '../kit/Kit.ts';
import { mixHex } from '../kit/Kit.ts';
import { pickOne, type Random } from '../kit/random.ts';
import { window as cityWindow, onSide, pane, type Side, SKIN } from '../world/buildings.ts';

export const WHITE = '#fdfcf8';
export const PAVING = '#e6e0d3';
export const WOOD = '#c99a63';
export const DECK = '#d3ab7a';
export const IRON = '#46515d';
export const LAWN = '#a3cb88';
export const LEAVES = { color: '#5f9455', top: '#a4cd82', sway: 0.3, leaf: true } as const;
export const BLOOMS = ['#ef7d6b', '#f6c64f', '#ffffff', '#c58be0', '#f59bb5'] as const;

/** Domy hráčů jsou obydlené: večer se v nich svítí častěji než ve městě. */
export const glass = (random: Random): Paint => ({
  ...cityWindow(random),
  glow: 0.32 + random() * 0.68,
  hasRoom: true,
});

export interface Body {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

/** Hranol se zkosenými hranami; vrací se, aby se na něj daly pověsit okna. */
export function solid(kit: Kit, body: Body, paint: Paint | string, bevel = 0.05): Body {
  kit.box(body.x, body.y, body.z, body.w, body.h, body.d, paint, { bevel });
  return body;
}

/** Prostá tyč nebo deska bez zkosení, na drobnosti. */
export function bar(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  paint: Paint | string,
): void {
  kit.box(x, y, z, w, h, d, paint, { bevel: 0 });
}

/** Kreslí do roviny stěny: x od jejího středu, y od paty tělesa. */
export function onWall(kit: Kit, body: Body, side: Side, draw: (span: number) => void): void {
  kit.at(body.x, body.y, body.z, 0, () => onSide(kit, side, body.w, body.d, draw));
}

interface OpeningOptions {
  frame?: string;
  /** Počet svislých a vodorovných příček. */
  columns?: number;
  rows?: number;
  border?: number;
}

/** Okno s rámem a příčkami. */
export function opening(
  kit: Kit,
  random: Random,
  x: number,
  y: number,
  w: number,
  h: number,
  { frame = WHITE, columns = 1, rows = 1, border = 0.055 }: OpeningOptions = {},
): void {
  if (border > 0) pane(kit, x, y - border, w + border * 2, h + border * 2, frame, SKIN);
  pane(kit, x, y, w, h, glass(random), SKIN * 2);
  for (let i = 1; i < columns; i++) {
    pane(kit, x - w / 2 + (i * w) / columns, y, 0.035, h, frame, SKIN * 3);
  }
  for (let i = 1; i < rows; i++) {
    pane(kit, x, y + (i * h) / rows - 0.018, w, 0.035, frame, SKIN * 3);
  }
}

/** Mnohoúhelník na stěně, například kulaté okno. */
export function disc(
  kit: Kit,
  x: number,
  y: number,
  r: number,
  paint: Paint | string,
  out = SKIN,
  segments = 12,
): void {
  kit.flat(() => {
    for (let i = 0; i < segments; i++) {
      const [a, b] = [(i / segments) * Math.PI * 2, ((i + 1) / segments) * Math.PI * 2];
      kit.triangle(
        [x, y, out],
        [x + Math.cos(a) * r, y + Math.sin(a) * r, out],
        [x + Math.cos(b) * r, y + Math.sin(b) * r, out],
        paint,
      );
    }
  });
}

/** Vodorovná plocha těsně nad zemí nebo podlahou. */
export function patch(
  kit: Kit,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  paint: Paint | string,
): void {
  kit.flat(() =>
    kit.quad(
      [x - w / 2, y, z + d / 2],
      [x + w / 2, y, z + d / 2],
      [x + w / 2, y, z - d / 2],
      [x - w / 2, y, z - d / 2],
      paint,
    ),
  );
}

/** Zahrada pod celým domem. */
export function ground(kit: Kit, w: number, d: number, paint: string): void {
  bar(kit, 0, 0, 0, w - 0.1, 0.05, d - 0.1, paint);
}

/** Kameny cestičky k silnici. */
export function path(kit: Kit, x: number, from: number, to: number, w = 0.62): void {
  const steps = Math.max(1, Math.round((to - from) / 0.42));
  const size = (to - from) / steps;
  for (let i = 0; i < steps; i++) {
    patch(kit, x, from + (i + 0.5) * size, w, size - 0.07, 0.065, PAVING);
  }
}

export function shrub(kit: Kit, x: number, z: number, r: number, y = 0): void {
  kit.ball(x, y + r * 0.35, z, r, LEAVES, { segments: 6, rings: 3, from: 0.35 });
}

interface TreeOptions {
  y?: number;
  h?: number;
  leaves?: Paint;
  /** Barva plodů nebo květů. */
  fruit?: string;
}

export function tree(
  kit: Kit,
  x: number,
  z: number,
  r: number,
  { y = 0, h = r * 1.5, leaves = LEAVES, fruit }: TreeOptions = {},
): void {
  kit.cylinder(x, y, z, 0.09, 0.06, h, 5, '#94755a', null);
  kit.ball(x, y + h + r * 0.55, z, r, { sway: 0.7, ...leaves }, { segments: 7, rings: 4 });
  if (!fruit) return;
  for (let i = 0; i < 7; i++) {
    const [angle, up] = [i * 0.95 - 1.4, 0.35 + ((i * 0.37) % 0.6)];
    const flat = Math.cos(up) * r * 0.95;
    const at = [
      x + Math.sin(angle) * flat,
      y + h + r * 0.55 + Math.sin(up) * r * 0.95,
      z + Math.cos(angle) * flat,
    ] as const;
    kit.at(at[0], at[1], at[2], angle, () => gem(kit, 0.085, { color: fruit, sway: 0.7 }));
  }
}

/** Drobný květ nebo plod: čtyři plošky přivrácené ven a nahoru. */
function gem(kit: Kit, r: number, paint: Paint): void {
  kit.triangle([-r, 0, 0], [0, 0, r], [0, r, 0], paint);
  kit.triangle([0, 0, r], [r, 0, 0], [0, r, 0], paint);
  kit.triangle([0, 0, r], [-r, 0, 0], [0, -r, 0], paint);
  kit.triangle([r, 0, 0], [0, 0, r], [0, -r, 0], paint);
}

/** Květinový záhon nebo truhlík. */
export function flowers(
  kit: Kit,
  random: Random,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  { box = '#e4e1d8', h = 0.16, count = Math.max(2, Math.round((w + d) / 0.24)) } = {},
): void {
  bar(kit, x, y, z, w, h, d, box);
  bar(kit, x, y + h - 0.02, z, w - 0.05, 0.1, d - 0.05, '#7fb26c');
  for (let i = 0; i < count; i++) {
    const k = (i + 0.5) / count - 0.5;
    const zig = (i % 2 === 0 ? 0.2 : -0.2) * Math.min(w, d);
    const [fx, fz] = w > d ? [x + k * w, z + zig] : [x + zig, z + k * d];
    kit.at(fx, y + h + 0.1, fz, 0, () => gem(kit, 0.08, { color: pickOne(random, BLOOMS) }));
  }
}

/** Laťkový plot; `turn` = 0 vede podél x. */
export function fence(
  kit: Kit,
  x: number,
  z: number,
  length: number,
  turn: number,
  paint = WHITE,
  h = 0.42,
): void {
  kit.at(x, 0, z, turn, () => {
    bar(kit, 0, h * 0.62, 0, length, 0.05, 0.04, paint);
    const count = Math.max(2, Math.round(length / 0.24));
    const step = length / count;
    for (let i = 0; i <= count; i++) {
      const px = -length / 2 + i * step;
      for (const side of [1, -1]) {
        const [a, b, pz] = [px - 0.05 * side, px + 0.05 * side, 0.03 * side];
        kit.quad([a, 0, pz], [b, 0, pz], [b, h, pz], [a, h, pz], paint);
      }
    }
  });
}

/** Zábradlí balkonu nebo terasy: plná výplň s madlem. */
export function railing(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  length: number,
  turn: number,
  paint: Paint | string,
  h = 0.3,
): void {
  kit.at(x, y, z, turn, () => {
    bar(kit, 0, 0, 0, length, h, 0.03, paint);
    bar(kit, 0, h, 0, length + 0.03, 0.035, 0.06, WHITE);
  });
}

/** Schody dolů směrem k +z. */
export function steps(kit: Kit, x: number, z: number, w: number, count: number, paint: string) {
  for (let i = 0; i < count; i++) {
    bar(kit, x, 0, z + i * 0.17, w, (count - i) * 0.1, 0.18, paint);
  }
}

export function parasolAt(kit: Kit, x: number, y: number, z: number, color: string, r = 0.62) {
  kit.cylinder(x, y, z, 0.03, 0.03, 1.05, 4, WHITE, null);
  for (let i = 0; i < 8; i++) {
    const [a, b] = [(i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2];
    kit.triangle(
      [x + Math.sin(a) * r, y + 0.92, z + Math.cos(a) * r],
      [x + Math.sin(b) * r, y + 0.92, z + Math.cos(b) * r],
      [x, y + 1.22, z],
      i % 2 === 0 ? color : WHITE,
    );
  }
}

export function lounger(kit: Kit, x: number, y: number, z: number, turn: number, cloth: string) {
  kit.at(x, y, z, turn, () => {
    bar(kit, 0, 0.08, 0.14, 0.34, 0.06, 0.66, cloth);
    kit.tilt(0, 0.12, -0.18, 'x', -0.75, () => bar(kit, 0, 0, -0.18, 0.34, 0.06, 0.4, cloth));
    bar(kit, 0, 0, 0.14, 0.24, 0.08, 0.5, WOOD);
  });
}

/** Kolo opřené na stojanu, při pohledu ze strany. */
export function bicycle(kit: Kit, x: number, z: number, turn: number, color: string): void {
  kit.at(x, 0.05, z, turn, () => {
    for (const wx of [-0.27, 0.27]) {
      for (const side of [0, Math.PI]) {
        kit.at(wx, 0.19, 0, side, () => {
          disc(kit, 0, 0, 0.19, IRON, 0.012, 9);
          disc(kit, 0, 0, 0.135, '#dfe5e6', 0.02, 9);
        });
      }
    }
    kit.tilt(-0.2, 0.2, 0, 'z', 0.55, () => bar(kit, 0.17, 0, 0, 0.36, 0.05, 0.04, color));
    kit.tilt(0.25, 0.18, 0, 'z', 1.85, () => bar(kit, 0.15, 0, 0, 0.34, 0.05, 0.04, color));
    bar(kit, -0.08, 0.44, 0, 0.18, 0.04, 0.1, IRON);
    bar(kit, 0.17, 0.52, 0, 0.05, 0.04, 0.26, IRON);
  });
}

/** Zmenšené pruhované plátno nad výkladem nebo dveřmi. */
export function awning(
  kit: Kit,
  x: number,
  y: number,
  w: number,
  reach: number,
  color: string,
): void {
  const stripes = Math.max(3, Math.round(w / 0.24));
  const size = w / stripes;
  for (let i = 0; i < stripes; i++) {
    const a = x - w / 2 + i * size;
    const paint = i % 2 === 0 ? color : WHITE;
    kit.quad([a, y, reach], [a + size, y, reach], [a + size, y + 0.26, 0], [a, y + 0.26, 0], paint);
    kit.quad(
      [a, y - 0.1, reach],
      [a + size, y - 0.1, reach],
      [a + size, y, reach],
      [a, y, reach],
      mixHex(paint, '#8a7a70', 0.15),
    );
  }
}

/** Dveře v barvě hráče s nadsvětlíkem a schůdkem. */
export function entrance(kit: Kit, random: Random, x: number, y: number, color: string, w = 0.5) {
  pane(kit, x, y, w + 0.14, 1.02, WHITE, SKIN);
  pane(kit, x, y, w, 0.74, color, SKIN * 2);
  pane(kit, x, y + 0.79, w, 0.17, glass(random), SKIN * 2);
  pane(kit, x + w * 0.3, y + 0.32, 0.06, 0.08, '#f3d58a', SKIN * 3);
}

/** Schránka u vrátek v barvě hráče. */
export function mailbox(kit: Kit, x: number, z: number, color: string): void {
  bar(kit, x, 0, z, 0.07, 0.42, 0.07, WHITE);
  kit.box(x, 0.4, z, 0.2, 0.2, 0.32, color, { bevel: 0.05 });
}
