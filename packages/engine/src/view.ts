import type { DecisionView, GameState, GameView, PlayerId } from './types.ts';

/** Pohled ořezaný pro jednoho diváka (ARCHITECTURE.md kap. 7, Co kdo vidí). */
export function viewFor(state: GameState, viewer: PlayerId | 'TABLE'): GameView {
  // I termín příštího trendu je náhoda, kterou hráči nemají znát předem.
  const { rng, actionDeck, decisionSeq, nextTrendRound, ...rest } = state;
  const isOver = state.phase === 'FINISHED';
  return {
    ...rest,
    players: state.players.map((player) => ({
      ...player,
      dream: isOver || player.id === viewer ? player.dream : null,
    })),
    pending: state.pending.map(
      (decision): DecisionView =>
        decision.secret && decision.playerId !== viewer
          ? {
              id: decision.id,
              playerId: decision.playerId,
              kind: decision.kind,
              hidden: true,
            }
          : decision,
    ),
  };
}
