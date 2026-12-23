import { nodeId } from './board.ts';
import { offerCareers, offerFirms } from './careers.ts';
import {
  COURSE_FIELDS,
  START_BONUS,
  START_CASH,
  START_TOKENS,
  UNIVERSITY_FIELDS,
} from './constants.ts';
import { addStyle, ask, type Context, change } from './context.ts';
import { dealGoals } from './goals.ts';
import { createRng, shuffle } from './rng.ts';
import type {
  Avatar,
  Content,
  Decision,
  DecisionData,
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
    schemaVersion: 6,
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

const PLAIN_AVATAR: Avatar = { look: 'crop', skin: 'light', hair: 'brown' };

function createPlayer(seat: SeatInput, index: number, dreams: DreamId[]): Player {
  return {
    id: `p${index}`,
    seat: index,
    name: seat.name,
    color: seat.color,
    vehicle: seat.vehicle,
    avatar: seat.avatar ?? PLAIN_AVATAR,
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
    doctorates: [],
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
  const { careers, tuition } = ctx.content;
  const cheapest = (fields: readonly FieldId[]) =>
    Math.min(...fields.map((field) => tuition[field]));
  const firms = careers.flatMap(({ field, firm }) =>
    field === 'DIRECT' && firm ? [firm.price] : [],
  );
  ask(
    ctx,
    player,
    'START_PATH',
    [
      { id: 'JOB', preview: START_BONUS.JOB },
      { id: 'COURSE', params: { from: cheapest(COURSE_FIELDS) } },
      { id: 'UNI', params: { from: cheapest(UNIVERSITY_FIELDS) } },
      { id: 'FIRM', params: { from: Math.min(...firms) }, preview: START_BONUS.FIRM },
    ],
    'JOB',
  );
}

export function decideStartPath(ctx: Context, player: Player, optionId: string): void {
  if (optionId === 'UNI' || optionId === 'COURSE') {
    const fields: readonly FieldId[] = optionId === 'UNI' ? UNIVERSITY_FIELDS : COURSE_FIELDS;
    const options = fields.map((field) => ({
      id: field,
      params: { field },
      preview: { cash: -ctx.content.tuition[field] },
    }));
    const fallback = optionId === 'UNI' ? 'TECH' : 'CRAFT';
    return ask(ctx, player, 'FIELD', options, fallback, { reason: 'START_FIELD' });
  }
  player.nextNode = nodeId('JOB', 0);
  if (optionId === 'FIRM') {
    change(ctx, player, START_BONUS.FIRM, 'startJob');
    return offerFirms(ctx, player, false);
  }
  change(ctx, player, START_BONUS.JOB, 'startJob');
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
  const isCourse = COURSE_FIELDS.some((course) => course === field);
  player.nextNode = nodeId(isCourse ? 'COURSE' : 'UNI', 0);
  change(ctx, player, { cash: -ctx.content.tuition[field] }, 'tuition');
}

/** Po volbě cest dostanou zájemci o práci nabídky v pořadí míst. */
export function askFirstCareers(ctx: Context): void {
  for (const player of ctx.state.players) {
    if (player.studying !== null || player.career !== null) continue;
    offerCareers(ctx, player, 'START', { fields: ['DIRECT'], level: 1 });
  }
}

export function onCareerChanged(
  ctx: Context,
  player: Player,
  reason: DecisionData['reason'],
): void {
  if (reason === 'CHANGE' || reason === 'FIRM') addStyle(ctx, player, 'ADVENTURE');
}
