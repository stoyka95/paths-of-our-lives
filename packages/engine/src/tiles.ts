import { nodeId } from './board.ts';
import {
  availableCareers,
  careerOf,
  interview,
  lateStudies,
  offerCareers,
  offerFirms,
  promotionOdds,
  salaryOf,
} from './careers.ts';
import {
  BABY_GIFT,
  BABYSITTING,
  CELEBRATION,
  CHILD_LOVE,
  COURSE_FIELDS,
  COURSE_PRICE,
  FIRM_CASH,
  KEEP_HOBBY,
  KEEP_WORKING,
  LATE_TUITION,
  LEARNING_KNOWLEDGE,
  MAX_PASSENGERS,
  PROJECT_DECLINED,
  SHELTER_OFFER,
  VOLUNTEERING,
  WEDDING_GIFT,
  WEDDING_LOVE,
  WEDDING_PRICE,
} from './constants.ts';
import {
  addStyle,
  ask,
  type Context,
  cardDef,
  change,
  milestone,
  nodeAt,
  others,
  seatStream,
  spin,
  success,
} from './context.ts';
import { duelTile } from './duel.ts';
import { startHouseTile } from './houses.ts';
import { pct } from './money.ts';
import { arrive } from './retirement.ts';
import { nextInt, sample, shuffle } from './rng.ts';
import type { CardOption, Decision, DecisionOption, Effect, GameState, Player } from './types.ts';

export function enterTile(ctx: Context, player: Player): void {
  const node = nodeAt(ctx, player);
  switch (node.type) {
    case 'START':
      return;
    case 'PAYDAY':
      return interview(ctx, player);
    case 'ACTION':
      change(ctx, player, { knowledge: node.bonusKnowledge }, 'tile');
      return drawAction(ctx, player);
    case 'HOUSE':
      return startHouseTile(ctx, player);
    case 'CAREER':
      return careerTile(ctx, player);
    case 'CLINIC':
      return clinicTile(ctx, player);
    case 'SHELTER':
      return shelterTile(ctx, player);
    case 'EXPENSE':
      return expenseTile(ctx, player);
    case 'DUEL':
      return duelTile(ctx, player);
    case 'LOTTERY':
      return lotteryTile(ctx, player);
    case 'STOP':
      return stopTile(ctx, player);
  }
}

// ---- Akce ----

function drawAction(ctx: Context, player: Player): void {
  const deck = ctx.state.actionDeck;
  if (deck.draw.length === 0) {
    deck.draw = shuffle(ctx.state.rng, 'world', deck.discard);
    deck.discard = [];
  }
  const cardId = deck.draw.shift();
  if (!cardId) return;
  deck.discard.push(cardId);
  ctx.events.push({ type: 'CARD_DRAWN', playerId: player.id, cardId });

  const card = cardDef(ctx.content, cardId);
  if (card.kind === 'CHOICE') return askChoice(ctx, player, cardId, card.options);
  if (card.kind === 'HOBBY') return askHobby(ctx, player, cardId);
  if (card.kind === 'TEASE') {
    const targets = others(ctx, player);
    const options = targets.map((target) => ({ id: target.id, params: { playerId: target.id } }));
    return ask(ctx, player, 'TEASE_TARGET', options, (targets[0] as Player).id, { cardId });
  }
  const guests = others(ctx, player).map(
    (guest): DecisionOption => ({
      id: guest.id,
      params: { playerId: guest.id },
      ...(guest.cash >= card.cost && player.cash >= card.cost ? {} : { locked: true as const }),
    }),
  );
  ask(
    ctx,
    player,
    'PROJECT_INVITE',
    [...guests, { id: 'alone', preview: { cash: PROJECT_DECLINED } }],
    'alone',
    { cardId, price: card.cost },
  );
}

/** Cena volby po trendech: Rok pohody zlevní volný čas, Inflační vlna zdraží vše. */
export function optionEffect(state: GameState, option: CardOption): Effect {
  let cash = option.effect.cash ?? 0;
  if (cash < 0) {
    let price = -cash;
    if (state.trend?.id === 'WELLNESS_YEAR' && option.leisure) price = pct(price, 50);
    if (state.trend?.id === 'INFLATION') price = pct(price, 125);
    cash = -price;
  }
  return cash === 0 ? option.effect : { ...option.effect, cash };
}

