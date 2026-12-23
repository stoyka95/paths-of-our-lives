import type { Effect } from '@paths/engine';
import { type TextKey, useText } from '../i18n/index.ts';
import { signed } from './format.ts';
import { Icon } from './Icon.tsx';
import type { IconName } from './icons.ts';

export interface PillarLook {
  icon: IconName;
  name: TextKey;
  /** Třída s barvou pilíře. */
  tone: string;
  /** Barva štítku se ziskem. */
  pill: string;
  unit: string;
}

export const PILLARS = {
  cash: { icon: 'coin', name: 'pillar.cash', tone: 'text-wealth', pill: 'bg-wealth', unit: 'K' },
  love: { icon: 'heart', name: 'pillar.love', tone: 'text-love', pill: 'bg-love', unit: '' },
  rest: { icon: 'parasol', name: 'pillar.rest', tone: 'text-rest', pill: 'bg-rest', unit: '' },
  knowledge: {
    icon: 'book',
    name: 'pillar.knowledge',
    tone: 'text-knowledge',
    pill: 'bg-knowledge',
    unit: '',
  },
  tokens: {
    icon: 'token',
    name: 'pillar.tokens',
    tone: 'text-brass-deep',
    pill: 'bg-brass-deep',
    unit: '',
  },
} as const satisfies Record<string, PillarLook>;

export type PillarKey = keyof typeof PILLARS;

const ORDER: readonly PillarKey[] = ['cash', 'love', 'rest', 'knowledge', 'tokens'];

const PILL =
  'flex items-center gap-[0.35em] rounded-plate border px-[0.5em] py-[0.08em] font-bold leading-snug';

interface EffectsProps {
  effect: Effect;
  loans?: number;
  className?: string;
}

/** Dopady volby nebo události. Zisk je plný barevný štítek, cena jen obrys. */
export function Effects({ effect, loans = 0, className = '' }: EffectsProps) {
  const text = useText();
  const shown = ORDER.filter((key) => effect[key]);
  if (shown.length === 0 && loans === 0) return null;
  return (
    <span className={`flex flex-wrap items-center gap-1.5 tabular-nums ${className}`}>
      {shown.map((key) => {
        const { icon, name, tone, pill, unit } = PILLARS[key];
        const value = effect[key] ?? 0;
        const look = value > 0 ? `${pill} border-transparent text-paper` : `border-current ${tone}`;
        return (
          <span key={key} className={`${PILL} ${look}`}>
            <Icon name={icon} label={text(name)} className="size-[1.05em]" />
            <span className="pt-[0.12em]">{signed(value, unit)}</span>
          </span>
        );
      })}
      {loans !== 0 && (
        <span className={`${PILL} border-current text-ink`}>
          <Icon name="loan" label={text('pillar.loans')} className="size-[1.05em]" />
          <span className="pt-[0.12em]">{signed(loans)}</span>
        </span>
      )}
    </span>
  );
}
