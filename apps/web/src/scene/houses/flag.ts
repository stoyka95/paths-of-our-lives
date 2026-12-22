import type { PlayerColor } from '@paths/engine';
import type { BufferGeometry } from 'three';
import { Kit, type Vec } from '../kit/Kit.ts';
import { PLAYER_HEX } from '../palette.ts';

const WIDTH = 1.5;
const HEIGHT = 1;
const COLUMNS = 7;
const BORDER = 0.075;
/** Odstup vlajek více vlastníků na jednom stožáru. */
const PITCH = HEIGHT + 0.12;
const CLOTH_BOTTOM = 2.35;

const WHITE = '#ffffff';
const INK = '#1f2a37';

type Point = readonly [x: number, y: number];

const regular = (corners: number, r: number, turn = 0): Point[] =>
  Array.from({ length: corners }, (_, i) => {
    const angle = Math.PI / 2 + turn + (i / corners) * Math.PI * 2;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  });

const star: Point[] = regular(10, 1.08).map(([x, y], i) =>
  i % 2 === 0 ? [x, y] : [x * 0.48, y * 0.48],
);
/** Kapka: spodní oblouk a špička nahoře. */
const drop: Point[] = [
  [0, 1.15],
  ...Array.from({ length: 10 }, (_, i): Point => {
    const angle = Math.PI * (0.84 + (i / 9) * 1.32);
    return [Math.cos(angle) * 0.76, Math.sin(angle) * 0.76 - 0.25];
  }),
];

/**
 * Tvary štítků hráčů (DESIGN.md kap. 2) proti směru hodin kolem středu; `isDark` říká,
 * jestli je na barvě hráče čitelná bílá.
 */
export const EMBLEMS: Readonly<Record<PlayerColor, { points: readonly Point[]; isDark: boolean }>> =
  {
    red: { points: regular(16, 0.92), isDark: true },
    blue: { points: regular(4, 1.16, Math.PI / 4), isDark: true },
    yellow: {
      points: [
        [0, 1.02],
        [-1.08, -0.82],
        [1.08, -0.82],
      ],
      isDark: false,
    },
    green: { points: regular(4, 1.12), isDark: false },
    purple: { points: regular(5, 1), isDark: true },
    orange: { points: regular(6, 1), isDark: false },
    teal: { points: drop, isDark: false },
    pink: { points: star, isDark: false },
  };

/** Plátno je zvlněné už v klidu, vítr ho pak jen rozhýbe. */
const billow = (x: number) => Math.sin((x / WIDTH) * Math.PI * 2.1) * 0.13 * (x / WIDTH + 0.25);
const swayAt = (x: number) => (x / WIDTH) * 1.7;

function cloth(kit: Kit, y: number, inset: number, out: number, color: string): void {
  const [bottom, top] = [y + inset, y + HEIGHT - inset];
  for (let i = 0; i < COLUMNS; i++) {
    const [a, b] = [i, i + 1].map((k) => inset + (k / COLUMNS) * (WIDTH - 2 * inset)) as [
      number,
      number,
    ];
    const paint = { color, sway: 1 };
    const [za, zb] = [billow(a), billow(b)];
    kit.quad(
      [a, bottom, za + out],
      [b, bottom, zb + out],
      [b, top, zb + out],
      [a, top, za + out],
      paint,
    );
    kit.quad(
      [b, bottom, zb - out],
      [a, bottom, za - out],
      [a, top, za - out],
      [b, top, zb - out],
      paint,
    );
  }
}

function emblem(kit: Kit, y: number, color: PlayerColor): void {
  const { points, isDark } = EMBLEMS[color];
  const [cx, cy, r] = [WIDTH / 2, y + HEIGHT / 2, 0.31];
  const paint = { color: isDark ? WHITE : INK, sway: 1 };
  const at = ([px, py]: Point, side: number): Vec => {
    const x = cx + px * r;
    return [x, cy + py * r, billow(x) + 0.045 * side];
  };
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length] ?? point;
    kit.triangle(at([0, 0], 1), at(point, 1), at(next, 1), paint);
    kit.triangle(at([0, 0], -1), at(next, -1), at(point, -1), paint);
  });
}

const cache = new Map<string, BufferGeometry>();

/**
 * Stožár s vlajkou v barvě a se znakem hráče. V párty režimu může stejný dům vlastnit víc
 * hráčů, jejich vlajky pak visí pod sebou.
 */
export function flagGeometry(colors: readonly PlayerColor[]): BufferGeometry {
  const key = colors.join();
  const cached = cache.get(key);
  if (cached) return cached;
  const kit = new Kit({ shadeGround: false });
  const top = CLOTH_BOTTOM + colors.length * PITCH;
  kit.cylinder(0, 0, 0, 0.13, 0.1, 0.12, 6, '#d9d4c7');
  kit.cylinder(0, 0.1, 0, 0.055, 0.04, top - 0.1, 6, WHITE, null);
  kit.ball(0, top + 0.04, 0, 0.11, '#e9bd55', { segments: 6, rings: 4 });
  // Stožár stojí vlevo před domem, plátno proto vlaje doleva a dům nezakrývá.
  kit.at(0, 0, 0, Math.PI, () => {
    colors.forEach((color, i) => {
      const y = top - 0.08 - (i + 1) * PITCH + 0.12;
      cloth(kit, y, 0, 0.008, WHITE);
      cloth(kit, y, BORDER, 0.022, PLAYER_HEX[color]);
      emblem(kit, y, color);
    });
  });
  const geometry = kit.build();
  // Čím dál od stožáru, tím víc vrchol vlaje; `Kit` umí jen stejnou hodnotu pro celou plochu.
  const [position, effect] = [geometry.getAttribute('position'), geometry.getAttribute('aEffect')];
  for (let i = 0; i < position.count; i++) {
    if (effect.getY(i) > 0) effect.setY(i, swayAt(Math.max(0, -position.getX(i))));
  }
  cache.set(key, geometry);
  return geometry;
}
