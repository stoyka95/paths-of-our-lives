import { secondsOf } from '@paths/protocol';
import type { StageDriver } from './EventPlayer.ts';

/** Mobil scénu nemá, ale drží stejné tempo jako televize, aby neprozradil výsledek dřív. */
export const quietDriver: StageDriver = {
  sync: () => {},
  popup: () => {},
  drive: (beat) => {
    const duration = secondsOf(beat, { isSimultaneous: beat.moves.length > 1 });
    const longest = Math.max(1, ...beat.moves.map((move) => move.path.length - 1));
    return {
      duration,
      marks: beat.moves.flatMap(({ playerId, path }) =>
        path.map((node, i) => ({ at: (duration * i) / longest, playerId, node })),
      ),
    };
  },
};
