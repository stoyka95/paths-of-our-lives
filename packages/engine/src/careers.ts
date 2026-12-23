import {
  FIRM_OFFERS,
  FIRM_YEARS,
  KNOWLEDGE_COUNTED,
  KNOWLEDGE_STEP,
  MAX_LEVEL,
  PRACTICE_COUNTED,
  PROMOTION_BONUS,
  PROMOTION_CHANCE,
  UNIVERSITY_FIELDS,
} from './constants.ts';
import {
  ask,
  type Context,
  careerDef,
  change,
  isSimultaneous,
  milestone,
  seatStream,
  spin,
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
  FirmRisk,
  Player,
} from './types.ts';

export function careerOf(content: Content, player: Pick<Player, 'career'>): CareerDef | null {
  return player.career ? careerDef(content, player.career.careerId) : null;
}

export const payAt = (career: CareerDef, level: number): number => career.pay[level - 1] ?? 0;

/** Plat bez vlivu tempa práce a trendu, u firmy tržby běžného roku; student bez profese má 0. */
export function salaryOf(content: Content, player: Pick<Player, 'career'>): number {
  const career = careerOf(content, player);
  return career && player.career ? payAt(career, player.career.level) : 0;
}

/** Jaký byl rok firmy podle hodu 1 až 10. */
export function firmYear(risk: FirmRisk, roll: number) {
  const years = FIRM_YEARS[risk];
  return years.find(({ from }) => roll >= from) ?? (years[years.length - 1] as (typeof years)[0]);
}

// ---- Povýšení ----

export interface PromotionOdds {
  /** Šance v procentech, 10 až 90. */
  chance: number;
  /** Od kterého čísla na kole pohovor vyjde. */
  need: number;
  /** Z čeho se šance skládá, v procentech. */
  practice: number;
  knowledge: number;
  degree: number;
}

/** Šance na povýšení podle RULES.md kap. 6; `null`, když už není kam. */
export function promotionOdds(
  content: Content,
  player: Pick<Player, 'career' | 'knowledge' | 'degrees' | 'doctorates'>,
): PromotionOdds | null {
  const career = careerOf(content, player);
  if (!career || !player.career || player.career.level >= MAX_LEVEL) return null;
  const practice = 10 * Math.min(PRACTICE_COUNTED, player.career.practice);
  const steps = Math.floor(player.knowledge / KNOWLEDGE_STEP);
  const knowledge = 10 * Math.min(KNOWLEDGE_COUNTED, steps);
  const hasDegree = player.degrees.includes(career.field);
  const degree = player.doctorates.includes(career.field) ? 20 : hasDegree ? 10 : 0;
  const base = PROMOTION_CHANCE[player.career.level - 1] ?? 0;
  const chance = Math.max(10, Math.min(90, base + practice + knowledge + degree));
  return { chance, need: 11 - chance / 10, practice, knowledge, degree };
}

/** Pohovor: o povýšení rozhodne kolo. Na vrcholu a při studiu je místo něj jen odměna. */
export function interview(ctx: Context, player: Player): void {
  const odds = promotionOdds(ctx.content, player);
  if (!odds) {
    const reward = player.career ? PROMOTION_BONUS.TOP : PROMOTION_BONUS.STUDENT;
    change(ctx, player, { cash: reward }, player.career ? 'topLevel' : 'studentBonus');
    return;
  }
  if (spin(ctx, player, 'PROMOTION', odds.need) >= odds.need) promote(ctx, player);
  else change(ctx, player, { knowledge: 1 }, 'interview');
}

export function promote(ctx: Context, player: Player): void {
  const career = careerOf(ctx.content, player);
  if (!career || !player.career) return;
  player.career.level += 1;
  player.career.practice = 0;
  ctx.events.push({ type: 'PROMOTED', playerId: player.id, level: player.career.level });
  milestone(ctx, player, 'PROMOTED', String(player.career.level));

  const flat = player.workMode === 'FULL' ? PROMOTION_BONUS.FULL : PROMOTION_BONUS.FLEX;
  change(
    ctx,
    player,
    {
      cash: player.perk === 'WORK' ? pct(flat, 150) : flat,
      love: career.bonus === 'PROMO_LOVE' ? 2 : 0,
      rest: career.field === 'ART' ? 1 : 0,
      knowledge: 2 + (career.bonus === 'PROMO_K' ? 2 : 0),
    },
    'promotion',
  );
  success(ctx, player);
}

// ---- Nabídky ----

/** Obory, ve kterých má hráč co nabídnout: praxe bez školy, diplomy a současná profese. */
function ownFields(content: Content, player: Player): FieldId[] {
  const current = careerOf(content, player)?.field;
  return [...new Set<FieldId>(['DIRECT', ...player.degrees, ...(current ? [current] : [])])];
}

