import type { IconName } from './icons.ts';

/** Barevná rodina karty nebo volby. Odpovídá barvám políček na mapě (DESIGN.md kap. 2). */
export type Tone =
  | 'sky'
  | 'home'
  | 'family'
  | 'work'
  | 'money'
  | 'study'
  | 'free'
  | 'sunset'
  | 'bill'
  | 'luck'
  | 'duel';

export const toneColor = (tone: Tone): string => `var(--color-tone-${tone})`;

const TONES: Partial<Record<IconName, Tone>> = {
  house: 'home',
  heart: 'family',
  family: 'family',
  rings: 'family',
  partner: 'family',
  child: 'family',
  pet: 'free',
  briefcase: 'work',
  gear: 'work',
  coin: 'money',
  book: 'study',
  cap: 'study',
  star: 'study',
  leaf: 'free',
  parasol: 'free',
  handshake: 'free',
  sun: 'sunset',
  sunset: 'sunset',
  crown: 'sunset',
  medal: 'sunset',
  wheel: 'luck',
  dice: 'duel',
  receipt: 'bill',
  loan: 'bill',
  lock: 'bill',
  forward: 'bill',
};

/** Obrázek a barva patří k sobě: dům je všude stejně hnědý, rodina stejně červená. */
export const toneOf = (icon: IconName | undefined): Tone => (icon && TONES[icon]) || 'sky';
