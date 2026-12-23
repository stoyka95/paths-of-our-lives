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

test('bílý znak je čitelný na každé barvě tématu a na laku', () => {
  const tones = [...css.matchAll(/--color-(tone-[a-z]+):/g)].map((match) => match[1] ?? '');
  expect(tones).toHaveLength(11);
  for (const name of [...tones, 'lacquer', 'brass-deep']) {
    expect(contrast(token(name), '#ffffff'), name).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrast(token('on-light'), token('brass'))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(token('ink-soft'), token('sky'))).toBeGreaterThanOrEqual(4.5);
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
