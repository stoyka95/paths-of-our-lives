import { type Board, type GameView, nodeOf, type PlayerView, walk } from '@paths/engine';
import { tileFace } from './tiles.ts';

export interface Ahead {
  /** Nejbližší zastávka, na které jízda vždy skončí. */
  stop: ReturnType<typeof tileFace>;
  tiles: number;
  /** Políček k nejbližší výplatě; `null`, když do zastávky žádná není. */
  payday: number | null;
}

/** Co hráče na trase čeká; v důchodu a před volbou cesty se to neví. */
export function aheadOf(board: Board, player: PlayerView): Ahead | null {
  if (player.retirement) return null;
  const isUndecided = nodeOf(board, player.position).next.length > 1 && !player.nextNode;
  if (isUndecided) return null;
  const path = walk(board, player.position, player.nextNode, board.order.length).slice(1);
  const last = path.at(-1);
  if (!last || nodeOf(board, last).type !== 'STOP') return null;
  const payday = path.findIndex((id) => nodeOf(board, id).type === 'PAYDAY');
  return {
    stop: tileFace(board, last),
    tiles: path.length,
    payday: payday < 0 ? null : payday + 1,
  };
}

/** Kolik hráčů ještě hraje, než přijde hráč na tah; `null`, když už v tomto kole hrál. */
export function playersBefore(view: GameView, playerId: string): number | null {
  const index = view.batchQueue.findIndex((batch) => batch.includes(playerId));
  return index < 0 ? null : index;
}
