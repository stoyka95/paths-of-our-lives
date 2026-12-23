/** Čtení zápisu skladeb z `themes.ts`: nápěvy, akordy a jejich rozložení do rukou hráče. */

export interface TuneNote {
  /** Začátek a délka v osminách od začátku dílu. */
  start: number;
  length: number;
  pitch: number;
}

export interface Harmony {
  start: number;
  length: number;
  /** Výška basu, 0 až 11. */
  bass: number;
  /** Tóny akordu, 0 až 11. */
  tones: readonly number[];
  /** Nejvhodnější výška kvinty nad basem v půltónech. */
  fifth: number;
  third: number;
}

const LETTERS: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const classOf = (name: string): number => {
  const sign = name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0;
  return ((LETTERS[name[0] ?? 'C'] ?? 0) + sign + 12) % 12;
};

export function pitchOf(name: string): number {
  const octave = Number(name.at(-1));
  const letter = name.slice(0, -1);
  const sign = letter[1] === '#' ? 1 : letter[1] === 'b' ? -1 : 0;
  return (octave + 1) * 12 + (LETTERS[letter[0] ?? 'C'] ?? 0) + sign;
}

/** Bohatší akordy vynechávají základní tón, ten hraje basa. */
const QUALITIES: Readonly<Record<string, readonly number[]>> = {
  '': [0, 4, 7],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  add9: [2, 4, 7, 0],
  maj7: [4, 7, 11, 2],
  m7: [0, 3, 7, 10],
  m9: [3, 7, 10, 2],
  '7': [0, 4, 7, 10],
  '9': [4, 7, 10, 2],
  '13': [4, 9, 10, 2],
  '7b9': [4, 7, 10, 1],
  '7sus': [5, 7, 10, 0],
  sus: [0, 5, 7],
};

const barsOf = (text: string): string[] => text.split('|').map((bar) => bar.trim());

export function readTune(text: string, barLength: number): TuneNote[] {
  const notes: TuneNote[] = [];
  let current: TuneNote | null = null;
  for (const [i, bar] of barsOf(text).entries()) {
    const cells = bar.split(/\s+/);
    const cell = barLength / cells.length;
    for (const [j, token] of cells.entries()) {
      if (token === '-') {
        if (current) current.length += cell;
      } else if (token === '.') current = null;
      else {
        current = { start: i * barLength + j * cell, length: cell, pitch: pitchOf(token) };
        notes.push(current);
      }
    }
  }
  return notes;
}

export function readChords(text: string, barLength: number): Harmony[] {
  return barsOf(text).flatMap((bar, i) => {
    const names = bar.split(/\s+/);
    const length = barLength / names.length;
    return names.map((name, j) => {
      const [, letter = 'C', quality = '', bass] =
        /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name) ?? [];
      const shape = QUALITIES[quality];
      if (!shape) throw new Error(`Neznámý akord ${name}.`);
      const root = classOf(letter);
      const low = bass ? classOf(bass) : root;
      const tones = shape.map((tone) => (root + tone) % 12);
      const above = (tone: number) => (tone - low + 12) % 12;
      const third = tones.map(above).find((tone) => tone >= 3 && tone <= 5) ?? 7;
      // Bohaté akordy kvintu vynechávají, čistá kvinta nad základním tónem ale sedí vždy.
      const fifth = low === root ? 7 : (tones.map(above).find((tone) => tone >= 7) ?? 12);
      return { start: i * barLength + j * length, length, bass: low, tones, third, fifth };
    });
  });
}

/** Kde leží ruce doprovodu: pod melodií a nad basou. */
const HAND = { low: 50, high: 70, middle: 60.5 } as const;

function* spreads(tones: readonly number[]): Generator<number[]> {
  const [tone, ...rest] = tones;
  if (tone === undefined) {
    yield [];
    return;
  }
  for (const others of spreads(rest)) {
    for (let pitch = HAND.low + ((tone - HAND.low + 120) % 12); pitch <= HAND.high; pitch += 12) {
      yield [pitch, ...others];
    }
  }
}

/** Půltón a malá nona proti drženému tónu melodie drhnou. */
const isRough = (gap: number) => gap === 1 || gap === 13;

function strain(
  hand: readonly number[],
  before: readonly number[],
  above: readonly number[],
): number {
  let cost =
    Math.abs(hand.reduce((sum, pitch) => sum + pitch, 0) / hand.length - HAND.middle) * 0.8;
  for (const [i, pitch] of hand.entries()) {
    const gap = pitch - (hand[i - 1] ?? pitch - 4);
    // Dva sousední půltóny drhnou, v hloubce je drsná už sekunda; příliš velká mezera zní prázdně.
    if (gap === 1) cost += 7;
    else if (gap === 2 && pitch < 58) cost += 3;
    else if (gap > 9) cost += gap - 9;
    if (hand.some((other) => pitch - other === 13)) cost += 7;
    if (above.some((tone) => isRough(tone - pitch) || pitch - tone === 1)) cost += 12;
    if (before.length > 0) cost += Math.min(...before.map((old) => Math.abs(old - pitch)));
  }
  for (const old of before) cost += Math.min(...hand.map((pitch) => Math.abs(pitch - old))) * 0.5;
  return cost;
}

/** Tóny melodie, které nad akordem opravdu leží; krátké průchodné tóny nevadí. */
const heldDuring = ({ start, length }: Harmony, tune: readonly TuneNote[]): number[] =>
  tune.flatMap((note) => {
    const isHeard = note.start < start + length && note.start + note.length > start;
    return isHeard && (note.length >= 1.5 || note.start % 2 === 0) ? [note.pitch] : [];
  });

/**
 * Rozloží akordy tak, aby se hlasy mezi nimi posouvaly co nejméně a nedrhly s melodií `tune`.
 * Když to jinak nejde, jeden tón z plného akordu vynechá.
 */
export function voiced(chords: readonly Harmony[], tune: readonly TuneNote[]): number[][] {
  let before: readonly number[] = [];
  return chords.map((chord) => {
    const { tones } = chord;
    const above = heldDuring(chord, tune);
    const choices = [
      tones,
      ...(tones.length > 3 ? tones.map((_, i) => tones.toSpliced(i, 1)) : []),
    ];
    let best: number[] = [];
    let lowest = Number.POSITIVE_INFINITY;
    for (const choice of choices) {
      for (const candidate of spreads(choice)) {
        const hand = candidate.toSorted((a, b) => a - b);
        const cost = strain(hand, before, above) + (choice === tones ? 0 : 9);
        if (cost >= lowest) continue;
        lowest = cost;
        best = hand;
      }
    }
    before = best;
    return best;
  });
}
