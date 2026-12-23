import { boardFor, nodeOf } from './board.ts';
import { LOAN_REPAYMENT, LOAN_SIZE, MAX_TOKENS, STYLE_POINTS_FOR_PERK } from './constants.ts';
import { nextInt } from './rng.ts';
import type {
  Board,
  BoardNode,
  Card,
  CareerDef,
  Content,
  Decision,
  DecisionData,
  DecisionKind,
  DecisionOption,
  DicePurpose,
  Effect,
  GameEvent,
  GameState,
  HouseDef,
  MilestoneType,
  NodeId,
  Player,
  PlayerId,
  Reason,
  RngStream,
  StyleTag,
  ThrowForce,
  WheelPurpose,
} from './types.ts';

/** Rozpracovaný krok: kopie stavu, kterou smí engine měnit, a události, které přitom vznikly. */
export interface Context {
  readonly content: Content;
  readonly board: Board;
  readonly state: GameState;
  readonly events: GameEvent[];
}

export function createContext(content: Content, state: GameState): Context {
  return { content, board: boardFor(content), state, events: [] };
}

// ---- Vyhledávání ----

export function playerById(state: GameState, id: PlayerId): Player {
  const player = state.players.find((candidate) => candidate.id === id);
  if (!player) throw new Error(`Neznámý hráč ${id}`);
  return player;
}

function findById<T extends { id: string }>(items: readonly T[], id: string): T {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`Neznámý obsah ${id}`);
  return item;
}

export const careerDef = (content: Content, id: string): CareerDef => findById(content.careers, id);
export const houseDef = (content: Content, id: string): HouseDef => findById(content.houses, id);
export const cardDef = (content: Content, id: string): Card =>
  findById([...content.cards, ...content.teaseCards], id);

export function nodeAt(ctx: Context, player: Player): BoardNode {
  return nodeOf(ctx.board, player.position);
}

/** V párty režimu hrají všichni najednou a profese i domy jsou neomezené. */
export function isSimultaneous(state: Pick<GameState, 'config'>): boolean {
  return state.config.mode === 'PARTY';
}

export const seatStream = (player: Player): RngStream => `seat:${player.seat}`;

export function others(ctx: Context, player: Player): Player[] {
  return ctx.state.players.filter((candidate) => candidate.id !== player.id);
}

/** Pořadí vyhodnocování v kole (RULES.md kap. 2 bod 4). */
export function evaluationOrder(state: GameState): Player[] {
  const n = state.players.length;
  const offset = isSimultaneous(state) ? (Math.max(1, state.round) - 1) % n : 0;
  return state.players.map((_, i) => state.players[(i + offset) % n] as Player);
}

/** Kolo štěstí 1 až 10 pro zvláštní chvíle; pohyb má `rollDice`. */
export function spin(ctx: Context, player: Player, purpose: WheelPurpose, need?: number): number {
  const value = silentSpin(ctx, player);
  ctx.events.push({
    type: 'SPUN',
    playerId: player.id,
    value,
    purpose,
    ...(need ? { need } : {}),
  });
  return value;
}

/** Střed součtu dvou kostek; hod zlehka se ho drží, hod naplno od něj utíká. */
const MIDDLE_ROLL = 7;

/**
 * Pohyb po mapě i souboj určí součet dvou kostek. Síla hodu vybírá ze dvou dvojic: zlehka tu blíž
 * středu, naplno tu dál od něj. Průměr je vždy stejný, mění se jen to, jak je hod jistý.
 */
export function rollDice(
  ctx: Context,
  player: Player,
  force: ThrowForce,
  purpose: DicePurpose = 'MOVE',
): number {
  const die = () => nextInt(ctx.state.rng, seatStream(player), 6) + 1;
  const pair = (): [number, number] => [die(), die()];
  const distance = ([a, b]: [number, number]) => Math.abs(a + b - MIDDLE_ROLL);
  let dice = pair();
  if (force !== 'NORMAL') {
    const other = pair();
    const isCloser = distance(other) < distance(dice);
    const isFarther = distance(other) > distance(dice);
    if (force === 'SOFT' ? isCloser : isFarther) dice = other;
  }
  const value = dice[0] + dice[1];
  ctx.events.push({ type: 'SPUN', playerId: player.id, value, purpose, dice, force });
  return value;
}

/** Hod, který hráč nevidí jako točení kola (náhodné bonusy při výplatě). */
export function silentSpin(ctx: Context, player: Player): number {
  return nextInt(ctx.state.rng, seatStream(player), 10) + 1;
}

