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
  unit: string;
}

export const PILLARS = {
  cash: { icon: 'coin', name: 'pillar.cash', tone: 'text-wealth', unit: 'K' },
  happiness: { icon: 'heart', name: 'pillar.happiness', tone: 'text-happiness', unit: '' },
  knowledge: { icon: 'book', name: 'pillar.knowledge', tone: 'text-knowledge', unit: '' },
  tokens: { icon: 'token', name: 'pillar.tokens', tone: 'text-sign-blue', unit: '' },
} as const satisfies Record<string, PillarLook>;

export type PillarKey = keyof typeof PILLARS;

const ORDER: readonly PillarKey[] = ['cash', 'happiness', 'knowledge', 'tokens'];

interface EffectsProps {
  effect: Effect;
  loans?: number;
  className?: string;
}

/** Dopady volby nebo události: ikona, znaménko, číslo. */
export function Effects({ effect, loans = 0, className = '' }: EffectsProps) {
  const text = useText();
  const shown = ORDER.filter((key) => effect[key]);
  if (shown.length === 0 && loans === 0) return null;
  return (
    <span className={`flex flex-wrap items-center gap-x-5 gap-y-1 tabular-nums ${className}`}>
      {shown.map((key) => {
        const { icon, name, tone, unit } = PILLARS[key];
        return (
          <span key={key} className={`flex items-center gap-1.5 font-bold ${tone}`}>
            <Icon name={icon} label={text(name)} className="size-[1.05em]" />
            <span className="pt-[0.12em]">{signed(effect[key] ?? 0, unit)}</span>
          </span>
        );
      })}
      {loans !== 0 && (
        <span className="flex items-center gap-1.5 font-bold text-ink">
          <Icon name="loan" label={text('pillar.loans')} className="size-[1.05em]" />
          <span className="pt-[0.12em]">{signed(loans)}</span>
        </span>
      )}
    </span>
  );
}
