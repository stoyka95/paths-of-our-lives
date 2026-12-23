import { randomBytes, randomInt } from 'node:crypto';
import { content } from '@paths/content';
import {
  type Action,
  apply,
  type Control,
  chooseForBot,
  createGame,
  type Decision,
  type DecisionKind,
  type GameEvent,
  type GameOptions,
  type GameState,
  isSimultaneous,
  type PlayerId,
  type RuleError,
  type SeatInput,
  viewFor,
} from '@paths/engine';
import { type Decided, type RoomUpdate, secondsOf, type TimerInfo, toBeats } from '@paths/protocol';
import type { Clock } from './clock.ts';
import { LIMITS, limitMs } from './limits.ts';

/** Kdy a jak rozhodnutí skončí, neudělá-li hráč nic. Časy jsou v čase hry. */
interface Window {
  playerId: PlayerId;
  kind: DecisionKind;
  round: number;
  isBot: boolean;
  /** Do té doby se přehrává, co k rozhodnutí vedlo. */
  openAt: number;
  /** U člověka vypršení limitu, u bota jeho tah. */
  dueAt: number;
  total: number;
}

export interface GameData {
  seed: string;
  seq: number;
  state: GameState;
}

export interface GameHost {
  clock: Clock;
  hasScreen(): boolean;
  onUpdate(events: GameEvent[], decided: Decided | undefined): void;
  onTimer(): void;
}

/** Hráč je může opakovat, jak chce (změna tempa), takže nesmějí pokaždé dostat nový limit. */
const PREPARING: readonly DecisionKind[] = ['PREP', 'NUMBER', 'RENOVATE'];
const sharesLimit = (a: DecisionKind, b: DecisionKind) =>
  PREPARING.includes(a) ? PREPARING.includes(b) : a === 'HOUSE' && b === 'HOUSE';

/**
 * Partie na serveru: tempo, limity a boti. Vše běží synchronně, takže se akce jedné místnosti
 * nikdy nepotkají a není potřeba zvláštní fronta.
 */
export class Game {
  private state: GameState;
  private seq: number;
  private readonly seed: string;
  private readonly host: GameHost;
  private readonly windows = new Map<string, Window>();
  private opening: GameEvent[] = [];
  private playbackEnd = 0;
  /** O kolik je čas hry pozadu za hodinami; roste s každou pauzou. */
  private lag = 0;
  private frozenAt: number | null;
  private cancelWake = () => {};

  private constructor(data: GameData, host: GameHost, isFrozen: boolean) {
    this.state = data.state;
    this.seq = data.seq;
    this.seed = data.seed;
    this.host = host;
    this.frozenAt = isFrozen ? host.clock.now() : null;
  }

  static create(options: GameOptions, seats: SeatInput[], host: GameHost): Game {
    const seed = randomBytes(16).toString('hex');
    const { state, events } = createGame(content, options, seats, seed);
    const game = new Game({ seed, seq: 0, state }, host, false);
    game.opening = events;
    return game;
  }

  static restore(data: GameData, host: GameHost): Game {
    const game = new Game(data, host, true);
    game.openWindows();
    return game;
  }

  /** Zvlášť od založení, aby místnost stihla ohlásit začátek dřív, než přijde první stav. */
  begin(): void {
    this.commit(this.opening);
  }

  get data(): GameData {
    return { seed: this.seed, seq: this.seq, state: this.state };
  }

  get isFinished(): boolean {
    return this.state.phase === 'FINISHED';
  }

  decide(playerId: PlayerId, decisionId: string, optionId: string): RuleError | null {
    if (this.frozenAt !== null) return 'STALE_DECISION';
    const decision = this.state.pending.find((candidate) => candidate.id === decisionId);
    const action = { type: 'DECIDE', playerId, decisionId, optionId } as const;
    const result = this.act(action);
    if (!result.ok) return result.error;
    this.commit(result.events, decision && publicChoice(decision, optionId));
    return null;
  }

