import { distanceToEnd } from './board.ts';
import { ARRIVAL_REWARD, MENTEE_GIFT, RESORT_CASH, VILLA_HAPPINESS } from './constants.ts';
import {
  ask,
  type Context,
  change,
  isSimultaneous,
  milestone,
  repaymentPrice,
  spin,
} from './context.ts';
import type { DecisionOption, GameState, Player } from './types.ts';

function arrivalRank(state: GameState): number {
  const earlier = state.players.filter(
    (player) =>
      player.retirement !== null &&
      (!isSimultaneous(state) || player.retirement.round < state.round),
  );
  return earlier.length + 1;
}

export function arrive(ctx: Context, player: Player): void {
  retire(ctx, player, arrivalRank(ctx.state));
}

export function retire(ctx: Context, player: Player, rank: number | null): void {
  player.retirement = {
    round: ctx.state.round,
    rank,
    style: null,
    menteeId: null,
    menteeRewarded: false,
  };
  player.studying = null;
  ctx.events.push({ type: 'RETIRED', playerId: player.id, rank });
  milestone(ctx, player, 'RETIRED', rank === null ? null : String(rank));
  ask(
    ctx,
    player,
    'RETIREMENT_STYLE',
    [
      { id: 'RESORT', preview: { cash: RESORT_CASH + rankReward(rank) } },
      { id: 'VILLA', preview: { happiness: villaHappiness(player) } },
    ],
    'RESORT',
  );
}

function rankReward(rank: number | null): number {
  return rank === null ? 0 : (ARRIVAL_REWARD[rank - 1] ?? 0);
}

function villaHappiness(player: Player): number {
  return VILLA_HAPPINESS + (player.partner ? 1 : 0) + player.children + player.pets.length;
}

export function decideRetirementStyle(ctx: Context, player: Player, optionId: string): void {
  if (!player.retirement) return;
  const style = optionId === 'VILLA' ? 'VILLA' : 'RESORT';
  player.retirement.style = style;
  const effect =
    style === 'VILLA'
      ? { happiness: villaHappiness(player) }
      : { cash: RESORT_CASH + rankReward(player.retirement.rank) };
  change(ctx, player, effect, 'retirement');
}

// ---- Důchodové kolo ----

export function askMentee(ctx: Context, player: Player): void {
  const active = ctx.state.players.filter((candidate) => candidate.retirement === null);
  if (player.retirement) {
    player.retirement.menteeId = null;
    player.retirement.menteeRewarded = false;
  }
  if (active.length === 0) return retirementSpin(ctx, player);
  const options: DecisionOption[] = active.map((candidate) => ({
    id: candidate.id,
    params: { playerId: candidate.id },
  }));
  const last = active.reduce((a, b) =>
    distanceToEnd(ctx.board, b.position) > distanceToEnd(ctx.board, a.position) ? b : a,
  );
  options.push(...repayOption(ctx.state, player));
  ask(ctx, player, 'MENTEE', options, last.id);
}

export function decideMentee(ctx: Context, player: Player, optionId: string): void {
  if (optionId === 'repay') {
    repayLoan(ctx, player);
    return askMentee(ctx, player);
  }
  if (player.retirement) player.retirement.menteeId = optionId;
  ctx.state.gifts.push({ toId: optionId, amount: MENTEE_GIFT, from: 'BANK' });
  retirementSpin(ctx, player);
}

function retirementSpin(ctx: Context, player: Player): void {
  const value = spin(ctx, player, 'RETIREMENT');
  if (value <= 4) change(ctx, player, { cash: 20 }, 'retirementSpin');
  else if (value <= 7) change(ctx, player, { happiness: 1 }, 'retirementSpin');
  else if (value <= 9) change(ctx, player, { knowledge: 1 }, 'retirementSpin');
  else change(ctx, player, { cash: 20, happiness: 1 }, 'retirementSpin');
}

// ---- Splátky ----

/** Nejstarší půjčka má nejvyšší úrok, proto se splácí první. */
export function repayOption(state: GameState, player: Player): DecisionOption[] {
  const loan = player.loans[0];
  if (!loan) return [];
  const price = repaymentPrice(state, player, loan.takenAtRound);
  return [
    {
      id: 'repay',
      params: { price, count: player.loans.length },
      preview: { cash: -price },
      ...(player.cash >= price ? {} : { locked: true as const }),
    },
  ];
}

export function repayLoan(ctx: Context, player: Player): void {
  const loan = player.loans.shift();
  if (!loan) return;
  const price = repaymentPrice(ctx.state, player, loan.takenAtRound);
  change(ctx, player, { cash: -price }, 'loanRepay');
  ctx.events.push({ type: 'LOAN_REPAID', playerId: player.id, count: 1 });
}
