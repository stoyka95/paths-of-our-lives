import type { GameView, NodeId, PlayerView } from '@paths/engine';
import { LOAN_SIZE } from '@paths/engine';
import type { Beat, Change, NewsItem } from '@paths/protocol';

function withPlayer(
  view: GameView,
  id: string,
  update: (player: PlayerView) => PlayerView,
): GameView {
  return {
    ...view,
    players: view.players.map((player) => (player.id === id ? update(player) : player)),
  };
}

export function applyChange(view: GameView, { playerId, effect, loans }: Change): GameView {
  return withPlayer(view, playerId, (player) => ({
    ...player,
    cash: player.cash + (effect.cash ?? 0) + LOAN_SIZE * Math.max(0, loans),
    happiness: player.happiness + (effect.happiness ?? 0),
    knowledge: player.knowledge + (effect.knowledge ?? 0),
    tokens: player.tokens + (effect.tokens ?? 0),
    loans:
      loans < 0
        ? player.loans.slice(-loans)
        : [...player.loans, ...Array.from({ length: loans }, () => ({ takenAtRound: view.round }))],
  }));
}

function applyNews(view: GameView, { event, count, changes }: NewsItem): GameView {
  const next = changes.reduce(applyChange, view);
  if (event.type === 'PASSENGER_ADDED') {
    return withPlayer(next, event.playerId, (player) => ({
      ...player,
      partner: player.partner || event.passenger === 'PARTNER',
      children: player.children + (event.passenger === 'CHILD' ? count : 0),
      pets: player.pets + (event.passenger === 'PET' ? 1 : 0),
    }));
  }
  if (event.type === 'TREND_STARTED') {
    return { ...next, trend: { id: event.trend, endsAfterRound: next.round + 2 } };
  }
  return event.type === 'TREND_ENDED' ? { ...next, trend: null } : next;
}

export function moveTo(view: GameView, playerId: string, position: NodeId): GameView {
  return withPlayer(view, playerId, (player) => ({ ...player, position }));
}

/**
 * Promítne do zobrazeného stavu to, co scéna právě ukázala. Jízda se sem nepočítá,
 * její změny přicházejí postupně s průjezdem políčky.
 */
export function applyBeat(view: GameView, beat: Beat): GameView {
  switch (beat.kind) {
    case 'round':
      return { ...view, round: beat.round };
    case 'turn':
      return { ...view, batch: beat.playerIds, phase: 'PREP' };
    case 'quiet':
      return beat.changes.reduce(applyChange, view);
    case 'news':
      return beat.items.reduce(applyNews, view);
    default:
      return view;
  }
}
