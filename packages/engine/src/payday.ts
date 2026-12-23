import { careerOf, firmYear, salaryOf } from './careers.ts';
import { CHILD_UPKEEP, SIDE_JOBS, STIPEND, TIPS } from './constants.ts';
import { type Context, change, silentSpin } from './context.ts';
import { pct } from './money.ts';
import type { FirmRisk, NodeId, Player } from './types.ts';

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

  if (career?.firm) cash = pct(cash, runFirm(ctx, player, career.firm.risk));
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
  if (career?.field === 'CRAFT' && isEven) cash += SIDE_JOBS;
  if (career?.field === 'GASTRO' && isEven) cash += TIPS;
  if (career?.field === 'RESCUE' && isThird) love += 1;
  if (career?.field === 'EDU' && isEven) rest += 1;
  if (career?.field === 'ENG' && isThird) knowledge += 1;
  if (career?.field === 'LAW' && isThird) tokens += 1;
  if (career?.field === 'SCI' && !isThird) knowledge += 1;
  if (career?.field === 'ART' && silentSpin(ctx, player) >= 9) {
    cash += 50;
    love += 1;
  }
  if (career?.bonus === 'PAYDAY_REST' && isEven) rest += 1;
  if (career?.bonus === 'PAYDAY_K' && isEven) knowledge += 1;
  if (career?.bonus === 'TOKEN_3' && isThird) tokens += 1;
  if (career?.bonus === 'VOLATILE' && silentSpin(ctx, player) >= 9) cash += 80;

  const hobby = content.hobbies.find((candidate) => candidate.id === player.hobbyId);
  if (hobby && (hobby.everyPayday || isEven)) {
    cash += hobby.effect.cash ?? 0;
    love += hobby.effect.love ?? 0;
    rest += hobby.effect.rest ?? 0;
    knowledge += hobby.effect.knowledge ?? 0;
  }
  change(ctx, player, { cash, love, rest, knowledge, tokens }, 'payday', atNode);
  if (player.career) player.career.practice += 1;
}

/** Vrátí, kolik procent běžných tržeb letos firma měla; krize ji zmenší. */
function runFirm(ctx: Context, player: Player, risk: FirmRisk): number {
  const { year, percent } = firmYear(risk, silentSpin(ctx, player));
  if (year === 'NORMAL' || !player.career) return percent;
  if (year === 'CRISIS') {
    player.career.level = Math.max(1, player.career.level - 1);
    player.career.practice = 0;
  }
  const { level } = player.career;
  ctx.events.push({ type: 'FIRM_YEAR', playerId: player.id, year, level });
  return percent;
}
