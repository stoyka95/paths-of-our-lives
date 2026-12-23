import { NUMBER } from './constants.ts';
import { ask, type Context, change, evaluationOrder, isSimultaneous } from './context.ts';
import type { DecisionOption, Player, Thousands } from './types.ts';

const SUMS = Array.from({ length: 11 }, (_, i) => i + 2);

/** Kolika způsoby z 36 součet padne. */
const waysOf = (sum: number) => 6 - Math.abs(7 - sum);

/** Vzácnější číslo vynáší víc a víc hráčů hází častěji, průměr za kolo je proto vždy stejný. */
export function numberPay(players: number, sum: number): Thousands {
  return Math.round((NUMBER.PER_ROUND * 36) / (players * waysOf(sum)));
}

/** Hod vydělá každému, komu součet patří, ať házel kdokoli. */
export function payNumbers(ctx: Context, sum: number): void {
  const cash = numberPay(ctx.state.players.length, sum);
  for (const owner of evaluationOrder(ctx.state)) {
    if (owner.number === sum) change(ctx, owner, { cash }, 'number');
  }
}

/** Nabídka v přípravě tahu; každý hráč může mít za život jediné číslo. */
export function numberOption(player: Player): DecisionOption[] {
  if (player.number !== null) return [];
  return [
    {
      id: 'number',
      preview: { cash: -NUMBER.PRICE },
      ...(player.cash >= NUMBER.PRICE ? {} : { locked: true as const }),
    },
  ];
}

/** V komorním režimu má každé číslo nejvýš jednoho majitele, v párty režimu by rozhodlo pořadí kliknutí. */
export function askNumber(ctx: Context, player: Player): void {
  const { players } = ctx.state;
  const options = SUMS.map((sum): DecisionOption => {
    const owner = isSimultaneous(ctx.state)
      ? undefined
      : players.find((other) => other.number === sum);
    return {
      id: String(sum),
      params: { pay: numberPay(players.length, sum), ...(owner ? { ownerId: owner.id } : {}) },
      ...(owner ? { locked: true as const } : {}),
    };
  });
  options.push({ id: 'back' });
  ask(ctx, player, 'NUMBER', options, 'back', { price: NUMBER.PRICE });
}

export function decideNumber(ctx: Context, player: Player, optionId: string): void {
  if (optionId === 'back') return;
  const number = Number(optionId);
  const pay = numberPay(ctx.state.players.length, number);
  player.number = number;
  ctx.events.push({ type: 'NUMBER_BOUGHT', playerId: player.id, number, pay });
  change(ctx, player, { cash: -NUMBER.PRICE }, 'number');
}
