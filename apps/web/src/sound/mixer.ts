import type { Region } from '../scene/world/terrain.ts';
import { filter, type Samples, TAU, trim } from './dsp.ts';
import { envelopeOf, rootOf, sampleKey, type Wave, waveOf } from './instruments.ts';
import { barSeconds, echoSeconds, entryOf, type PlayedNote, performanceOf } from './music.ts';

/**
 * Smíchá celý takt hudby předem do jediného zvuku, i s ozvěnou a dozvukem. Běží ve workeru:
 * hlavnímu vláknu a zvukové kartě zbude na takt jeden přehrávač, ať hraje nástrojů kolik chce.
 */
export const MIX_RATE = 32_000;
/** Jak dlouho takt doznívá přes začátek dalšího. */
const TAIL = 2;
/** O kolik dřív začíná první takt nové čtvrti, aby se vešlo nadechnutí. */
export const LEAD_IN = 0.95;
/** Pod touto hranicí už doznívající tón nikdo neuslyší. */
const SILENCE = 0.0008;

export interface MixedBar {
  rate: number;
  channels: [Samples, Samples];
  /** Kolik sekund zní před první dobou. */
  lead: number;
}

const waves = new Map<string, Wave>();

export function musicWave(name: PlayedNote['instrument'], pitch: number): Wave {
  const root = rootOf(name, pitch);
  const key = sampleKey(name, root);
  const wave = waves.get(key) ?? waveOf(name, root);
  waves.set(key, wave);
  return wave;
}

interface Buses {
  left: Samples;
  right: Samples;
  room: Samples;
  echo: Samples;
}

/** Přidá do sběrnic jeden tón: čte vzorek jinou rychlostí a násobí ho obálkou. */
function lay(buses: Buses, note: PlayedNote, lead: number): void {
  const { instrument, pitch, gain, pan, room, echo } = note;
  const { rate, channels, loopFrom } = musicWave(instrument, pitch);
  const [first, second = first] = channels;
  if (!first || !second) return;
  const { attack, release } = envelopeOf(instrument);
  const speed = (2 ** ((pitch - rootOf(instrument, pitch)) / 12) * rate) / MIX_RATE;
  const size = first.length;
  const loop = loopFrom === undefined ? 0 : size - Math.round(loopFrom * rate);
  const start = Math.max(0, Math.round((note.at + lead) * MIX_RATE));
  const held = note.length === undefined ? Number.POSITIVE_INFINITY : note.length * MIX_RATE;
  const rise = attack === undefined ? 0 : Math.min(attack * MIX_RATE, held * 0.7);
  const fade = Math.exp(-1 / (release * MIX_RATE));
  // Stejná hlasitost uprostřed i na kraji: díl kruhu místo přímky.
  const angle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  const [toLeft, toRight] = [Math.cos(angle) * gain, Math.sin(angle) * gain];
  const [toRoom, toEcho] = [room * gain, echo * gain];
  const end = buses.left.length;
  let level = rise > 0 ? 0 : 1;
  // Skupina hráčů začíná pokaždé jinde, jinak by se opakoval tentýž okamžik smyčky.
  let position = loopFrom === 0 ? ((note.at * 0.37 + pitch * 0.61) % 2) * rate : 0;
  if (position < 0) position += loop;
  for (let i = start, age = 0; i < end; i++, age++) {
    if (age > held) {
      level *= fade;
      if (level < SILENCE) break;
    } else if (age < rise) level = age / rise;
    else level = 1;
    let index = Math.floor(position);
    if (loop > 0 && index >= size) {
      position -= loop;
      index = Math.floor(position);
    }
    const next = index + 1 < size ? index + 1 : loop > 0 ? size - loop : -1;
    if (next < 0) break;
    const share = position - index;
    const a = first[index] ?? 0;
    const l = (a + ((first[next] ?? 0) - a) * share) * level;
    let r = l;
    if (second !== first) {
      const b = second[index] ?? 0;
      r = (b + ((second[next] ?? 0) - b) * share) * level;
    }
    buses.left[i] = (buses.left[i] ?? 0) + l * toLeft;
    buses.right[i] = (buses.right[i] ?? 0) + r * toRight;
    buses.room[i] = (buses.room[i] ?? 0) + (l + r) * 0.5 * toRoom;
    if (toEcho > 0) buses.echo[i] = (buses.echo[i] ?? 0) + (l + r) * 0.5 * toEcho;
    position += speed;
  }
}

const ECHOES = 4;

/** Nejlevnější filtr: každé opakování ozvěny ztratí kus výšek. */
function darken(data: Samples): void {
  const pace = 1 - Math.exp((-TAU * 2300) / MIX_RATE);
  let dark = 0;
  for (let i = 0; i < data.length; i++) {
    dark += pace * ((data[i] ?? 0) - dark);
    data[i] = dark;
  }
}

