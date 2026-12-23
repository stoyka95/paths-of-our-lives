import type { Region } from '../scene/world/terrain.ts';
import { CUES, type CueName } from './cues.ts';
import { barSeconds, playBar } from './music.ts';
import { type SoundSettings, useSound } from './store.ts';
import { type Output, roomOf } from './synth.ts';

/** Noty se zadávají předem, aby je nezdržel zatížený prohlížeč. */
const AHEAD = 1.2;
const CHECK_MS = 300;
/** Změna hlasitosti bez lupnutí. */
const GLIDE = 0.05;

interface Desk {
  context: AudioContext;
  effects: Output & { out: GainNode };
  music: Output & { out: GainNode };
}

/** Obě cesty ústí do společné ozvěny a omezovače, který nedovolí zkreslení. */
function buildDesk(context: AudioContext): Desk {
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 8;
  limiter.connect(context.destination);
  const room = roomOf(context);
  room.connect(limiter);
  const channel = (echo: number) => {
    const out = context.createGain();
    out.gain.value = 0;
    const send = context.createGain();
    send.gain.value = echo;
    out.connect(limiter);
    out.connect(send).connect(room);
    return { context, out };
  };
  return { context, effects: channel(0.12), music: channel(0.2) };
}

/** Jediné místo, které mluví se zvukovou kartou. Bez zvuku v prohlížeči hra běží dál. */
class Speaker {
  private desk: Desk | null = null;
  private region: Region | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private bar = 0;
  private nextBarAt = 0;

  /** Prohlížeč dovolí zvuk až po prvním klepnutí nebo stisku klávesy. */
  readonly wake = (): void => {
    if (typeof AudioContext === 'undefined') return;
    if (!this.desk) {
      this.desk = buildDesk(new AudioContext());
      this.apply(useSound.getState());
      useSound.subscribe((settings) => this.apply(settings));
    }
    this.rest();
  };

  /** Ve skryté kartě a po ztlumení zvuková karta odpočívá. */
  readonly rest = (): void => {
    if (!this.desk) return;
    const isQuiet = document.hidden || useSound.getState().isMuted;
    void (isQuiet ? this.desk.context.suspend() : this.desk.context.resume());
  };

  play(cue: CueName, seconds = 0, seed = 0): void {
    const desk = this.ready();
    if (desk) CUES[cue](desk.effects, desk.context.currentTime + 0.02, seconds, seed);
  }

  /** Hudba čtvrti se vymění na konci taktu; `null` ji nechá doznít. */
  setRegion(region: Region | null): void {
    this.region = region;
    if (region && !this.timer) this.timer = setInterval(() => this.schedule(), CHECK_MS);
    if (!region && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      this.nextBarAt = 0;
    }
  }

  private schedule(): void {
    const desk = this.ready();
    if (!desk || !this.region) return;
    const { currentTime } = desk.context;
    // Po dlouhé pauze se zmeškané takty nedohánějí.
    if (this.nextBarAt < currentTime) this.nextBarAt = currentTime + 0.1;
    while (this.nextBarAt < currentTime + AHEAD) {
      playBar(desk.music, this.region, this.bar, this.nextBarAt);
      this.nextBarAt += barSeconds(this.region);
      this.bar += 1;
    }
  }

  private ready(): Desk | null {
    return this.desk?.context.state === 'running' ? this.desk : null;
  }

  private apply({ effects, music }: SoundSettings): void {
    if (!this.desk) return;
    const { context } = this.desk;
    this.desk.effects.out.gain.setTargetAtTime(effects, context.currentTime, GLIDE);
    this.desk.music.out.gain.setTargetAtTime(music, context.currentTime, GLIDE);
    this.rest();
  }
}

export const speaker = new Speaker();
