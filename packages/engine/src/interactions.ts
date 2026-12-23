import {
  LOTTERY_BASE,
  LOTTERY_BET,
  LOTTERY_GROWTH,
  PROJECT_DECLINED,
  TEASE_DAMAGE,
} from './constants.ts';
import {
  addStyle,
  ask,
  type Context,
  cardDef,
  change,
  evaluationOrder,
  milestone,
  nodeAt,
  others,
  playerById,
  seatStream,
  spin,
  success,
} from './context.ts';
import { askThrow, turnDuel } from './duel.ts';
import { acquireHouse, bankPrice, marketPrice, netWorth } from './houses.ts';
import { pct } from './money.ts';
import { nextInt } from './rng.ts';
import type {
  Decision,
  DecisionOption,
  Effect,
  Interaction,
  LotteryTable,
  Player,
} from './types.ts';

type Of<K extends Interaction['kind']> = Extract<Interaction, { kind: K }>;

/** Spustí událost; nevznikne-li žádné rozhodnutí, automat ji hned uzavře. */
export function startInteraction(ctx: Context, interaction: Interaction): void {
  switch (interaction.kind) {
    case 'TEASE':
      return;
    case 'PROJECT':
      return askProjectReply(ctx, interaction);
    case 'HOUSE_SALE':
      return offerHouse(ctx, interaction);
    case 'LOTTERY':
      for (const player of ctx.state.players) askLottery(ctx, player, []);
      return;
    case 'DUEL':
      return askThrow(ctx, interaction, interaction.ownerId);
    case 'MEETING':
      return;
  }
}

export function finishInteraction(ctx: Context, interaction: Interaction): Interaction | null {
  switch (interaction.kind) {
    case 'TEASE':
      tease(ctx, interaction);
      return null;
    case 'PROJECT':
      finishProject(ctx, interaction);
      return null;
    case 'HOUSE_SALE':
      sellHouse(ctx, interaction);
      return null;
    case 'LOTTERY':
      return turnLottery(ctx, interaction);
    case 'DUEL':
      return turnDuel(ctx, interaction);
    case 'MEETING':
      return meet(ctx, interaction);
  }
}

// ---- Projekt ----

function askProjectReply(ctx: Context, project: Of<'PROJECT'>): void {
  const card = cardDef(ctx.content, project.cardId);
  if (card.kind !== 'PROJECT') return;
  const guest = playerById(ctx.state, project.guestId);
  if (guest.cash < card.cost || playerById(ctx.state, project.ownerId).cash < card.cost) return;
  ask(
    ctx,
    guest,
    'PROJECT_REPLY',
    [
      {
        id: 'yes',
        preview: { ...card.reward, cash: (card.reward.cash ?? 0) - card.cost },
      },
      { id: 'no' },
    ],
    'no',
    { cardId: card.id, fromId: project.ownerId, price: card.cost },
  );
}

function finishProject(ctx: Context, project: Of<'PROJECT'>): void {
  const owner = playerById(ctx.state, project.ownerId);
  const guest = playerById(ctx.state, project.guestId);
  const card = cardDef(ctx.content, project.cardId);
  const parties = { ownerId: owner.id, guestId: guest.id, cardId: project.cardId };
  if (!project.accepted || card.kind !== 'PROJECT') {
    ctx.events.push({ type: 'PROJECT_DECLINED', ...parties });
    change(ctx, owner, { cash: PROJECT_DECLINED }, 'projectDeclined');
    return;
  }
  ctx.events.push({ type: 'PROJECT_DONE', ...parties });
  addStyle(ctx, owner, 'SOCIAL');
  for (const player of [owner, guest]) {
    const reward = player.perk === 'SOCIAL' ? boosted(card.reward) : card.reward;
    player.projectsDone += 1;
    milestone(ctx, player, 'PROJECT', card.id);
    change(ctx, player, { ...reward, cash: (reward.cash ?? 0) - card.cost }, 'project');
    success(ctx, player);
  }
}

function boosted(reward: Effect): Effect {
  return Object.fromEntries(
    Object.entries(reward).map(([key, value]) => [key, pct(value as number, 150)]),
  );
}

// ---- Prodej domu ----

function offerHouse(ctx: Context, sale: Of<'HOUSE_SALE'>): void {
  const seller = playerById(ctx.state, sale.ownerId);
  const house = seller.houses.find((candidate) => candidate.houseId === sale.houseId);
  if (!house) return;
  sale.price = marketPrice(ctx.content, ctx.state, house);
  for (const player of others(ctx, seller)) {
    if (!canBid(player, sale)) continue;
    ask(
      ctx,
      player,
      'HOUSE_BID',
      [{ id: 'yes', params: { price: sale.price }, preview: { cash: -sale.price } }, { id: 'no' }],
      'no',
      { houseId: sale.houseId, price: sale.price, fromId: seller.id },
    );
  }
}