  setControl(playerId: PlayerId, control: Control): void {
    const result = this.act({ type: 'SET_CONTROL', playerId, control });
    if (!result.ok) return;
    // Kdo se vrátil, dostane celý limit znovu; bot po převzetí krátkou prodlevu.
    for (const [id, window] of this.windows) {
      if (window.playerId === playerId) this.windows.delete(id);
    }
    this.commit(result.events);
  }

  /** Hlavní obrazovka dohrála dřív, než server odhadoval. */
  settled(seq: number): void {
    if (seq !== this.seq || this.frozenAt !== null) return;
    const now = this.now();
    this.playbackEnd = Math.min(this.playbackEnd, now);
    const early = [...this.windows.values()].filter((window) => window.openAt > now);
    if (early.length === 0) return;
    for (const window of early) {
      window.dueAt -= window.openAt - now;
      window.openAt = now;
    }
    this.plan();
    this.host.onTimer();
  }

  /** Vrací, zda se něco změnilo. */
  setFrozen(isFrozen: boolean): boolean {
    if (isFrozen === (this.frozenAt !== null)) return false;
    if (isFrozen) {
      this.frozenAt = this.host.clock.now();
    } else {
      this.lag += this.host.clock.now() - (this.frozenAt ?? 0);
      this.frozenAt = null;
    }
    this.plan();
    return true;
  }

  stop(): void {
    this.cancelWake();
  }

  updateFor(
    viewer: PlayerId | 'TABLE',
    change?: { events: GameEvent[]; decided: Decided | undefined },
  ): Omit<RoomUpdate, 'isPaused'> {
    return {
      seq: this.seq,
      view: viewFor(this.state, viewer),
      events: change?.events ?? [],
      ...(change?.decided ? { decided: change.decided } : {}),
      timer: this.timerFor(viewer),
      sync: change === undefined,
    };
  }

  /** Hráč vidí svůj limit; ostatní ten, na který se čeká nejdéle. */
  timerFor(viewer: PlayerId | 'TABLE'): TimerInfo | null {
    if (this.frozenAt !== null) return null;
    const people = [...this.windows.values()].filter((window) => !window.isBot);
    const own = people.filter((window) => window.playerId === viewer);
    const last = (own.length > 0 ? own : people).reduce<Window | null>(
      (latest, window) => (latest && latest.dueAt >= window.dueAt ? latest : window),
      null,
    );
    return (
      last && {
        deadline: last.dueAt + this.lag,
        total: last.total,
        serverNow: this.host.clock.now(),
      }
    );
  }

  private now(): number {
    return (this.frozenAt ?? this.host.clock.now()) - this.lag;
  }

  private isBot(playerId: PlayerId): boolean {
    return this.state.players.some((player) => player.id === playerId && player.control === 'BOT');
  }

  private act(action: Action): { ok: true; events: GameEvent[] } | { ok: false; error: RuleError } {
    const result = apply(content, this.state, action);
    if (!result.ok) return result;
    this.state = result.value.state;
    return { ok: true, events: result.value.events };
  }

  private commit(events: GameEvent[], decided?: Decided): void {
    this.seq += 1;
    const options = { isSimultaneous: isSimultaneous(this.state) };
    const seconds = toBeats(events, options).reduce(
      (sum, beat) => sum + secondsOf(beat, options),
      0,
    );
    this.playbackEnd = Math.max(this.playbackEnd, this.now()) + Math.round(seconds * 1000);
    this.openWindows();
    this.plan();
    this.host.onUpdate(events, decided);
  }

