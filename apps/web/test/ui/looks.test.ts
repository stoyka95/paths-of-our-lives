import { existsSync, readFileSync, statSync } from 'node:fs';
import {
  AVATAR_LOOKS,
  HAIR_TONES,
  MAX_PLAYERS,
  PLAYER_COLORS,
  SKIN_TONES,
  VEHICLES,
} from '@paths/protocol';
import { Color } from 'three';
import { describe, expect, test } from 'vitest';
import { Kit } from '../../src/scene/kit/Kit.ts';
import { PLAYER_HEX } from '../../src/scene/palette.ts';
import { drawFigure } from '../../src/scene/vehicles/figures.ts';
import {
  randomAvatar,
  showsHair,
  showsSkin,
  starterAvatar,
  starterVehicle,
} from '../../src/ui/avatars.ts';
import { PLAYER_LOOKS, SEAT_SHAPES } from '../../src/ui/players.ts';

const css = readFileSync(new URL('../../src/app.css', import.meta.url), 'utf8');
const portrait = (name: string) => new URL(`../../public/portraits/${name}.webp`, import.meta.url);

const brightness = (hex: string): number => {
  const { r, g, b } = new Color(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [bright = 0, dark = 0] = [brightness(a), brightness(b)].sort((x, y) => y - x);
  return (bright + 0.05) / (dark + 0.05);
};

describe('barvy hráčů', () => {
  test('rozhraní a scéna mají stejnou barvu', () => {
    PLAYER_COLORS.forEach((color, i) => {
      expect(css, color).toContain(`--color-player-${i + 1}: ${PLAYER_HEX[color]};`);
      expect(PLAYER_LOOKS[color].color).toBe(`var(--color-player-${i + 1})`);
    });
  });

  test('číslo na štítku je čitelné', () => {
    for (const color of PLAYER_COLORS) {
      const text = PLAYER_LOOKS[color].hasLightText ? '#ffffff' : '#1b2430';
      expect(contrast(PLAYER_HEX[color], text), color).toBeGreaterThanOrEqual(4);
    }
  });

  test('žádné dvě barvy nejsou skoro stejné', () => {
    for (const [i, a] of PLAYER_COLORS.entries()) {
      for (const b of PLAYER_COLORS.slice(i + 1)) {
        const [first, second] = [new Color(PLAYER_HEX[a]), new Color(PLAYER_HEX[b])];
        const [p, q] = [
          first.getRGB({ r: 0, g: 0, b: 0 }, 'srgb'),
          second.getRGB({ r: 0, g: 0, b: 0 }, 'srgb'),
        ];
        expect(Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b), `${a} a ${b}`).toBeGreaterThan(0.16);
      }
    }
  });

  test('každé místo u stolu má jiný tvar', () => {
    expect(new Set(SEAT_SHAPES.map(({ path }) => path)).size).toBe(MAX_PLAYERS);
  });
});

describe('postavy', () => {
  const layers = (look: (typeof AVATAR_LOOKS)[number], isFine: boolean) => {
    const kits = {
      skin: new Kit({ shadeGround: false }),
      hair: new Kit({ shadeGround: false }),
      rest: new Kit({ shadeGround: false }),
    };
    drawFigure(kits, { look, skin: 'olive', hair: 'ginger' }, { size: 1, isDriving: true, isFine });
    return kits;
  };

  test.each(AVATAR_LOOKS)('%s se vejde do auta a má jen vrstvy, které jdou obarvit', (look) => {
    const { skin, hair, rest } = layers(look, false);
    const avatar = { look, skin: 'olive', hair: 'ginger' } as const;
    expect(skin.triangles + hair.triangles + rest.triangles).toBeLessThan(1100);
    expect(skin.triangles > 0).toBe(showsSkin(avatar));
    expect(hair.triangles > 0).toBe(showsHair(avatar));
    const fine = layers(look, true);
    expect(fine.skin.triangles > 0).toBe(showsSkin(avatar));
    expect(fine.hair.triangles > 0).toBe(showsHair(avatar));
  });

  test('výchozí postavy a auta se neopakují a náhodná je vždycky z nabídky', () => {
    const cars = Array.from({ length: MAX_PLAYERS }, (_, seat) => starterVehicle(seat));
    expect(new Set(cars).size).toBe(MAX_PLAYERS);
    const looks = Array.from({ length: MAX_PLAYERS }, (_, seat) => starterAvatar(seat).look);
    expect(new Set(looks).size).toBe(MAX_PLAYERS);
    for (let i = 0; i < 50; i++) {
      const { look, skin, hair } = randomAvatar();
      expect(AVATAR_LOOKS).toContain(look);
      expect(SKIN_TONES).toContain(skin);
      expect(HAIR_TONES).toContain(hair);
    }
  });
});

test('každé auto i postava má obrázek pro telefon a žádný není velký', () => {
  const names = [
    ...AVATAR_LOOKS.map((look) => `people/${look}`),
    ...VEHICLES.map((kind) => `cars/${kind}`),
  ];
  for (const name of names) {
    expect(existsSync(portrait(name)), name).toBe(true);
    expect(statSync(portrait(name)).size, name).toBeLessThan(40_000);
  }
});
