import { type Random, seeded } from '../scene/kit/random.ts';
import type { Region } from '../scene/world/terrain.ts';
import type { InstrumentName } from './instruments.ts';
import { type Harmony, readChords, readTune, type TuneNote, voiced } from './notation.ts';
import { type Lead, type Part, type Section, THEMES, type Theme } from './themes.ts';

export { THEMES };

export type Voice = Part['voice'] | 'lead' | 'counter' | 'color';

export interface MusicNote {
  /** Začátek a délka v osminách taktu; šestnáctiny mají poloviny. */
  step: number;
  length: number;
  pitch: number;
  voice: Voice;
  instrument: InstrumentName;
  gain: number;
}

interface Phrase {
  section: 'a' | 'b' | 'rest';
  /** Kterým taktem dílu fráze začíná. */
  from: 0 | 4;
  /** Hustota doprovodu: 0 oddech, 3 vrchol. */
  energy: number;
  /** Pořadí zpěváka; v oddechu nezpívá nikdo. */
  lead?: 0 | 1 | 2;
  /** Druhý hlas pod melodií. */
  hasCounter?: boolean;
}

export const PHRASE = 4;

/** Stavba skladby po čtyřech taktech: téma, oddech, druhý díl, téma s protihlasem, oddech. */
const FORM: readonly Phrase[] = [
  { section: 'a', from: 0, energy: 1, lead: 0 },
  { section: 'a', from: 4, energy: 2, lead: 0 },
  { section: 'rest', from: 0, energy: 0 },
  { section: 'b', from: 0, energy: 2, lead: 1 },
  { section: 'b', from: 4, energy: 3, lead: 1, hasCounter: true },
  { section: 'a', from: 0, energy: 3, lead: 2, hasCounter: true },
  { section: 'a', from: 4, energy: 3, lead: 2, hasCounter: true },
  { section: 'rest', from: 0, energy: 1 },
];
export const CYCLE = FORM.length * PHRASE;
/** Předehra z ticha: takty před nulou, jen podklad a rozklad akordů. */
export const INTRO = -2;
const PRELUDE: Phrase = { section: 'rest', from: 0, energy: 0 };

const phraseOf = (bar: number): Phrase =>
  bar < 0 ? PRELUDE : (FORM[Math.floor(bar / PHRASE) % FORM.length] ?? PRELUDE);

