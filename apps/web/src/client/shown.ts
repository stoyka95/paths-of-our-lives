import {
  type Board,
  type Decision,
  type DecisionView,
  distanceToEnd,
  type GameView,
  isSimultaneous,
  type NodeId,
  type PlayerId,
} from '@paths/engine';

/** Kdo se na obrazovku dívá: celý stůl u jednoho zařízení, společná televize, nebo jeden hráč. */
export type Viewer = 'LOCAL' | 'TABLE' | PlayerId;

/** Kolik života má hráč za sebou, 0 až 1. */
export function progressAt(board: Board, node: NodeId): number {
  return Math.max(0, 1 - distanceToEnd(board, node) / distanceToEnd(board, 'START'));
}

/** Rozhodnutí, na které smí tahle obrazovka odpovědět. */
export function ownDecision(view: GameView, viewer: Viewer): Decision | null {
  if (viewer === 'TABLE') return null;
  const isOwn = (id: PlayerId) =>
    viewer === 'LOCAL'
      ? view.players.some((player) => player.id === id && player.control === 'HUMAN')
      : id === viewer;
  const isVisible = (decision: DecisionView): decision is Decision => !decision.hidden;
  return view.pending.filter(isVisible).find((decision) => isOwn(decision.playerId)) ?? null;
}

/**
 * Rozhodnutí, které má obrazovka právě ukázat: vlastní, nebo jediné, na které se čeká.
 * Vybírá-li víc hráčů, ukáže se místo toho přehled, kdo ještě chybí.
 */
export function shownDecision(view: GameView, viewer: Viewer): Decision | null {
  const own = ownDecision(view, viewer);
  if (own || viewer === 'LOCAL') return own;
  const [only] = view.pending;
  if (!only || only.hidden || view.pending.length > 1 || isSimultaneous(view)) return null;
  return only;
}

/** Čeká se na hod v aréně; takové rozhodnutí má vlastní panel s kostkami. */
export const isThrow = (
  decision: Decision | null,
): decision is Decision & { kind: 'PREP' | 'DUEL_THROW' } =>
  decision?.kind === 'PREP' || decision?.kind === 'DUEL_THROW';
