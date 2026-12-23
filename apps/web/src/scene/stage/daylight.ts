import { Color, MathUtils } from 'three';

interface Hour {
  t: number;
  /** Výška slunce ve stupních. */
  elevation: number;
  sun: string;
  sky: string;
  /** Barva oblohy nad hlavou. */
  zenith: string;
  /** Barva oparu na obzoru. */
  haze: string;
  ground: string;
  sunPower: number;
  skyPower: number;
  night: number;
}

/** DESIGN.md kap. 4; sousední řádky se plynule prolínají. */
const HOURS: readonly Hour[] = [
  {
    t: 0,
    elevation: 34,
    sun: '#ffd9a6',
    sky: '#a9c8f4',
    zenith: '#4f9be8',
    haze: '#f8dfc6',
    ground: '#b9a987',
    sunPower: 5.2,
    skyPower: 1.5,
    night: 0,
  },
  {
    t: 0.25,
    elevation: 43,
    sun: '#fff0d2',
    sky: '#a6ccf8',
    zenith: '#2f8bea',
    haze: '#cbe6fa',
    ground: '#b3b98f',
    sunPower: 5.2,
    skyPower: 1.34,
    night: 0,
  },
  {
    t: 0.5,
    elevation: 56,
    sun: '#fff5de',
    sky: '#a5cdfa',
    zenith: '#2380ea',
    haze: '#c3e3fb',
    ground: '#b2b98c',
    sunPower: 5.2,
    skyPower: 1.28,
    night: 0,
  },
  {
    t: 0.75,
    elevation: 34,
    sun: '#ffd592',
    sky: '#aec9f4',
    zenith: '#4590e4',
    haze: '#f6e0bd',
    ground: '#bda87c',
    sunPower: 5.2,
    skyPower: 1.36,
    night: 0.12,
  },
  {
    t: 1,
    elevation: 15,
    sun: '#ff9a5c',
    sky: '#a8b2e0',
    zenith: '#5470c8',
    haze: '#ffb084',
    ground: '#a5868a',
    sunPower: 5.0,
    skyPower: 2.4,
    night: 0.8,
  },
];

export interface Light {
  /** Směr ke slunci. */
  x: number;
  y: number;
  z: number;
  sun: Color;
  sky: Color;
  zenith: Color;
  haze: Color;
  ground: Color;
  sunPower: number;
  skyPower: number;
  night: number;
}

export function lightAt(t: number, out?: Light): Light {
  const clamped = Math.min(1, Math.max(0, t));
  const upper = HOURS.findIndex((hour) => hour.t >= clamped);
  const b = HOURS[Math.max(1, upper)] as Hour;
  const a = HOURS[Math.max(1, upper) - 1] as Hour;
  const k = (clamped - a.t) / (b.t - a.t);
  const mix = (p: number, q: number) => p + (q - p) * k;
  const elevation = (mix(a.elevation, b.elevation) * Math.PI) / 180;
  // Vychází na východě (+x), v poledne stojí na jihu za kamerou, zapadá na západě.
  const azimuth = Math.PI * (0.14 + clamped * 0.76);
  const light = out ?? {
    x: 0,
    y: 0,
    z: 0,
    sun: new Color(),
    sky: new Color(),
    zenith: new Color(),
    haze: new Color(),
    ground: new Color(),
    sunPower: 0,
    skyPower: 0,
    night: 0,
  };
  light.x = Math.cos(azimuth) * Math.cos(elevation);
  light.y = Math.sin(elevation);
  light.z = Math.sin(azimuth) * Math.cos(elevation) * 0.8;
  light.sun.set(a.sun).lerp(target.set(b.sun), k);
  light.sky.set(a.sky).lerp(target.set(b.sky), k);
  light.zenith.set(a.zenith).lerp(target.set(b.zenith), k);
  light.haze.set(a.haze).lerp(target.set(b.haze), k);
  light.ground.set(a.ground).lerp(target.set(b.ground), k);
  light.sunPower = mix(a.sunPower, b.sunPower);
  light.skyPower = mix(a.skyPower, b.skyPower);
  light.night = mix(a.night, b.night);
  return light;
}

const target = new Color();

/** Letní přeháňka: přijde na konci léta a než se zabarví listí, je po ní. */
export function rainAt(t: number): number {
  return MathUtils.smoothstep(t, 0.58, 0.62) * (1 - MathUtils.smoothstep(t, 0.67, 0.71));
}

const RAIN_SKY = new Color('#aebccb');

/** Za deště slunce zeslábne a obzor zešedne, scéna ale zůstane světlá. */
export function dampen(light: Light, rain: number): void {
  light.sunPower *= 1 - 0.42 * rain;
  light.skyPower *= 1 + 0.18 * rain;
  light.haze.lerp(RAIN_SKY, 0.6 * rain);
  light.zenith.lerp(RAIN_SKY, 0.65 * rain);
}

/** Roční období jde s životem hráče: jaro v mládí, léto v půli, podzim před důchodem. */
export function seasonAt(t: number): { spring: number; autumn: number } {
  return {
    spring: 1 - MathUtils.smoothstep(t, 0.1, 0.3),
    autumn: MathUtils.smoothstep(t, 0.55, 0.78),
  };
}
