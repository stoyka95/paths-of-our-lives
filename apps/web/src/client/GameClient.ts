import type { PlayerId } from '@paths/engine';
import type { GameUpdate } from '@paths/protocol';

export interface Choose {
  playerId: PlayerId;
  decisionId: string;
  optionId: string;
}

/** Zdroj hry. Obrazovka nepozná, jestli běží v prohlížeči, nebo na serveru. */
export interface GameClient {
  /** Posluchač hned dostane poslední stav. */
  subscribe(listener: (update: GameUpdate) => void): () => void;
  choose(choice: Choose): void;
  /** Obrazovka dohrála vše až do stavu `seq` a hra může pokračovat. */
  settled(seq: number): void;
  close(): void;
}
