import type { Pillar, Prize } from '@paths/engine';
import type { TextKey } from '../i18n/index.ts';
import type { IconName } from './icons.ts';

export const PILLAR_LOOK: Readonly<Record<Pillar, { icon: IconName; tone: string }>> = {
  WEALTH: { icon: 'coin', tone: 'text-wealth' },
  HAPPINESS: { icon: 'heart', tone: 'text-love' },
  KNOWLEDGE: { icon: 'book', tone: 'text-knowledge' },
};

export const PRIZE_LOOK: Readonly<Record<Prize, { icon: IconName; tone: string; name: TextKey }>> =
  {
    WEALTH: { icon: 'coin', tone: 'text-wealth', name: 'prize.WEALTH' },
    LOVE: { icon: 'heart', tone: 'text-love', name: 'prize.LOVE' },
    REST: { icon: 'parasol', tone: 'text-rest', name: 'prize.REST' },
    EDUCATION: { icon: 'book', tone: 'text-knowledge', name: 'prize.EDUCATION' },
  };
