import { content } from '@paths/content';
import {
  apply,
  type BotLevel,
  CASH_PER_POINT,
  createGame,
  type DreamId,
  type GameState,
  netWorth,
  type PlayerColor,
  viewFor,
} from '@paths/engine';
import { choose, type Plan } from './strategies.ts';

export interface GameSpec {
  group: string;
  seed: string;
  players: number;
  turbo: boolean;
  level: BotLevel;
  /** Plán pro každé místo. */
  plans: Plan[];
}

export interface PlayerRecord {
  seat: number;
  /** Podíl na vítězství: 1, při sdíleném vítězství zlomek. */
  win: number;
  wealth: number;
  happiness: number;
  knowledge: number;
  awards: number;
  dreamPoints: number;
  dream: DreamId;
  dreamDone: boolean;
  total: number;
  path: string;
  route: string | null;
  houses: string[];
  perk: string | null;
  everLoan: boolean;
}

export interface GameRecord {
  group: string;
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

/** Průběžné skóre bez tajných snů: pilíře, rodina a ocenění jako v závěru. */
function leaders(state: GameState): Set<string> {
  const points = state.config.mode === 'PARTY' ? [8, 5, 3] : [8];
  const rows = state.players.map((player) => ({
    id: player.id,
    worth: netWorth(content, state, player),
    happiness: player.happiness + (player.partner ? 1 : 0) + player.children + player.pets,
    knowledge: player.knowledge,
    total: 0,
  }));
  for (const row of rows)
    row.total = Math.floor(row.worth / CASH_PER_POINT) + row.happiness + row.knowledge;
  for (const key of ['worth', 'happiness', 'knowledge'] as const) {
    const values = [...new Set(rows.map((row) => row[key]))].sort((a, b) => b - a);
    for (const row of rows) row.total += points[values.indexOf(row[key])] ?? 0;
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
  const houseRules = { turbo: spec.turbo, hardEconomy: false, chaos: false, teasing: false };
  let { state } = createGame(content, { teams: false, houseRules }, seats, spec.seed);

  const paths = new Map<string, string>();
  const routes = new Map<string, string>();
  const houses = new Map<string, Set<string>>();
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
    const result = apply(content, state, {
      type: 'DECIDE',
      playerId: decision.playerId,
      decisionId: decision.id,
      optionId,
    });
    if (!result.ok) throw new Error(`${result.error} v partii ${spec.seed}`);
    state = result.value.state;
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
        happiness: result.happiness,
        knowledge: result.knowledge,
        awards: result.awards.reduce((sum, award) => sum + award.points, 0),
        dreamPoints: result.dreamPoints,
        dream: result.dreamId,
        dreamDone: result.dreamDone,
        total: result.total,
        path: paths.get(player.id) ?? '',
        route: routes.get(player.id) ?? null,
        houses: [...(houses.get(player.id) ?? [])],
        perk: player.perk,
        everLoan: player.everLoan,
      };
    }),
  };
}
