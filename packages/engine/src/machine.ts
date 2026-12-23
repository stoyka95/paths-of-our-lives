import { nodeOf, walk } from './board.ts';
import { careerOf, setCareer } from './careers.ts';
import {
  FINAL_STRETCH_ROUNDS,
  KEEP_HOBBY,
  MAX_TOKENS,
  PROJECT_DECLINED,
  THROW_OPTIONS,
  TOKEN_PRICE,
  TREND_LENGTH,
  TRENDS,
} from './constants.ts';
import {
  addStyle,
  ask,
  type Context,
  cardDef,
  change,
  evaluationOrder,
  isSimultaneous,
  milestone,
  others,
  playerById,
  rollDice,
} from './context.ts';
import { decideDuel, decideThrow } from './duel.ts';
import { checkGoals } from './goals.ts';
import { askRenovation, decideHouse, decideRenovation, prepRenovation } from './houses.ts';
import {
  decideLottery,
  finishInteraction,
  queueMeetings,
  spinLottery,
  startInteraction,
} from './interactions.ts';
import { askNumber, decideNumber, numberOption, payNumbers } from './numbers.ts';
import { payday } from './payday.ts';
import {
  askMentee,
  decideMentee,
  decideRetirementStyle,
  repayLoan,
  repayOption,
  retire,
} from './retirement.ts';
import { nextInt } from './rng.ts';
import { scoreGame } from './scoring.ts';
import {
  askFirstCareers,
  decideDream,
  decideField,
  decideStartPath,
  onCareerChanged,
} from './setup.ts';
import {
  decideCareerTile,
  decideCelebration,
  decideClinic,
  decideLearning,
  decideRoute,
  decideSecondRoute,
  decideShelter,
  decideWedding,
  enterTile,
} from './tiles.ts';
import type {
  Board,
  Decision,
  DecisionOption,
  GameState,
  NodeId,
  Player,
  TrendId,
  WorkMode,
} from './types.ts';

/** Projde všechny fáze, které nečekají na hráče (RULES.md kap. 4). */
export function advance(ctx: Context): void {
  const { state } = ctx;
  while (state.pending.length === 0 && state.phase !== 'FINISHED') {
    switch (state.phase) {
      case 'SETUP':
        if (state.setupCareers) {
          startRound(ctx);
        } else {
          state.setupCareers = true;
          askFirstCareers(ctx);
        }
        break;
      case 'PREP':
        settleGifts(ctx);
        moveBatch(ctx);
        break;
      case 'RESOLVE':
        closeResolve(ctx);
        break;
      case 'INTERACT':
        stepInteractions(ctx);
        break;
      case 'FORCED_RETIREMENT':
        finish(ctx);
        break;
    }
  }
}

// ---- Kolo a dávky ----

function startRound(ctx: Context): void {
  const { state } = ctx;
  state.round += 1;
  ctx.events.push({ type: 'ROUND_STARTED', round: state.round });
  updateTrend(ctx);
  const order = evaluationOrder(state).map((player) => player.id);
  state.batchQueue = isSimultaneous(state) ? [order] : order.map((id) => [id]);
  nextBatch(ctx);
}

function updateTrend(ctx: Context): void {
  const { state } = ctx;
  if (state.trend && state.round > state.trend.endsAfterRound) {
    ctx.events.push({ type: 'TREND_ENDED', trend: state.trend.id });
    state.lastTrend = state.trend.id;
    state.trend = null;
  }
  if (state.trend || state.round < state.nextTrendRound) return;
  const pool = TRENDS.filter((trend) => trend !== state.lastTrend);
  const id = pool[nextInt(state.rng, 'world', pool.length)] as TrendId;
  state.trend = { id, endsAfterRound: state.round + TREND_LENGTH - 1 };
  const gap = state.config.houseRules.chaos ? TREND_LENGTH : 6 + nextInt(state.rng, 'world', 3);
  state.nextTrendRound = state.round + gap;
  ctx.events.push({ type: 'TREND_STARTED', trend: id });
  if (id !== 'TECH_LEAP') return;
  for (const player of state.players) {
    if (!player.retirement && careerOf(ctx.content, player)?.field === 'TECH') {
      change(ctx, player, { cash: 30 }, 'techLeap');
    }
  }
}