function canBid(player: Player, sale: Of<'HOUSE_SALE'>): boolean {
  const ownsSame = player.houses.some((house) => house.houseId === sale.houseId);
  return player.cash >= sale.price && !ownsSame;
}

function sellHouse(ctx: Context, sale: Of<'HOUSE_SALE'>): void {
  const seller = playerById(ctx.state, sale.ownerId);
  const house = seller.houses.find((candidate) => candidate.houseId === sale.houseId);
  if (!house) return;
  const buyer = evaluationOrder(ctx.state)
    .filter((player) => sale.bidders.includes(player.id) && canBid(player, sale))
    .map((player) => ({ player, worth: netWorth(ctx.content, ctx.state, player) }))
    .reduce<{ player: Player; worth: number } | null>(
      (best, bid) => (best === null || bid.worth < best.worth ? bid : best),
      null,
    )?.player;

  const price = buyer ? sale.price : bankPrice(ctx.content, seller, sale.price);
  seller.houses = seller.houses.filter((candidate) => candidate !== house);
  ctx.events.push({
    type: 'HOUSE_SOLD',
    playerId: seller.id,
    houseId: house.houseId,
    price,
    buyerId: buyer?.id ?? null,
  });
  milestone(ctx, seller, 'HOUSE_SOLD', house.houseId);
  change(ctx, seller, { cash: price }, 'houseSale');
  if (buyer) acquireHouse(ctx, buyer, house.houseId, price, house.renovation);
}

// ---- Loterie ----

function askLottery(ctx: Context, player: Player, picks: number[]): void {
  const free = Array.from({ length: 10 }, (_, i) => i + 1).filter((n) => !picks.includes(n));
  const canBet = picks.length > 0 || player.cash >= LOTTERY_BET;
  const options: DecisionOption[] = free.map((n) => ({
    id: String(n),
    ...(canBet ? {} : { locked: true as const }),
  }));
  if (picks.length === 0) options.push({ id: 'skip' });
  const lucky = free[nextInt(ctx.state.rng, seatStream(player), free.length)] as number;
  ask(ctx, player, 'LOTTERY', options, canBet ? String(lucky) : 'skip', {
    price: LOTTERY_BET,
    picks,
  });
}

export function decideLottery(
  ctx: Context,
  player: Player,
  decision: Decision,
  optionId: string,
): void {
  const lottery = ctx.state.currentInteraction;
  if (lottery?.kind !== 'LOTTERY' || optionId === 'skip') return;
  const picks = [...(decision.data.picks ?? []), Number(optionId)];
  lottery.picks[player.id] = picks;
  if (picks.length === 1) {
    change(ctx, player, { cash: -LOTTERY_BET }, 'lottery');
    if (lottery.landedIds.includes(player.id)) askLottery(ctx, player, picks);
  }
}

function tableOf(ctx: Context, { picks, drawn }: Of<'LOTTERY'>): LotteryTable {
  const base = LOTTERY_BASE[ctx.state.config.mode] + LOTTERY_BET * Object.keys(picks).length;
  return { bets: { ...picks }, drawn: [...drawn], bank: base + LOTTERY_GROWTH * drawn.length };
}

/** Točí ten, kdo na políčku zastavil. Číslo bez sázky zhasne, takže vždy někdo vyhraje. */
export function spinLottery(ctx: Context, player: Player): void {
  const lottery = ctx.state.currentInteraction;
  if (lottery?.kind !== 'LOTTERY') return;
  const left = Array.from({ length: 10 }, (_, i) => i + 1).filter(
    (n) => !lottery.drawn.includes(n),
  );
  const value = left[nextInt(ctx.state.rng, 'world', left.length)] as number;
  ctx.events.push({
    type: 'SPUN',
    playerId: player.id,
    value,
    purpose: 'LOTTERY',
    lottery: tableOf(ctx, lottery),
  });
  if (!payLottery(ctx, lottery, value)) lottery.drawn.push(value);
}

/** Vrátí loterii zpět, dokud se má točit dál. */
function turnLottery(ctx: Context, lottery: Of<'LOTTERY'>): Interaction | null {
  if (Object.keys(lottery.picks).length === 0) return null;
  const owner = playerById(ctx.state, lottery.ownerId);
  ask(ctx, owner, 'LOTTERY_SPIN', [{ id: 'spin' }], 'spin', { lottery: tableOf(ctx, lottery) });
  return lottery;
}

