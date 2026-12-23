import { careerOf } from './careers.ts';
import { LOAN_LIMIT_FOR_HOUSE, LOAN_SIZE } from './constants.ts';
import {
  ask,
  type Context,
  change,
  houseDef,
  isSimultaneous,
  loansTotal,
  milestone,
  seatStream,
  success,
} from './context.ts';
import { pct } from './money.ts';
import { sample } from './rng.ts';
import type {
  Content,
  DecisionData,
  DecisionOption,
  GameState,
  OwnedHouse,
  Player,
  Renovation,
} from './types.ts';

const RENOVATIONS: readonly Renovation[] = ['SOLAR', 'GARDEN', 'LIBRARY'];

export function buyPrice(ctx: Context, player: Player, houseId: string): number {
  let price = houseDef(ctx.content, houseId).price;
  if (careerOf(ctx.content, player)?.bonus === 'HOUSE_10') price = pct(price, 90);
  if (ctx.state.trend?.id === 'HOUSING_BOOM') price = pct(price, 125);
  return price;
}

function renovationPrice(ctx: Context, player: Player, houseId: string, kind: Renovation): number {
  const price = pct(houseDef(ctx.content, houseId).price, 20);
  const field = careerOf(ctx.content, player)?.field;
  const isHalf = field === 'CRAFT' || (field === 'ENG' && kind === 'SOLAR');
  return isHalf ? pct(price, 50) : price;
}

/** Tržní cena; v závěrečném vyúčtování se trend ignoruje. */
export function marketPrice(
  content: Content,
  state: Pick<GameState, 'round' | 'trend'>,
  house: OwnedHouse,
  ignoreTrend = false,
): number {
  const growth = Math.min(25, 2 * (state.round - house.boughtAtRound));
  let price = pct(house.paidPrice, 100 + growth);
  if (house.renovation === 'SOLAR') price += pct(houseDef(content, house.houseId).price, 40);
  if (!ignoreTrend && state.trend?.id === 'HOUSING_BOOM') price = pct(price, 125);
  return price;
}

export function bankPrice(content: Content, player: Pick<Player, 'career'>, price: number): number {
  return careerOf(content, player)?.field === 'ECON' ? pct(price, 110) : price;
}

export function netWorth(
  content: Content,
  state: Pick<GameState, 'config' | 'round' | 'trend'>,
  player: Pick<Player, 'cash' | 'houses' | 'loans' | 'retirement'>,
): number {
  const houses = player.houses.reduce((sum, house) => sum + marketPrice(content, state, house), 0);
  return player.cash + houses - loansTotal(state, player);
}

function canAfford(player: Player, price: number): boolean {
  const newLoans = Math.max(0, Math.ceil((price - player.cash) / LOAN_SIZE));
  return player.loans.length + newLoans <= LOAN_LIMIT_FOR_HOUSE;
}

export function startHouseTile(ctx: Context, player: Player): void {
  const owned = isSimultaneous(ctx.state)
    ? player.houses
    : ctx.state.players.flatMap((candidate) => candidate.houses);
  const taken = new Set(owned.map((house) => house.houseId));
  const pool = ctx.content.houses.filter((house) => !taken.has(house.id)).map((house) => house.id);
  askHouse(ctx, player, { offers: sample(ctx.state.rng, seatStream(player), pool, 2) });
}

function renovationOptions(ctx: Context, player: Player, house: OwnedHouse): DecisionOption[] {
  if (house.renovation !== null) return [];
  const { houseId } = house;
  return RENOVATIONS.map((kind) => {
    const price = renovationPrice(ctx, player, houseId, kind);
    return {
      id: `renovate:${houseId}:${kind}`,
      params: {
        houseId,
        renovation: kind,
        price,
        value: pct(houseDef(ctx.content, houseId).price, 40),
      },
      preview: { cash: -price, ...renovationEffect(kind) },
      ...(player.cash >= price ? {} : { locked: true as const }),
    };
  });
}

