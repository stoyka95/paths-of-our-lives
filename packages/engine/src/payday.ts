import { careerOf, salaryOf } from './careers.ts';
import { BUSINESS_INCOME, CHILD_UPKEEP, STIPEND } from './constants.ts';
import { type Context, change, silentSpin } from './context.ts';
import { pct } from './money.ts';
import type { NodeId, Player } from './types.ts';

/** Výplata při průjezdu i zastavení; pořadí kroků určuje RULES.md kap. 6. */
export function payday(ctx: Context, player: Player, atNode: NodeId): void {
  const { content, state } = ctx;
  const career = careerOf(content, player);
  player.paydays += 1;
  const isEven = player.paydays % 2 === 0;
  const isThird = player.paydays % 3 === 0;

  let cash = career ? salaryOf(content, player) : STIPEND;
  let love = 0;
  let rest = 0;
  let knowledge = 0;
  let tokens = 0;

  if (career && player.workMode !== 'FULL') {
    cash = pct(cash, career.field === 'TECH' ? 90 : 80);
    player.flexPaydays += 1;
    if (player.workMode === 'FLEX_REST') rest += 1;
    else if (player.flexPaydays % 3 === 0) tokens += 1;
  }
  if (state.trend?.id === 'INFLATION') cash = pct(cash, 120);
  cash -= CHILD_UPKEEP * player.children;

  if (career?.field === 'MED' && isThird) {
    love += 1;
    knowledge += 1;
  }
  if (career?.field === 'SCI' && !isThird) knowledge += 1;
  if (career?.field === 'ART' && silentSpin(ctx, player) >= 9) {
    cash += 50;
    love += 1;
  }
  if (career?.bonus === 'PAYDAY_REST' && isEven) rest += 1;
  if (career?.bonus === 'PAYDAY_K' && isEven) knowledge += 1;
  if (career?.bonus === 'TOKEN_3' && isThird) tokens += 1;
  if (career?.bonus === 'VOLATILE' && silentSpin(ctx, player) >= 9) cash += 80;
  if (player.hasBusiness) cash += BUSINESS_INCOME;

  const hobby = content.hobbies.find((candidate) => candidate.id === player.hobbyId);
  if (hobby && (hobby.everyPayday || isEven)) {
    cash += hobby.effect.cash ?? 0;
    love += hobby.effect.love ?? 0;
    rest += hobby.effect.rest ?? 0;
    knowledge += hobby.effect.knowledge ?? 0;
  }
  change(ctx, player, { cash, love, rest, knowledge, tokens }, 'payday', atNode);
}
