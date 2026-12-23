import type { Board, NodeId } from '@paths/engine';
import type { Layout } from '../scene/road/layout.ts';
import type { Landing } from '../scene/stage/store.ts';

interface Trip {
  path: readonly NodeId[];
  /** Čas průjezdu každým políčkem cesty a čas zaparkování, v sekundách od začátku jízdy. */
  marks: readonly number[];
  end: number;
}

/** O kolik dřív, než auto zaparkuje, se cílová deska ozve. */
const EARLY = 0.3;

/** Která políčka se během jízdy ozvou: cíl každého auta a výplata, i když ji jen míjí. */
export function landingsOf(
  board: Board,
  layout: Layout,
  trips: readonly Trip[],
  startedAt: number,
): Landing[] {
  return trips.flatMap(({ path, marks, end }) =>
    path.flatMap((id, i) => {
      const isGoal = i === path.length - 1;
      const type = board.nodes[id]?.type;
      const spot = layout[id];
      if (!type || !spot || i === 0 || (!isGoal && type !== 'PAYDAY')) return [];
      const at = startedAt + (isGoal ? end - EARLY : (marks[i] ?? end));
      return [{ type, x: spot.x, z: spot.z, at }];
    }),
  );
}
