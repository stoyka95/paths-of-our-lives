import type { Board, NodeId } from '@paths/engine';
import { type Decision, distanceToEnd, type GameView, isSimultaneous } from '@paths/engine';

/** Kolik života má hráč za sebou, 0 až 1. */
export function progressAt(board: Board, node: NodeId): number {
  return Math.max(0, 1 - distanceToEnd(board, node) / distanceToEnd(board, 'START'));
}

/**
 * Rozhodnutí, které má obrazovka právě ukázat. Na jednom zařízení je to vždy to první od člověka;
 * na společné televizi se při hře všech najednou ukazuje jen tehdy, zbývá-li poslední hráč.
 */
export function shownDecision(view: GameView, isLocal: boolean): Decision | null {
  const open = view.pending.filter((decision) => !decision.hidden);
  if (isLocal) {
    const humans = new Set(
      view.players.filter((player) => player.control === 'HUMAN').map((player) => player.id),
    );
    return open.find((decision) => humans.has(decision.playerId)) ?? null;
  }
  if (isSimultaneous(view) && view.pending.length > 1) return null;
  return open[0] ?? null;
}
