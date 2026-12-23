/**
 * Stavební kameny zvuku jako čistá matematika nad polem čísel. Bez Web Audio, proto jde
 * vyzkoušet i v testech mimo prohlížeč.
 */
export type Samples = Float32Array<ArrayBuffer>;

export const TAU = Math.PI * 2;

/** Šum, který je při každém spuštění stejný; vzorky se tak dají měřit i porovnávat. */
export function noiseOf(length: number, seed = 1): Samples {
  const data = new Float32Array(length);
  let state = seed;
  for (let i = 0; i < length; i++) {
    state = (state * 48271) % 2147483647;
    data[i] = (state / 2147483647) * 2 - 1;
  }
  return data;
}

export type FilterKind = 'lowpass' | 'highpass' | 'bandpass';

/** Běžný filtr druhého řádu, přepíše pole na místě. */
export function filter(
  data: Samples,
  rate: number,
  kind: FilterKind,
  frequency: number,
  sharpness = Math.SQRT1_2,
): Samples {
  const angle = (TAU * Math.min(frequency, rate * 0.45)) / rate;
  const cos = Math.cos(angle);
  const alpha = Math.sin(angle) / (2 * sharpness);
  const scale = 1 / (1 + alpha);
  const side = kind === 'bandpass' ? alpha : (kind === 'lowpass' ? 1 - cos : 1 + cos) / 2;
  const b0 = side * scale;
  const b1 = (kind === 'bandpass' ? 0 : kind === 'lowpass' ? 1 - cos : -1 - cos) * scale;
  const b2 = (kind === 'bandpass' ? -alpha : side) * scale;
  const a1 = -2 * cos * scale;
  const a2 = (1 - alpha) * scale;
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i++) {
    const x = data[i] ?? 0;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    data[i] = y;
  }
  return data;
}

/** Jedna složka znějícího tělesa: násobek základního tónu, síla a doba doznění v sekundách. */
export type Partial = readonly [ratio: number, gain: number, decay: number];

/**
 * Těleso po úderu: každá složka je tlumené kývání. Rekurze místo sinu zvládne sekundu zvuku
 * za zlomek milisekundy.
 */
export function ring(
  into: Samples,
  rate: number,
  frequency: number,
  partials: readonly Partial[],
  highest: number,
): Samples {
  for (const [ratio, gain, decay] of partials) {
    const pitch = frequency * ratio;
    if (pitch > highest) continue;
    const fade = Math.exp(-1 / (decay * rate));
    const angle = (TAU * pitch) / rate;
    const turn = 2 * fade * Math.cos(angle);
    const loss = fade * fade;
    let before = 0;
    let now = Math.sin(angle) * gain * fade;
    for (let i = 1; i < into.length; i++) {
      into[i] = (into[i] ?? 0) + now;
      const next = turn * now - loss * before;
      before = now;
      now = next;
    }
  }
  return into;
}

interface StringOptions {
  /** Kde se drnká: podíl délky struny. U kraje zní ostře, uprostřed měkce. */
  position: number;
  /** Kolikrát se tvar struny uhladí; víc znamená měkčí nehet. */
  softness: number;
  /** Za kolik sekund tón ztratí 60 dB. */
  sustain: number;
  /** Jak rychle mizí výšky, 0 až 0,5. */
  damping: number;
}

/** Drnknutá struna (Karplus a Strong): vlna obíhá smyčkou a každým oběhem ztrácí výšky. */
export function string(
  length: number,
  rate: number,
  frequency: number,
  { position, softness, sustain, damping }: StringOptions,
): Samples {
  const period = rate / frequency;
  const size = Math.floor(period - damping - 0.1);
  const rest = period - damping - size;
  const allpass = (1 - rest) / (1 + rest);
  const loss = 10 ** (-3 / (frequency * sustain));
  // Tvar vychýlené struny místo šumu: všechny tóny pak mají stejnou barvu.
  const grain = noiseOf(size, 11);
  let line = Float32Array.from(
    { length: size },
    (_, i) => (i < position * size ? 1 - position : -position) + (grain[i] ?? 0) * 0.12,
  );
  for (let pass = 0; pass < softness; pass++) {
    const from = line;
    line = from.map(
      (value, i) =>
        value * 0.5 +
        (from[(i + 1) % size] ?? 0) * 0.25 +
        (from[(i + size - 1) % size] ?? 0) * 0.25,
    );
  }
  const middle = line.reduce((sum, value) => sum + value, 0) / size;
  line = line.map((value) => value - middle);

  const out = new Float32Array(length);
  let [last, x1, y1] = [0, 0, 0];
  for (let i = 0, at = 0; i < length; i++) {
    const value = line[at] ?? 0;
    out[i] = value;
    const soft = loss * ((1 - damping) * value + damping * last);
    last = value;
    const tuned = allpass * soft + x1 - allpass * y1;
    x1 = soft;
    y1 = tuned;
    line[at] = tuned;
    at = at + 1 === size ? 0 : at + 1;
  }
  return out;
}