function nextBatch(ctx: Context): void {
  const { state } = ctx;
  const batch = state.batchQueue.shift();
  if (!batch) return endRound(ctx);
  state.batch = batch;
  state.spins = {};
  state.arrivedIds = [];
  state.meetingsQueued = false;
  state.phase = 'PREP';
  ctx.events.push({ type: 'TURN_STARTED', playerIds: batch });
  for (const id of batch) {
    const player = playerById(state, id);
    if (player.retirement) askMentee(ctx, player);
    else askPrep(ctx, player);
  }
}

function endRound(ctx: Context): void {
  const { state } = ctx;
  checkGoals(ctx);
  const active = state.players.filter((player) => player.retirement === null);
  if (active.length === 0) return finish(ctx);
  if (isSimultaneous(state)) {
    if (state.finalStretch) {
      state.finalStretch.roundsLeft -= 1;
      if (state.finalStretch.roundsLeft === 0) {
        state.phase = 'FORCED_RETIREMENT';
        for (const player of active) retire(ctx, player, null);
        return;
      }
    } else if (state.players.length - active.length >= Math.ceil(state.players.length / 2)) {
      state.finalStretch = { roundsLeft: FINAL_STRETCH_ROUNDS };
      ctx.events.push({ type: 'FINAL_STRETCH_STARTED' });
    }
  }
  startRound(ctx);
}

function finish(ctx: Context): void {
  ctx.state.phase = 'FINISHED';
  ctx.state.batch = [];
  ctx.state.result = scoreGame(ctx.content, ctx.state);
  ctx.events.push({ type: 'GAME_FINISHED' });
}

// ---- Příprava tahu a hod ----

const WORK_MODES: readonly WorkMode[] = ['FULL', 'FLEX_REST', 'FLEX_TOKEN'];

function askPrep(ctx: Context, player: Player): void {
  const options: DecisionOption[] = Object.entries(THROW_OPTIONS).map(([id, force]) => ({
    id,
    params: { force },
  }));
  if (player.career) {
    for (const mode of WORK_MODES) {
      if (mode !== player.workMode) options.push({ id: `mode:${mode}`, params: { mode } });
    }
  }
  options.push(
    ...numberOption(player),
    ...prepRenovation(ctx, player),
    ...repayOption(ctx.state, player),
  );
  if (player.tokens < MAX_TOKENS) {
    options.push({
      id: 'token',
      preview: { cash: -TOKEN_PRICE, tokens: 1 },
      ...(player.cash >= TOKEN_PRICE ? {} : { locked: true as const }),
    });
  }
  ask(ctx, player, 'PREP', options, 'spin');
}

const isThrow = (optionId: string): optionId is keyof typeof THROW_OPTIONS =>
  Object.hasOwn(THROW_OPTIONS, optionId);

function decidePrep(ctx: Context, player: Player, optionId: string): void {
  if (isThrow(optionId)) {
    const force = THROW_OPTIONS[optionId];
    const rolled = rollDice(ctx, player, force);
    ctx.state.spins[player.id] = { rolled, adjusted: rolled, force, sums: [rolled] };
    if (player.tokens > 0) askAdjust(ctx, player, rolled);
    return;
  }
  if (optionId === 'number') return askNumber(ctx, player);
  if (optionId === 'renovate') return askRenovation(ctx, player);
  if (optionId === 'repay') repayLoan(ctx, player);
  else if (optionId === 'token') change(ctx, player, { cash: -TOKEN_PRICE, tokens: 1 }, 'token');
  else player.workMode = optionId.slice('mode:'.length) as WorkMode;
  askPrep(ctx, player);
}

const MAX_ADJUSTED = 13;

function askAdjust(ctx: Context, player: Player, rolled: number): void {
  const target = (value: number) => ({
    value,
    node: destination(ctx.board, ctx.state, player, value),
  });
  const options: DecisionOption[] = [{ id: 'keep', params: target(rolled) }];
  options.push({ id: 'minus', params: target(rolled - 1) });
  options.push({ id: 'plus', params: target(Math.min(MAX_ADJUSTED, rolled + 1)) });
  options.push({ id: 'reroll' });
  ask(ctx, player, 'ADJUST', options, 'keep', { rolled });
}

function decideAdjust(ctx: Context, player: Player, optionId: string): void {
  const state = ctx.state.spins[player.id];
  if (!state || optionId === 'keep') return;
  change(ctx, player, { tokens: -1 }, 'token');
  if (optionId === 'reroll') {
    state.rolled = rollDice(ctx, player, state.force);
    state.adjusted = state.rolled;
    state.sums.push(state.rolled);
    return;
  }
  state.adjusted += optionId === 'plus' ? 1 : -1;
  ctx.events.push({ type: 'SPIN_ADJUSTED', playerId: player.id, value: state.adjusted });
}

