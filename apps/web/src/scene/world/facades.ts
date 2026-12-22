import { type Kit, mixHex, type Vec } from '../kit/Kit.ts';
import { between, pickOne, type Random } from '../kit/random.ts';
import { onSide, pane, SKIN } from './buildings.ts';

/**
 * Drobnosti na domech, které jsou vidět jen zblízka. Kreslí se do vlastních bloků bez stínu,
 * proto přehled mapy ani vzdálené čtvrti nic nestojí.
 */
const IRON = '#4b5663';
const WHITE = '#fbfbf8';
const SOIL = '#8a6a50';
const PIPE = '#c3c9cc';
const LEAVES = { color: '#5f8f55', top: '#a3cc88' } as const;
const FLOWERS = ['#e58a9b', '#f2c14e', '#f6efe4', '#c58fd0', '#ea7f5a'] as const;

/** Lišta na stěně: jen vršek, čelo a boky, zadní a spodní stranu kamera shora nevidí. */
function ledge(
  kit: Kit,
  x: number,
  y: number,
  out: number,
  w: number,
  h: number,
  paint: string,
  hasSides = false,
): void {
  const [l, r, t] = [x - w / 2, x + w / 2, y + h];
  kit.quad([l, y, out], [r, y, out], [r, t, out], [l, t, out], paint);
  kit.quad([l, t, out], [r, t, out], [r, t, 0], [l, t, 0], paint);
  if (!hasSides) return;
  kit.quad([r, y, out], [r, y, 0], [r, t, 0], [r, t, out], paint);
  kit.quad([l, y, 0], [l, y, out], [l, t, out], [l, t, 0], paint);
}

function planter(kit: Kit, random: Random, x: number, y: number, w: number): void {
  ledge(kit, x, y, 0.165, w, 0.1, SOIL, true);
  ledge(kit, x, y + 0.1, 0.16, w * 0.94, 0.06, LEAVES.top);
  const color = pickOne(random, FLOWERS);
  const blooms = Math.round(w / 0.14);
  for (let i = 0; i < blooms; i++) {
    const at = x + ((i + 0.5) / blooms - 0.5) * w * 0.9;
    kit.triangle(
      [at - 0.05, y + 0.14, 0.18],
      [at + 0.05, y + 0.14, 0.18],
      [at, y + 0.25, 0.13],
      color,
    );
  }
}

interface Roof {
  w: number;
  d: number;
  /** Výška okapu a hřebene nad okapem. */
  y: number;
  h: number;
  overhang: number;
  color: string;
}

/** Řady tašek, hřeben a okapy sedlové střechy. */
export function roofDetail(kit: Kit, { w, d, y, h, overhang, color }: Roof): void {
  const half = d / 2;
  const [reach, drop] = [half + overhang, (overhang * h) / half];
  const [low, high] = [y - drop + 0.1, y + h + 0.1];
  const wide = w / 2 + overhang;
  const shade = mixHex(color, '#5a2f28', 0.3);
  const courses = Math.max(4, Math.round(reach / 0.27));
  for (const side of [-1, 1]) {
    const at = (x: number, share: number, lift: number): Vec => [
      x,
      low + (high - low) * share + lift,
      side * reach * (1 - share),
    ];
    for (let i = 1; i < courses; i++) {
      const share = i / courses;
      const [a, b] = side > 0 ? [-wide, wide] : [wide, -wide];
      kit.quad(
        at(a, share, 0.012),
        at(b, share, 0.012),
        at(b, share + 0.022, 0.012),
        at(a, share + 0.022, 0.012),
        shade,
      );
    }
    kit.box(0, low - 0.09, side * (reach + 0.035), wide * 2, 0.07, 0.08, PIPE, { bevel: 0 });
  }
  kit.box(0, high - 0.03, 0, wide * 2 + 0.02, 0.07, 0.14, shade, { bevel: 0 });
}

function downspout(kit: Kit, x: number, h: number): void {
  ledge(kit, x, 0, 0.065, 0.055, h, PIPE, true);
}

interface House {
  w: number;
  d: number;
  floors: number;
  wallHeight: number;
  accent: string;
}

