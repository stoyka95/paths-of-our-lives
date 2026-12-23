import type { GameEvent } from '@paths/engine';
import type { Beat, Change, NewsItem } from '@paths/protocol';
import type { CueName } from './cues.ts';

const EVENT_CUES: Partial<Record<GameEvent['type'], CueName>> = {
  PROMOTED: 'fanfare',
  GRADUATED: 'graduate',
  PERK_UNLOCKED: 'medal',
  GOAL_REACHED: 'medal',
  LOTTERY_DRAWN: 'jackpot',
  DUEL_WON: 'duel',
  RETIRED: 'retire',
  HOUSE_BOUGHT: 'build',
  HOUSE_RENOVATED: 'renovate',
  HOUSE_SOLD: 'payday',
  HOBBY_SET: 'smile',
  MET: 'meet',
  TEASED: 'tease',
  TREND_STARTED: 'horn',
  FINAL_STRETCH_STARTED: 'final',
};

/** Hraje-li víc zpráv najednou, ozve se jen ta nejdůležitější. */
const IMPORTANCE: readonly CueName[] = [
  'final',
  'horn',
  'jackpot',
  'wedding',
  'love',
  'retire',
  'graduate',
  'fanfare',
  'duel',
  'medal',
  'build',
  'renovate',
  'pet',
  'payday',
  'coin',
  'idea',
  'smile',
  'meet',
  'tease',
  'loss',
  'card',
];

const mostImportant = (cues: readonly (CueName | null)[]): CueName | null =>
  IMPORTANCE.find((cue) => cues.includes(cue)) ?? null;

export function cueOfChange({ effect, reason }: Change): CueName | null {
  const { cash = 0, love = 0, rest = 0, knowledge = 0 } = effect;
  const change = cash || love || rest || knowledge;
  if (change === 0) return null;
  if (change < 0) return 'loss';
  if (cash > 0) return reason === 'payday' ? 'payday' : 'coin';
  return love > 0 || rest > 0 ? 'smile' : 'idea';
}

function cueOfEvent(event: GameEvent): CueName | undefined {
  if (event.type === 'PASSENGER_ADDED') {
    if (event.passenger === 'PARTNER') return 'wedding';
    return event.passenger === 'CHILD' ? 'love' : 'pet';
  }
  if (event.type === 'FIRM_YEAR') {
    if (event.year === 'GREAT') return 'payday';
    if (event.year === 'CRISIS') return 'loss';
  }
  return EVENT_CUES[event.type];
}

function cueOfNews({ event, changes, playerId }: NewsItem): CueName {
  const known = cueOfEvent(event);
  if (known) return known;
  const own = changes.find((change) => change.playerId === playerId) ?? changes[0];
  return (own && cueOfChange(own)) ?? 'card';
}

/** Který zvuk patří ke scéně; tichá scéna vrátí `null`. */
export function cueOf(beat: Beat): CueName | null {
  switch (beat.kind) {
    case 'round':
      return 'round';
    case 'spin':
      return beat.spins.some((roll) => roll.dice) ? 'dice' : 'wheel';
    case 'drive':
      return 'engine';
    case 'quiet':
      return mostImportant(beat.changes.map(cueOfChange));
    case 'news':
      return mostImportant(beat.items.map(cueOfNews));
    case 'finish':
      return 'finish';
    default:
      return null;
  }
}
