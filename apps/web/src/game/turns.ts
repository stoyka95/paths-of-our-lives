import { type Decision, type GameView, isSimultaneous, type PlayerView } from '@paths/engine';

/** Hráči od toho, kdo je na tahu, v pořadí, jak po něm přijdou; hrají-li všichni naráz, prázdné. */
export function turnOrder(view: GameView): PlayerView[] {
  const active = view.players.findIndex(({ id }) => id === view.batch[0]);
  if (active < 0 || isSimultaneous(view)) return [];
  return [...view.players.slice(active), ...view.players.slice(0, active)];
}

/** Kolik hráčů je na řadě dřív než daný hráč; ten, kdo právě hraje, se nepočítá. */
export function playersBefore(view: GameView, playerId: string): number | null {
  const index = turnOrder(view).findIndex(({ id }) => id === playerId);
  return index > 0 ? index - 1 : null;
}

/**
 * Klíč signálu, že má hráč zvednout oči k telefonu; stejný klíč se ohlásí jen jednou.
 * Uprostřed vlastního tahu už telefon drží, další otázky proto stačí ukázat.
 */
export function signalKey(view: GameView, waiting: Decision): string | null {
  if (waiting.kind === 'PREP') return `turn:${view.round}`;
  if (view.phase === 'SETUP' || isSimultaneous(view)) return null;
  return view.batch[0] === waiting.playerId ? null : `asked:${waiting.id}`;
}
