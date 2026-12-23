import type { Region } from '../scene/world/terrain.ts';
import { entryAfter, INTRO } from './music.ts';

export interface Turn {
  region: Region;
  bar: number;
  /** První takt po změně čtvrti. */
  isEntry: boolean;
}

/** Kratší návštěva by zněla jako přepínání stanic. */
const SHORTEST = 4;
/** Vyměnit skladbu jde jen na konci dvojtaktí, tam se věta nadechne. */
const JOINT = 2;

/**
 * Rozhoduje, který takt zazní příště. Čtvrť si pamatuje, kde skončila, a po návratu pokračuje
 * další frází s melodií; při střídání hráčů proto nezní pořád stejný začátek.
 */
export class Conductor {
  private region: Region | null = null;
  private bar = INTRO;
  private played = 0;
  private readonly entries = new Map<Region, number>();

  get playing(): Region | null {
    return this.region;
  }

  next(wanted: Region): Turn {
    let isEntry = false;
    if (this.region === null) {
      this.region = wanted;
      this.bar = INTRO;
      this.played = 0;
    } else if (
      wanted !== this.region &&
      this.played >= SHORTEST &&
      ((this.bar % JOINT) + JOINT) % JOINT === 0
    ) {
      this.entries.set(this.region, entryAfter(this.bar));
      this.region = wanted;
      this.bar = this.entries.get(wanted) ?? 0;
      this.played = 0;
      isEntry = true;
    }
    const turn = { region: this.region, bar: this.bar, isEntry };
    this.bar += 1;
    this.played += 1;
    return turn;
  }

  /** Po odchodu ze hry začne příště hudba zase předehrou. */
  reset(): void {
    this.region = null;
    this.entries.clear();
  }
}
