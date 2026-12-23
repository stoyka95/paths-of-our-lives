import type { Region } from '../scene/world/terrain.ts';
import type { InstrumentName } from './instruments.ts';

/**
 * Zápis skladeb. Hlavní motiv hry zní v C dur `mi re mi sol, do | la – sol`: zvědavé otočení,
 * krok zpátky a skok vzhůru. Každá čtvrť ho v dílu A hraje jinak a v dílu B má melodii vlastní.
 *
 * Nápěv: takty dělí `|`, takt se dělí na stejně dlouhé dílky, `-` tón drží a `.` je pomlka.
 * Akordy: takt má jeden nebo dva, za lomítkem je jiný bas.
 */
export interface Section {
  chords: string;
  tune: string;
}

/**
 * Rytmus nástroje, jeden znak na dílek taktu; víc taktů dělí `|` a střídají se. `-` drží a `.` mlčí.
 * Doprovod: `x` silně, `o` slabě, `'` šeptem. Rozklad: pořadí tónu v akordu. Basa: `R` základní
 * tón, `3`, `5`, `7`, `8` oktáva a `>` krok k dalšímu akordu.
 */
export interface Part {
  voice: 'pad' | 'keys' | 'arp' | 'bass' | 'drums';
  instrument: InstrumentName;
  pattern: string;
  gain: number;
  /** Od které a do které hustoty hraje: 0 oddech, 3 vrchol. */
  from?: number;
  upTo?: number;
  /** Jen v posledním taktu fráze. */
  isFill?: boolean;
  /** Posun v půltónech; u bicích přímo výška. */
  shift?: number;
}

export interface Lead {
  instrument: InstrumentName;
  gain: number;
  shift?: number;
}

export interface Theme {
  /** Dob za minutu. */
  tempo: number;
  beats: 3 | 4;
  /** Vyrovnání hlasitosti čtvrtí mezi sebou. */
  level: number;
  /** Základní tón durové stupnice, 0 je C; mollové čtvrti mají příbuznou durovou. */
  key: number;
  /** Houpání: dílek v osminách a podíl, který dostane první z dvojice. */
  swing?: { grid: 0.5 | 1; share: number };
  a: Section;
  b: Section;
  rest: Section;
  /** Kdo zpívá díl A, B a návrat A. */
  leads: readonly [Lead, Lead, Lead];
  /** Kdo odpovídá v pauzách a hraje v oddechu. */
  color: Lead;
  parts: readonly Part[];
}

