import { CASH_PER_POINT } from './constants.ts';
import { loansTotal } from './context.ts';
import { dreamProgress } from './dreams.ts';
import { bankPrice, marketPrice } from './houses.ts';
import type {
  Content,
  DreamId,
  FinalResult,
  GameState,
  Pillar,
  Player,
  PlayerId,
  PlayerResult,
} from './types.ts';

const AWARDS = { INTIMATE: [8], PARTY: [8, 5, 3] } as const;

export function finalNetWorth(content: Content, state: GameState, player: Player): number {
  const houses = player.houses.reduce(
    (sum, house) => sum + bankPrice(content, player, marketPrice(content, state, house, true)),
    0,
  );
  return player.cash + houses - loansTotal(state, player);
}

export function scoreGame(content: Content, state: GameState): FinalResult {
  // Štěstí za rodinu se připočítává před vyhodnocením snů (RULES.md kap. 15).
  const players = state.players.map((player) => ({
    ...player,
    happiness: player.happiness + (player.partner ? 1 : 0) + player.children + player.pets.length,
  }));
  const situation = { config: state.config, players };

  const results: Record<PlayerId, PlayerResult> = {};
  for (const player of players) {
    const netWorth = finalNetWorth(content, state, player);
    const dreamId = (player.dream.chosen ?? player.dream.offered[0]) as DreamId;
    const { done } = dreamProgress(content, situation, player, dreamId);
    const dreamPoints = done ? (content.dreams.find((d) => d.id === dreamId)?.points ?? 0) : 0;
    const wealthPoints = Math.floor(netWorth / CASH_PER_POINT);
    const goalPoints = state.goals
      .flatMap((goal) => goal.reached)
      .filter(({ playerId }) => playerId === player.id)
      .reduce((sum, { points }) => sum + points, 0);
    results[player.id] = {
      netWorth,
      wealthPoints,
      happiness: player.happiness,
      knowledge: player.knowledge,
      awards: [],
      dreamId,
      dreamDone: done,
      dreamPoints,
      goalPoints,
      total: wealthPoints + player.happiness + player.knowledge + dreamPoints + goalPoints,
    };
  }
  const all = Object.values(results);
  giveAwards(all, 'WEALTH', (result) => result.netWorth, AWARDS[state.config.mode]);
  giveAwards(all, 'HAPPINESS', (result) => result.happiness, AWARDS[state.config.mode]);
  giveAwards(all, 'KNOWLEDGE', (result) => result.knowledge, AWARDS[state.config.mode]);
  return { players: results, ...rank(state, results) };
}

function giveAwards(
  results: PlayerResult[],
  pillar: Pillar,
  measure: (result: PlayerResult) => number,
  points: readonly number[],
): void {
  const values = [...new Set(results.map(measure))].sort((a, b) => b - a);
  for (const result of results) {
    const award = points[values.indexOf(measure(result))];
    if (award === undefined) continue;
    result.awards.push({ pillar, points: award });
    result.total += award;
  }
}

/** Skóre, body za ocenění, splněné sny, Štěstí; úplná shoda znamená sdílené vítězství. */
function tieBreakers(results: readonly PlayerResult[]): number[] {
  const sum = (measure: (result: PlayerResult) => number) =>
    results.reduce((total, result) => total + measure(result), 0);
  return [
    sum((result) => result.total),
    sum((result) => result.awards.reduce((total, award) => total + award.points, 0)),
    sum((result) => (result.dreamDone ? 1 : 0)),
    sum((result) => result.happiness),
  ];
}

function compare(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length; i++) {
    const difference = (b[i] ?? 0) - (a[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/** Kdo hraje spolu: v týmovém módu sedí dvojice proti sobě, jinak je každý sám. */
export function teamsOf(ids: readonly PlayerId[], isTeamGame: boolean): PlayerId[][] {
  if (!isTeamGame) return ids.map((id) => [id]);
  const half = ids.length / 2;
  return ids.slice(0, half).map((id, i) => [id, ...ids.slice(i + half, i + half + 1)]);
}

function rank(
  state: GameState,
  results: Readonly<Record<PlayerId, PlayerResult>>,
): Pick<FinalResult, 'ranking' | 'winners'> {
  const groups = teamsOf(
    state.players.map((player) => player.id),
    state.config.teams,
  );
  const scored = groups
    .map((members) => ({
      members,
      keys: tieBreakers(members.map((id) => results[id] as PlayerResult)),
    }))
    .sort((a, b) => compare(a.keys, b.keys));
  const best = scored[0]?.keys ?? [];
  return {
    ranking: scored.flatMap((group) => group.members),
    winners: scored
      .filter((group) => compare(group.keys, best) === 0)
      .flatMap((group) => group.members),
  };
}
