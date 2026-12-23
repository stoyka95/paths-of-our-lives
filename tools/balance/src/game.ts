import { content } from '@paths/content';
import {
  apply,
  type BotLevel,
  CASH_PER_POINT,
  careerDef,
  createGame,
  type DreamId,
  type GameState,
  netWorth,
  type PlayerColor,
  PRIZE_CASH,
  PRIZES,
  viewFor,
} from '@paths/engine';
import { choose, type Plan } from './strategies.ts';

export interface GameSpec {
  group: string;
  seed: string;
  players: number;
  level: BotLevel;
  /** Plán pro každé místo. */
  plans: Plan[];
}

export interface PlayerRecord {
  seat: number;
  /** Podíl na vítězství: 1, při sdíleném vítězství zlomek. */
  win: number;
  wealth: number;
  love: number;
  rest: number;
  knowledge: number;
  prizes: number;
  dreamPoints: number;
  goalPoints: number;
  dream: DreamId;
  dreamDone: boolean;
  total: number;
  path: string;
  route: string | null;
  secondRoute: string | null;
  houses: string[];
  perk: string | null;
  everLoan: boolean;
  /** Pozice, na které hráč skončil, a nejvyšší, které dosáhl. */
  level: number;
  topLevel: number;
  /** Během hry měl vlastní firmu. */
  hadFirm: boolean;
}

export interface GameRecord {
  group: string;
  /** Podíl hráčů, kteří splnili vylosovaný společný cíl. */
  goals: { id: string; reached: number }[];
  rounds: number;
  players: PlayerRecord[];
  spread: number;
  /** Vítěz po daném kole nevedl; null = hra tak daleko nedošla. */
  behind12: boolean | null;
  behind18: boolean | null;
}

const COLORS: readonly PlayerColor[] = [
  'red',
  'blue',
  'yellow',
  'green',
  'purple',
  'orange',
  'teal',
  'pink',
];
const MAX_ACTIONS = 20_000;

/** Průběžné skóre bez tajných snů: pilíře a ceny jako v závěru. */
function leaders(state: GameState): Set<string> {
  const rows = state.players.map((player) => ({
    id: player.id,
    worth: netWorth(content, state, player),
    love: player.love,
    rest: player.rest,
    knowledge: player.knowledge,
    goals: state.goals
      .flatMap((goal) => goal.reached)
      .reduce((sum, { playerId, points }) => sum + (playerId === player.id ? points : 0), 0),
    total: 0,
  }));
  for (const row of rows)
    row.total =
      Math.floor(row.worth / CASH_PER_POINT) + row.love + row.rest + row.knowledge + row.goals;
  const measured = { WEALTH: 'worth', LOVE: 'love', REST: 'rest', EDUCATION: 'knowledge' } as const;
  for (const prize of PRIZES) {
    const key = measured[prize];
    const cash = PRIZE_CASH[prize][state.config.mode];
    const values = [...new Set(rows.map((row) => row[key]))].sort((a, b) => b - a);
    for (const row of rows) row.total += (cash[values.indexOf(row[key])] ?? 0) / CASH_PER_POINT;
  }
  const top = Math.max(...rows.map((row) => row.total));
  return new Set(rows.filter((row) => row.total === top).map((row) => row.id));
}

export function playGame(spec: GameSpec): GameRecord {
  const seats = Array.from({ length: spec.players }, (_, i) => ({
    name: `Bot ${i + 1}`,
    color: COLORS[i] ?? 'red',
    vehicle: 'ev' as const,
    control: 'BOT' as const,
    botLevel: spec.level,
  }));
  const houseRules = { hardEconomy: false, chaos: false, teasing: false };
  let { state } = createGame(content, { teams: false, houseRules }, seats, spec.seed);

  const paths = new Map<string, string>();
  const routes = new Map<string, string>();
  const secondRoutes = new Map<string, string>();
  const houses = new Map<string, Set<string>>();
  const topLevels = new Map<string, number>();
  let at12: Set<string> | null = null;
  let at18: Set<string> | null = null;

  for (let i = 0; state.phase !== 'FINISHED'; i++) {
    const decision = state.pending[0];
    if (!decision || i > MAX_ACTIONS) throw new Error(`Partie ${spec.seed} se zasekla.`);
    const player = state.players.find((candidate) => candidate.id === decision.playerId);
    const optionId = choose(
      viewFor(state, decision.playerId),
      decision,
      spec.plans[player?.seat ?? 0] ?? {},
      spec.level,
      spec.seed,
    );
    if (decision.kind === 'START_PATH') paths.set(decision.playerId, optionId);
    if (decision.kind === 'ROUTE') routes.set(decision.playerId, optionId);
    if (decision.kind === 'SECOND_ROUTE') secondRoutes.set(decision.playerId, optionId);
    const result = apply(content, state, {
      type: 'DECIDE',
      playerId: decision.playerId,
      decisionId: decision.id,
      optionId,
    });
    if (!result.ok) throw new Error(`${result.error} v partii ${spec.seed}`);
    state = result.value.state;
    for (const { id, career } of state.players)
      topLevels.set(id, Math.max(topLevels.get(id) ?? 0, career?.level ?? 0));
    for (const event of result.value.events) {
      if (event.type !== 'HOUSE_BOUGHT') continue;
      const owned = houses.get(event.playerId) ?? new Set<string>();
      houses.set(event.playerId, owned.add(event.houseId));
    }
    if (!at12 && state.round > 12) at12 = leaders(state);
    if (!at18 && state.round > 18) at18 = leaders(state);
  }

  const final = state.result;
  if (!final) throw new Error(`Partie ${spec.seed} nemá výsledek.`);
  const behind = (ahead: Set<string> | null) =>
    ahead ? !final.winners.some((id) => ahead.has(id)) : null;
  const totals = Object.values(final.players)
    .map((result) => result.total)
    .sort((a, b) => b - a);
  return {
    group: spec.group,
    goals: state.goals.map((goal) => ({
      id: goal.id,
      reached: goal.reached.length / spec.players,
    })),
    rounds: state.round,
    spread: (totals[0] ?? 0) - (totals[1] ?? 0),
    behind12: behind(at12),
    behind18: behind(at18),
    players: state.players.map((player) => {
      const result = final.players[player.id];
      if (!result) throw new Error(`Chybí výsledek hráče ${player.id}.`);
      return {
        seat: player.seat,
        win: final.winners.includes(player.id) ? 1 / final.winners.length : 0,
        wealth: result.wealthPoints,
        love: result.love,
        rest: result.rest,
        knowledge: result.knowledge,
        prizes: result.prizePoints,
        dreamPoints: result.dreamPoints,
        goalPoints: result.goalPoints,
        dream: result.dreamId,
        dreamDone: result.dreamDone,
        total: result.total,
        path: paths.get(player.id) ?? '',
        route: routes.get(player.id) ?? null,
        secondRoute: secondRoutes.get(player.id) ?? null,
        houses: [...(houses.get(player.id) ?? [])],
        perk: player.perk,
        everLoan: player.everLoan,
        level: player.career?.level ?? 0,
        topLevel: topLevels.get(player.id) ?? 0,
        hadFirm: player.careersHeld.some((id) => careerDef(content, id).firm !== null),
      };
    }),
  };
}