function askChoice(
  ctx: Context,
  player: Player,
  cardId: string,
  cardOptions: readonly [CardOption, CardOption],
): void {
  const effects = cardOptions.map((option) => optionEffect(ctx.state, option));
  const prices = effects.map((effect) => Math.max(0, -(effect.cash ?? 0)));
  const cheapest = Math.min(...prices);
  const options = effects.map((preview, i): DecisionOption => {
    const price = prices[i] as number;
    const canPay = price <= player.cash || price === cheapest;
    return { id: i === 0 ? 'a' : 'b', preview, ...(canPay ? {} : { locked: true as const }) };
  });
  const onlyFirstIsFree = prices[0] === 0 && prices[1] !== 0;
  ask(ctx, player, 'CARD_CHOICE', options, onlyFirstIsFree ? 'a' : 'b', { cardId });
}

function askHobby(ctx: Context, player: Player, cardId: string): void {
  const pool = ctx.content.hobbies.map((hobby) => hobby.id).filter((id) => id !== player.hobbyId);
  const offers = sample(ctx.state.rng, seatStream(player), pool, 2);
  const options: DecisionOption[] = offers.map((hobbyId) => ({ id: hobbyId, params: { hobbyId } }));
  if (player.hobbyId) options.push({ id: 'keep', preview: { cash: KEEP_HOBBY } });
  const fallback = player.hobbyId ? 'keep' : (offers[0] as string);
  ask(ctx, player, 'HOBBY_OFFER', options, fallback, { cardId });
}

// ---- Kariéra ----

function careerTile(ctx: Context, player: Player): void {
  if (!player.career) {
    change(ctx, player, { knowledge: 3 }, 'career');
    return;
  }
  change(ctx, player, { knowledge: 1 }, 'career');
  const options: DecisionOption[] = [];
  const odds = promotionOdds(ctx.content, player);
  if (odds) options.push({ id: 'promote', params: { ...odds } });
  if (availableCareers(ctx, player).length > 0) options.push({ id: 'change' });
  if (!careerOf(ctx.content, player)?.firm) options.push(firmOption(player));
  options.push({
    id: 'course',
    preview: { cash: -COURSE_PRICE, knowledge: 3 },
    ...(player.cash >= COURSE_PRICE ? {} : { locked: true as const }),
  });
  if (!odds) options.push({ id: 'rest', preview: { knowledge: 1 } });
  const topDefault = player.cash >= COURSE_PRICE ? 'course' : 'rest';
  ask(ctx, player, 'CAREER_TILE', options, odds ? 'promote' : topDefault);
}

/** Začít podnikat jde na políčku Kariéra i na zastávce Vzdělávání. */
function firmOption(player: Player): DecisionOption {
  const canStart = player.cash >= FIRM_CASH;
  return {
    id: 'firm',
    params: { from: FIRM_CASH },
    ...(canStart ? {} : { locked: true as const }),
  };
}

export function decideCareerTile(ctx: Context, player: Player, optionId: string): void {
  switch (optionId) {
    case 'promote':
      addStyle(ctx, player, 'WORK');
      return interview(ctx, player);
    case 'change':
      return offerCareers(ctx, player, 'CHANGE');
    case 'firm':
      return offerFirms(ctx, player, true);
    case 'course':
      return change(ctx, player, { cash: -COURSE_PRICE, knowledge: 3 }, 'course');
    default:
      return change(ctx, player, { knowledge: 1 }, 'career');
  }
}

// ---- Porodnice a útulek ----

export const passengers = ({ children, pets }: Pick<Player, 'children' | 'pets'>): number =>
  children + pets.length;

/** V plném autě už nikdo místo nemá, hráč si cestu aspoň užije. */
function isFull(ctx: Context, player: Player): boolean {
  if (passengers(player) < MAX_PASSENGERS) return false;
  change(ctx, player, { love: 2 }, 'fullCar');
  return true;
}

function clinicTile(ctx: Context, player: Player): void {
  if (isFull(ctx, player)) return;
  const options = [
    { id: 'child', preview: { love: CHILD_LOVE } },
    { id: 'help', preview: BABYSITTING },
  ];
  ask(ctx, player, 'CLINIC', options, 'help');
}

