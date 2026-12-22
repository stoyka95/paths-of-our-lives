import {
  type FinalResult,
  type GameView,
  type PlayerId,
  type PlayerView,
  teamsOf,
} from '@paths/engine';

/** Hráč nebo dvojice s výsledkem. */
export interface Standing {
  members: PlayerView[];
  /** Součet bodů; v partii bez dvojic jsou to body hráče. */
  total: number;
  place: number;
  isWinner: boolean;
}

/** Konečné pořadí. Sdílené vítězství znamená víc prvních míst. */
export function standings(view: GameView, result: FinalResult): Standing[] {
  const teams = teamsOf(
    view.players.map(({ id }) => id),
    view.config.teams,
  );
  return teams
    .map((ids) => {
      const isWinner = ids.some((id) => result.winners.includes(id));
      const behind = teams.filter(([id]) => id && rankOf(result, id) < rankOf(result, ids[0]));
      return {
        members: view.players.filter(({ id }) => ids.includes(id)),
        total: ids.reduce((sum, id) => sum + (result.players[id]?.total ?? 0), 0),
        place: isWinner ? 1 : behind.length + 1,
        isWinner,
      };
    })
    .sort((a, b) => rankOf(result, a.members[0]?.id) - rankOf(result, b.members[0]?.id));
}

const rankOf = (result: FinalResult, id: PlayerId | undefined): number =>
  id === undefined ? 0 : result.ranking.indexOf(id);

export function partnerOf(view: GameView, playerId: PlayerId): PlayerView | null {
  const team = teamsOf(
    view.players.map(({ id }) => id),
    view.config.teams,
  ).find((ids) => ids.includes(playerId));
  return view.players.find(({ id }) => id !== playerId && team?.includes(id)) ?? null;
}
