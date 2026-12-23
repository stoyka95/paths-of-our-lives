import type { Region } from '../scene/world/terrain.ts';
import { Conductor } from './conductor.ts';
import { type CueName, playCue } from './cues.ts';
import { buildDesk, type Desk } from './desk.ts';
import type { MixedBar } from './mixer.ts';
import { barSeconds, keyShift } from './music.ts';
import { bufferOf } from './players.ts';
import { type SoundSettings, useSound } from './store.ts';
import { Studio } from './studio.ts';

/** Takty se objednávají předem, aby je pomalý počítač stihl smíchat. */
const AHEAD = 2;
const CHECK_MS = 300;
/** Tentýž zvuk dvakrát v jednu chvíli by byl jen hlasitější. */
const SAME_GAP = 0.05;
/** Kolik zvuků smí znít najednou; drobnosti nad limit se vynechají. */
const MOST_CUES = 5;
const CUE_SECONDS = 1.2;
const MINOR: readonly CueName[] = ['tick', 'tap', 'coin', 'smile', 'idea', 'card'];

/** Jediné místo, které mluví se zvukovou kartou. Bez zvuku v prohlížeči hra běží dál. */
class Speaker {
  private context: AudioContext | null = null;
  private desk: Desk | null = null;
  private studio: Studio | null = null;
  private region: Region | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextAt = 0;
  private readonly conductor = new Conductor();
  /** Kolikrát a kdy naposledy zvuk zazněl. */
  private readonly history = new Map<CueName, { take: number; at: number }>();
  private recent: number[] = [];
  /** Takty, které ještě znějí nebo na svou chvíli čekají. */
  private readonly bars = new Set<AudioBufferSourceNode>();
  /** Od kdy která čtvrť opravdu zní; takty se objednávají napřed, zvuky ale ladí s přítomností. */
  private tunes: { region: Region; at: number }[] = [];
  /** Nová hra má nové číslo; takt objednaný pro tu starou se zahodí. */
  private session = 0;

  /** Prohlížeč dovolí zvuk až po prvním klepnutí nebo stisku klávesy. */
  readonly wake = (): void => {
    if (typeof AudioContext === 'undefined') return;
    if (!this.context) {
      this.context = new AudioContext();
      this.desk = buildDesk(this.context);
      this.studio = new Studio();
      this.apply(useSound.getState());
      useSound.subscribe((settings) => this.apply(settings));
    }
    this.rest();
  };

  /** Ve skryté kartě a po ztlumení zvuková karta odpočívá. */
  readonly rest = (): void => {
    if (!this.context) return;
    const isQuiet = document.hidden || useSound.getState().isMuted;
    void (isQuiet ? this.context.suspend() : this.context.resume());
  };

  play(cue: CueName, seconds = 0, seed = 0): void {
    const desk = this.ready();
    if (!desk) return;
    const now = desk.context.currentTime;
    const last = this.history.get(cue);
    this.recent = this.recent.filter((start) => now - start < CUE_SECONDS);
    if (last && now - last.at < SAME_GAP) return;
    if (this.recent.length >= MOST_CUES && MINOR.includes(cue)) return;
    const take = last ? last.take + 1 : 0;
    this.history.set(cue, { take, at: now });
    this.recent.push(now);
    const key = keyShift(this.tunes.findLast(({ at }) => at <= now)?.region ?? null);
    playCue(desk, cue, { at: now + 0.02, seconds, seed, take, key });
  }

  /** Hudba čtvrti se vymění na konci dvojtaktí; `null` ji nechá doznít. */
  setRegion(region: Region | null): void {
    if (region && !this.timer) this.timer = setInterval(() => this.schedule(), CHECK_MS);
    if (!region && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      this.hush();
    }
    this.region = region;
  }

  private hush(): void {
    this.session += 1;
    this.nextAt = 0;
    this.tunes = [];
    this.conductor.reset();
    if (!this.desk) return;
    const now = this.desk.context.currentTime;
    this.desk.fade(now, false);
    for (const source of this.bars) source.stop(now + 2);
  }

  private schedule(): void {
    const desk = this.ready();
    if (!desk || !this.studio || !this.region || useSound.getState().music === 0) return;
    // Dokud nejsou nástroje nové čtvrti spočítané, hraje dál ta stará.
    const wanted = this.studio.has(this.region) ? this.region : this.conductor.playing;
    if (!wanted) return;
    const { currentTime } = desk.context;
    // Po dlouhé pauze se zmeškané takty nedohánějí.
    if (this.nextAt < currentTime) {
      this.nextAt = currentTime + 0.4;
      desk.fade(currentTime, true);
    }
    const { session } = this;
    while (this.nextAt < currentTime + AHEAD) {
      const at = this.nextAt;
      const turn = this.conductor.next(wanted);
      if (this.tunes.at(-1)?.region !== turn.region) {
        this.tunes = [...this.tunes.slice(-1), { region: turn.region, at }];
      }
      this.studio.mix(turn, (mixed) => {
        if (session === this.session) this.playBar(desk, mixed, at);
      });
      this.nextAt += barSeconds(turn.region);
    }
  }

  private playBar({ music }: Desk, mixed: MixedBar, at: number): void {
    const { context, out } = music;
    const source = context.createBufferSource();
    source.buffer = bufferOf(mixed);
    source.connect(out);
    const start = at - mixed.lead;
    // Opožděný takt se připojí tam, kde by už byl.
    const missed = Math.max(0, context.currentTime - start);
    source.start(start + missed, missed);
    this.bars.add(source);
    source.onended = () => {
      source.disconnect();
      this.bars.delete(source);
    };
  }

  private ready(): Desk | null {
    return this.context?.state === 'running' ? this.desk : null;
  }

  private apply({ effects, music }: SoundSettings): void {
    this.desk?.setVolumes(effects, music);
    this.rest();
  }
}

export const speaker = new Speaker();
