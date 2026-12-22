import type { IconName } from './icons.ts';

/** Barevná rodina karty nebo volby. Odpovídá barvám políček na mapě (DESIGN.md kap. 2). */
export type Tone =
  'sky' | 'home' | 'family' | 'work' | 'money' | 'study' | 'free' | 'sunset' | 'bill';

export const toneColor = (tone: Tone): string => `var(--color-tone-${tone})`;

const TONES: Partial<Record<IconName, Tone>> = {
  house: 'home',
  heart: 'family',
  family: 'family',
  rings: 'family',
  partner: 'family',
  child: 'family',
  pet: 'family',
  briefcase: 'work',
  gear: 'work',
  coin: 'money',
  book: 'study',
  cap: 'study',
  star: 'study',
  leaf: 'free',
  handshake: 'free',
  sun: 'sunset',
  sunset: 'sunset',
  crown: 'sunset',
  medal: 'sunset',
  receipt: 'bill',
  loan: 'bill',
  lock: 'bill',
  forward: 'bill',
};

/** Obrázek a barva patří k sobě: dům je všude stejně hnědý, rodina stejně korálová. */
export const toneOf = (icon: IconName | undefined): Tone => (icon && TONES[icon]) || 'sky';
