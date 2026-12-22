import type { Kit } from '../kit/Kit.ts';
import { mixHex } from '../kit/Kit.ts';
import type { Random } from '../kit/random.ts';
import { pane, SKIN } from '../world/buildings.ts';
import {
  type Body,
  bar,
  DECK,
  flowers,
  glass,
  lounger,
  onWall,
  parasolAt,
  patch,
  shrub,
  solid,
  WHITE,
} from './parts.ts';

/** Plocha střechy, na kterou se vejdou panely; `tilt` je sklon směrem k +z po otočení o `turn`. */
export interface SolarSpot {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  tilt: number;
  turn?: number;
}

/** Místo na zahradě nebo střeše, kde vyroste bazén nebo knihovna. */
export interface Annex {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
}

export function solarPanels(kit: Kit, spots: readonly SolarSpot[]): void {
  for (const { x, y, z, w, d, tilt, turn = 0 } of spots) {
    kit.at(x, y, z, turn, () =>
      kit.tilt(0, 0, 0, 'x', tilt, () => {
        bar(kit, 0, 0.03, 0, w, 0.06, d, '#eef3f6');
        const columns = Math.max(1, Math.round(w / 0.52));
        const rows = Math.max(1, Math.round(d / 0.62));
        const [cw, cd] = [(w - 0.05) / columns, (d - 0.05) / rows];
        kit.flat(() => {
          for (let i = 0; i < columns; i++) {
            for (let j = 0; j < rows; j++) {
              const [cx, cz] = [(i - (columns - 1) / 2) * cw, (j - (rows - 1) / 2) * cd];
              const [px, pz] = [cw / 2 - 0.03, cd / 2 - 0.03];
              // Odlesk oblohy přes roh článku, aby panel nevypadal jako modrý nátěr.
              kit.quad(
                [cx - px, 0.105, cz + pz],
                [cx + px, 0.105, cz + pz],
                [cx + px, 0.105, cz - pz],
                [cx - px, 0.105, cz - pz],
                '#285a96',
              );
              kit.quad(
                [cx - px * 0.1, 0.112, cz + pz],
                [cx + px * 0.55, 0.112, cz + pz],
                [cx + px, 0.112, cz - pz * 0.1],
                [cx + px, 0.112, cz - pz],
                '#5f97cf',
              );
            }
          }
        });
      }),
    );
  }
}

/** Bazén s lehátky, slunečníkem a květinami. */
export function poolGarden(kit: Kit, random: Random, annex: Annex, accent: string): void {
  const { x, y, z, w, d } = annex;
  kit.at(x, y, z, 0, () => {
    bar(kit, 0, 0, 0, w, 0.1, d, DECK);
    for (let i = 1; i < 7; i++) patch(kit, 0, (i / 7 - 0.5) * d, w, 0.025, 0.107, '#b98f62');
    const [pw, pd] = [w * 0.62, d * 0.56];
    const [px, pz] = [w / 2 - pw / 2 - 0.12, d / 2 - pd / 2 - 0.16];
    kit.box(px, 0.02, pz, pw + 0.24, 0.17, pd + 0.24, WHITE, { bevel: 0.04 });
    patch(kit, px, pz, pw, pd, 0.198, '#3fb9cf');
    patch(kit, px, pz + pd * 0.14, pw * 0.86, pd * 0.62, 0.202, '#63d0dc');
    // Schůdky do vody a nafukovací kruh
    for (const side of [-0.09, 0.09]) {
      bar(kit, px - pw * 0.28 + side, 0.18, pz - pd / 2 - 0.02, 0.03, 0.3, 0.03, '#dfe6e8');
    }
    kit.cylinder(px + pw * 0.16, 0.2, pz + pd * 0.12, 0.2, 0.17, 0.07, 9, '#ff8f7a', null);
    kit.cylinder(px + pw * 0.16, 0.2, pz + pd * 0.12, 0.1, 0.1, 0.071, 9, '#ff8f7a', '#63d0dc');
    const back = -d / 2 + 0.62;
    lounger(kit, -w * 0.26, 0.1, back, 0, WHITE);
    lounger(kit, w * 0.24, 0.1, back, 0, WHITE);
    parasolAt(kit, 0, 0.1, back - 0.12, accent, 0.56);
    flowers(kit, random, -w / 2 + 0.2, 0.1, pz, 0.26, pd, { box: '#f1ede3' });
    shrub(kit, -w / 2 + 0.24, -d / 2 + 0.2, 0.24, 0.1);
    shrub(kit, w / 2 - 0.24, -d / 2 + 0.2, 0.24, 0.1);
  });
}

const SPINES = ['#c2412d', '#e9bd55', '#6b46b8', '#2f8f83', '#ef8f5a', '#3f6fb0', '#f3ead9'];
const COVER = '#7650bd';

