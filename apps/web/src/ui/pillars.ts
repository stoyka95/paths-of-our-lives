import type { Pillar } from '@paths/engine';
import type { IconName } from './icons.ts';

export const PILLAR_LOOK: Readonly<Record<Pillar, { icon: IconName; tone: string }>> = {
  WEALTH: { icon: 'coin', tone: 'text-wealth' },
  HAPPINESS: { icon: 'heart', tone: 'text-happiness' },
  KNOWLEDGE: { icon: 'book', tone: 'text-knowledge' },
};