/** Vylepšit dům jde i před hodem, nejen na políčku Nemovitost. */
export function prepRenovation(ctx: Context, player: Player): DecisionOption[] {
  const options = player.houses.flatMap((house) => renovationOptions(ctx, player, house));
  if (options.length === 0) return [];
  const from = Math.min(...options.map(({ params }) => Number(params?.price)));
  return [
    { id: 'renovate', params: { from }, ...(player.cash >= from ? {} : { locked: true as const }) },
  ];
}

export function askRenovation(ctx: Context, player: Player): void {
  const options = player.houses.flatMap((house) => renovationOptions(ctx, player, house));
  ask(ctx, player, 'RENOVATE', [...options, { id: 'back' }], 'back');
}

export function decideRenovation(ctx: Context, player: Player, optionId: string): void {
  const [verb, houseId = '', kind] = optionId.split(':');
  if (verb === 'renovate') renovate(ctx, player, houseId, kind as Renovation);
}

/** Otázka se opakuje se zbylými možnostmi, dokud hráč nezvolí „Hotovo". */
export function askHouse(ctx: Context, player: Player, data: DecisionData): void {
  const options: DecisionOption[] = [];
  if (!data.bought) {
    for (const houseId of data.offers ?? []) {
      const house = houseDef(ctx.content, houseId);
      const price = buyPrice(ctx, player, houseId);
      options.push({
        id: `buy:${houseId}`,
        params: { houseId, price },
        preview: { cash: -price, rest: house.rest, knowledge: house.knowledge },
        ...(canAfford(player, price) ? {} : { locked: true as const }),
      });
    }
  }
  for (const house of player.houses) {
    if (house.houseId === data.selling) continue;
    options.push(...renovationOptions(ctx, player, house));
    if (!data.selling && house.houseId !== data.bought) {
      const price = marketPrice(ctx.content, ctx.state, house);
      options.push({
        id: `sell:${house.houseId}`,
        params: { houseId: house.houseId, price: bankPrice(ctx.content, player, price) },
      });
    }
  }
  if (options.length === 0) return;
  options.push({ id: 'done' });
  ask(ctx, player, 'HOUSE', options, 'done', data);
}

function renovationEffect(kind: Renovation) {
  if (kind === 'GARDEN') return { rest: 4 };
  return kind === 'LIBRARY' ? { knowledge: 4 } : {};
}

export function acquireHouse(
  ctx: Context,
  player: Player,
  houseId: string,
  price: number,
  renovation: Renovation | null,
): void {
  const house = houseDef(ctx.content, houseId);
  player.houses.push({ houseId, paidPrice: price, boughtAtRound: ctx.state.round, renovation });
  ctx.events.push({ type: 'HOUSE_BOUGHT', playerId: player.id, houseId, price });
  milestone(ctx, player, 'HOUSE', houseId);
  change(ctx, player, { cash: -price, rest: house.rest, knowledge: house.knowledge }, 'house');
  success(ctx, player);
}

export function decideHouse(
  ctx: Context,
  player: Player,
  data: DecisionData,
  optionId: string,
): void {
  if (optionId === 'done') return;
  const [verb, houseId = '', kind] = optionId.split(':');
  if (verb === 'buy') {
    acquireHouse(ctx, player, houseId, buyPrice(ctx, player, houseId), null);
    askHouse(ctx, player, { ...data, bought: houseId });
  } else if (verb === 'renovate') {
    renovate(ctx, player, houseId, kind as Renovation);
    askHouse(ctx, player, data);
  } else if (verb === 'sell') {
    ctx.state.interactions.push({
      kind: 'HOUSE_SALE',
      ownerId: player.id,
      houseId,
      price: 0,
      bidders: [],
    });
    askHouse(ctx, player, { ...data, selling: houseId });
  }
}

function renovate(ctx: Context, player: Player, houseId: string, kind: Renovation): void {
  const house = player.houses.find((candidate) => candidate.houseId === houseId);
  if (!house) return;
  const price = renovationPrice(ctx, player, houseId, kind);
  house.renovation = kind;
  ctx.events.push({ type: 'HOUSE_RENOVATED', playerId: player.id, houseId, renovation: kind });
  change(ctx, player, { cash: -price, ...renovationEffect(kind) }, 'renovation');
}
