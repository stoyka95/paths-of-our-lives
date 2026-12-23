import type { Board, BoardNode } from '@paths/engine';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { ICONS, type IconName } from '../../ui/icons.ts';
import { CANVAS_FONT } from '../kit/font.ts';
import { BONUS } from '../palette.ts';

const COLUMNS = 5;
const CELL = 256;

export type TileSymbol = IconName | 'bonus1' | 'bonus2';

const SYMBOLS: readonly TileSymbol[] = [
  'coin',
  'card',
  'house',
  'briefcase',
  'child',
  'pet',
  'wheel',
  'receipt',
  'cap',
  'rings',
  'fork',
  'book',
  'sunset',
  'flag',
  'bonus1',
  'bonus2',
  'balloons',
  'dice',
];

const STOP_SYMBOL = {
  GRADUATION: 'cap',
  WEDDING: 'rings',
  ROUTE: 'fork',
  LEARNING: 'book',
  SECOND_ROUTE: 'fork',
  CELEBRATION: 'balloons',
  RETIREMENT: 'sunset',
} as const;

const TILE_SYMBOL = {
  START: 'flag',
  PAYDAY: 'coin',
  ACTION: 'card',
  HOUSE: 'house',
  CAREER: 'briefcase',
  CLINIC: 'child',
  SHELTER: 'pet',
  DUEL: 'dice',
  LOTTERY: 'wheel',
  EXPENSE: 'receipt',
  STOP: 'flag',
} as const;

export function symbolOf(node: BoardNode): IconName {
  return node.stop ? STOP_SYMBOL[node.stop] : TILE_SYMBOL[node.type];
}

/** Posun do atlasu: sloupec a řádek (řádky odspodu, jak je čte WebGL). */
export function atlasCell(symbol: TileSymbol): [number, number] {
  const index = SYMBOLS.indexOf(symbol);
  return [index % COLUMNS, COLUMNS - 1 - Math.floor(index / COLUMNS)];
}

export const ATLAS_COLUMNS = COLUMNS;

/** Bílé piktogramy na průhledném podkladu v jediné textuře. */
export function iconAtlas(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = COLUMNS * CELL;
  canvas.height = COLUMNS * CELL;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Chybí 2D kontext pro ikony.');
  context.fillStyle = '#ffffff';
  SYMBOLS.forEach((symbol, i) => {
    const [x, y] = [(i % COLUMNS) * CELL, Math.floor(i / COLUMNS) * CELL];
    context.save();
    context.translate(x + CELL * 0.08, y + CELL * 0.08);
    context.scale((CELL * 0.84) / 24, (CELL * 0.84) / 24);
    if (symbol === 'bonus1' || symbol === 'bonus2') {
      for (const [radius, color] of [
        [12, BONUS.ring],
        [10.2, BONUS.fill],
      ] as const) {
        context.fillStyle = color;
        context.beginPath();
        context.arc(12, 12, radius, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = BONUS.text;
      context.font = `700 13px ${CANVAS_FONT}`;
      context.textAlign = 'center';
      context.fillText(symbol === 'bonus1' ? '+1' : '+2', 11.7, 16.7);
    } else {
      context.fill(new Path2D(ICONS[symbol]), 'evenodd');
    }
    context.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function tileNodes(board: Board): BoardNode[] {
  return board.order.flatMap((id) => {
    const node = board.nodes[id];
    return node ? [node] : [];
  });
}
