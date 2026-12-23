import type { Region } from '../scene/world/terrain.ts';
import { INSTRUMENTS, type InstrumentName, rootOf } from './instruments.ts';
import { barOf, CYCLE, entryOf, INTRO } from './music.ts';

/** Vzorek, který bude potřeba: nástroj a spočítaná výška. */
export type SampleId = readonly [name: InstrumentName, root: number];

/** Rozsahy, ve kterých hrají zvuky událostí ve všech tóninách. */
const CUE_RANGES: readonly (readonly [name: InstrumentName, low: number, high: number])[] = [
  ['wood', 60, 90],
  ['die', 84, 96],
  ['kalimba', 66, 92],
  ['vibes', 59, 92],
  ['piano', 43, 85],
  ['coin', 88, 100],
  ['glass', 60, 100],
  ['marimba', 52, 82],
  ['nylon', 43, 84],
  ['upright', 38, 52],
  ['clarinet', 50, 78],
  ['flute', 67, 88],
  ['horns', 50, 84],
  ['timpani', 36, 54],
  ['cymbal', 60, 60],
  ['tower', 55, 75],
  ['strings', 45, 81],
  ['warm', 45, 75],
  ['whistle', 74, 89],
  ['muted', 45, 60],
];

function unique(ids: readonly SampleId[]): SampleId[] {
  return [...new Map(ids.map((id) => [id.join(), id])).values()];
}

export const cueSamples = (): SampleId[] =>
  unique(
    CUE_RANGES.flatMap(([name, low, high]) =>
      Array.from(
        { length: Math.floor((high - low) / INSTRUMENTS[name].step) + 2 },
        (_, i): SampleId => [name, rootOf(name, Math.min(high, low + i * INSTRUMENTS[name].step))],
      ),
    ),
  );

/** Vše, co zazní v obou kolech skladby. */
export const musicSamples = (region: Region): SampleId[] =>
  unique(
    [
      ...entryOf(region),
      ...Array.from({ length: CYCLE * 2 - INTRO }, (_, i) => barOf(region, INTRO + i)).flat(),
    ].map(({ instrument, pitch }): SampleId => [instrument, rootOf(instrument, pitch)]),
  );
