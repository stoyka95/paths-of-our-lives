import { CASH_PER_POINT } from './constants.ts';
import { happinessOf, loansTotal } from './context.ts';
import { dreamProgress } from './dreams.ts';
import { bankPrice, marketPrice } from './houses.ts';
import type {
  Content,
  DreamId,
  FinalResult,
  GameState,
  Player,
  PlayerId,
  PlayerResult,
  Prize,
} from './types.ts';

/** Ceny pro nejlepší v každé oblasti (RULES.md kap. 15). */
export const PRIZES: readonly Prize[] = ['WEALTH', 'LOVE', 'REST', 'EDUCATION'];

type Mode = GameState['config']['mode'];
type PrizeAmounts = Readonly<Record<Mode, readonly number[]>>;
const WHOLE_PILLAR: PrizeAmounts = { INTIMATE: [150], PARTY: [150, 100, 50] };
/** Láska a Odpočinek jsou dvě ceny jednoho pilíře, proto je každá menší. */
const HALF_PILLAR: PrizeAmounts = { INTIMATE: [100], PARTY: [100, 50, 25] };
export const PRIZE_CASH: Readonly<Record<Prize, PrizeAmounts>> = {
  WEALTH: WHOLE_PILLAR,
  LOVE: HALF_PILLAR,
  REST: HALF_PILLAR,
  EDUCATION: WHOLE_PILLAR,
};

export function finalNetWorth(content: Content, state: GameState, player: Player): number {
  const houses = player.houses.reduce(
    (sum, house) => sum + bankPrice(content, player, marketPrice(content, state, house, true)),
    0,
  );
  return player.cash + houses - loansTotal(state, player);
}

export function scoreGame(content: Content, state: GameState): FinalResult {
  const results: Record<PlayerId, PlayerResult> = {};
  for (const player of state.players) {
    const netWorth = finalNetWorth(content, state, player);
    const dreamId = (player.dream.chosen ?? player.dream.offered[0]) as DreamId;
    const { done } = dreamProgress(content, state, player, dreamId);
    const dreamPoints = done ? (content.dreams.find((d) => d.id === dreamId)?.points ?? 0) : 0;
    const wealthPoints = Math.floor(netWorth / CASH_PER_POINT);
    const goalPoints = state.goals
      .flatMap((goal) => goal.reached)
      .filter(({ playerId }) => playerId === player.id)
      .reduce((sum, { points }) => sum + points, 0);
    results[player.id] = {
      netWorth,
      wealthPoints,
      love: player.love,
      rest: player.rest,
      knowledge: player.knowledge,
      prizes: [],
      prizePoints: 0,
      dreamId,
      dreamDone: done,
      dreamPoints,
      goalPoints,
      total: wealthPoints + happinessOf(player) + player.knowledge + dreamPoints + goalPoints,
    };
  }
  const all = Object.values(results);
  const { mode } = state.config;
  givePrizes(all, 'WEALTH', mode, (result) => result.netWorth);
  givePrizes(all, 'LOVE', mode, (result) => result.love);
  givePrizes(all, 'REST', mode, (result) => result.rest);
  givePrizes(all, 'EDUCATION', mode, (result) => result.knowledge);
  return { players: results, ...rank(state, results) };
}

function givePrizes(
  results: PlayerResult[],
  prize: Prize,
  mode: Mode,
  measure: (result: PlayerResult) => number,
): void {
  const amounts = PRIZE_CASH[prize][mode];
  const values = [...new Set(results.map(measure))].sort((a, b) => b - a);
  for (const result of results) {
    const cash = amounts[values.indexOf(measure(result))];
    if (cash === undefined) continue;
    const points = cash / CASH_PER_POINT;
    result.prizes.push({ prize, cash });
    result.prizePoints += points;
    result.total += points;
  }
}

/** Skóre, získané ceny, splněné sny, Štěstí; úplná shoda znamená sdílené vítězství. */
function tieBreakers(results: readonly PlayerResult[]): number[] {
  const sum = (measure: (result: PlayerResult) => number) =>
    results.reduce((total, result) => total + measure(result), 0);
  return [
    sum((result) => result.total),
    sum((result) => result.prizePoints),
    sum((result) => (result.dreamDone ? 1 : 0)),
    sum(happinessOf),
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