/** Okenice, truhlíky, světlo u dveří a schránka. */
export function houseFront(kit: Kit, random: Random, house: House): void {
  const { w, d, floors, wallHeight, accent } = house;
  const hasShutters = random() < 0.65;
  onSide(kit, 0, w, d, () => {
    for (const x of [-w * 0.31, w * 0.31]) {
      for (let floor = 0; floor < floors; floor++) {
        const y = 0.32 + floor * 0.95;
        if (hasShutters) {
          for (const side of [-1, 1]) pane(kit, x + side * 0.355, y, 0.13, 0.58, accent, SKIN * 3);
        }
        ledge(kit, x, y - 0.05, 0.09, 0.62, 0.05, WHITE);
      }
      planter(kit, random, x, 0.2, 0.52);
    }
    kit.box(0.34, 0.72, 0.05, 0.07, 0.13, 0.07, '#ffe7ae', { bevel: 0 });
    downspout(kit, w / 2 - 0.06, wallHeight);
  });
  kit.box(0.42, 0, d / 2 + 0.95, 0.05, 0.42, 0.05, IRON, { bevel: 0 });
  kit.box(0.42, 0.42, d / 2 + 0.95, 0.15, 0.13, 0.24, accent, { bevel: 0 });
}

export function rowFront(kit: Kit, random: Random, unit: number, accent: string): void {
  for (const [x, y] of [
    [0.42, 0.34],
    [0.42, 1.24],
    [-0.5, 1.24],
  ] as const) {
    ledge(kit, x, y - 0.05, 0.09, 0.66, 0.05, WHITE);
    if (y < 1) planter(kit, random, x, 0.2, 0.56);
    else {
      for (const side of [-1, 1]) pane(kit, x + side * 0.37, y, 0.1, 0.6, accent, SKIN * 3);
    }
  }
  downspout(kit, unit / 2 - 0.05, 2);
}

function balcony(kit: Kit, random: Random, x: number, y: number, w: number): void {
  const depth = 0.36;
  ledge(kit, x, y, depth, w, 0.06, WHITE, true);
  for (const height of [0.16, 0.34]) {
    const [low, high] = [y + height, y + height + 0.028];
    pane(kit, x, low, w, 0.028, IRON, depth);
    for (const side of [-1, 1]) {
      const at = x + (side * w) / 2;
      // Zábradlí je tenké, stačí mu obě strany jedné plochy.
      kit.quad([at, low, depth], [at, low, 0], [at, high, 0], [at, high, depth], IRON);
      kit.quad([at, low, 0], [at, low, depth], [at, high, depth], [at, high, 0], IRON);
    }
  }
  const bars = Math.round(w / 0.13);
  for (let i = 0; i <= bars; i++) {
    pane(kit, x + (i / bars - 0.5) * (w - 0.03), y + 0.06, 0.025, 0.3, IRON, depth);
  }
  if (random() < 0.6) {
    kit.crown([[x + between(random, -0.2, 0.2) * w, y + 0.2, 0.2, 0.13, 0]], {
      ...LEAVES,
      leaf: true,
    });
  }
}

interface Block {
  w: number;
  d: number;
  floors: number;
  floor: number;
  /** Výška, od které začínají patra. */
  base: number;
  top: number;
  wall: string;
  accent: string;
  isFlat: boolean;
}