export const THEMES: Readonly<Record<Region, Theme>> = {
  /** Kampus: svěží a zvídavý, motiv v nejprostší podobě. */
  campus: {
    tempo: 104,
    beats: 4,
    level: 1.47,
    key: 5,
    a: {
      chords: 'F | Bbmaj7 | Dm7 | C7sus | Bbmaj7 | Am7 | Gm7 C7 | F6',
      tune: `A4 G4 A4 - C5 - - F4 | D5 - - C5 - - - . | A4 G4 A4 - C5 - - F4 | G4 - - - . C4 F4 G4
        | A4 G4 A4 - C5 - - D5 | E5 - D5 - C5 - A4 - | Bb4 - A4 - G4 - E4 - | F4 - - - . . . .`,
    },
    b: {
      chords: 'Dm7 | G7 | Gm7 | C7 | Fmaj7 | Bbmaj7 | Gm7 C7 | F',
      tune: `D5 . F5 D5 . C5 . A4 | B4 - D5 - . B4 . G4 | Bb4 . D5 Bb4 . A4 . G4 | C5 - - - E5 - C5 -
        | E5 . F5 E5 . C5 . A4 | D5 - - C5 - - Bb4 - | A4 - Bb4 - C5 - E4 - | F4 - - - . . . .`,
    },
    rest: {
      chords: 'Bbmaj7 | Am7 | Gm7 | C7sus',
      tune: 'A5 . F5 . C5 . . . | G5 . E5 . C5 . . . | D5 . Bb4 . G4 . A4 . | C5 - - - . . . .',
    },
    leads: [
      { instrument: 'kalimba', gain: 0.9, shift: 12 },
      { instrument: 'marimba', gain: 1 },
      { instrument: 'flute', gain: 0.62 },
    ],
    color: { instrument: 'glass', gain: 0.4 },
    parts: [
      { voice: 'pad', instrument: 'warm', pattern: 'x', gain: 0.8 },
      { voice: 'arp', instrument: 'nylon', pattern: '0213.213|0213.232', gain: 0.62 },
      { voice: 'keys', instrument: 'piano', pattern: '..o-..x-|..o-.x-.', gain: 0.5, from: 1 },
      { voice: 'bass', instrument: 'upright', pattern: 'R---5---', gain: 0.8, upTo: 0 },
      { voice: 'bass', instrument: 'upright', pattern: 'R--5--8-|R--R--5>', gain: 1, from: 1 },
      { voice: 'drums', instrument: 'shaker', pattern: "o'x'o'x'", gain: 0.5, from: 1 },
      { voice: 'drums', instrument: 'kick', pattern: 'x...o...|x..o....', gain: 0.75, from: 2 },
      { voice: 'drums', instrument: 'snap', pattern: '..x...x.', gain: 0.55, from: 2 },
      {
        voice: 'drums',
        instrument: 'wood',
        pattern: 'x..x..x.|..x.x...',
        gain: 0.3,
        from: 3,
        shift: 77,
      },
      {
        voice: 'drums',
        instrument: 'wood',
        pattern: '....x.ox',
        gain: 0.42,
        from: 2,
        shift: 72,
        isFill: true,
      },
    ],
  },
  /** Centrum: živý groove v dórské náladě, flétna nad elektrickým pianem. */
  center: {
    tempo: 98,
    beats: 4,
    level: 1.39,
    key: 10,
    swing: { grid: 0.5, share: 0.57 },
    a: {
      chords: 'Gm9 | C9 | Gm9 | C9 | Ebmaj7 | Dm7 | Cm7 F9 | Bbmaj7 D7',
      tune: `Bb4 - A4 Bb4 - - D5 - - - G4 - - - . . | . . E5 - - D5 - - - - . . G4 - A4 -
        | Bb4 - A4 Bb4 - - D5 - - - G4 - - - . . | . . G4 - - A4 - - - - - - . . . .
        | Bb4 - A4 Bb4 - - D5 - - - G5 - - - - - | F5 - - - D5 - C5 - - - A4 - - - . .
        | G4 - - Bb4 - - C5 - A4 - - G4 - - F4 - | D5 - - - - - . . F#4 - - A4 - - C5 -`,
    },
    b: {
      chords: 'Ebmaj7 | F9 | Dm7 | Gm7 | Ebmaj7 | F9 | Bbmaj7 | D7sus D7',
      tune: `G5 - - - - - F5 - - - D5 - - - . . | . . C5 - D5 - F5 - - - G5 - - - . .
        | A5 - - - - - F5 - - - D5 - - - . . | . . D5 - F5 - G5 - - - F5 - D5 - Bb4 -
        | C5 - - D5 - - F5 - - - G5 - - - - - | F5 - - Eb5 - - C5 - - - A4 - - - . .
        | D5 - - - F5 - - - A5 - - - G5 - F5 - | G5 - - - D5 - - - F#5 - - - D5 - A4 -`,
    },
    rest: {
      chords: 'Gm9 | C9 | Ebmaj7 | D7sus',
      tune: `. . . . D5 - - - F5 - - - A5 - - - | G5 - - - - - E5 - - - - - . . . .
        | . . . . D5 - - - F5 - - - G5 - - - | G5 - - - - - D5 - - - C5 - - - . .`,
    },
    leads: [
      { instrument: 'flute', gain: 0.88 },
      { instrument: 'vibes', gain: 0.9, shift: -12 },
      { instrument: 'piano', gain: 0.95 },
    ],
    color: { instrument: 'vibes', gain: 0.5 },
    parts: [
      { voice: 'pad', instrument: 'strings', pattern: 'x', gain: 0.5 },
      {
        voice: 'keys',
        instrument: 'piano',
        pattern: 'x-....o-..x-....|x-....o-..x-..o-',
        gain: 0.62,
      },
      { voice: 'arp', instrument: 'muted', pattern: '..2.3..2..1.2..3', gain: 0.85, from: 2 },
      { voice: 'bass', instrument: 'bass', pattern: 'R-------5-----8-', gain: 0.85, upTo: 0 },
      {
        voice: 'bass',
        instrument: 'bass',
        pattern: 'R-.R..8...5.7.>.|R-.R..8.R...5.>.',
        gain: 1,
        from: 1,
      },
      {
        voice: 'drums',
        instrument: 'kick',
        pattern: 'x.....x...x.....|x.....x..ox.....',
        gain: 0.9,
        from: 1,
      },
      { voice: 'drums', instrument: 'snap', pattern: '....x.......x...', gain: 0.7, from: 1 },
      {
        voice: 'drums',
        instrument: 'hat',
        pattern: "x.o.x.o.x.o.x'o'",
        gain: 0.42,
        from: 1,
      },
      { voice: 'drums', instrument: 'shaker', pattern: "o'x'o'x'o'x'o'x'", gain: 0.4, from: 3 },
      {
        voice: 'drums',
        instrument: 'conga',
        pattern: '..........o.xox.',
        gain: 0.5,
        from: 2,
        shift: 60,
        isFill: true,
      },
    ],
  },
  /** Finanční čtvrť: elegantní swing, kráčející basa a metličky. */
  finance: {
    tempo: 112,
    beats: 4,
    level: 1.38,
    key: 3,
    swing: { grid: 1, share: 0.62 },
    a: {
      chords: 'Ebmaj7 | Cm7 | Fm9 | Bb13 | Abmaj7 | Gm7 C7b9 | Fm7 Bb7 | Eb6 Bb7sus',
      tune: `G4 F4 G4 - Bb4 - - Eb4 | C5 - - Bb4 - - . G4 | Ab4 G4 Ab4 - C5 - - F4
        | D5 - - C5 - - . Bb4 | C5 Bb4 C5 - Eb5 - - Ab4 | D5 - Bb4 - Db5 - C5 Bb4
        | Ab4 - C5 - Bb4 - Ab4 F4 | G4 - Eb4 - . . . .`,
    },
    b: {
      chords: 'Abmaj7 | Abm6 | Gm7 | C7 | Fm7 | Bb7 | Ebmaj7 | Bb7sus',
      tune: `Eb5 - - - C5 - Eb5 - | F5 - - Eb5 - - B4 - | D5 - - - Bb4 - D5 - | E5 - - D5 - - Bb4 -
        | C5 - - - Ab4 - C5 - | D5 - - C5 - - Ab4 - | G4 - Bb4 - D5 - F5 - | Eb5 - - - . . . .`,
    },
    rest: {
      chords: 'Fm9 | Bb13 | Ebmaj7 | C7b9',
      tune: `. . G5 - Eb5 - C5 - | . . F5 - D5 - C5 - | . . D5 - Bb4 - G4 -
        | Bb4 - - - Db5 - E5 -`,
    },
    leads: [
      { instrument: 'vibes', gain: 1 },
      { instrument: 'clarinet', gain: 0.6 },
      { instrument: 'nylon', gain: 1.1 },
    ],
    color: { instrument: 'piano', gain: 0.55 },
    parts: [
      { voice: 'pad', instrument: 'strings', pattern: 'x', gain: 0.45 },
      { voice: 'keys', instrument: 'piano', pattern: 'x--o-...|...x-...', gain: 0.55 },
      { voice: 'bass', instrument: 'upright', pattern: 'R---5---', gain: 0.95, upTo: 0 },
      { voice: 'bass', instrument: 'upright', pattern: 'R-3-5->-|R-5-8->-', gain: 1, from: 1 },
      { voice: 'drums', instrument: 'brush', pattern: 'o...o...', gain: 0.6 },
      { voice: 'drums', instrument: 'sweep', pattern: '..x...x.', gain: 0.5, from: 1 },
      { voice: 'drums', instrument: 'hat', pattern: 'x.xox.xo', gain: 0.34, from: 1 },
      { voice: 'drums', instrument: 'kick', pattern: 'o...o...', gain: 0.4, from: 2 },
      { voice: 'drums', instrument: 'rim', pattern: '......x.|...x....', gain: 0.4, from: 3 },
    ],
  },
  /** Předměstí: hřejivá ukolébavka na kytaru a piano. */
  suburb: {
    tempo: 84,
    beats: 4,
    level: 1.51,
    key: 0,
    a: {
      chords: 'C | Fmaj7 | Am7 | G7sus | Fmaj7 | Em7 | Dm7 G7 | Cadd9',
      tune: `E5 - D5 E5 G5 - C5 - | A5 - - - G5 - - - | E5 - D5 E5 G5 - C5 - | D5 - - - . . G4 -
        | E5 - D5 E5 G5 - C6 - | B5 - A5 - G5 - E5 - | F5 - E5 - D5 - B4 - | C5 - - - - - . .`,
    },
    b: {
      chords: 'Am7 | Em7 | Fmaj7 | Cmaj7 | Fmaj7 | Fm6 | Em7 A7 | Dm7 G7',
      tune: `C5 - - B4 C5 - E5 - | D5 - - B4 - - G4 - | A4 - - G4 A4 - C5 - | B4 - - G4 - - E4 -
        | G4 - A4 - C5 - E5 - | D5 - - - C5 - Ab4 - | G4 - B4 - C#5 - E5 - | F5 - - D5 B4 - - -`,
    },
    rest: {
      chords: 'Fmaj7 | Em7 | Dm7 | G7sus',
      tune: `E5 - - - A4 - C5 - | D5 - - - G4 - B4 - | C5 - - - F4 - A4 - | D5 - - - - - . .`,
    },
    leads: [
      { instrument: 'piano', gain: 1, shift: -12 },
      { instrument: 'clarinet', gain: 0.62 },
      { instrument: 'flute', gain: 0.6 },
    ],
    color: { instrument: 'kalimba', gain: 0.55 },
    parts: [
      { voice: 'pad', instrument: 'warm', pattern: 'x', gain: 0.95 },
      { voice: 'arp', instrument: 'nylon', pattern: '02132131|02132312', gain: 0.85 },
      { voice: 'bass', instrument: 'bass', pattern: 'R-------', gain: 0.8, upTo: 0 },
      { voice: 'bass', instrument: 'bass', pattern: 'R-----5-|R---5-8-', gain: 0.9, from: 1 },
      { voice: 'keys', instrument: 'piano', pattern: '..o---o-', gain: 0.5, from: 2 },
      { voice: 'drums', instrument: 'kick', pattern: 'x...o...|x..o....', gain: 0.6, from: 2 },
      { voice: 'drums', instrument: 'sweep', pattern: '..x...x.', gain: 0.45, from: 2 },
      { voice: 'drums', instrument: 'shaker', pattern: 'o.x.o.x.', gain: 0.45, from: 1 },
      { voice: 'drums', instrument: 'shaker', pattern: ".'.'.'.'", gain: 0.45, from: 3 },
    ],
  },
  /** Techpark: moderní elektronika, rozklad v šestnáctinách a motiv v moll. */
  techpark: {
    tempo: 112,
    beats: 4,
    level: 1.47,
    key: 0,
    a: {
      chords: 'Am9 | Fmaj7 | Dm7 | Em7 | Am9 | Fmaj7 | Cmaj7 | G6',
      tune: `C5 - B4 C5 - - E5 - | - - A4 - - - - - | F5 - - E5 - - - - | . . B4 - D5 - - -
        | C5 - B4 C5 - - E5 - | - - A5 - - - G5 - | E5 - - - G5 - - - | D5 - - - B4 - - -`,
    },
    b: {
      chords: 'Fmaj7 | G6 | Am9 | Cmaj7 | Fmaj7 | G6 | Esus | E7',
      tune: `A5 - - G5 - - E5 - | D5 - - E5 - - G5 - | E5 - - - C5 - B4 - | G4 - - - B4 - D5 -
        | A4 - - C5 - - E5 - | D5 - - G5 - - E5 - | E5 - - - A5 - - - | G#5 - - - E5 - B4 -`,
    },
    rest: {
      chords: 'Am9 | Fmaj7 | Cmaj7 | G6',
      tune: `E5 - - - . . B4 - | C5 - - - . . A4 - | B4 - - - . . G4 - | D5 - - - - - . .`,
    },
    leads: [
      { instrument: 'neon', gain: 0.62 },
      { instrument: 'vibes', gain: 0.95 },
      { instrument: 'neon', gain: 0.62 },
    ],
    color: { instrument: 'glass', gain: 0.45 },
    parts: [
      { voice: 'pad', instrument: 'air', pattern: 'x', gain: 0.75 },
      {
        voice: 'arp',
        instrument: 'pulse',
        pattern: '0123432101234321|0213243102132431',
        gain: 0.5,
      },
      { voice: 'bass', instrument: 'deep', pattern: 'R-------', gain: 0.8, upTo: 0 },
      {
        voice: 'bass',
        instrument: 'deep',
        pattern: 'R..R..R...R.8.5.',
        gain: 0.9,
        from: 1,
      },
      { voice: 'drums', instrument: 'kick', pattern: 'x...x...', gain: 0.8, from: 1, upTo: 1 },
      { voice: 'drums', instrument: 'kick', pattern: 'x.x.x.x.', gain: 0.9, from: 2 },
      { voice: 'drums', instrument: 'snap', pattern: '..x...x.', gain: 0.6, from: 2 },
      { voice: 'drums', instrument: 'hat', pattern: '.x.x.x.x', gain: 0.5, from: 1 },
      { voice: 'drums', instrument: 'shaker', pattern: "o'x'o'x'o'x'o'x'", gain: 0.34, from: 3 },
      {
        voice: 'drums',
        instrument: 'wood',
        pattern: '........x..x..x.',
        gain: 0.35,
        from: 2,
        shift: 84,
        isFill: true,
      },
    ],
  },
  /** Příměstí: pohodová jízda, ocelové struny a líný rytmus. */
  outskirts: {
    tempo: 92,
    beats: 4,
    level: 1.46,
    key: 2,
    swing: { grid: 0.5, share: 0.6 },
    a: {
      chords: 'D | A/C# | Bm7 | Gmaj7 | Em7 | A7sus | Gmaj7 A7 | D',
      tune: `F#4 E4 F#4 - A4 - - D4 | E4 - - - . . A4 B4 | F#4 E4 F#4 - A4 - - D4
        | B4 - - A4 - - F#4 - | G4 F#4 G4 - B4 - - E4 | D5 - - - B4 - A4 -
        | B4 - - A4 C#5 - - E4 | D4 - - - . . . .`,
    },
    b: {
      chords: 'Bm7 | E7 | G6 | D | Bm7 | E7 | Gmaj7 | A7sus',
      tune: `D5 - - - B4 - A4 - | G#4 - - B4 - - - - | D5 - - - B4 - G4 - | A4 - - F#4 - - - -
        | D5 - - E5 F#5 - D5 - | E5 - - D5 B4 - G#4 - | A4 - B4 - D5 - F#5 - | E5 - - - D5 - - -`,
    },
    rest: {
      chords: 'Gmaj7 | D/F# | Em7 | A7sus',
      tune: `. . B4 - D5 - F#5 - | . . A4 - D5 - F#5 - | . . G4 - B4 - D5 - | E5 - - - D5 - - -`,
    },
    leads: [
      { instrument: 'steel', gain: 1 },
      { instrument: 'piano', gain: 0.95 },
      { instrument: 'whistle', gain: 0.55, shift: 12 },
    ],
    color: { instrument: 'piano', gain: 0.5 },
    parts: [
      { voice: 'pad', instrument: 'warm', pattern: 'x', gain: 0.8 },
      { voice: 'arp', instrument: 'steel', pattern: '02132.31|02132312', gain: 0.55 },
      { voice: 'bass', instrument: 'bass', pattern: 'R---5---', gain: 0.85, upTo: 0 },
      {
        voice: 'bass',
        instrument: 'bass',
        pattern: 'R-----5-..R-5->-|R-----8-..5-R->-',
        gain: 1,
        from: 1,
      },
      { voice: 'keys', instrument: 'piano', pattern: 'x-----..o---..o-', gain: 0.4, from: 1 },
      {
        voice: 'drums',
        instrument: 'kick',
        pattern: 'x.......x.o.....|x......o..x.....',
        gain: 0.8,
        from: 1,
      },
      { voice: 'drums', instrument: 'sweep', pattern: '..x...x.', gain: 0.55, from: 1, upTo: 1 },
      { voice: 'drums', instrument: 'snap', pattern: '..x...x.', gain: 0.6, from: 2 },
      { voice: 'drums', instrument: 'hat', pattern: "x.o'x.o.x.o'x.o.", gain: 0.36, from: 2 },
      { voice: 'drums', instrument: 'shaker', pattern: 'o.x.o.x.', gain: 0.4, from: 3 },
    ],
  },
  /** Venkov: valčík s harmonikou, brnkáním a pískáním. */
  country: {
    tempo: 87,
    beats: 3,
    level: 1.84,
    key: 7,
    a: {
      chords: 'G | Cmaj7 | Em7 | D7sus | Cmaj7 | Bm7 | Am7 D7 | G',
      tune: `B4 A4 B4 D5 - G4 | E5 - - D5 - - | B4 A4 B4 D5 - G4 | A4 - - - . .
        | B4 A4 B4 D5 - G5 | F#5 - E5 - D5 - | C5 - B4 A4 - F#4 | G4 - - - . .`,
    },
    b: {
      chords: 'Em7 | Bm7 | Cmaj7 | G/B | Am7 | D7 | G | D7',
      tune: `G5 - - F#5 E5 - | D5 - - B4 - - | E5 - - D5 B4 - | B4 - - G4 - -
        | C5 - D5 - E5 - | F#5 - E5 - D5 - | G5 - - D5 B4 - | A4 - C5 - F#4 -`,
    },
    rest: {
      chords: 'Cmaj7 | G/B | Am7 | D7sus',
      tune: 'E5 - - B4 - - | D5 - - B4 - - | C5 - - G4 - - | A4 - - - . .',
    },
    leads: [
      { instrument: 'whistle', gain: 0.72 },
      { instrument: 'steel', gain: 0.8 },
      { instrument: 'flute', gain: 0.62 },
    ],
    color: { instrument: 'kalimba', gain: 0.5 },
    parts: [
      { voice: 'pad', instrument: 'reeds', pattern: 'x', gain: 0.5 },
      { voice: 'bass', instrument: 'upright', pattern: 'R-----|5-----', gain: 1 },
      { voice: 'keys', instrument: 'nylon', pattern: '..x-o-', gain: 0.5 },
      { voice: 'arp', instrument: 'steel', pattern: '.12321|.21323', gain: 0.45, from: 2 },
      { voice: 'drums', instrument: 'sweep', pattern: '..x.o.', gain: 0.42, from: 1 },
      { voice: 'drums', instrument: 'kick', pattern: 'x.....', gain: 0.6, from: 2 },
      { voice: 'drums', instrument: 'shaker', pattern: "o'x'x'", gain: 0.36, from: 3 },
      {
        voice: 'drums',
        instrument: 'wood',
        pattern: '..x.xo',
        gain: 0.4,
        from: 2,
        shift: 79,
        isFill: true,
      },
    ],
  },
  /** Pobřeží: večerní bossa nova. */
  coast: {
    tempo: 74,
    beats: 4,
    level: 1.56,
    key: 9,
    a: {
      chords: 'Amaj7 | Dmaj7 | C#m7 | F#m7 | Dmaj7 | Dm6 | Bm7 E9 | Amaj7',
      tune: `. . C#5 - B4 C#5 - - E5 - - - - - A4 - | - - F#5 - - - E5 - - - - - . . . .
        | . . C#5 - B4 C#5 - - E5 - - - - - G#4 - | - - A4 - - - - - - - - - . . . .
        | . . C#5 - B4 C#5 - - E5 - - - F#5 - A5 - | - - - - - - F5 - - - - - D5 - - -
        | D5 - - C#5 - - B4 - G#4 - - B4 - - F#4 - | - - E4 - - - - - - - - - . . . .`,
    },
    b: {
      chords: 'F#m7 | C#m7 | Dmaj7 | Amaj7 | F#m7 | B9 | Bm7 | E7sus',
      tune: `A4 - - - C#5 - - - E5 - - - - - C#5 - | B4 - - - - - G#4 - - - - - . . . .
        | F#4 - - - A4 - - - C#5 - - - - - A4 - | G#4 - - - - - E4 - - - - - . . . .
        | A4 - - - C#5 - - - E5 - - - - - F#5 - | D#5 - - - - - C#5 - - - - - A4 - - -
        | D5 - - - - - F#5 - - - A5 - - - - - | A5 - - - - - F#5 - - - E5 - - - . .`,
    },
    rest: {
      chords: 'Dmaj7 | C#m7 | Bm9 | E7sus',
      tune: `. . . . C#5 - - - F#5 - - - E5 - - - | . . . . B4 - - - E5 - - - - - - -
        | . . . . A4 - - - D5 - - - C#5 - - - | B4 - - - - - - - . . . . . . . .`,
    },
    leads: [
      { instrument: 'clarinet', gain: 0.74 },
      { instrument: 'vibes', gain: 0.9 },
      { instrument: 'flute', gain: 0.6 },
    ],
    color: { instrument: 'vibes', gain: 0.45 },
    parts: [
      { voice: 'pad', instrument: 'air', pattern: 'x', gain: 0.6 },
      {
        voice: 'keys',
        instrument: 'nylon',
        pattern: 'x--o--x---o--o--|..x--o--x--o--o-',
        gain: 0.62,
      },
      {
        voice: 'bass',
        instrument: 'upright',
        pattern: 'R-----5-5-----R-',
        gain: 0.9,
      },
      {
        voice: 'drums',
        instrument: 'shaker',
        pattern: "x'o'x'o'x'o'x'o'",
        gain: 0.42,
        from: 1,
      },
      {
        voice: 'drums',
        instrument: 'rim',
        pattern: 'x..x..x...x..x..',
        gain: 0.34,
        from: 2,
      },
      { voice: 'drums', instrument: 'kick', pattern: 'x.....o.x.....o.', gain: 0.5, from: 2 },
      {
        voice: 'drums',
        instrument: 'conga',
        pattern: '......o.......xo',
        gain: 0.45,
        from: 3,
        shift: 57,
      },
    ],
  },
  /** Ostrov: líné kalypso na dřevo, kalimbu a konga. */
  island: {
    tempo: 88,
    beats: 4,
    level: 1.48,
    key: 4,
    swing: { grid: 0.5, share: 0.55 },
    a: {
      chords: 'E | Amaj7 | C#m7 | B7sus | Amaj7 | G#m7 | F#m7 B7 | E6',
      tune: `G#4 - F#4 G#4 - - B4 - | - E4 - - C#5 - B4 - | G#4 - F#4 G#4 - - B4 -
        | - E4 - - F#4 - - - | G#4 - F#4 G#4 - - B4 - | D#5 - - C#5 - - B4 -
        | A4 - - G#4 F#4 - - D#4 | E4 - - - . . . .`,
    },
    b: {
      chords: 'Amaj7 | B6 | G#m7 | C#m7 | F#m7 | B7 | E | B7sus',
      tune: `C#5 - - E5 - - C#5 - | B4 - - D#5 - - B4 - | G#4 - - B4 - - D#5 - | E5 - - - C#5 - - -
        | A4 - - C#5 - - E5 - | D#5 - - C#5 - - A4 - | G#4 - - B4 - - E5 - | F#5 - - - E5 - - -`,
    },
    rest: {
      chords: 'Amaj7 | G#m7 | F#m7 | B7sus',
      tune: `C#5 . E5 . G#5 . E5 . | B4 . D#5 . F#5 . D#5 . | A4 . C#5 . E5 . C#5 .
        | F#5 - - E5 - - - .`,
    },
    leads: [
      { instrument: 'marimba', gain: 1, shift: 12 },
      { instrument: 'flute', gain: 0.58 },
      { instrument: 'kalimba', gain: 1, shift: 12 },
    ],
    color: { instrument: 'kalimba', gain: 0.6 },
    parts: [
      { voice: 'pad', instrument: 'air', pattern: 'x', gain: 0.6 },
      { voice: 'bass', instrument: 'upright', pattern: 'R--5--8-|R--R--5>', gain: 1 },
      { voice: 'keys', instrument: 'nylon', pattern: '..xo..x.|..x...xo', gain: 0.5 },
      { voice: 'arp', instrument: 'kalimba', pattern: '2.1.3.2.|1.2.3.4.', gain: 0.62, from: 2 },
      { voice: 'drums', instrument: 'shaker', pattern: "x'oxo'xo", gain: 0.42, from: 1 },
      { voice: 'drums', instrument: 'kick', pattern: '....x...', gain: 0.8, from: 1 },
      {
        voice: 'drums',
        instrument: 'conga',
        pattern: "x..o....|x..o..'.",
        gain: 0.5,
        from: 1,
        shift: 54,
      },
      { voice: 'drums', instrument: 'conga', pattern: '......xo', gain: 0.5, from: 1, shift: 61 },
      {
        voice: 'drums',
        instrument: 'wood',
        pattern: 'x..x..x...x.x...',
        gain: 0.26,
        from: 3,
        shift: 81,
      },
    ],
  },
};