/** Kde má čtvrť příště začít: na začátku další fráze s melodií. */
export function entryAfter(bar: number): number {
  let next = Math.max(0, Math.ceil(bar / PHRASE) * PHRASE);
  while (phraseOf(next).lead === undefined) next += PHRASE;
  return next;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const isInKey = (pitch: number, key: number) => MAJOR.includes((((pitch - key) % 12) + 12) % 12);

const lengthOf = (theme: Theme) => theme.beats * 2;

interface Passage {
  chords: readonly Harmony[];
  hands: readonly number[][];
  tune: readonly TuneNote[];
  counter: readonly TuneNote[];
}

const isDuring = (note: TuneNote, start: number, end: number) =>
  note.start < end && note.start + note.length > start;

/** Protihlas: drží tóny akordu, posouvá se po krocích a vyhýbá se melodii. */
function counterOf(
  chords: readonly Harmony[],
  hands: readonly number[][],
  tune: readonly TuneNote[],
): TuneNote[] {
  let last = 64;
  return chords.flatMap(({ start, length, tones }, index) => {
    const hand = hands[index] ?? [];
    const parts = length > 4 ? 2 : 1;
    return Array.from({ length: parts }, (_, i) => {
      const from = start + (i * length) / parts;
      const until = from + length / parts;
      const above = tune.filter((note) => isDuring(note, from, until));
      let best = last;
      let lowest = Number.POSITIVE_INFINITY;
      for (let pitch = 55; pitch <= 70; pitch++) {
        if (!tones.includes(pitch % 12)) continue;
        const move = Math.abs(pitch - last);
        let cost = move === 0 ? 1.5 : move > 4 ? move + 2 : move * 0.6;
        if (hand.some((tone) => Math.abs(tone - pitch) === 1)) cost += 5;
        for (const note of above) {
          const gap = Math.abs(note.pitch - pitch);
          if (gap % 12 === 0) cost += 2;
          if (gap <= 2 || gap === 13) cost += 5;
        }
        if (cost >= lowest) continue;
        lowest = cost;
        best = pitch;
      }
      last = best;
      return { start: from, length: length / parts, pitch: best };
    });
  });
}

const passages = new Map<Section, Passage>();

function passageOf(theme: Theme, name: Phrase['section']): Passage {
  const section = theme[name];
  const known = passages.get(section);
  if (known) return known;
  const chords = readChords(section.chords, lengthOf(theme));
  const tune = readTune(section.tune, lengthOf(theme));
  // Doprovod uhýbá všem zpěvákům, kteří díl zpívají, každému v jeho poloze.
  const singers = { a: [theme.leads[0], theme.leads[2]], b: [theme.leads[1]], rest: [theme.color] };
  const sung = singers[name].flatMap(({ shift = 0 }) =>
    tune.map((note) => ({ ...note, pitch: note.pitch + shift })),
  );
  const hands = voiced(chords, sung);
  const passage = { chords, hands, tune, counter: counterOf(chords, hands, sung) };
  passages.set(section, passage);
  return passage;
}

/** Návrat tématu není doslovný: průchodné tóny vyplní skoky a dlouhé tóny ozdobí obal. */
function decorated(tune: readonly TuneNote[], key: number, random: Random): TuneNote[] {
  return tune.flatMap((note, i) => {
    const next = tune[i + 1];
    const chance = random();
    const { start, length, pitch } = note;
    const gap = next ? next.pitch - pitch : 0;
    const isJoined = next !== undefined && next.start === start + length;
    if (isJoined && length >= 2 && Math.abs(gap) >= 3 && Math.abs(gap) <= 5 && chance < 0.75) {
      const middle = pitch + Math.round(gap / 2);
      const passing = [middle, middle + 1, middle - 1].find((tone) => isInKey(tone, key));
      if (passing !== undefined && passing !== pitch && passing !== next.pitch) {
        return [
          { start, length: length - 1, pitch },
          { start: start + length - 1, length: 1, pitch: passing },
        ];
      }
    }
    if (length >= 4 && chance < 0.6) {
      const upper = [pitch + 2, pitch + 1].find((tone) => isInKey(tone, key)) ?? pitch;
      return [
        { start, length: 0.5, pitch },
        { start: start + 0.5, length: 0.5, pitch: upper },
        { start: start + 1, length: length - 1, pitch },
      ];
    }
    return [note];
  });
}

interface Cell {
  mark: string;
  step: number;
  /** Délka i s drženými dílky. */
  length: number;
}

function cellsOf(pattern: string, bar: number, barLength: number): Cell[] {
  const bars = pattern.split('|');
  const text = bars[((bar % bars.length) + bars.length) % bars.length] ?? '';
  const size = barLength / text.length;
  const cells: Cell[] = [];
  for (const [i, mark] of [...text].entries()) {
    const last = cells.at(-1);
    if (mark === '-' && last) last.length += size;
    else if (mark !== '.') cells.push({ mark, step: i * size, length: size });
  }
  return cells;
}

const LOUDNESS: Readonly<Record<string, number>> = { x: 1, o: 0.6, "'": 0.32 };

/** Nejhlubší tón basy; pod ním už malé reproduktory nehrají nic. */
const LOWEST_BASS = 31;
const bassOf = ({ bass }: Harmony) => LOWEST_BASS + ((bass - LOWEST_BASS + 120) % 12);

interface Scene {
  theme: Theme;
  barLength: number;
  bar: number;
  /** Akordy taktu s rukou doprovodu; začátky se počítají od začátku taktu. */
  chords: readonly (Harmony & { hand: readonly number[] })[];
  /** Basa příštího taktu. */
  next: number;
}

const chordAt = ({ chords }: Scene, step: number) =>
  chords.findLast((chord) => chord.start <= step) ?? chords[0];

function bassLine(scene: Scene, part: Part): MusicNote[] {
  const { theme, chords, bar, barLength, next } = scene;
  const cells = cellsOf(part.pattern, bar, barLength);
  // Nový akord musí mít svůj základní tón, i když v rytmu zrovna je pomlka.
  for (const { start, length } of chords) {
    if (cells.some((cell) => cell.step === start)) continue;
    const held = cells.findLast((cell) => cell.step < start);
    if (held) held.length = Math.min(held.length, start - held.step);
    const after = cells.find((cell) => cell.step > start)?.step ?? start + length;
    cells.push({ mark: 'R', step: start, length: Math.min(length, after - start) });
  }
  return cells.flatMap(({ mark, step, length }) => {
    const chord = chordAt(scene, step);
    if (!chord) return [];
    const root = bassOf(chord);
    const isStart = chord.start === step;
    let pitch = root;
    if (!isStart && mark === '8') pitch += 12;
    else if (!isStart && mark === '3') pitch += chord.third;
    else if (!isStart && mark === '7') {
      const seventh = chord.tones.map((tone) => (tone - chord.bass + 12) % 12);
      pitch += seventh.find((tone) => tone >= 9) ?? 12;
    } else if (!isStart && mark === '5') {
      pitch += root + chord.fifth > 48 ? chord.fifth - 12 : chord.fifth;
    } else if (!isStart && mark === '>') {
      const side = next > root ? -1 : 1;
      pitch = isInKey(next + side, theme.key) ? next + side : next + side * 2;
    }
    const gain = part.gain * (step === 0 ? 1 : 0.86);
    return [{ step, length, pitch, voice: 'bass', instrument: part.instrument, gain }];
  });
}

function chordsOf(scene: Scene, part: Part): MusicNote[] {
  const { voice, instrument, gain } = part;
  if (voice === 'pad') {
    return scene.chords.flatMap(({ hand, start, length }) =>
      hand.map((pitch) => ({ step: start, length, pitch, voice, instrument, gain })),
    );
  }
  return cellsOf(part.pattern, scene.bar, scene.barLength).flatMap((cell): MusicNote[] => {
    const { mark, step, length } = cell;
    const chord = chordAt(scene, step);
    if (!chord) return [];
    const { hand } = chord;
    const end = chord.start + chord.length;
    if (voice === 'keys') {
      const force = gain * (LOUDNESS[mark] ?? 1);
      const held = Math.min(length, end - step);
      return hand.map((pitch) => ({ step, length: held, pitch, voice, instrument, gain: force }));
    }
    const order = Number(mark);
    const tone = hand[order % hand.length];
    if (tone === undefined) return [];
    const pitch = tone + 12 * Math.floor(order / hand.length);
    // Struny se nechávají znít, dokud nepřijde další akord.
    const accent = step % 2 === 0 ? 1 : 0.8;
    return [{ step, length: end - step, pitch, voice, instrument, gain: gain * accent }];
  });
}

function drumsOf({ bar, barLength }: Scene, part: Part): MusicNote[] {
  return cellsOf(part.pattern, bar, barLength).map(({ mark, step, length }) => ({
    step,
    length,
    pitch: part.shift ?? 60,
    voice: 'drums',
    instrument: part.instrument,
    gain: part.gain * (LOUDNESS[mark] ?? 1),
  }));
}

function tuneIn(
  notes: readonly TuneNote[],
  start: number,
  barLength: number,
  voice: Voice,
  { instrument, gain, shift = 0 }: Lead,
): MusicNote[] {
  return notes.flatMap((note) => {
    const step = note.start - start;
    if (step < 0 || step >= barLength) return [];
    // Těžké doby a dlouhé tóny nesou frázi, drobné mezi nimi jsou lehčí.
    const accent = (step % 2 === 0 ? 1 : 0.86) * (note.length >= 2 ? 1 : 0.88);
    return [
      {
        step,
        length: note.length,
        pitch: note.pitch + shift,
        voice,
        instrument,
        gain: gain * accent,
      },
    ];
  });
}

const REGIONS = Object.keys(THEMES) as Region[];
const randomFor = (region: Region, bar: number): Random =>
  seeded((bar + 64) * 7919 + REGIONS.indexOf(region) * 104_729);

/** Odpověď v pauze melodie: tři stoupající tóny akordu na konci taktu. */
function answerOf(scene: Scene, tune: readonly TuneNote[], start: number, random: Random) {
  const { barLength, theme } = scene;
  const from = barLength - 3;
  const isQuiet = !tune.some((note) => note.start > start + 2 && note.start < start + barLength);
  const chord = chordAt(scene, from);
  if (!isQuiet || !chord || random() > 0.7) return [];
  const above = chord.hand.map((pitch) => pitch + 12).filter((pitch) => pitch <= 84);
  const notes = above.slice(-3).map((pitch, i) => ({ start: start + from + i, length: 1, pitch }));
  return tuneIn(notes, start, barLength, 'color', theme.color);
}

/** Rozklad akordu, který by se s melodií otřel o půltón, uhne o oktávu níž. */
function yielding(note: MusicNote, sung: readonly MusicNote[]): MusicNote {
  const isRubbing = sung.some(
    ({ step, length, pitch }) =>
      note.step >= step && note.step < step + length && Math.abs(note.pitch - pitch) === 1,
  );
  return isRubbing ? { ...note, pitch: note.pitch - 12 } : note;
}

/** Noty jednoho taktu; stejný takt zní vždy stejně. Záporné takty jsou předehra. */
export function barOf(region: Region, bar: number): MusicNote[] {
  const theme = THEMES[region];
  const phrase = phraseOf(bar);
  const { section, from, energy, lead, hasCounter } = phrase;
  const barLength = lengthOf(theme);
  const inPhrase = ((bar % PHRASE) + PHRASE) % PHRASE;
  const passage = passageOf(theme, section);
  const start = (from + inPhrase) * barLength;

  const following = passageOf(theme, phraseOf(bar + 1).section);
  const nextStart =
    inPhrase === PHRASE - 1 ? phraseOf(bar + 1).from * barLength : start + barLength;
  const nextChord = following.chords.find((chord) => chord.start === nextStart);
  const scene: Scene = {
    theme,
    barLength,
    bar,
    chords: passage.chords.flatMap((chord, i) =>
      chord.start >= start && chord.start < start + barLength
        ? [{ ...chord, start: chord.start - start, hand: passage.hands[i] ?? [] }]
        : [],
    ),
    next: nextChord ? bassOf(nextChord) : LOWEST_BASS,
  };

  const isFillBar = inPhrase === PHRASE - 1;
  const notes = theme.parts.flatMap((part) => {
    const { from: low = 0, upTo = 3, isFill = false } = part;
    if (energy < low || energy > upTo || (isFill && !isFillBar)) return [];
    if (part.voice === 'bass') return bar < 0 ? [] : bassLine(scene, part);
    return part.voice === 'drums' ? drumsOf(scene, part) : chordsOf(scene, part);
  });
  if (bar < 0) return notes;

  const random = randomFor(region, bar);
  if (lead === undefined) {
    return [...notes, ...tuneIn(passage.tune, start, barLength, 'color', theme.color)];
  }
  // V dalším kole si zpěváci krajních dílů vymění místo.
  const cycle = Math.floor(bar / CYCLE);
  const singer = theme.leads[cycle % 2 === 1 && lead !== 1 ? ((2 - lead) as 0 | 2) : lead];
  const isReturn = lead === 2 || cycle > 0;
  const tune = isReturn
    ? decorated(passage.tune, theme.key, randomFor(region, bar - inPhrase))
    : passage.tune;
  const sung = tuneIn(tune, start, barLength, 'lead', singer);
  return [
    ...notes.map((note) => (note.voice === 'arp' ? yielding(note, sung) : note)),
    ...sung,
    ...(hasCounter
      ? tuneIn(passage.counter, start, barLength, 'counter', { instrument: 'strings', gain: 1 })
      : []),
    ...answerOf(scene, tune, start, random),
  ];
}

const stepSeconds = (region: Region): number => 30 / THEMES[region].tempo;

export const barSeconds = (region: Region): number =>
  lengthOf(THEMES[region]) * stepSeconds(region);

interface Place {
  gain: number;
  /** Místo mezi reproduktory: -1 vlevo, 1 vpravo. */
  pan: number;
  /** Kolik jde do dozvuku a do ozvěny v rytmu. */
  room: number;
  echo: number;
}

/** Melodie vede, podklad a bicí jsou pod ní. Basa stojí uprostřed a nasucho, jinak by hučela. */
const VOICES: Readonly<Record<Exclude<Voice, 'drums'>, Place>> = {
  pad: { gain: 0.062, pan: 0, room: 0.35, echo: 0 },
  keys: { gain: 0.135, pan: 0.12, room: 0.22, echo: 0.06 },
  arp: { gain: 0.125, pan: -0.36, room: 0.22, echo: 0.16 },
  bass: { gain: 0.22, pan: 0, room: 0.02, echo: 0 },
  lead: { gain: 0.25, pan: 0.05, room: 0.3, echo: 0.2 },
  counter: { gain: 0.075, pan: -0.15, room: 0.4, echo: 0 },
  color: { gain: 0.21, pan: 0.42, room: 0.45, echo: 0.3 },
};

const DRUMS = 0.17;
const DRUM_PLACES: Partial<Record<InstrumentName, Pick<Place, 'pan' | 'room'>>> = {
  kick: { pan: 0, room: 0.02 },
  snap: { pan: 0.04, room: 0.24 },
  hat: { pan: -0.3, room: 0.08 },
  shaker: { pan: 0.38, room: 0.1 },
  rim: { pan: -0.35, room: 0.22 },
  conga: { pan: 0.28, room: 0.2 },
  wood: { pan: 0.5, room: 0.3 },
};
const ANYWHERE = { pan: 0, room: 0.14 } as const;

/** Houpání posune druhou z dvojice not. */
function swung(step: number, { swing }: Theme): number {
  if (!swing) return step;
  const pair = swing.grid * 2;
  const base = Math.floor(step / pair) * pair;
  const share = (step - base) / pair;
  const moved =
    share < 0.5 ? share * 2 * swing.share : swing.share + (share - 0.5) * 2 * (1 - swing.share);
  return base + moved * pair;
}

/** Nota tak, jak ji hráč opravdu zahraje. */
export interface PlayedNote extends Place {
  instrument: InstrumentName;
  pitch: number;
  /** Sekundy od začátku taktu; nadechnutí před novou čtvrtí je záporné. */
  at: number;
  /** Bez délky nástroj dozní sám. */
  length?: number;
}

/** Elektrické piano se pomalu přelévá mezi reproduktory, jako u skutečného komba. */
const SWAY = { depth: 0.3, speed: 0.8 } as const;

/** Provedení taktu: houpání, drobné nepřesnosti a místo v prostoru. Stejný takt zní vždy stejně. */
export function performanceOf(region: Region, bar: number): PlayedNote[] {
  const theme = THEMES[region];
  const beat = stepSeconds(region);
  const random = randomFor(region, bar + 4096);
  return barOf(region, bar).map((note) => {
    const { voice, instrument, step } = note;
    const start = swung(step, theme);
    // Živý hráč netrefí každou notu stejně; basa a bicí drží rytmus pevněji.
    const loose = voice === 'bass' || voice === 'drums' ? 0.003 : 0.008;
    const late = voice === 'pad' ? 0 : random() * 2 * loose;
    const at = start * beat + late;
    const force = note.gain * (0.88 + random() * 0.24) * theme.level;
    if (voice === 'drums') {
      const place = DRUM_PLACES[instrument] ?? ANYWHERE;
      const pitch = note.pitch + (random() - 0.5) * 0.7;
      return { ...place, instrument, pitch, at, gain: DRUMS * force, echo: 0 };
    }
    const place = VOICES[voice];
    const sway =
      instrument === 'piano'
        ? SWAY.depth * Math.sin(2 * Math.PI * SWAY.speed * (bar * barSeconds(region) + at))
        : 0;
    return {
      ...place,
      instrument,
      pitch: note.pitch,
      at,
      gain: place.gain * force,
      pan: place.pan + sway,
      length: (swung(step + note.length, theme) - start) * beat,
    };
  });
}

/** Nadechnutí před první dobou nové čtvrti: šum činelu a pět tónů, které připraví novou tóninu. */
export function entryOf(region: Region): PlayedNote[] {
  const place = { room: 0.45, echo: 0.2 };
  return [
    { ...place, instrument: 'swell', pitch: 60, at: -0.9, gain: 0.05, pan: 0.2 },
    ...[67, 69, 72, 74, 76].map((tone, i) => ({
      ...place,
      instrument: 'glass' as const,
      pitch: tone + keyShift(region),
      at: -0.5 + i * 0.09,
      gain: 0.03 + i * 0.006,
      pan: 0.5 - i * 0.2,
    })),
  ];
}

/** Vzdálenost ozvěny: tři šestnáctiny. */
export const echoSeconds = (region: Region): number => stepSeconds(region) * 1.5;

/** O kolik půltónů posunout zvuky zapsané v C dur, aby ladily s hudbou čtvrti. */
export function keyShift(region: Region | null): number {
  const key = region ? THEMES[region].key : 0;
  return key > 6 ? key - 12 : key;
}
