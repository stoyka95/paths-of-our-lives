import { content } from '@paths/content';
import { type GameView, netWorth, type PlayerView, PRIZES, type Prize } from '@paths/engine';

/** V kolika oblastech má kdo teď nejvíc; kdo nemá nic, nevede. */
export function prizesAhead(view: GameView): ReadonlyMap<string, ReadonlySet<Prize>> {
  const measure: Readonly<Record<Prize, (player: PlayerView) => number>> = {
    WEALTH: (player) => netWorth(content, view, player),
    LOVE: ({ love }) => love,
    REST: ({ rest }) => rest,
    EDUCATION: ({ knowledge }) => knowledge,
  };
  const ahead = new Map(view.players.map(({ id }) => [id, new Set<Prize>()]));
  for (const prize of PRIZES) {
    const values = view.players.map(measure[prize]);
    const best = Math.max(...values);
    // Stejná hodnota u všech (třeba na začátku) ještě není žádné vedení.
    if (best <= 0 || best === Math.min(...values)) continue;
    view.players.forEach(({ id }, i) => {
      if (values[i] === best) ahead.get(id)?.add(prize);
    });
  }
  return ahead;
}