/** Balkony, římsy, parapety, vývěsní štít a dveře obchodu. */
export function blockFront(kit: Kit, random: Random, block: Block): void {
  const { w, d, floors, floor, base, top, wall, accent } = block;
  const gap = 0.74;
  const trim = mixHex(wall, '#ffffff', 0.55);
  for (const side of [0, 1, 3] as const) {
    onSide(kit, side, w, d, (span) => {
      const columns = Math.max(1, Math.floor((span - 0.35) / gap));
      for (let row = 0; row < floors; row++) {
        const y = base + row * floor;
        if (row > 0) ledge(kit, 0, y - 0.02, 0.045, span, 0.05, trim);
        for (let column = 0; column < columns; column++) {
          const x = (column - (columns - 1) / 2) * gap;
          ledge(kit, x, y + (floor - 0.52) / 2 - 0.09, 0.085, 0.5, 0.045, trim);
        }
      }
      downspout(kit, span / 2 - 0.08, top);
      if (side !== 0) return;
      const spots = columns >= 5 ? [-1.5, 1.5] : [0];
      for (const spot of spots) {
        const x = columns % 2 === (spots.length === 1 ? 1 : 0) ? spot * gap : (spot + 0.5) * gap;
        for (let row = 1; row < floors; row++)
          balcony(kit, random, x, base + row * floor + 0.02, 0.68);
      }
      // Dveře obchodu a štít kolmo k ulici
      pane(kit, 0, 0, 0.62, 0.8, WHITE, SKIN * 2);
      pane(kit, 0, 0, 0.5, 0.74, accent, SKIN * 3);
      kit.box(span / 2 - 0.3, 1.18, 0.26, 0.05, 0.4, 0.42, accent, { bevel: 0 });
      kit.box(span / 2 - 0.3, 1.24, 0.26, 0.056, 0.28, 0.3, WHITE, { bevel: 0 });
      ledge(kit, 0, 1, 0.055, span * 0.7, 0.13, accent);
    });
  }
  if (!block.isFlat) return;
  // Komíny, světlík a anténa na ploché střeše
  kit.box(w * 0.36, top + 0.16, d * 0.28, 0.24, 0.5, 0.24, '#c9a08c', { bevel: 0 });
  kit.cylinder(w * 0.36, top + 0.66, d * 0.28, 0.06, 0.05, 0.12, 6, IRON);
  kit.cylinder(-w * 0.4, top + 0.16, d * 0.32, 0.015, 0.015, 0.8, 4, IRON, null);
  for (const y of [0.6, 0.72, 0.84])
    kit.box(-w * 0.4, top + y, d * 0.32, 0.34, 0.015, 0.015, IRON, { bevel: 0 });
}

/** Zahrádka před kavárnou: slunečník, stolky a židle. */
export function terrace(kit: Kit, x: number, z: number, accent: string): void {
  for (const side of [-1, 1]) {
    const at = x + side * 0.62;
    kit.cylinder(at, 0, z, 0.025, 0.02, 0.34, 5, IRON, null);
    kit.cylinder(at, 0.34, z, 0.2, 0.2, 0.025, 10, WHITE);
    for (const chair of [-1, 1]) {
      kit.box(at + chair * 0.3, 0.14, z, 0.17, 0.03, 0.17, accent, { bevel: 0 });
      kit.box(at + chair * 0.375, 0.17, z, 0.025, 0.2, 0.17, accent, { bevel: 0 });
      kit.box(at + chair * 0.3, 0, z, 0.03, 0.14, 0.03, IRON, { bevel: 0 });
    }
  }
}

/** Vstup s markýzou a květináče před výškovou budovou. */
export function towerFront(kit: Kit, w: number, d: number): void {
  onSide(kit, 0, w, d, () => {
    kit.box(0, 0.98, 0.34, 1.7, 0.09, 0.72, WHITE, { bevel: 0.02 });
    for (const x of [-0.78, 0.78]) kit.box(x, 0.12, 0.6, 0.06, 0.88, 0.06, PIPE, { bevel: 0 });
    pane(kit, 0, 0.12, 1.3, 0.84, WHITE, SKIN * 5);
    for (const x of [-0.31, 0.31])
      pane(kit, x, 0.12, 0.54, 0.78, { color: '#6d8ea3', top: '#cbe0ec', glow: 0.8 }, SKIN * 6);
    for (const x of [-1.5, 1.5]) {
      kit.box(x, 0.12, 0.2, 0.5, 0.26, 0.4, '#dcdfdd', { bevel: 0.02 });
      kit.crown([[x, 0.56, 0.2, 0.27, 1]], { ...LEAVES, leaf: true });
    }
  });
}