export function decideClinic(ctx: Context, player: Player, optionId: string): void {
  if (optionId === 'help') return change(ctx, player, BABYSITTING, 'babysitting');
  addStyle(ctx, player, 'SOCIAL');
  const hasRoomForTwo = passengers(player) + 2 <= MAX_PASSENGERS;
  const count = spin(ctx, player, 'CHILD') === 10 && hasRoomForTwo ? 2 : 1;
  for (let i = 0; i < count; i++) {
    player.children += 1;
    ctx.events.push({ type: 'PASSENGER_ADDED', playerId: player.id, passenger: 'CHILD' });
  }
  milestone(ctx, player, count === 2 ? 'TWINS' : 'CHILD', null);
  change(ctx, player, { love: CHILD_LOVE * count }, 'family');
  ctx.state.gifts.push({
    toId: player.id,
    amount: BABY_GIFT[ctx.state.config.mode],
    from: 'RIVALS',
  });
  success(ctx, player);
}

function shelterTile(ctx: Context, player: Player): void {
  if (isFull(ctx, player)) return;
  const pets = sample(ctx.state.rng, seatStream(player), ctx.content.pets, SHELTER_OFFER);
  const options = [
    ...pets.map(({ id, effect }) => ({ id, preview: effect })),
    { id: 'help', preview: VOLUNTEERING },
  ];
  ask(ctx, player, 'SHELTER', options, 'help');
}

export function decideShelter(ctx: Context, player: Player, optionId: string): void {
  const pet = ctx.content.pets.find(({ id }) => id === optionId);
  if (!pet) return change(ctx, player, VOLUNTEERING, 'volunteering');
  addStyle(ctx, player, 'SOCIAL');
  player.pets.push(pet.id);
  ctx.events.push({ type: 'PASSENGER_ADDED', playerId: player.id, passenger: pet.id });
  milestone(ctx, player, 'PET', pet.id);
  change(ctx, player, pet.effect, 'family');
  success(ctx, player);
}

// ---- Výdaje a loterie ----

function expenseTile(ctx: Context, player: Player): void {
  if (ctx.state.trend?.id === 'TAX_HOLIDAY') {
    ctx.events.push({ type: 'EXPENSE_WAIVED', playerId: player.id });
    return;
  }
  const { expenses } = ctx.content;
  const card = expenses[nextInt(ctx.state.rng, seatStream(player), expenses.length)];
  if (!card) return;
  let amount =
    card.fixed +
    pct(salaryOf(ctx.content, player), card.salaryPercent) +
    card.perChild * player.children;
  if (player.perk === 'SAVER') amount = pct(amount, 75);
  if (careerOf(ctx.content, player)?.bonus === 'EXPENSE_HALF') amount = pct(amount, 50);
  ctx.events.push({ type: 'EXPENSE_DRAWN', playerId: player.id, expenseId: card.id, amount });
  change(ctx, player, { cash: -amount }, 'expense');
}

function lotteryTile(ctx: Context, player: Player): void {
  const existing = ctx.state.interactions.find((interaction) => interaction.kind === 'LOTTERY');
  if (existing?.kind === 'LOTTERY') {
    existing.landedIds.push(player.id);
    return;
  }
  ctx.state.interactions.push({
    kind: 'LOTTERY',
    ownerId: player.id,
    landedIds: [player.id],
    picks: {},
    drawn: [],
  });
}

// ---- Zastávky ----

function stopTile(ctx: Context, player: Player): void {
  const node = nodeAt(ctx, player);
  switch (node.stop) {
    case 'GRADUATION':
      return graduate(ctx, player);
    case 'WEDDING':
      return ask(
        ctx,
        player,
        'WEDDING',
        [
          {
            id: 'yes',
            params: { gift: WEDDING_GIFT[ctx.state.config.mode] * (ctx.state.players.length - 1) },
            preview: { cash: -WEDDING_PRICE, love: WEDDING_LOVE },
          },
          { id: 'no', preview: { cash: 40, knowledge: 2, tokens: 1 } },
        ],
        'no',
      );
    case 'ROUTE':
      return ask(ctx, player, 'ROUTE', [{ id: 'FAMILY' }, { id: 'URBAN' }], 'URBAN');
    case 'LEARNING': {
      const options: DecisionOption[] = [
        { id: 'work', preview: { cash: KEEP_WORKING, knowledge: LEARNING_KNOWLEDGE } },
      ];
      if (lateStudies(player).length > 0) {
        options.unshift({ id: 'study', preview: { cash: -LATE_TUITION } });
      }
      const career = careerOf(ctx.content, player);
      if (career && !career.firm) {
        options.push({ ...firmOption(player), preview: { knowledge: LEARNING_KNOWLEDGE } });
      }
      return ask(ctx, player, 'LEARNING', options, 'work');
    }
    case 'SECOND_ROUTE':
      return ask(ctx, player, 'SECOND_ROUTE', [{ id: 'LAKE' }, { id: 'WIND' }], 'WIND');
    case 'CELEBRATION': {
      const { PRICE, POINTS, SAVED } = CELEBRATION;
      const points = POINTS + player.children;
      const options: DecisionOption[] = [
        { id: 'family', preview: { cash: -PRICE, love: points + 1 } },
        { id: 'studies', preview: { cash: -PRICE, knowledge: points } },
        { id: 'save', preview: { cash: SAVED } },
      ];
      return ask(ctx, player, 'CELEBRATION', options, 'save');
    }
    case 'RETIREMENT':
      return arrive(ctx, player);
    default:
      return;
  }
}

