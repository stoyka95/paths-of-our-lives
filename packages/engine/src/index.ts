import { boardFor } from './board.ts';
import { cloneJson } from './clone.ts';
import { createContext } from './context.ts';
import { advance, decide, destination } from './machine.ts';
import { askSetup, createState } from './setup.ts';
import type {
  Action,
  Content,
  GameOptions,
  GameState,
  GameView,
  NodeId,
  PlayerId,
  Result,
  RuleError,
  SeatInput,
  Step,
} from './types.ts';

export { boardFor, buildBoard, distanceToEnd, nodeOf, walk } from './board.ts';
export { chooseForBot } from './bots.ts';
export { careerOf, type PromotionOdds, payAt, promotionOdds, salaryOf } from './careers.ts';
export * from './constants.ts';
export { careerDef, happinessOf, houseDef, isSimultaneous, loansTotal } from './context.ts';
export { type DreamProgress, dreamProgress } from './dreams.ts';
export { goalProgress } from './goals.ts';
export { marketPrice, netWorth } from './houses.ts';
export { pct } from './money.ts';
export { numberPay } from './numbers.ts';
export { PRIZE_CASH, PRIZES, teamsOf } from './scoring.ts';
export type * from './types.ts';
export { viewFor } from './view.ts';

export function createGame(
  content: Content,
  options: GameOptions,
  seats: readonly SeatInput[],
  seed: string,
): Step {
  const ctx = createContext(content, createState(content, options, seats, seed));
  askSetup(ctx);
  return { state: ctx.state, events: ctx.events };
}

/** Provede akci nad kopií stavu; neplatná akce původní stav nezmění. */
export function apply(content: Content, state: GameState, action: Action): Result<Step, RuleError> {
  if (state.phase === 'FINISHED') return { ok: false, error: 'GAME_FINISHED' };
  if (action.type === 'SET_CONTROL') {
    if (!state.players.some((player) => player.id === action.playerId)) {
      return { ok: false, error: 'UNKNOWN_PLAYER' };
    }
    const players = state.players.map((player) =>
      player.id === action.playerId ? { ...player, control: action.control } : player,
    );
    return { ok: true, value: { state: { ...state, players }, events: [] } };
  }

  const decision = state.pending.find((candidate) => candidate.id === action.decisionId);
  if (!decision) return { ok: false, error: 'STALE_DECISION' };
  if (action.type === 'DECIDE' && action.playerId !== decision.playerId) {
    return { ok: false, error: 'NOT_YOUR_DECISION' };
  }
  const optionId = action.type === 'DECIDE' ? action.optionId : decision.defaultOptionId;
  const option = decision.options.find((candidate) => candidate.id === optionId);
  if (!option || option.locked) return { ok: false, error: 'ILLEGAL_OPTION' };

  const next = cloneJson(state);
  const ctx = createContext(content, next);
  next.pending = next.pending.filter((candidate) => candidate.id !== decision.id);
  const player = next.players.find((candidate) => candidate.id === decision.playerId);
  if (!player) return { ok: false, error: 'UNKNOWN_PLAYER' };
  decide(ctx, player, decision, optionId);
  advance(ctx);
  return { ok: true, value: { state: next, events: ctx.events } };
}

export type MovePreview = Record<'-1' | '0' | '+1', NodeId>;

/** Cílová políčka pro hodnotu kola o jednu nižší, stejnou a o jednu vyšší. */
export function previewMoves(
  content: Content,
  view: GameView,
  playerId: PlayerId,
  value: number,
): MovePreview {
  const board = boardFor(content);
  const player = view.players.find((candidate) => candidate.id === playerId);
  if (!player) throw new Error(`Neznámý hráč ${playerId}`);
  const target = (steps: number) => destination(board, view, player, steps);
  return { '-1': target(Math.max(1, value - 1)), '0': target(value), '+1': target(value + 1) };
}