/** Cíl pohybu pro danou hodnotu kola včetně dvojnásobku v Závěrečné rovince. */
export function destination(
  board: Board,
  state: Pick<GameState, 'finalStretch'>,
  player: Pick<Player, 'position' | 'nextNode'>,
  value: number,
): NodeId {
  const steps = value * (state.finalStretch ? 2 : 1);
  return walk(board, player.position, player.nextNode, steps).at(-1) as NodeId;
}

// ---- Pohyb a políčka ----

function moveBatch(ctx: Context): void {
  const { state } = ctx;
  const movers = state.batch
    .map((id) => playerById(state, id))
    .filter((player) => player.retirement === null);
  // Až po všech hodech dávky: na tom, kdo si číslo koupil dřív, než soupeř klikl, nezáleží.
  for (const { id } of evaluationOrder(state)) {
    for (const sum of state.spins[id]?.sums ?? []) payNumbers(ctx, sum);
  }
  for (const player of movers) move(ctx, player);
  state.phase = 'RESOLVE';
  for (const player of movers) enterTile(ctx, player);
}

function move(ctx: Context, player: Player): void {
  const { state, board } = ctx;
  const steps = (state.spins[player.id]?.adjusted ?? 0) * (state.finalStretch ? 2 : 1);
  const path = walk(board, player.position, player.nextNode, steps);
  if (path.length < 2) return;
  state.arrivedIds.push(player.id);
  ctx.events.push({ type: 'MOVED', playerId: player.id, path });
  player.position = path.at(-1) as NodeId;
  player.nextNode = null;
  for (const id of path.slice(1)) {
    const node = nodeOf(board, id);
    if (node.type === 'PAYDAY') payday(ctx, player, id);
    if (node.isJunction && player.perk === 'ADVENTURE') {
      change(ctx, player, { rest: 1 }, 'adventure', id);
    }
  }
}

function settleGifts(ctx: Context): void {
  const { state } = ctx;
  const order = evaluationOrder(state).map((player) => player.id);
  const gifts = state.gifts.toSorted((a, b) => order.indexOf(a.toId) - order.indexOf(b.toId));
  state.gifts = [];
  for (const { toId, amount, from } of gifts) {
    const receiver = playerById(state, toId);
    if (from === 'BANK') {
      change(ctx, receiver, { cash: amount }, 'mentee');
      continue;
    }
    const givers = others(ctx, receiver);
    for (const giver of givers) change(ctx, giver, { cash: -amount }, 'gift');
    change(ctx, receiver, { cash: amount * givers.length }, 'gift');
  }
}

/** Fronta se řadí podle pořadí vyhodnocování, ne podle toho, kdo klikl dřív. */
function closeResolve(ctx: Context): void {
  const { state } = ctx;
  settleGifts(ctx);
  const order = evaluationOrder(state).map((player) => player.id);
  state.interactions.sort((a, b) => order.indexOf(a.ownerId) - order.indexOf(b.ownerId));
  state.milestones.sort(
    (a, b) => a.round - b.round || order.indexOf(a.playerId) - order.indexOf(b.playerId),
  );
  state.phase = 'INTERACT';
}

function stepInteractions(ctx: Context): void {
  const { state } = ctx;
  if (state.currentInteraction) {
    state.currentInteraction = finishInteraction(ctx, state.currentInteraction);
    return;
  }
  const next = state.interactions.shift();
  if (next) {
    state.currentInteraction = next;
    startInteraction(ctx, next);
  } else if (!state.meetingsQueued) {
    state.meetingsQueued = true;
    queueMeetings(ctx);
  } else {
    nextBatch(ctx);
  }
}

// ---- Rozhodnutí hráčů ----

