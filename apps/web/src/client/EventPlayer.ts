import { type Decision, type GameView, isSimultaneous, type NodeId } from '@paths/engine';
import { type Beat, type GameUpdate, secondsOf, toBeats } from '@paths/protocol';
import { applyBeat, applyChange, moveTo } from './applyBeat.ts';
import { EMPTY_GAME, useGame } from './gameStore.ts';

type Drive = Extract<Beat, { kind: 'drive' }>;

/** Jízda rozdělená na okamžiky, kdy se u hráčů něco změní; časy v sekundách od rozjezdu. */
export interface DrivePlan {
  duration: number;
  marks: { at: number; playerId: string; node: NodeId }[];
}

/** Co přehrávač potřebuje od scény. V testech ho nahradí jednoduchá napodobenina. */
export interface StageDriver {
  /** Srovná scénu se stavem bez animace. */
  sync(view: GameView, beat: Beat | null, choice: Decision | null): void;
  drive(beat: Drive, view: GameView): DrivePlan;
  /** Změna hodnot, kterou má scéna ukázat nad políčkem. */
  popup(playerId: string, node: NodeId, change: Drive['passing'][number]): void;
}

export interface Timing {
  wait(ms: number): { done: Promise<void>; cut: () => void };
  isHidden(): boolean;
}

/** Zpožděnější fronta se přeskočí rovnou na cílový stav (ARCHITECTURE.md kap. 6). */
const MAX_DELAY = 6;
/** Jak dlouho je vidět, z čeho a co vybral jiný hráč. */
const CHOICE_SECONDS = 1.5;
/** Volby bez zajímavého obsahu by jen zdržovaly. */
const OBVIOUS: readonly Decision['kind'][] = [
  'PREP',
  'ADJUST',
  'DUEL_THROW',
  'LOTTERY',
  'MENTEE',
  'DREAM',
];

export class EventPlayer {
  private readonly stage: StageDriver;
  private readonly timing: Timing;
  private readonly onSettled: (seq: number) => void;
  private queue: GameUpdate[] = [];
  private isRunning = false;
  private isClosed = false;
  private isJumping = false;
  private pause: { cut: () => void } | null = null;
  /** Volby, které udělal člověk u této obrazovky; ty se mu znovu neukazují. */
  private readonly own = new Set<string>();

  constructor(stage: StageDriver, timing: Timing, onSettled: (seq: number) => void) {
    this.stage = stage;
    this.timing = timing;
    this.onSettled = onSettled;
  }

  push(update: GameUpdate): void {
    this.queue.push(update);
    if (!this.isRunning) void this.run();
  }

  markOwn(decisionId: string): void {
    this.own.add(decisionId);
  }

  /** Hráč nechce čekat: ukončí právě ukazovanou zprávu. Jízda a kolo se dohrají vždy. */
  skip(): void {
    const { beat, choice } = useGame.getState();
    if (choice || beat?.kind === 'news' || beat?.kind === 'quiet') this.pause?.cut();
  }

  /** Skrytá karta: vše, co je ve frontě, se přeskočí na výsledek. */
  jump(): void {
    if (!this.isRunning) return;
    this.isJumping = true;
    this.pause?.cut();
  }

  close(): void {
    this.isClosed = true;
    this.queue = [];
    this.pause?.cut();
    useGame.setState(EMPTY_GAME);
  }

  private async run(): Promise<void> {
    this.isRunning = true;
    let seq = 0;
    for (let update = this.queue.shift(); update; update = this.queue.shift()) {
      await this.play(update);
      if (this.isClosed) return;
      seq = update.seq;
    }
    this.isRunning = false;
    this.isJumping = false;
    useGame.setState({ isPlaying: false });
    this.onSettled(seq);
  }

  private async play(update: GameUpdate): Promise<void> {
    const options = { isSimultaneous: isSimultaneous(update.view) };
    const beats = toBeats(update.events, options);
    const { view: before } = useGame.getState();
    // Po návratu do hry není co přehrávat, chybí výchozí stav.
    if (before) {
      useGame.setState({ isPlaying: true });
      await this.showChoice(before, update);
      for (const beat of beats) {
        if (this.isClosed) return;
        if (this.isLate(options)) break;
        await this.playBeat(beat, secondsOf(beat, options));
      }
    }
    if (this.isClosed) return;
    useGame.setState({ view: update.view, beat: null, choice: null });
    this.stage.sync(update.view, null, null);
  }

  private isLate(options: { isSimultaneous: boolean }): boolean {
    if (this.isJumping || this.timing.isHidden()) return true;
    const waiting = this.queue.flatMap(({ events }) => toBeats(events, options));
    return waiting.reduce((sum, beat) => sum + secondsOf(beat, options), 0) > MAX_DELAY;
  }

  private async showChoice(view: GameView, { decided }: GameUpdate): Promise<void> {
    if (!decided || this.own.delete(decided.decisionId)) return;
    const decision = view.pending.find((candidate) => candidate.id === decided.decisionId);
    if (!decision || decision.hidden || OBVIOUS.includes(decision.kind)) return;
    if (isSimultaneous(view) || this.isLate({ isSimultaneous: false })) return;
    useGame.setState({ choice: { decision, optionId: decided.optionId } });
    this.stage.sync(view, null, decision);
    await this.wait(CHOICE_SECONDS);
    useGame.setState({ choice: null });
  }

  private async playBeat(beat: Beat, seconds: number): Promise<void> {
    const { view, beatId } = useGame.getState();
    if (!view) return;
    const next = applyBeat(view, beat);
    useGame.setState({ view: next, beat, beatId: beatId + 1 });
    if (beat.kind === 'drive') return this.playDrive(beat, next);
    this.stage.sync(next, beat, null);
    await this.wait(seconds);
  }

  private async playDrive(beat: Drive, start: GameView): Promise<void> {
    const { duration, marks } = this.stage.drive(beat, start);
    let elapsed = 0;
    for (const { at, playerId, node } of marks.toSorted((a, b) => a.at - b.at)) {
      const passed = beat.passing.filter(
        (change) => change.playerId === playerId && change.node === node,
      );
      if (passed.length === 0) continue;
      await this.wait(at - elapsed);
      elapsed = at;
      for (const change of passed) {
        this.update((view) => applyChange(view, change));
        this.stage.popup(playerId, node, change);
      }
    }
    await this.wait(duration - elapsed);
    this.update((view) =>
      beat.moves.reduce(
        (moved, { playerId, path }) => moveTo(moved, playerId, path.at(-1) as NodeId),
        view,
      ),
    );
  }

  private update(change: (view: GameView) => GameView): void {
    const { view } = useGame.getState();
    if (view) useGame.setState({ view: change(view) });
  }

  private async wait(seconds: number): Promise<void> {
    if (seconds <= 0 || this.isJumping || this.isClosed) return;
    const pause = this.timing.wait(seconds * 1000);
    this.pause = pause;
    await pause.done;
    this.pause = null;
  }
}

/** `speed` zrychluje jen přehrávání; používá ho automatická hra při zkoušení. */
export const browserTiming = (speed = 1): Timing => ({
  isHidden: () => document.hidden,
  wait: (ms) => {
    let cut = () => {};
    const done = new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms / speed);
      cut = () => {
        clearTimeout(timer);
        resolve();
      };
    });
    return { done, cut };
  },
});