/** Pracovna: prosklený pavilon plný knih, střechu tvoří otevřená kniha. */
export function libraryPavilion(kit: Kit, random: Random, annex: Annex, wall: string): void {
  const { x, y, z } = annex;
  const [w, d, h] = [Math.min(2.15, annex.w - 0.25), Math.min(2.5, annex.d - 0.6), 1.2];
  kit.at(x, y, z - (annex.d - d) / 2 + 0.35, 0, () => {
    bar(kit, 0, 0, 0.1, w + 0.3, 0.1, d + 0.5, '#e6e0d3');
    const body: Body = { x: 0, y: 0.1, z: 0, w, h, d };
    solid(kit, body, wall, 0.04);
    onWall(kit, body, 0, () => {
      pane(kit, 0, 0.06, w - 0.14, h - 0.16, WHITE);
      // Uprostřed dveře, po stranách police
      pane(kit, 0, 0.06, 0.46, h - 0.22, { color: '#ffe9b8', top: '#fff6dc', glow: 1 }, SKIN * 2);
      pane(kit, 0, 0.06, 0.03, h - 0.22, '#8a6a4c', SKIN * 3);
      const shelf = (w - 0.14 - 0.46) / 2 - 0.1;
      for (const side of [-1, 1]) {
        const cx = side * (0.23 + 0.05 + shelf / 2);
        pane(kit, cx, 0.1, shelf, h - 0.26, { color: '#8a6446', glow: 0.75 }, SKIN * 2);
        books(kit, random, cx, shelf);
      }
    });
    for (const side of [1, 3] as const) {
      onWall(kit, body, side, (span) => {
        pane(kit, 0, 0.24, span - 0.5, h - 0.44, WHITE);
        for (const wx of [-1, 0, 1]) {
          pane(
            kit,
            (wx * (span - 0.5)) / 3,
            0.29,
            (span - 0.62) / 3 - 0.03,
            h - 0.54,
            glass(random),
            SKIN * 2,
          );
        }
      });
    }
    openBook(kit, w, d, 0.1 + h);
  });
}

function books(kit: Kit, random: Random, cx: number, w: number): void {
  const rows = 3;
  const count = Math.round(w / 0.085);
  for (let row = 0; row < rows; row++) {
    const base = 0.14 + row * 0.29;
    for (let i = 0; i < count; i++) {
      if (random() < 0.14) continue;
      const color = SPINES[Math.floor(random() * SPINES.length)] ?? WHITE;
      const px = cx + ((i + 0.5) / count - 0.5) * w;
      pane(kit, px, base, w / count - 0.012, 0.17 + random() * 0.07, color, SKIN * 3);
    }
  }
}

/** Kniha otevřená k nebi: desky, vypouklé stránky s řádky a záložka přes průčelí. */
function openBook(kit: Kit, w: number, d: number, y: number): void {
  const [half, long] = [w / 2 + 0.24, d + 0.42];
  const lift = (t: number) => 0.1 + Math.sin(t * Math.PI * 0.62) * 0.34;
  for (const side of [-1, 1]) {
    const parts = 4;
    const face = (t0: number, t1: number, up: number, inset: number, paint: string) => {
      const [x0, x1] = [t0 * (half - inset) * side, t1 * (half - inset) * side];
      const [y0, y1] = [y + lift(t0) + up, y + lift(t1) + up];
      const z = long / 2 - inset;
      if (side > 0) kit.quad([x0, y0, z], [x1, y1, z], [x1, y1, -z], [x0, y0, -z], paint);
      else kit.quad([x1, y1, z], [x0, y0, z], [x0, y0, -z], [x1, y1, -z], paint);
    };
    const edge = (
      t0: number,
      t1: number,
      low: number,
      high: number,
      inset: number,
      paint: string,
    ) => {
      const [a, b] = side > 0 ? [t0, t1] : [t1, t0];
      const [xa, xb] = [a * (half - inset) * side, b * (half - inset) * side];
      const [ya, yb] = [y + lift(a), y + lift(b)];
      const z = long / 2 - inset;
      kit.quad([xa, ya + low, z], [xb, yb + low, z], [xb, yb + high, z], [xa, ya + high, z], paint);
    };
    for (let i = 0; i < parts; i++) {
      const [t0, t1] = [i / parts, (i + 1) / parts];
      face(t0, t1, 0, 0, COVER);
      face(t0, t1, 0.11, 0.09, i === 0 ? '#ece4d2' : '#fffdf6');
      edge(t0, t1, -0.05, 0, 0, mixHex(COVER, '#2b1d55', 0.3));
      edge(t0, t1, 0, 0.11, 0.09, '#e3dac4');
    }
    const [x1, y1] = [half * side, y + lift(1)];
    const [front, back] = [long / 2, -long / 2];
    const [near, far] = side > 0 ? [front, back] : [back, front];
    kit.quad([x1, y1 - 0.05, near], [x1, y1 - 0.05, far], [x1, y1, far], [x1, y1, near], COVER);
    kit.flat(() => {
      for (let row = 0; row < 5; row++) {
        const z = (row / 5 - 0.38) * (long - 0.4);
        const end = row === 4 ? 0.62 : 0.84;
        const [ta, tb] = [0.25, end];
        const [xa, xb] = [ta * (half - 0.09) * side, tb * (half - 0.09) * side];
        // Řádek sleduje oblouk stránky dvěma úseky.
        const tm = (ta + tb) / 2;
        const xm = tm * (half - 0.09) * side;
        const at = (t: number) => y + lift(t) + 0.135;
        for (const [x0, y0, x2, y2] of [
          [xa, at(ta), xm, at(tm)],
          [xm, at(tm), xb, at(tb)],
        ] as const) {
          const [l, ly, r, ry] = side > 0 ? [x0, y0, x2, y2] : [x2, y2, x0, y0];
          kit.quad(
            [l, ly, z + 0.045],
            [r, ry, z + 0.045],
            [r, ry, z - 0.045],
            [l, ly, z - 0.045],
            '#a9a4b8',
          );
        }
      }
    });
  }
  const ribbon = '#e0523f';
  const z = long / 2;
  patch(kit, 0, 0, 0.13, long, y + 0.235, ribbon);
  kit.quad(
    [-0.065, y - 0.22, z + 0.03],
    [0.065, y - 0.22, z + 0.03],
    [0.065, y + 0.235, z],
    [-0.065, y + 0.235, z],
    ribbon,
  );
}