/** Ve svém oboru hráč o pozici nepřijde, jinde a ve vlastní firmě začíná o stupeň níž. */
function levelIn(content: Content, player: Player, career: CareerDef): number {
  const level = player.career?.level ?? 1;
  const isSameField = careerOf(content, player)?.field === career.field;
  return isSameField && !career.firm ? level : Math.max(1, level - 1);
}

export function availableCareers(
  ctx: Context,
  player: Player,
  fields: readonly FieldId[] = ownFields(ctx.content, player),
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
    .filter(({ id, field, firm }) => !firm && fields.includes(field) && !taken.has(id))
    .map((career) => career.id);
}

function offerOption(ctx: Context, id: string, level: number): DecisionOption {
  const career = careerDef(ctx.content, id);
  return { id, params: { careerId: id, level, salary: payAt(career, level) } };
}

const KEEP: DecisionOption = { id: 'keep', preview: { knowledge: 1 } };

/** Nabídne 2 profese; `level` určí pozici, jinak o ní rozhodne dosavadní praxe. */
export function offerCareers(
  ctx: Context,
  player: Player,
  reason: Exclude<CareerOfferReason, 'FIRM'>,
  { fields, level }: { fields?: readonly FieldId[]; level?: number } = {},
): void {
  const pool = availableCareers(ctx, player, fields);
  const offers = sample(ctx.state.rng, seatStream(player), pool, 2);
  if (offers.length === 0) return;
  const options = offers.map((id) =>
    offerOption(ctx, id, level ?? levelIn(ctx.content, player, careerDef(ctx.content, id))),
  );
  const canKeep = player.career !== null;
  if (canKeep) options.push(reason === 'CHANGE' ? KEEP : { id: 'keep' });
  const fallback = canKeep ? 'keep' : (offers[0] as string);
  ask(ctx, player, 'CAREER_OFFER', options, fallback, { reason, offers });
}

/** Firmy z vlastních oborů a k nim takové, na které škola není potřeba. První firma jde i na půjčku. */
export function offerFirms(ctx: Context, player: Player, canKeep: boolean): void {
  const fields = ownFields(ctx.content, player);
  const firms = ctx.content.careers.filter(({ firm }) => firm);
  const own = firms.filter(({ field }) => field !== 'DIRECT' && fields.includes(field));
  const open = firms.filter(({ field }) => field === 'DIRECT').map(({ id }) => id);
  const missing = Math.max(1, FIRM_OFFERS - own.length);
  const offers = [
    ...own.slice(0, FIRM_OFFERS - 1).map(({ id }) => id),
    ...sample(ctx.state.rng, seatStream(player), open, missing),
  ];
  const options = offers.map((id): DecisionOption => {
    const def = careerDef(ctx.content, id);
    const price = def.firm?.price ?? 0;
    const canPay = player.career === null || player.cash >= price;
    return {
      ...offerOption(ctx, id, levelIn(ctx.content, player, def)),
      preview: { cash: -price },
      ...(canPay ? {} : { locked: true as const }),
    };
  });
  if (canKeep) options.push(KEEP);
  const fallback = options.find(({ locked }) => !locked)?.id ?? 'keep';
  ask(ctx, player, 'CAREER_OFFER', options, canKeep ? 'keep' : fallback, { reason: 'FIRM' });
}

export function setCareer(ctx: Context, player: Player, careerId: string, level: number): void {
  const { firm } = careerDef(ctx.content, careerId);
  player.career = { careerId, level, practice: 0 };
  if (!player.careersHeld.includes(careerId)) player.careersHeld.push(careerId);
  player.studying = null;
  ctx.events.push({ type: 'CAREER_SET', playerId: player.id, careerId, level });
  milestone(ctx, player, firm ? 'BUSINESS' : 'CAREER', careerId);
  if (firm) change(ctx, player, { cash: -firm.price }, 'business');
}

// ---- Studium ----

/** Co jde studovat později: chybějící obory a doktorát ve vystudovaných. */
export function lateStudies(player: Player): { field: FieldId; isDoctorate: boolean }[] {
  const isUniversity = (field: FieldId) => UNIVERSITY_FIELDS.some((other) => other === field);
  return [
    ...player.degrees
      .filter((field) => isUniversity(field) && !player.doctorates.includes(field))
      .map((field) => ({ field, isDoctorate: true })),
    ...UNIVERSITY_FIELDS.filter((field) => !player.degrees.includes(field)).map((field) => ({
      field,
      isDoctorate: false,
    })),
  ];
}