/** Ozvěna přeskakuje zleva doprava, pokaždé je tišší a tmavší. */
function repeat({ left, right, room, echo }: Buses, seconds: number): void {
  const delay = Math.round(seconds * MIX_RATE);
  let gain = 1;
  for (let turn = 1; turn <= ECHOES; turn++) {
    darken(echo);
    const shift = delay * turn;
    const [toLeft, toRight] = turn % 2 === 1 ? [gain * 0.9, gain * 0.3] : [gain * 0.3, gain * 0.9];
    for (let i = shift; i < left.length; i++) {
      const value = echo[i - shift] ?? 0;
      left[i] = (left[i] ?? 0) + value * toLeft;
      right[i] = (right[i] ?? 0) + value * toRight;
      room[i] = (room[i] ?? 0) + value * gain * 0.3;
    }
    gain *= 0.42;
  }
}

/** Délky smyček dozvuku ve vzorcích; nesoudělná čísla, aby se odrazy nepotkávaly. */
const LINES = [887, 1061, 1277, 1433, 1657, 1867, 2053, 2311] as const;
const DIFFUSERS = [149, 211, 337, 461] as const;
/** Za jak dlouho dozvuk zeslábne o 60 dB. */
const ROOM_SECONDS = 1.7;

/**
 * Dozvuk menšího sálu: osm smyček si vyměňuje zvuk (Jot, FDN) a každý odraz ztratí kus výšek,
 * jako mezi skutečnými stěnami.
 */
function reverberate({ left, right, room }: Buses): void {
  for (const size of DIFFUSERS) {
    const line = new Float32Array(size);
    for (let i = 0, at = 0; i < room.length; i++) {
      const old = line[at] ?? 0;
      const input = (room[i] ?? 0) + old * -0.6;
      line[at] = input;
      room[i] = old + input * 0.6;
      at = at + 1 === size ? 0 : at + 1;
    }
  }
  // Všechny smyčky leží v jednom poli za sebou, procházet pole polí by bylo dvakrát pomalejší.
  const count = LINES.length;
  const memory = new Float32Array(LINES.reduce((sum, size) => sum + size, 0));
  const starts = Int32Array.from(LINES, (_, k) =>
    LINES.slice(0, k).reduce((sum, size) => sum + size, 0),
  );
  const ends = Int32Array.from(LINES, (size, k) => (starts[k] ?? 0) + size);
  const at = starts.slice();
  const keeps = Float32Array.from(LINES, (size) => 10 ** ((-3 * size) / MIX_RATE / ROOM_SECONDS));
  const dark = new Float32Array(count);
  for (let i = 0; i < room.length; i++) {
    let sum = 0;
    for (let k = 0; k < count; k++) {
      const old = dark[k] ?? 0;
      const soft = old + 0.52 * ((memory[at[k] ?? 0] ?? 0) - old);
      dark[k] = soft;
      sum += soft * (keeps[k] ?? 0);
    }
    const input = (room[i] ?? 0) + sum * 0.25;
    let l = 0;
    let r = 0;
    for (let k = 0; k < count; k++) {
      const value = (dark[k] ?? 0) * (keeps[k] ?? 0);
      const side = (k & 2) === 0 ? value : -value;
      if ((k & 1) === 0) l += side;
      else r += side;
      const place = at[k] ?? 0;
      memory[place] = input - value;
      at[k] = place + 1 === ends[k] ? (starts[k] ?? 0) : place + 1;
    }
    left[i] = (left[i] ?? 0) + l * 0.5;
    right[i] = (right[i] ?? 0) + r * 0.5;
  }
}

const PRESENCE = { from: 1700, gain: 0.9 } as const;

/** Mírně přidá zřetelnost nad středy; teplé nástroje by jinak splynuly v šum. */
function brighten(data: Samples): void {
  const pace = 1 - Math.exp((-TAU * PRESENCE.from) / MIX_RATE);
  let dark = 0;
  for (let i = 0; i < data.length; i++) {
    const value = data[i] ?? 0;
    dark += pace * (value - dark);
    data[i] = value + (value - dark) * PRESENCE.gain;
  }
}

/** Smíchá takt; stejný takt zní vždy stejně. */
export function mixBar(region: Region, bar: number, isEntry: boolean): MixedBar {
  const lead = isEntry ? LEAD_IN : 0;
  const size = Math.ceil((lead + barSeconds(region) + TAIL) * MIX_RATE);
  const buses: Buses = {
    left: new Float32Array(size),
    right: new Float32Array(size),
    room: new Float32Array(size),
    echo: new Float32Array(size),
  };
  for (const note of performanceOf(region, bar)) lay(buses, note, lead);
  if (isEntry) for (const note of entryOf(region)) lay(buses, note, lead);
  repeat(buses, echoSeconds(region));
  reverberate(buses);
  const channels: MixedBar['channels'] = [buses.left, buses.right];
  for (const data of channels) {
    // Hluboké hučení malé reproduktory nezahrají a velké by ho zdůraznily.
    filter(data, MIX_RATE, 'highpass', 52);
    brighten(data);
  }
  trim(channels, MIX_RATE, [0, 0.5]);
  return { rate: MIX_RATE, channels, lead };
}
