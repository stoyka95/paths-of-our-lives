import type { Beat, NewsItem } from '@paths/protocol';
import type { CelebrationKind } from '../scene/stage/store.ts';

/** Které zprávy oslaví i mapa. Slavnostní okamžik je jen jednou za čas, jinak zevšední. */
export function partyOf({ event }: NewsItem): CelebrationKind | null {
  switch (event.type) {
    case 'PASSENGER_ADDED':
      return 'hearts';
    case 'PROMOTED':
    case 'GRADUATED':
    case 'PERK_UNLOCKED':
    case 'GOAL_REACHED':
    case 'RETIRED':
      return 'confetti';
    default:
      return null;
  }
}

/** Kdo a jak slaví; v party režimu může slavit víc hráčů najednou. */
export function partiesOf(beat: Beat | null): { playerId: string; kind: CelebrationKind }[] {
  if (beat?.kind !== 'news') return [];
  return beat.items.flatMap((item) => {
    const kind = partyOf(item);
    return kind && item.playerId ? [{ playerId: item.playerId, kind }] : [];
  });
}
