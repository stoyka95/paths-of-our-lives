import { nodeId } from './board.ts';
import { offerCareers } from './careers.ts';
import { START_CASH, START_TOKENS, UNIVERSITY_FIELDS } from './constants.ts';
import { addStyle, ask, type Context, change } from './context.ts';
import { dealGoals } from './goals.ts';
import { createRng, shuffle } from './rng.ts';
import type {
  CareerOfferReason,
  Content,
  Decision,
  DreamId,
  FieldId,
  GameOptions,
  GameState,
  Player,
  SeatInput,
} from './types.ts';

const PARTY_FROM = 5;

export function createState(
  content: Content,
  options: GameOptions,
  seats: readonly SeatInput[],
  seed: string,
): GameState {
  if (seats.length < 2 || seats.length > 8) throw new Error('Hra je pro 2 až 8 hráčů.');
  const rng = createRng(seed, seats.length);
  const cards = [...content.cards, ...(options.houseRules.teasing ? content.teaseCards : [])];
  const dreams = dealDreams(rng, content, seats.length);

  return {
    schemaVersion: 3,
    config: { ...options, mode: seats.length >= PARTY_FROM ? 'PARTY' : 'INTIMATE' },
    phase: 'SETUP',
    setupCareers: false,
    round: 0,
    players: seats.map((seat, i) => createPlayer(seat, i, dreams[i] as DreamId[])),
    batch: [],
    batchQueue: [],
    spins: {},
    pending: [],
    decisionSeq: {},
    gifts: [],
    interactions: [],
    currentInteraction: null,
    meetingsQueued: false,
    arrivedIds: [],
    trend: null,
    nextTrendRound: options.houseRules.chaos
      ? 3
      : 6 + Math.floor(shuffle(rng, 'world', [0, 1, 2])[0] ?? 0),
    lastTrend: null,
    actionDeck: {
      draw: shuffle(
        rng,
        'world',
        cards.map((card) => card.id),
      ),
      discard: [],
    },
    finalStretch: null,
    milestones: [],
    goals: dealGoals(rng, content),
    result: null,
    rng,
  };
}

/** Bez opakování, dokud balíček stačí; stejný sen pak smí mít nejvýš 2 hráči. */
function dealDreams(rng: GameState['rng'], content: Content, players: number): DreamId[][] {
  const ids = content.dreams.map((dream) => dream.id);
  let deck = shuffle(rng, 'world', ids);
  return Array.from({ length: players }, () => {
    if (deck.length < 2) deck = shuffle(rng, 'world', ids);
    return deck.splice(0, 2);
  });
}

function createPlayer(seat: SeatInput, index: number, dreams: DreamId[]): Player {
  return {
    id: `p${index}`,
    seat: index,
    name: seat.name,
    color: seat.color,
    vehicle: seat.vehicle,
    control: seat.control,
    botLevel: seat.botLevel ?? 'NORMAL',
    cash: START_CASH,
    love: 0,
    rest: 0,
    knowledge: 0,
    tokens: START_TOKENS,
    loans: [],
    everLoan: false,
    position: 'START',
    nextNode: null,
    studying: null,
    degrees: [],
    career: null,
    careersHeld: [],
    workMode: 'FULL',
    paydays: 0,
    flexPaydays: 0,
    partner: false,
    children: 0,
    pets: [],
    houses: [],
    hobbyId: null,
    hasBusiness: false,
    number: null,
    projectsDone: 0,
    stylePoints: { SAVER: 0, WORK: 0, ADVENTURE: 0, SOCIAL: 0 },
    perk: null,
    dream: { offered: dreams, chosen: null },
    lastMeetingRound: null,
    retirement: null,
  };
}

export function askSetup(ctx: Context): void {
  for (const player of ctx.state.players) {
    const options = player.dream.offered.map((id) => ({ id, params: { dreamId: id } }));
    ask(ctx, player, 'DREAM', options, player.dream.offered[0] as string);
  }
}

export function decideDream(ctx: Context, player: Player, optionId: string): void {
  player.dream.chosen = optionId as DreamId;
  const { tuition } = ctx.content;
  const cheapest = Math.min(...UNIVERSITY_FIELDS.map((field) => tuition[field]));
  ask(
    ctx,
    player,
    'START_PATH',
    [
      { id: 'JOB', preview: { tokens: 1, love: 2, rest: 2 } },
      { id: 'COURSE', preview: { cash: -tuition.COURSE } },
      { id: 'UNI', params: { from: cheapest } },
    ],
    'JOB',
  );
}

export function decideStartPath(ctx: Context, player: Player, optionId: string): void {
  if (optionId === 'UNI') {
    const options = UNIVERSITY_FIELDS.map((field) => ({
      id: field,
      params: { field },
      preview: { cash: -ctx.content.tuition[field] },
    }));
    return ask(ctx, player, 'FIELD', options, 'TECH', { reason: 'START_FIELD' });
  }
  if (optionId === 'COURSE') return startStudy(ctx, player, 'COURSE');
  player.nextNode = nodeId('JOB', 0);
  change(ctx, player, { tokens: 1, love: 2, rest: 2 }, 'startJob');
}

export function decideField(
  ctx: Context,
  player: Player,
  decision: Decision,
  optionId: string,
): void {
  const field = optionId as FieldId;
  if (decision.data.reason === 'START_FIELD') startStudy(ctx, player, field);
  else player.studying = field;
}

function startStudy(ctx: Context, player: Player, field: FieldId): void {
  player.studying = field;
  player.nextNode = nodeId(field === 'COURSE' ? 'COURSE' : 'UNI', 0);
  change(ctx, player, { cash: -ctx.content.tuition[field] }, 'tuition');
}

/** Po volbě cest dostanou zájemci o práci nabídky v pořadí míst. */
export function askFirstCareers(ctx: Context): void {
  for (const player of ctx.state.players) {
    if (player.studying === null) offerCareers(ctx, player, ['DIRECT'], 1, 'START', false);
  }
}

export function onCareerChanged(ctx: Context, player: Player, reason: CareerOfferReason): void {
  if (reason === 'CHANGE') addStyle(ctx, player, 'ADVENTURE');
}
