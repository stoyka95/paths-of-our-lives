import type { GameEvent } from '@paths/engine';
import type { Beat, Change, NewsItem } from '@paths/protocol';
import type { CueName } from './cues.ts';

const EVENT_CUES: Partial<Record<GameEvent['type'], CueName>> = {
  PROMOTED: 'fanfare',
  GRADUATED: 'fanfare',
  PERK_UNLOCKED: 'fanfare',
  LOTTERY_DRAWN: 'fanfare',
  DUEL_WON: 'fanfare',
  RETIRED: 'fanfare',
  PASSENGER_ADDED: 'love',
  HOUSE_BOUGHT: 'build',
  HOUSE_RENOVATED: 'build',
  TREND_STARTED: 'horn',
  FINAL_STRETCH_STARTED: 'horn',
};

/** Hraje-li víc zpráv najednou, ozve se jen ta nejdůležitější. */
const IMPORTANCE: readonly CueName[] = ['horn', 'fanfare', 'love', 'build', 'coin', 'loss', 'card'];

export function cueOfChange({ effect }: Change): CueName | null {
  const change = effect.cash || effect.love || effect.rest || effect.knowledge || 0;
  if (change === 0) return null;
  return change > 0 ? 'coin' : 'loss';
}

function cueOfNews({ event, changes, playerId }: NewsItem): CueName {
  const known = EVENT_CUES[event.type];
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
    case 'quiet': {
      const cues = beat.changes.map(cueOfChange);
      return cues.includes('coin') ? 'coin' : (cues.find((cue) => cue !== null) ?? null);
    }
    case 'news': {
      const cues = beat.items.map(cueOfNews);
      return IMPORTANCE.find((cue) => cues.includes(cue)) ?? null;
    }
    case 'finish':
      return 'finish';
    default:
      return null;
  }
}