// ---- Změny hráče ----

/**
 * Jediná cesta, kterou se mění peníze, body a žetony.
 * Chybějící hotovost pokryje půjčkami, zisk Znalostí zdvojnásobí Technologický skok.
 */
export function change(
  ctx: Context,
  player: Player,
  effect: Effect,
  reason: Reason,
  atNode?: NodeId,
): void {
  const cash = effect.cash ?? 0;
  const love = effect.love ?? 0;
  const rest = effect.rest ?? 0;
  const techLeap = ctx.state.trend?.id === 'TECH_LEAP';
  const knowledge = (effect.knowledge ?? 0) * (techLeap ? 2 : 1);
  const tokens = Math.max(-player.tokens, Math.min(effect.tokens ?? 0, MAX_TOKENS - player.tokens));

  player.cash += cash;
  player.love += love;
  player.rest += rest;
  player.knowledge += knowledge;
  player.tokens += tokens;

  const applied: Effect = {};
  if (cash !== 0) applied.cash = cash;
  if (love !== 0) applied.love = love;
  if (rest !== 0) applied.rest = rest;
  if (knowledge !== 0) applied.knowledge = knowledge;
  if (tokens !== 0) applied.tokens = tokens;
  if (Object.keys(applied).length > 0) {
    ctx.events.push({
      type: 'CHANGED',
      playerId: player.id,
      effect: applied,
      reason,
      ...(atNode ? { atNode } : {}),
    });
  }

  let count = 0;
  while (player.cash < 0) {
    player.cash += LOAN_SIZE;
    player.loans.push({ takenAtRound: ctx.state.round });
    count += 1;
  }
  if (count > 0) {
    if (!player.everLoan) milestone(ctx, player, 'LOAN', null);
    player.everLoan = true;
    ctx.events.push({ type: 'LOAN_TAKEN', playerId: player.id, count });
  }
}

export const happinessOf = ({ love, rest }: Pick<Player, 'love' | 'rest'>): number => love + rest;

type LoanTerms = Pick<GameState, 'config' | 'round'>;
type Borrower = Pick<Player, 'loans' | 'retirement'>;

export function repaymentPrice(state: LoanTerms, player: Borrower, takenAtRound: number): number {
  if (!state.config.houseRules.hardEconomy) return LOAN_REPAYMENT;
  const until = player.retirement?.round ?? state.round;
  return LOAN_REPAYMENT + 10 * Math.floor(Math.max(0, until - takenAtRound) / 5);
}

export function loansTotal(state: LoanTerms, player: Borrower): number {
  return player.loans.reduce(
    (sum, loan) => sum + repaymentPrice(state, player, loan.takenAtRound),
    0,
  );
}

export function addStyle(ctx: Context, player: Player, style: StyleTag): void {
  player.stylePoints[style] += 1;
  if (player.perk === null && player.stylePoints[style] >= STYLE_POINTS_FOR_PERK) {
    player.perk = style;
    ctx.events.push({ type: 'PERK_UNLOCKED', playerId: player.id, perk: style });
    milestone(ctx, player, 'PERK', style);
  }
}

export function milestone(
  ctx: Context,
  player: Player,
  type: MilestoneType,
  ref: string | null,
): void {
  ctx.state.milestones.push({ round: ctx.state.round, playerId: player.id, type, ref });
}

/** Úspěch svěřence: každý jeho mentor dostane jednou za kolo +1 lásky (RULES.md kap. 13). */
export function success(ctx: Context, player: Player): void {
  for (const mentor of ctx.state.players) {
    const retirement = mentor.retirement;
    if (retirement?.menteeId === player.id && !retirement.menteeRewarded) {
      retirement.menteeRewarded = true;
      change(ctx, mentor, { love: 1 }, 'mentor');
    }
  }
}

// ---- Rozhodnutí ----

export function ask(
  ctx: Context,
  player: Player,
  kind: DecisionKind,
  options: DecisionOption[],
  defaultOptionId: string,
  data: DecisionData = {},
): void {
  const seq = (ctx.state.decisionSeq[player.id] ?? 0) + 1;
  ctx.state.decisionSeq[player.id] = seq;
  const decision: Decision = {
    id: `${player.id}:${seq}`,
    playerId: player.id,
    kind,
    options,
    defaultOptionId,
    secret: kind === 'DREAM',
    data,
  };
  ctx.state.pending.push(decision);
}
