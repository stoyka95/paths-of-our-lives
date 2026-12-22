import type { Decision, GameView } from '@paths/engine';
import type { Beat } from '@paths/protocol';
import { create } from 'zustand';

/** Volba jiného hráče, kterou obrazovka na chvíli ukáže, než ji přehraje. */
export interface ShownChoice {
  decision: Decision;
  optionId: string;
}

interface GameStore {
  /** Stav, který už hráči vidí. Mění se průběžně s animacemi, ne s příchodem zprávy. */
  view: GameView | null;
  beat: Beat | null;
  /** Nová scéna má nové číslo, i když vypadá stejně. */
  beatId: number;
  choice: ShownChoice | null;
  /** Přehrává se; rozhodnutí se nabídnou až potom. */
  isPlaying: boolean;
}

export const EMPTY_GAME: GameStore = {
  view: null,
  beat: null,
  beatId: 0,
  choice: null,
  isPlaying: false,
};

export const useGame = create<GameStore>(() => EMPTY_GAME);