function payLottery(ctx: Context, lottery: Of<'LOTTERY'>, value: number): boolean {
  const winners = evaluationOrder(ctx.state).filter((player) =>
    lottery.picks[player.id]?.includes(value),
  );
  if (winners.length === 0) return false;
  const amount = Math.floor(tableOf(ctx, lottery).bank / winners.length);
  ctx.events.push({
    type: 'LOTTERY_DRAWN',
    numbers: [value],
    picks: { ...lottery.picks },
    winners: winners.map(({ id }) => ({ playerId: id, amount })),
  });
  for (const player of winners) {
    milestone(ctx, player, 'LOTTERY', String(amount));
    change(ctx, player, { cash: amount, rest: 1 }, 'lottery');
  }
  // Bez sázek už není o co hrát a smyčka loterii uzavře.
  lottery.picks = {};
  return true;
}

// ---- Škádlivé karty ----

function tease(ctx: Context, prank: Of<'TEASE'>): void {
  const card = cardDef(ctx.content, prank.cardId);
  if (card.kind !== 'TEASE') return;
  const owner = playerById(ctx.state, prank.ownerId);
  const target = playerById(ctx.state, prank.targetId);
  ctx.events.push({
    type: 'TEASED',
    ownerId: owner.id,
    targetId: target.id,
    cardId: prank.cardId,
  });
  if (card.effect === 'BILL') {
    const own = spin(ctx, owner, 'BILL');
    const other = spin(ctx, target, 'BILL');
    if (own === other) return;
    const [payer, receiver] = own < other ? [owner, target] : [target, owner];
    change(ctx, payer, { cash: -TEASE_DAMAGE }, 'tease');
    change(ctx, receiver, { cash: TEASE_DAMAGE }, 'tease');
    return;
  }
  change(ctx, target, card.effect === 'COFFEE' ? { cash: -TEASE_DAMAGE } : { tokens: -1 }, 'tease');
  change(ctx, owner, { rest: 1 }, 'tease');
}

// ---- Setkání ----

export function queueMeetings(ctx: Context): void {
  const { state } = ctx;
  const byNode = new Map<string, Player[]>();
  for (const player of evaluationOrder(state)) {
    const { type } = nodeAt(ctx, player);
    if (player.retirement || type === 'STOP' || type === 'START') continue;
    byNode.set(player.position, [...(byNode.get(player.position) ?? []), player]);
  }
  for (const [nodeId, group] of byNode) {
    const free = group.filter((player) => player.lastMeetingRound !== state.round);
    if (free.length < 2 || !group.some((player) => state.arrivedIds.includes(player.id))) continue;
    for (const player of free) player.lastMeetingRound = state.round;
    state.interactions.push({
      kind: 'MEETING',
      ownerId: (free[0] as Player).id,
      nodeId,
      playerIds: free.map((player) => player.id),
      agreed: [],
    });
  }
}

const REFERRAL_CASH = 10;

/** Vrátí setkání zpět, čeká-li se ještě na souhlas s výměnou koníčků. */
function meet(ctx: Context, meeting: Of<'MEETING'>): Interaction | null {
  const players = meeting.playerIds.map((id) => playerById(ctx.state, id));
  const [first, second] = players as [Player, Player];
  if (meeting.agreed.length > 0) {
    const bothAgreed = players.every((player) => meeting.agreed.includes(player.id));
    if (bothAgreed) {
      [first.hobbyId, second.hobbyId] = [second.hobbyId, first.hobbyId];
      for (const player of players) {
        if (player.hobbyId) {
          ctx.events.push({ type: 'HOBBY_SET', playerId: player.id, hobbyId: player.hobbyId });
        }
      }
    }
    return null;
  }

  const value = nextInt(ctx.state.rng, 'world', 10) + 1;
  const canSwap =
    players.length === 2 &&
    first.hobbyId !== null &&
    second.hobbyId !== null &&
    first.hobbyId !== second.hobbyId;
  const outcome = value <= 5 ? 'COFFEE' : value === 10 && canSwap ? 'INSPIRATION' : 'REFERRAL';
  ctx.events.push({ type: 'MET', playerIds: meeting.playerIds, nodeId: meeting.nodeId, outcome });
  if (outcome !== 'INSPIRATION') {
    const effect = outcome === 'COFFEE' ? { love: 1 } : { cash: REFERRAL_CASH };
    for (const player of players) change(ctx, player, effect, 'meeting');
    return null;
  }
  askSwap(ctx, first, second);
  askSwap(ctx, second, first);
  // Neprázdný seznam odlišuje druhé uzavření setkání od prvního.
  meeting.agreed.push('');
  return meeting;
}

function askSwap(ctx: Context, player: Player, other: Player): void {
  const params = { mine: player.hobbyId ?? '', theirs: other.hobbyId ?? '' };
  ask(ctx, player, 'HOBBY_SWAP', [{ id: 'yes', params }, { id: 'no' }], 'no', {
    fromId: other.id,
  });
}