  private openWindows(): void {
    const now = this.now();
    const { pending, round } = this.state;
    const closed: Window[] = [];
    for (const [id, window] of this.windows) {
      if (pending.some((decision) => decision.id === id)) continue;
      this.windows.delete(id);
      closed.push(window);
    }
    const grace = this.playbackEnd > now && this.host.hasScreen() ? LIMITS.settleGraceMs : 0;
    const openAt = Math.max(now, this.playbackEnd) + grace;

    for (const { id, playerId, kind } of pending) {
      if (this.windows.has(id)) continue;
      const isBot = this.isBot(playerId);
      const total = limitMs(this.state, kind);
      const repeated = closed.find(
        (window) =>
          !window.isBot &&
          window.playerId === playerId &&
          window.round === round &&
          sharesLimit(window.kind, kind),
      );
      const left = repeated ? Math.min(total, Math.max(0, repeated.dueAt - now)) : total;
      const { min, max } = LIMITS.botDelayMs;
      const wait = isBot ? randomInt(min, max + 1) : left;
      this.windows.set(id, { playerId, kind, round, isBot, openAt, dueAt: openAt + wait, total });
    }
  }

  /** Na celou partii stačí jeden budík, nastavený na nejbližší termín. */
  private plan(): void {
    this.cancelWake();
    this.cancelWake = () => {};
    if (this.frozenAt !== null || this.windows.size === 0) return;
    const next = Math.min(...[...this.windows.values()].map((window) => window.dueAt));
    this.cancelWake = this.host.clock.after(Math.max(0, next - this.now()), () => this.wake());
  }

  private wake(): void {
    const now = this.now();
    const isDue = (window: Window) => window.dueAt <= now;
    const isBotDue = [...this.windows.values()].some((window) => window.isBot && isDue(window));
    // Hrají-li všichni najednou, boti rozhodnou společně, ať jejich tahy nejdou po jednom.
    const isTogether = isBotDue && isSimultaneous(this.state);
    const due = this.state.pending.filter((decision) => {
      const window = this.windows.get(decision.id);
      return window && (isDue(window) || (isTogether && window.isBot && window.openAt <= now));
    });

    const events: GameEvent[] = [];
    const choices: { decision: Decision; optionId: string }[] = [];
    for (const decision of due) {
      const done = this.resolve(decision);
      if (done) {
        events.push(...done.events);
        choices.push({ decision, optionId: done.optionId });
        continue;
      }
      // Nemělo by nastat; bez odkladu by se budík točil dokola a zablokoval celý server.
      const window = this.windows.get(decision.id);
      if (window) window.dueAt = now + window.total;
    }
    const [only] = choices;
    if (!only) return this.plan();
    this.commit(
      events,
      choices.length === 1 ? publicChoice(only.decision, only.optionId) : undefined,
    );
  }

  /** Bot zvolí, za nepřítomného člověka platí výchozí volba. */
  private resolve(decision: Decision): { events: GameEvent[]; optionId: string } | null {
    const { id: decisionId, playerId } = decision;
    try {
      const player = this.state.players.find((candidate) => candidate.id === playerId);
      if (player?.control === 'BOT') {
        const view = viewFor(this.state, playerId);
        const optionId = chooseForBot(content, view, decision, player.botLevel, this.seed);
        const result = this.act({ type: 'DECIDE', playerId, decisionId, optionId });
        if (result.ok) return { events: result.events, optionId };
      }
      const result = this.act({ type: 'TIMEOUT', decisionId });
      if (result.ok) return { events: result.events, optionId: decision.defaultOptionId };
      console.error(`Rozhodnutí ${decision.kind} nejde uzavřít: ${result.error}`);
    } catch (error) {
      // Chyba v jedné partii nesmí shodit ostatní místnosti.
      console.error(`Rozhodnutí ${decision.kind} skončilo chybou.`, error);
    }
    return null;
  }
}

/** Tajná volba se nesmí dostat ven ani jako „co změnu způsobilo". */
function publicChoice(decision: Decision, optionId: string): Decided | undefined {
  if (decision.secret) return undefined;
  return { playerId: decision.playerId, decisionId: decision.id, optionId };
}
