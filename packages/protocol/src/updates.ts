import type { GameEvent, GameView, PlayerId } from '@paths/engine';

/** Volba, která změnu způsobila. Tajné volby se neposílají. */
export interface Decided {
  playerId: PlayerId;
  decisionId: string;
  optionId: string;
}

/** Co klient dostane po každé změně hry. */
export interface GameUpdate {
  seq: number;
  /** Stav po události. */
  view: GameView;
  /** Co se stalo od předchozího stavu, v pořadí. */
  events: GameEvent[];
  decided?: Decided;
}