export function decide(ctx: Context, player: Player, decision: Decision, optionId: string): void {
  const { data } = decision;
  switch (decision.kind) {
    case 'DREAM':
      return decideDream(ctx, player, optionId);
    case 'START_PATH':
      return decideStartPath(ctx, player, optionId);
    case 'FIELD':
      return decideField(ctx, player, decision, optionId);
    case 'CAREER_OFFER':
      return decideCareerOffer(ctx, player, decision, optionId);
    case 'PREP':
      return decidePrep(ctx, player, optionId);
    case 'NUMBER':
      decideNumber(ctx, player, optionId);
      return askPrep(ctx, player);
    case 'RENOVATE':
      decideRenovation(ctx, player, optionId);
      return askPrep(ctx, player);
    case 'ADJUST':
      return decideAdjust(ctx, player, optionId);
    case 'CARD_CHOICE':
      return decideCard(ctx, player, decision, optionId);
    case 'PROJECT_INVITE':
      if (optionId === 'alone') {
        return change(ctx, player, { cash: PROJECT_DECLINED }, 'projectDeclined');
      }
      ctx.state.interactions.push({
        kind: 'PROJECT',
        ownerId: player.id,
        guestId: optionId,
        cardId: data.cardId ?? '',
        accepted: false,
      });
      return;
    case 'PROJECT_REPLY':
      if (ctx.state.currentInteraction?.kind === 'PROJECT') {
        ctx.state.currentInteraction.accepted = optionId === 'yes';
      }
      return;
    case 'HOBBY_OFFER':
      return decideHobby(ctx, player, optionId);
    case 'HOBBY_SWAP':
      if (ctx.state.currentInteraction?.kind === 'MEETING' && optionId === 'yes') {
        ctx.state.currentInteraction.agreed.push(player.id);
      }
      return;
    case 'HOUSE':
      return decideHouse(ctx, player, data, optionId);
    case 'HOUSE_BID':
      if (ctx.state.currentInteraction?.kind === 'HOUSE_SALE' && optionId === 'yes') {
        ctx.state.currentInteraction.bidders.push(player.id);
      }
      return;
    case 'CAREER_TILE':
      return decideCareerTile(ctx, player, optionId);
    case 'CLINIC':
      return decideClinic(ctx, player, optionId);
    case 'SHELTER':
      return decideShelter(ctx, player, optionId);
    case 'DUEL':
      return decideDuel(ctx, player, optionId);
    case 'DUEL_THROW':
      return decideThrow(ctx, player, optionId);
    case 'LOTTERY':
      return decideLottery(ctx, player, decision, optionId);
    case 'LOTTERY_SPIN':
      return spinLottery(ctx, player);
    case 'WEDDING':
      return decideWedding(ctx, player, optionId);
    case 'ROUTE':
      return decideRoute(player, optionId);
    case 'LEARNING':
      return decideLearning(ctx, player, optionId);
    case 'SECOND_ROUTE':
      return decideSecondRoute(player, optionId);
    case 'CELEBRATION':
      return decideCelebration(ctx, player, decision, optionId);
    case 'RETIREMENT_STYLE':
      return decideRetirementStyle(ctx, player, optionId);
    case 'MENTEE':
      return decideMentee(ctx, player, optionId);
    case 'TEASE_TARGET':
      ctx.state.interactions.push({
        kind: 'TEASE',
        ownerId: player.id,
        targetId: optionId,
        cardId: data.cardId ?? '',
      });
      return;
  }
}

function decideCareerOffer(
  ctx: Context,
  player: Player,
  { data, options }: Decision,
  optionId: string,
): void {
  const { reason } = data;
  const chosen = options.find(({ id }) => id === optionId);
  if (optionId === 'keep') return change(ctx, player, chosen?.preview ?? {}, 'career');
  const isFirst = player.career === null;
  setCareer(ctx, player, optionId, Number(chosen?.params?.level ?? 1));
  if (!isFirst) onCareerChanged(ctx, player, reason);
}

function decideCard(ctx: Context, player: Player, decision: Decision, optionId: string): void {
  const card = cardDef(ctx.content, decision.data.cardId ?? '');
  if (card.kind !== 'CHOICE') return;
  const chosen = card.options[optionId === 'a' ? 0 : 1];
  const effect = decision.options.find((option) => option.id === optionId)?.preview ?? {};
  change(ctx, player, effect, 'card');
  addStyle(ctx, player, chosen.style);
}

function decideHobby(ctx: Context, player: Player, optionId: string): void {
  if (optionId === 'keep') return change(ctx, player, { cash: KEEP_HOBBY }, 'hobby');
  player.hobbyId = optionId;
  ctx.events.push({ type: 'HOBBY_SET', playerId: player.id, hobbyId: optionId });
  milestone(ctx, player, 'HOBBY', optionId);
}
