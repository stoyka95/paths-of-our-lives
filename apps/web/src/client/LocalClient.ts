import { content } from '@paths/content';
import {
  type Action,
  apply,
  chooseForBot,
  createGame,
  type Decision,
  type GameEvent,
  type GameOptions,
  type GameState,
  isSimultaneous,
  type SeatInput,
  viewFor,
} from '@paths/engine';
import type { Decided, GameUpdate } from '@paths/protocol';
import type { Choose, GameClient } from './GameClient.ts';

export interface LocalGame {
  options: GameOptions;
  seats: SeatInput[];
  seed: string;
}

export interface SavedGame {
  seed: string;
  state: GameState;
}

/** Na jednom zařízení vidí obrazovka všechno, co smí vidět hráč, který je zrovna u ní. */
export class LocalClient implements GameClient {
  private readonly listeners = new Set<(update: GameUpdate) => void>();
  private readonly seed: string;
  private readonly onSave: (game: SavedGame) => void;
  private state: GameState;
  private last: GameUpdate;

  private constructor(
    seed: string,
    state: GameState,
    events: GameEvent[],
    onSave: (game: SavedGame) => void,
  ) {
    this.seed = seed;
    this.state = state;
    this.onSave = onSave;
    this.last = { seq: 1, view: this.viewNow(), events };
  }

  static start(game: LocalGame, onSave: (game: SavedGame) => void = () => {}): LocalClient {
    const { state, events } = createGame(content, game.options, game.seats, game.seed);
    return new LocalClient(game.seed, state, events, onSave);
  }

  static resume({ seed, state }: SavedGame, onSave: (game: SavedGame) => void): LocalClient {
    return new LocalClient(seed, state, [], onSave);
  }

  subscribe(listener: (update: GameUpdate) => void): () => void {
    this.listeners.add(listener);
    listener(this.last);
    return () => this.listeners.delete(listener);
  }

  choose({ playerId, decisionId, optionId }: Choose): void {
    const events = this.act({ type: 'DECIDE', playerId, decisionId, optionId });
    if (events) this.publish(events, { playerId, decisionId, optionId });
  }

  /** Boti hrají teprve po dohrání animací, aby je bylo vidět jednoho po druhém. */
  settled(seq: number): void {
    if (seq !== this.last.seq) return;
    const waiting = this.state.pending.filter((decision) => this.isBot(decision));
    const [first] = waiting;
    if (!first) return;
    if (!isSimultaneous(this.state)) {
      const optionId = this.pickFor(first);
      const events = this.act(this.decideAction(first, optionId));
      const { playerId, id: decisionId } = first;
      if (events) this.publish(events, { playerId, decisionId, optionId });
      return;
    }
    // Hrají-li všichni najednou, nejdřív si vyberou lidé a tahy botů pak přijdou společně.
    if (waiting.length < this.state.pending.length) return;
    this.publish(
      waiting.flatMap((decision) => {
        const isCurrent = this.state.pending.some((candidate) => candidate.id === decision.id);
        return isCurrent
          ? (this.act(this.decideAction(decision, this.pickFor(decision))) ?? [])
          : [];
      }),
    );
  }

  close(): void {
    this.listeners.clear();
  }

  private isBot(decision: Decision): boolean {
    const player = this.state.players.find((candidate) => candidate.id === decision.playerId);
    return player?.control === 'BOT';
  }

  private pickFor(decision: Decision): string {
    const player = this.state.players.find((candidate) => candidate.id === decision.playerId);
    const view = viewFor(this.state, decision.playerId);
    return chooseForBot(content, view, decision, player?.botLevel ?? 'NORMAL', this.seed);
  }

  private decideAction({ playerId, id }: Decision, optionId: string): Action {
    return { type: 'DECIDE', playerId, decisionId: id, optionId };
  }

  /** Neplatnou akci (například druhé kliknutí) hra tiše přejde. */
  private act(action: Action): GameEvent[] | null {
    const result = apply(content, this.state, action);
    if (!result.ok) return null;
    this.state = result.value.state;
    return result.value.events;
  }

  private publish(events: GameEvent[], decided?: Decided): void {
    const isSecret = this.last.view.pending.some(
      (decision) => decision.id === decided?.decisionId && !decision.hidden && decision.secret,
    );
    this.last = {
      seq: this.last.seq + 1,
      view: this.viewNow(),
      events,
      ...(decided && !isSecret ? { decided } : {}),
    };
    this.onSave({ seed: this.seed, state: this.state });
    for (const listener of this.listeners) listener(this.last);
  }

  /** Tajné volby odkryje až obrazovka s předáním zařízení, proto se tu neskrývají lidem. */
  private viewNow() {
    const { state } = this;
    const table = viewFor(state, 'TABLE');
    const human = (id: string) =>
      state.players.some((player) => player.id === id && player.control === 'HUMAN');
    return {
      ...table,
      players: table.players.map((player) =>
        human(player.id) ? { ...player, dream: dreamOf(state, player.id) } : player,
      ),
      pending: state.pending.map((decision) =>
        human(decision.playerId)
          ? decision
          : (table.pending.find((candidate) => candidate.id === decision.id) ?? decision),
      ),
    };
  }
}

const dreamOf = (state: GameState, id: string) =>
  state.players.find((player) => player.id === id)?.dream ?? null;
