import { readFileSync } from 'node:fs';
import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import { expect, test } from 'vitest';
import { tileFace } from '../../src/game/tiles.ts';
import { TILE_HEX } from '../../src/scene/palette.ts';
import { toneOf } from '../../src/ui/tones.ts';

const css = readFileSync(new URL('../../src/app.css', import.meta.url), 'utf8');
/** První výskyt je světlá verze; tmavá lišta ji přepisuje až níž. */
const token = (name: string): string =>
  new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(css)?.[1] ?? '';

const channel = (hex: string, at: number): number => {
  const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};
const light = (hex: string): number =>
  0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
const contrast = (a: string, b: string): number => {
  const [bright = 0, dark = 0] = [light(a), light(b)].sort((x, y) => y - x);
  return (bright + 0.05) / (dark + 0.05);
};

test('bílý znak je čitelný na každé barvě tématu, pilíře i akcentu', () => {
  const tones = [...css.matchAll(/--color-(tone-[a-z]+):/g)].map((match) => match[1] ?? '');
  expect(tones).toHaveLength(11);
  for (const name of [...tones, 'accent', 'token', 'wealth', 'love', 'rest', 'knowledge']) {
    expect(contrast(token(name), '#ffffff'), name).toBeGreaterThanOrEqual(4.5);
  }
});

/** Barva po překrytí průsvitnou bílou, jak ji na mapě vytvoří sklo. */
const throughGlass = (hex: string, white: number): string =>
  `#${[1, 3, 5]
    .map((at) => Number.parseInt(hex.slice(at, at + 2), 16))
    .map((part) => Math.round(255 * white + part * (1 - white)))
    .map((part) => part.toString(16).padStart(2, '0'))
    .join('')}`;

test('text na skle je čitelný i nad nejtmavším místem mapy', () => {
  // Nejprůsvitnější místo desky; krytí je v app.css u --glass.
  const [, alpha = '0'] = /--glass:[^;]*rgb\(244 248 253 \/ (\d+)%\)/.exec(css) ?? [];
  const worst = throughGlass('#20262d', Number(alpha) / 100);
  expect(contrast(token('ink'), worst)).toBeGreaterThanOrEqual(7);
  expect(contrast(token('ink-soft'), worst)).toBeGreaterThanOrEqual(4.5);
});

test('karta má barvu políčka, na kterém auto stojí', () => {
  const board = boardFor(content);
  for (const id of board.order) {
    const { name, icon } = tileFace(board, id);
    const type = board.nodes[id]?.type;
    if (!type || type === 'START' || type === 'STOP') continue;
    expect(TILE_HEX[type], name).toBe(token(`tone-${toneOf(icon)}`));
  }
});