/** Rychlá Fourierova transformace na místě; délka musí být mocnina dvou. */
export function transform(real: Samples, imaginary: Samples): void {
  const size = real.length;
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i >= j) continue;
    const a = real[i] ?? 0;
    const b = imaginary[i] ?? 0;
    real[i] = real[j] ?? 0;
    imaginary[i] = imaginary[j] ?? 0;
    real[j] = a;
    imaginary[j] = b;
  }
  const half = size >> 1;
  const cosines = new Float32Array(half);
  const sines = new Float32Array(half);
  for (let i = 0; i < half; i++) {
    cosines[i] = Math.cos((TAU * i) / size);
    sines[i] = Math.sin((TAU * i) / size);
  }
  for (let span = 1; span < size; span <<= 1) {
    const stride = half / span;
    for (let start = 0; start < size; start += span * 2) {
      for (let k = 0; k < span; k++) {
        const cos = cosines[k * stride] ?? 0;
        const sin = sines[k * stride] ?? 0;
        const low = start + k;
        const high = low + span;
        const re = real[high] ?? 0;
        const im = imaginary[high] ?? 0;
        const x = re * cos - im * sin;
        const y = re * sin + im * cos;
        const u = real[low] ?? 0;
        const v = imaginary[low] ?? 0;
        real[high] = u - x;
        imaginary[high] = v - y;
        real[low] = u + x;
        imaginary[low] = v + y;
      }
    }
  }
}

interface EnsembleOptions {
  /** Síla složky podle pořadí a kmitočtu. */
  colour: (order: number, frequency: number) => number;
  /** Rozladění hráčů v centech. */
  spread: number;
  /** Nejvyšší složka v Hz. */
  highest: number;
}

/**
 * Mnoho mírně rozladěných hlasů najednou (Nasca, PADsynth): každá složka je v kmitočtech
 * rozmazaná do zvonu a dostane náhodnou fázi. Výsledek se dá opakovat bez slyšitelného spoje
 * a obě části komplexního výsledku jsou rovnou levý a pravý kanál.
 */
export function ensemble(
  size: number,
  rate: number,
  frequency: number,
  { colour, spread, highest }: EnsembleOptions,
): [Samples, Samples] {
  const real = new Float32Array(size);
  const imaginary = new Float32Array(size);
  const phases = noiseOf(size, 97);
  const bin = rate / size;
  for (let order = 1; order * frequency < highest; order++) {
    const middle = order * frequency;
    const gain = colour(order, middle);
    const width = Math.max(1.5, ((2 ** (spread / 1200) - 1) * middle) / bin);
    const reach = Math.ceil(width * 2.5);
    for (let i = -reach; i <= reach; i++) {
      const at = Math.round(middle / bin) + i;
      if (at < 1 || at >= size / 2) continue;
      const level = (gain * Math.exp(-(((at - middle / bin) / width) ** 2))) / Math.sqrt(width);
      for (const index of [at, size - at]) {
        const phase = (phases[index] ?? 0) * Math.PI;
        real[index] = (real[index] ?? 0) + level * Math.cos(phase);
        imaginary[index] = (imaginary[index] ?? 0) + level * Math.sin(phase);
      }
    }
  }
  transform(real, imaginary);
  return [real, imaginary];
}

/** Plynule najede na začátku a dozní na konci, aby zvuk nelupl; `ends` jsou v sekundách. */
export function trim(channels: readonly Samples[], rate: number, ends: readonly [number, number]) {
  const [rise, fall] = ends.map((seconds) => Math.floor(seconds * rate));
  for (const data of channels) {
    for (let i = 0; i < Math.min(rise ?? 0, data.length); i++) {
      data[i] = ((data[i] ?? 0) * i) / (rise ?? 1);
    }
    const length = Math.min(fall ?? 0, data.length);
    for (let i = 0; i < length; i++) {
      const at = data.length - 1 - i;
      data[at] = (data[at] ?? 0) * (0.5 - 0.5 * Math.cos((Math.PI * i) / length));
    }
  }
}

function scale(channels: readonly Samples[], gain: number): void {
  for (const data of channels) {
    for (let i = 0; i < data.length; i++) data[i] = (data[i] ?? 0) * gain;
  }
}

/** Vyrovná špičku na jedničku; hodí se pro krátké údery. */
export function levelPeak(channels: readonly Samples[]): void {
  let peak = 0;
  for (const data of channels) for (const value of data) peak = Math.max(peak, Math.abs(value));
  if (peak > 0) scale(channels, 1 / peak);
}

const LOUD = 0.2;

/**
 * Vyrovná hlasitost tónů tak, jak je slyší ucho: průměr `length` sekund od `from`, hloubky méně
 * a výšky více (zjednodušená váha K). Flétna a kytara pak při stejné síle zní stejně nahlas.
 */
export function levelTone(channels: readonly Samples[], rate: number, from = 0, length = 0.4) {
  let sum = 0;
  let count = 0;
  const until = Math.floor((from + length) * rate);
  const [toLow, toHigh] = [1 - Math.exp((-TAU * 70) / rate), 1 - Math.exp((-TAU * 1500) / rate)];
  for (const data of channels) {
    let low = 0;
    let middle = 0;
    for (let i = Math.floor(from * rate); i < until; i++) {
      const value = data[i] ?? 0;
      low += toLow * (value - low);
      middle += toHigh * (value - middle);
      sum += (value - low + (value - middle) * 0.58) ** 2;
      count += 1;
    }
  }
  if (sum > 0) scale(channels, LOUD / Math.sqrt(sum / count));
}