function graduate(ctx: Context, player: Player): void {
  const { segment } = nodeAt(ctx, player);
  const field = player.studying ?? (segment === 'COURSE' ? COURSE_FIELDS[0] : 'TECH');
  const isDoctorate = player.degrees.includes(field);
  (isDoctorate ? player.doctorates : player.degrees).push(field);
  player.studying = null;
  ctx.events.push({ type: 'GRADUATED', playerId: player.id, field, isDoctorate });
  milestone(ctx, player, isDoctorate ? 'DOCTORATE' : 'DEGREE', field);
  const knowledge = isDoctorate ? 9 : segment === 'COURSE' ? 4 : segment === 'UNI' ? 5 : 6;
  change(ctx, player, { knowledge }, 'graduation');
  success(ctx, player);
  if (isDoctorate) return;
  if (segment === 'COURSE')
    return offerCareers(ctx, player, 'COURSE', { fields: [field], level: 2 });
  if (segment === 'UNI') return offerCareers(ctx, player, 'DEGREE', { fields: [field], level: 1 });
  offerCareers(ctx, player, 'STUDY', { fields: [field] });
}

export function decideWedding(ctx: Context, player: Player, optionId: string): void {
  if (optionId === 'no') {
    milestone(ctx, player, 'SINGLE', null);
    return change(ctx, player, { cash: 40, knowledge: 2, tokens: 1 }, 'single');
  }
  player.partner = true;
  ctx.events.push({ type: 'PASSENGER_ADDED', playerId: player.id, passenger: 'PARTNER' });
  milestone(ctx, player, 'WEDDING', null);
  change(ctx, player, { cash: -WEDDING_PRICE, love: WEDDING_LOVE }, 'wedding');
  ctx.state.gifts.push({
    toId: player.id,
    amount: WEDDING_GIFT[ctx.state.config.mode],
    from: 'RIVALS',
  });
  success(ctx, player);
}

export function decideRoute(player: Player, optionId: string): void {
  player.nextNode = nodeId(optionId === 'FAMILY' ? 'FAMILY' : 'URBAN', 0);
}

export function decideSecondRoute(player: Player, optionId: string): void {
  player.nextNode = nodeId(optionId === 'LAKE' ? 'LAKE' : 'WIND', 0);
}

export function decideCelebration(
  ctx: Context,
  player: Player,
  decision: Decision,
  optionId: string,
): void {
  const chosen = decision.options.find((option) => option.id === optionId);
  change(ctx, player, chosen?.preview ?? {}, 'celebration');
}

export function decideLearning(ctx: Context, player: Player, optionId: string): void {
  if (optionId !== 'study') {
    player.nextNode = nodeId('WORK', 0);
    if (optionId === 'work') {
      return change(ctx, player, { cash: KEEP_WORKING, knowledge: LEARNING_KNOWLEDGE }, 'work');
    }
    change(ctx, player, { knowledge: LEARNING_KNOWLEDGE }, 'work');
    return offerFirms(ctx, player, false);
  }
  player.nextNode = nodeId('STUDY', 0);
  addStyle(ctx, player, 'ADVENTURE');
  milestone(ctx, player, 'LATE_STUDY', null);
  change(ctx, player, { cash: -LATE_TUITION }, 'tuition');
  const options = lateStudies(player).map(({ field, isDoctorate }) => ({
    id: field,
    params: { field, ...(isDoctorate ? { doctorate: 1 } : {}) },
  }));
  ask(ctx, player, 'FIELD', options, (options[0] as DecisionOption).id, { reason: 'LATE_FIELD' });
}
