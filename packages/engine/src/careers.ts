import { MAX_LEVEL, PROMOTION_BONUS, UNIVERSITY_FIELDS } from './constants.ts';
import {
  ask,
  type Context,
  careerDef,
  change,
  isSimultaneous,
  milestone,
  seatStream,
  success,
} from './context.ts';
import { pct } from './money.ts';
import { sample } from './rng.ts';
import type {
  CareerDef,
  CareerOfferReason,
  Content,
  DecisionOption,
  FieldId,
  Player,
} from './types.ts';

export function careerOf(content: Content, player: Pick<Player, 'career'>): CareerDef | null {
  return player.career ? careerDef(content, player.career.careerId) : null;
}

/** Plat bez vlivu tempa práce a trendu; student bez profese má 0. */
export function salaryOf(content: Content, player: Pick<Player, 'career'>): number {
  const career = careerOf(content, player);
  return career && player.career ? career.base + career.step * (player.career.level - 1) : 0;
}

export function availableCareers(
  ctx: Context,
  player: Player,
  fields: readonly FieldId[],
): string[] {
  const taken = new Set<string>();
  if (!isSimultaneous(ctx.state)) {
    for (const other of ctx.state.players) if (other.career) taken.add(other.career.careerId);
    for (const decision of ctx.state.pending) {
      if (decision.kind === 'CAREER_OFFER')
        for (const id of decision.data.offers ?? []) taken.add(id);
    }
  }
  if (player.career) taken.add(player.career.careerId);
  return ctx.content.careers
    .filter((career) => fields.includes(career.field) && !taken.has(career.id))
    .map((career) => career.id);
}

/** Nabídne 2 profese; `canKeep` přidá možnost zůstat u dosavadní, a ta je pak výchozí. */
export function offerCareers(
  ctx: Context,
  player: Player,
  fields: readonly FieldId[],
  level: number,
  reason: CareerOfferReason,
  canKeep: boolean,
): void {
  const pool = availableCareers(ctx, player, fields);
  const offers = sample(ctx.state.rng, seatStream(player), pool, 2);
  if (offers.length === 0) return;
  const options: DecisionOption[] = offers.map((id) => {
    const career = careerDef(ctx.content, id);
    return {
      id,
      params: { careerId: id, level, salary: career.base + career.step * (level - 1) },
    };
  });
  if (canKeep) {
    options.push(reason === 'CHANGE' ? { id: 'keep', preview: { knowledge: 1 } } : { id: 'keep' });
  }
  ask(ctx, player, 'CAREER_OFFER', options, canKeep ? 'keep' : (offers[0] as string), {
    reason,
    level,
    offers,
  });
}

export function setCareer(ctx: Context, player: Player, careerId: string, level: number): void {
  player.career = { careerId, level };
  if (!player.careersHeld.includes(careerId)) player.careersHeld.push(careerId);
  player.studying = null;
  ctx.events.push({ type: 'CAREER_SET', playerId: player.id, careerId, level });
  milestone(ctx, player, 'CAREER', careerId);
}

export function promote(ctx: Context, player: Player): void {
  const career = careerOf(ctx.content, player);
  if (!career || !player.career) {
    change(ctx, player, { cash: PROMOTION_BONUS.STUDENT }, 'studentBonus');
    return;
  }
  if (player.career.level >= MAX_LEVEL) {
    change(ctx, player, { cash: PROMOTION_BONUS.TOP }, 'topLevel');
    return;
  }
  player.career.level += 1;
  ctx.events.push({ type: 'PROMOTED', playerId: player.id, level: player.career.level });
  milestone(ctx, player, 'PROMOTED', String(player.career.level));

  const flat = player.workMode === 'FULL' ? PROMOTION_BONUS.FULL : PROMOTION_BONUS.FLEX;
  const happiness = (career.bonus === 'PROMO_H' ? 2 : 0) + (career.field === 'ART' ? 1 : 0);
  change(
    ctx,
    player,
    {
      cash: player.perk === 'WORK' ? pct(flat, 150) : flat,
      happiness,
      knowledge: 2 + (career.bonus === 'PROMO_K' ? 2 : 0),
    },
    'promotion',
  );
  success(ctx, player);
}

export function missingDegrees(player: Player): FieldId[] {
  return UNIVERSITY_FIELDS.filter((field) => !player.degrees.includes(field));
}
