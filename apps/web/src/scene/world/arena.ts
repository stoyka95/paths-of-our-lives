import type { Kit, Paint } from '../kit/Kit.ts';
import { between, pickOne, seeded } from '../kit/random.ts';
import { ARENA_LOOK, PLAYER_HEX } from '../palette.ts';
import { heightAt } from './terrain.ts';

/**
 * Aréna na kostky přímo uprostřed mapy, na konečné tramvaje. Hází se vždycky tady,
 * stejně jako se u stolní hry točí kolem na jednom místě desky.
 */
const PLACE = { x: 127, z: 129, radius: 9.6 } as const;

/** Terén je tu mírně zvlněný; aréna stojí v rovině nad jeho nejvyšším místem. */
function groundUnder({ x, z, radius }: typeof PLACE): number {
  const around = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2);
  return Math.max(
    ...around.map((angle) => heightAt(x + Math.sin(angle) * radius, z + Math.cos(angle) * radius)),
    heightAt(x, z),
  );
}

const base = groundUnder(PLACE);
/** Dno stolu nad dlažbou arény. */
const TABLE_TOP = 1.05;

export const ARENA = {
  ...PLACE,
  base,
  /** Výška dna stolu, na které kostky dopadají. */
  top: base + TABLE_TOP,
  /** Hrana kostky ve světě; auto na mapě je asi třikrát delší. */
  die: 1.4,
} as const;

const TABLE = { w: 9.5, d: 6.9 } as const;
/** Hlediště stojí vzadu a po stranách, zepředu se dívá kamera. */
const TIERS = 3;
const SEATS = 9;
const SEAT_ANGLE = 0.29;
const TIER_FROM = 6.3;
const TIER_DEPTH = 0.95;
const TIER_RISE = 0.42;

const LIGHT: Paint = { color: ARENA_LOOK.light, surface: 'lamp' };
const STONE: Paint = { color: ARENA_LOOK.stone, surface: 'stone' };
const SLAB: Paint = { color: ARENA_LOOK.slab, surface: 'stone' };
const FRAME: Paint = { color: ARENA_LOOK.frame, surface: 'metal' };

export function drawArena(kit: Kit): void {
  kit.cylinder(0, -1.2, 0, ARENA.radius, ARENA.radius, 1.34, 40, STONE);
  kit.cylinder(0, 0.14, 0, ARENA.radius - 0.9, ARENA.radius - 0.9, 0.05, 40, SLAB);

  for (let tier = 0; tier < TIERS; tier++) {
    const middle = TIER_FROM + (tier + 0.5) * TIER_DEPTH;
    const width = 2 * (middle + TIER_DEPTH / 2) * Math.tan(SEAT_ANGLE / 2);
    for (let seat = 0; seat < SEATS; seat++) {
      const angle = (seat - (SEATS - 1) / 2) * SEAT_ANGLE;
      kit.at(0, 0.19, 0, angle, () => {
        kit.box(0, 0, -middle, width, (tier + 1) * TIER_RISE, TIER_DEPTH, STONE, { bevel: 0.03 });
        // Podsvícený schod: večer je z mapy vidět celý oblouk.
        kit.box(
          0,
          (tier + 1) * TIER_RISE - 0.1,
          TIER_DEPTH / 2 - middle,
          width,
          0.05,
          0.03,
          LIGHT,
          {
            bevel: 0,
          },
        );
      });
    }
  }

  // Praporky v barvách hráčů nad poslední řadou.
  const back = TIER_FROM + TIERS * TIER_DEPTH + 0.1;
  for (const [i, color] of Object.values(PLAYER_HEX).entries()) {
    kit.at(0, 0, 0, (i - 3.5) * 0.31, () => {
      kit.cylinder(0, 0.1, -back, 0.05, 0.04, 3.5, 6, FRAME);
      kit.box(0.3, 2.3, -back, 0.5, 1.2, 0.05, color, { bevel: 0 });
    });
  }

  for (const side of [-1, 1]) {
    const [x, z, h] = [side * 6.6, -3.9, 5];
    kit.cylinder(x, 0.19, z, 0.1, 0.07, h, 8, FRAME, null);
    kit.box(x - side * 0.45, h + 0.1, z, 1.2, 0.12, 0.34, FRAME, { bevel: 0.03 });
    kit.box(x - side * 0.45, h + 0.05, z, 1, 0.05, 0.26, LIGHT, { bevel: 0 });
  }

  // Stůl: tmavý kvádr na užším soklu, takže působí, že se vznáší.
  kit.box(0, 0.19, 0, TABLE.w - 1.4, 0.4, TABLE.d - 1.4, FRAME, { bevel: 0 });
  kit.box(0, 0.38, 0, TABLE.w - 0.7, 0.07, TABLE.d - 0.7, LIGHT, { bevel: 0 });
  kit.box(0, 0.45, 0, TABLE.w, TABLE_TOP - 0.6, TABLE.d, FRAME, { bevel: 0.08 });
}

const COATS = [
  '#c8553d',
  '#3f6c8f',
  '#e0b04c',
  '#4f7d5c',
  '#8a6a9c',
  '#dfe3e6',
  '#37424e',
] as const;
const SKINS = ['#f0c8a0', '#c98d63', '#8a5a3c'] as const;
const HAIR = ['#2b2320', '#6b4426', '#c99a4f'] as const;

/** Diváci na schodech; při pohledu z dálky se nekreslí. */
export function drawAudience(kit: Kit): void {
  const random = seeded(41);
  for (let tier = 0; tier < TIERS; tier++) {
    for (let place = -11; place <= 11; place++) {
      if (random() < 0.62) continue;
      const angle = place * 0.108 + between(random, -0.02, 0.02);
      const y = 0.19 + (tier + 1) * TIER_RISE;
      const out = TIER_FROM + (tier + 0.55) * TIER_DEPTH;
      const [coat, skin, hair] = [
        pickOne(random, COATS),
        pickOne(random, SKINS),
        pickOne(random, HAIR),
      ];
      kit.at(0, y, 0, angle, () => {
        kit.box(0, 0, -out, 0.34, 0.46, 0.24, coat, { bevel: 0.06 });
        kit.box(0, 0, 0.24 - out, 0.3, 0.15, 0.34, '#3a4654', { bevel: 0 });
        kit.ball(0, 0.62, -out, 0.15, skin, { segments: 6, rings: 4 });
        kit.ball(0, 0.65, -out - 0.03, 0.16, hair, { segments: 6, rings: 3, from: 0.5 });
      });
    }
  }
}
