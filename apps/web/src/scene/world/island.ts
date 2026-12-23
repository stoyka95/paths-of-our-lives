import type { Kit, Paint } from '../kit/Kit.ts';
import { ISLAND_LOOK } from '../palette.ts';
import { roadPoint, segmentLength } from '../road/curves.ts';
import { type Building, windowBands } from './buildings.ts';
import { shore, WATER_LEVEL } from './terrain.ts';

type Vec = readonly [number, number, number];

const DECK: Paint = { color: ISLAND_LOOK.deck, surface: 'plaster' };
const STEEL: Paint = { color: ISLAND_LOOK.steel, surface: 'metal' };
const CABLE: Paint = { color: ISLAND_LOOK.cable, surface: 'metal' };
const LIGHT: Paint = { color: ISLAND_LOOK.light, surface: 'lamp' };
const GLASS: Paint = { color: ISLAND_LOOK.glass, surface: 'gloss' };
const SHELL: Paint = { color: ISLAND_LOOK.shell, surface: 'plaster' };

// ---- Most ----

/** Půlka mostovky i s chodníky. */
const HALF_DECK = 4.75;
const DECK_DEPTH = 0.7;
/** Níž než chodník, aby se plochy nepraly o stejné místo. */
const DECK_TOP = 0.012;
const DECK_STEP = 1.5;
const ARCH = { rise: 3.1, parts: 12, out: 0.25 } as const;

/** Úsek silnice nad vodou a pláží: od–do po ose úseku `ISLAND`. */
function span(): { from: number; to: number } {
  const length = segmentLength('ISLAND');
  const isOut = (s: number) => {
    const { x, z } = roadPoint('ISLAND', s);
    return shore(x, z) < 9;
  };
  let from = 0;
  while (from < length && !isOut(from)) from += 0.5;
  let to = from;
  while (to < length && isOut(to)) to += 0.5;
  return { from: Math.max(0, from - 1), to: to + 1 };
}

export const BRIDGE = span();

/** Bod mostu: `s` po ose, `side` napříč, `y` nahoru. */
function onBridge(s: number, side: number, y: number): Vec {
  const { x, z, dx, dz } = roadPoint('ISLAND', s);
  return [x - dz * side, y, z + dx * side];
}

/** Tenký nosník mezi dvěma body; ze všech stran stejně tlustý. */
function beam(kit: Kit, a: Vec, b: Vec, half: number, paint: Paint): void {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const flat = Math.hypot(dx, dz);
  const size = Math.hypot(flat, dy);
  // Svislý nosník nemá vodorovný směr, proto dostane osy světa.
  const isUpright = flat < 1e-3;
  const right: Vec = isUpright ? [half, 0, 0] : [(-dz / flat) * half, 0, (dx / flat) * half];
  const up: Vec = isUpright
    ? [0, 0, -half * Math.sign(dy)]
    : [((-dx * dy) / flat / size) * half, (flat / size) * half, ((-dz * dy) / flat / size) * half];
  const corner = (at: Vec, r: number, u: number): [number, number, number] => [
    at[0] + right[0] * r + up[0] * u,
    at[1] + right[1] * r + up[1] * u,
    at[2] + right[2] * r + up[2] * u,
  ];
  const ring = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ] as const;
  ring.forEach(([r, u], i) => {
    const [r2, u2] = ring[(i + 1) % 4] ?? [r, u];
    kit.quad(corner(a, r2, u2), corner(a, r, u), corner(b, r, u), corner(b, r2, u2), paint);
  });
}

/** Oblouk nad jednou polovinou mostu; na táhlech pod ním visí mostovka. */
function arch(kit: Kit, from: number, to: number): void {
  const heightAt = (t: number) => ARCH.rise * 4 * t * (1 - t);
  for (const side of [-HALF_DECK - ARCH.out, HALF_DECK + ARCH.out]) {
    for (let i = 0; i < ARCH.parts; i++) {
      const [t, next] = [i / ARCH.parts, (i + 1) / ARCH.parts];
      const at = (share: number) => from + (to - from) * share;
      beam(
        kit,
        onBridge(at(t), side, heightAt(t)),
        onBridge(at(next), side, heightAt(next)),
        0.2,
        DECK,
      );
      if (i === 0) continue;
      beam(kit, onBridge(at(t), side, DECK_TOP), onBridge(at(t), side, heightAt(t)), 0.045, CABLE);
    }
  }
}

/** Pilíř pod mostovkou s lampou na každém konci. */
function pier(kit: Kit, s: number): void {
  for (const side of [-1, 1]) {
    beam(kit, onBridge(s, side * 3.4, -3), onBridge(s, side * 3.4, -0.4), 0.7, DECK);
    const [x, y, z] = onBridge(s, side * (HALF_DECK + ARCH.out), 0.2);
    kit.cylinder(x, y, z, 0.13, 0.13, 0.34, 8, LIGHT);
  }
}

