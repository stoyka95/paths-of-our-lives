import { type Board, type NodeId, nodeOf } from '@paths/engine';
import { keyOf, type TextKey } from '../i18n/index.ts';
import type { IconName } from '../ui/icons.ts';

const TILE_ICONS: Readonly<Record<string, IconName>> = {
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
  GRADUATION: 'cap',
  WEDDING: 'rings',
  ROUTE: 'fork',
  LEARNING: 'book',
  SECOND_ROUTE: 'fork',
  CELEBRATION: 'balloons',
  RETIREMENT: 'sunset',
};

export function tileFace(board: Board, id: NodeId): { name: TextKey; icon: IconName } {
  const { type, stop } = nodeOf(board, id);
  const kind = stop ?? type;
  return { name: keyOf(stop ? 'stop' : 'tile', kind), icon: TILE_ICONS[kind] ?? 'flag' };
}

/** Kolik políček kterého druhu leží na jednom úseku trasy. */
export function countTiles(board: Board, segment: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const node of Object.values(board.nodes)) {
    if (node.segment !== segment || node.stop) continue;
    counts.set(node.type, (counts.get(node.type) ?? 0) + 1);
  }
  return counts;
}
