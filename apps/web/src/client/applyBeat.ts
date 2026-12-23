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
    love: player.love + (effect.love ?? 0),
    rest: player.rest + (effect.rest ?? 0),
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
      pets:
        event.passenger === 'PARTNER' || event.passenger === 'CHILD'
          ? player.pets
          : [...player.pets, event.passenger],
    }));
  }
  if (event.type === 'NUMBER_BOUGHT') {
    const { number } = event;
    return withPlayer(next, event.playerId, (player) => ({ ...player, number }));
  }
  if (event.type === 'HOUSE_BOUGHT') {
    const { houseId, price } = event;
    const house = { houseId, paidPrice: price, boughtAtRound: next.round, renovation: null };
    return withPlayer(next, event.playerId, (player) => ({
      ...player,
      houses: [...player.houses, house],
    }));
  }
  if (event.type === 'HOUSE_SOLD') {
    return withPlayer(next, event.playerId, (player) => ({
      ...player,
      houses: player.houses.filter((house) => house.houseId !== event.houseId),
    }));
  }
  if (event.type === 'HOUSE_RENOVATED') {
    return withPlayer(next, event.playerId, (player) => ({
      ...player,
      houses: player.houses.map((house) =>
        house.houseId === event.houseId ? { ...house, renovation: event.renovation } : house,
      ),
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