/** Vrata rampy, větrací hlavice a stojan na kola u haly. */
export function hallFront(kit: Kit, w: number, d: number, h: number, accent: string): void {
  for (const side of [1, 3] as const) {
    onSide(kit, side, w, d, (span) => {
      pane(kit, span * 0.2, 0.02, 1.1, h * 0.72, '#dfe4e6', SKIN * 3);
      for (let i = 1; i < 6; i++)
        pane(kit, span * 0.2, 0.02 + (h * 0.72 * i) / 6, 1.1, 0.02, '#aab4ba', SKIN * 4);
      kit.box(span * 0.2, h * 0.76, 0.16, 1.3, 0.06, 0.34, accent, { bevel: 0 });
    });
  }
  onSide(kit, 0, w, d, () => {
    for (let i = 0; i < 5; i++) {
      const x = -w * 0.36 + i * 0.16;
      kit.box(x, 0.06, 0.3, 0.02, 0.3, 0.02, IRON, { bevel: 0 });
      kit.box(x, 0.34, 0.2, 0.02, 0.02, 0.22, IRON, { bevel: 0 });
    }
    kit.box(0, h - 0.17, 0.03, 1.5, 0.22, 0.05, accent, { bevel: 0 });
    pane(kit, 0, h - 0.11, 1.1, 0.1, WHITE, 0.062);
  });
}

type Toy = (kit: Kit, random: Random) => void;

/** Vybavení zahrad za domy; stojí samostatně, proto vrhá stín. */
export const GARDEN: readonly Toy[] = [
  // Trampolína
  (kit) => {
    kit.cylinder(0, 0.3, 0, 0.62, 0.62, 0.05, 14, '#4a90b8', '#3a4654');
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const [x, z] = [Math.sin(angle) * 0.58, Math.cos(angle) * 0.58];
      kit.box(x, 0, z, 0.04, 0.95, 0.04, PIPE, { bevel: 0 });
    }
  },
  // Houpačka
  (kit) => {
    for (const x of [-0.6, 0.6]) {
      kit.tilt(x, 0, -0.3, 'x', 0.28, () =>
        kit.box(0, 0, 0, 0.06, 1.2, 0.06, '#d9655a', { bevel: 0 }),
      );
      kit.tilt(x, 0, 0.3, 'x', -0.28, () =>
        kit.box(0, 0, 0, 0.06, 1.2, 0.06, '#d9655a', { bevel: 0 }),
      );
    }
    kit.box(0, 1.12, 0, 1.3, 0.06, 0.06, '#d9655a', { bevel: 0 });
    for (const x of [-0.28, 0.28]) {
      for (const side of [-0.11, 0.11])
        kit.box(x + side, 0.32, 0, 0.015, 0.8, 0.015, IRON, { bevel: 0 });
      kit.box(x, 0.3, 0, 0.26, 0.03, 0.14, '#f2c14e', { bevel: 0 });
    }
  },
  // Záhony se zeleninou
  (kit, random) => {
    for (const x of [-0.5, 0.5]) {
      kit.box(x, 0, 0, 0.72, 0.16, 1.3, '#a9835f', { bevel: 0, roof: SOIL });
      for (let i = 0; i < 4; i++) {
        kit.crown([[x + between(random, -0.12, 0.12), 0.24, -0.45 + i * 0.3, 0.14, 0]], LEAVES);
      }
    }
  },
  // Prádelní šňůra
  (kit) => {
    for (const x of [-0.75, 0.75]) kit.box(x, 0, 0, 0.05, 0.95, 0.05, WHITE, { bevel: 0 });
    kit.box(0, 0.92, 0, 1.5, 0.012, 0.012, IRON, { bevel: 0 });
    for (const [i, color] of (['#e9eef0', '#6fa3a8', '#f2c14e', '#d9826f'] as const).entries()) {
      kit.box(-0.5 + i * 0.34, 0.5, 0, 0.26, 0.42, 0.02, color, { bevel: 0 });
    }
  },
  // Bazének
  (kit) => {
    kit.cylinder(0, 0, 0, 0.7, 0.72, 0.24, 16, '#f4f6f6', null);
    kit.cylinder(0, 0.19, 0, 0.68, 0.68, 0.02, 16, '#72c3d8');
    kit.ball(0.2, 0.26, 0.1, 0.12, '#ea7f5a', { segments: 7, rings: 4 });
  },
];
