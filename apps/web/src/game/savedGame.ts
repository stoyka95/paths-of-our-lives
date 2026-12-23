import type { SavedGame } from '../client/LocalClient.ts';

const KEY = 'paths.localGame';

/** Rozehraná hra v prohlížeči. Plné nebo zakázané úložiště hru nesmí zastavit. */
export function saveGame(game: SavedGame): void {
  try {
    if (game.state.phase === 'FINISHED') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(game));
  } catch (error) {
    console.warn('Hru se nepodařilo uložit.', error);
  }
}

/** Rychlá odpověď pro úvod, bez čtení celé hry. */
export function hasSavedGame(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function loadGame(): SavedGame | null {
  try {
    const stored = localStorage.getItem(KEY);
    const game: SavedGame | null = stored ? JSON.parse(stored) : null;
    return game?.state.schemaVersion === 6 ? game : null;
  } catch {
    return null;
  }
}
