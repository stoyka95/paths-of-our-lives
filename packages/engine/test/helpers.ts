import { content } from '@paths/content';
import { type Context, createContext, seatStream } from '../src/context.ts';
import {
  type Action,
  apply,
  chooseForBot,
  createGame,
  type Decision,
  type GameEvent,
  type GameOptions,
  type GameState,
  type Player,
  type PlayerColor,
  type SeatInput,
  type Step,
  viewFor,
} from '../src/index.ts';
import { decide } from '../src/machine.ts';
import { nextInt } from '../src/rng.ts';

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

export const NO_RULES = { turbo: false, hardEconomy: false, chaos: false, teasing: false };

export function seats(n: number, overrides: Partial<SeatInput> = {}): SeatInput[] {
  return Array.from({ length: n }, (_, i) => ({
    name: `Hráč ${i + 1}`,
    color: COLORS[i] ?? 'red',
    vehicle: 'ev',
    control: 'BOT',
    ...overrides,
  }));
}

export function newGame(n: number, seed = 'test', options: Partial<GameOptions> = {}): Step {
  return createGame(content, { teams: false, houseRules: NO_RULES, ...options }, seats(n), seed);
}

export function act(state: GameState, action: Action): Step {
  const result = apply(content, state, action);
  if (!result.ok) throw new Error(`${result.error}: ${JSON.stringify(action)}`);
  return result.value;
}

export function pick(decision: Decision, optionId: string): Action {
  return { type: 'DECIDE', playerId: decision.playerId, decisionId: decision.id, optionId };
}

export function botAction(state: GameState, decision: Decision, seed: string): Action {
  const view = viewFor(state, decision.playerId);
  const player = state.players.find((candidate) => candidate.id === decision.playerId);
  return pick(decision, chooseForBot(content, view, decision, player?.botLevel ?? 'NORMAL', seed));
}

export interface Played {
  state: GameState;
  events: GameEvent[];
}

const MAX_ACTIONS = 20_000;

/** Dohraje partii; `choose` může místo bota vybrat akci sám. */
export function playOut(
  start: Step,
  seed: string,
  onStep?: (state: GameState, events: GameEvent[]) => void,
  order: (state: GameState) => Decision = (state) => state.pending[0] as Decision,
): Played {
  let { state } = start;
  const events = [...start.events];
  for (let i = 0; state.phase !== 'FINISHED'; i++) {
    if (i > MAX_ACTIONS) throw new Error('Partie se nedohrála.');
    const step = act(state, botAction(state, order(state), seed));
    state = step.state;
    events.push(...step.events);
    onStep?.(state, step.events);
  }
  return { state, events };
}

// ---- Testy jednotlivých pravidel: přímá práce s rozpracovaným krokem ----

/** Hra po přípravě, bez čekajících rozhodnutí; test si stav upraví sám. */
export function sandbox(n = 2, options: Partial<GameOptions> = {}): Context {
  const { state } = newGame(n, 'sandbox', options);
  state.pending = [];
  state.phase = 'RESOLVE';
  state.round = 1;
  state.batch = state.players.map((player) => player.id);
  return createContext(content, state);
}

export function seat(ctx: Context, index = 0): Player {
  return ctx.state.players[index] as Player;
}

/** Posune proud náhody místa tak, aby příští hod dal přesně `value`. */
export function rigSpin(ctx: Context, player: Player, value: number): void {
  const stream = seatStream(player);
  for (let i = 0; i < 10_000; i++) {
    const words = [...(ctx.state.rng[stream] ?? [])] as [number, number, number, number];
    const probe = { [stream]: [...words] as typeof words };
    if (nextInt(probe, stream, 10) + 1 === value) return;
    nextInt(ctx.state.rng, stream, 10);
  }
  throw new Error('Hod se nepodařilo připravit.');
}

/** Odpoví na čekající rozhodnutí hráče a nechá automat běžet dál. */
export function answer(ctx: Context, player: Player, optionId: string): void {
  const decision = pendingOf(ctx, player);
  const option = decision.options.find((candidate) => candidate.id === optionId);
  if (!option || option.locked) throw new Error(`Volba ${optionId} není dostupná.`);
  ctx.state.pending = ctx.state.pending.filter((candidate) => candidate !== decision);
  decide(ctx, player, decision, optionId);
}

export function pendingOf(ctx: Context, player: Player): Decision {
  const decision = ctx.state.pending.find((candidate) => candidate.playerId === player.id);
  if (!decision) throw new Error(`Hráč ${player.id} nic nerozhoduje.`);
  return decision;
}

export function optionIds(ctx: Context, player: Player): string[] {
  return pendingOf(ctx, player)
    .options.filter((option) => !option.locked)
    .map((option) => option.id);
}