/** Obloukový most přes záliv. Oblouky jsou nízké, aby kameře nikdy nezakryly auto. */
export function drawBridge(kit: Kit): void {
  const { from, to } = BRIDGE;
  const steps = Math.ceil((to - from) / DECK_STEP);
  for (let i = 0; i < steps; i++) {
    const [a, b] = [from + ((to - from) * i) / steps, from + ((to - from) * (i + 1)) / steps];
    const at = (s: number, side: number, y: number): [number, number, number] => {
      const [x, height, z] = onBridge(s, side * HALF_DECK, y);
      return [x, height, z];
    };
    const low = DECK_TOP - DECK_DEPTH;
    kit.quad(
      at(a, 1, DECK_TOP),
      at(b, 1, DECK_TOP),
      at(b, -1, DECK_TOP),
      at(a, -1, DECK_TOP),
      DECK,
    );
    for (const side of [-1, 1]) {
      const [near, far] = side > 0 ? [a, b] : [b, a];
      kit.quad(
        at(near, side, low),
        at(far, side, low),
        at(far, side, DECK_TOP),
        at(near, side, DECK_TOP),
        DECK,
      );
      beam(
        kit,
        onBridge(a, side * (HALF_DECK - 0.12), 0.62),
        onBridge(b, side * (HALF_DECK - 0.12), 0.62),
        0.045,
        STEEL,
      );
      beam(
        kit,
        onBridge(a, side * (HALF_DECK - 0.12), 0),
        onBridge(a, side * (HALF_DECK - 0.12), 0.62),
        0.04,
        STEEL,
      );
    }
  }
  const middle = (from + to) / 2;
  arch(kit, from, middle);
  arch(kit, middle, to);
  for (const s of [from, middle, to]) pier(kit, s);
}

// ---- Hotel Plachta ----

const FLOORS = 13;
const FLOOR = 1.35;

/** Hotel ve tvaru plachty na vlastním molu; vidět je z celého pobřeží. */
export const sailHotel: Building = {
  w: 15,
  d: 12,
  h: FLOORS * FLOOR + 6,
  draw: (kit, random) => {
    kit.box(0, -3, 0, 14, 3.6, 11, DECK, { bevel: 0.12 });
    kit.box(0, 0.6, 2.2, 11, 1.5, 5, GLASS, { bevel: 0.06, roof: SHELL });
    kit.at(0, 0, 2.2, 0, () => windowBands(kit, random, 11, 5, 0.6, 1, 1.5, 1.1));
    // Bazén na terase
    kit.box(-3.6, 0.6, 5.05, 4.6, 0.06, 0.8, ISLAND_LOOK.pool, { bevel: 0 });
    for (let i = 0; i < FLOORS; i++) {
      const t = i / FLOORS;
      const width = 8.6 * Math.sqrt(1 - t ** 1.7) + 0.9;
      const y = 0.6 + i * FLOOR;
      const x = -4.6 + width / 2;
      kit.box(x, y, -1.4, width, FLOOR - 0.24, 3.6, GLASS, { bevel: 0.02 });
      kit.at(x, 0, -1.4, 0, () => windowBands(kit, random, width, 3.6, y, 1, FLOOR - 0.24, 0.96));
      kit.box(x, y + FLOOR - 0.24, -1.4, width + 0.3, 0.24, 4.1, SHELL, { bevel: 0.03 });
    }
    // Stěžeň po celé výšce drží plachtu pohromadě.
    const mast = FLOORS * FLOOR + 4;
    kit.frustum(-5, 0.6, -1.4, [1.1, 2.6], [0.4, 0.8], mast, SHELL);
    kit.cylinder(-5, mast + 0.6, -1.4, 0.05, 0.02, 1.6, 6, STEEL, null);
    kit.cylinder(-5, mast + 0.5, -1.4, 0.16, 0.16, 0.3, 8, LIGHT);
  },
};

// ---- Přístav ----

function yacht(kit: Kit, x: number, z: number, size: number, hasMast: boolean): void {
  kit.at(
    x,
    WATER_LEVEL - 0.08,
    z,
    0,
    () => {
      kit.frustum(0, 0, 0, [0.75, 2.3], [1.15, 3.3], 0.55, SHELL);
      kit.box(0, 0.55, 0.1, 0.95, 0.05, 2.7, ISLAND_LOOK.teak, { bevel: 0 });
      kit.frustum(0, 0.6, 0.15, [0.8, 1.5], [0.6, 0.95], 0.42, GLASS);
      kit.box(0, 1.02, 0.1, 0.7, 0.07, 1.05, SHELL, { bevel: 0.02 });
      if (hasMast) kit.cylinder(0, 1, -0.2, 0.035, 0.02, 3.6, 5, STEEL, null);
    },
    size,
  );
}

/** Přístaviště na severním břehu ostrova; mola míří do zálivu mezi ostrovem a pláží. */
export function drawMarina(kit: Kit, x: number, z: number): void {
  const teak: Paint = { color: ISLAND_LOOK.teak, surface: 'planks' };
  kit.at(x, 0, z, Math.PI, () => {
    kit.box(0, -0.12, 4, 1.3, 0.14, 11, teak, { bevel: 0.02 });
    for (const [i, along] of [1.6, 5, 8.4].entries()) {
      kit.box(0, -0.12, along, 11, 0.12, 0.7, teak, { bevel: 0.02 });
      for (const side of [-1, 1]) {
        for (const [j, out] of [2, 4.2].entries()) {
          const size = 0.72 + ((i * 3 + j * 2 + (side > 0 ? 1 : 0)) % 4) * 0.09;
          yacht(kit, side * out, along + 1.55, size, (i + j) % 2 === 0);
        }
      }
    }
    for (const end of [-5.4, 5.4]) kit.cylinder(end, 0, 8.4, 0.09, 0.09, 0.5, 6, LIGHT);
  });
}
