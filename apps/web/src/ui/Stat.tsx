import { useEffect, useRef, useState } from 'react';
import { useText } from '../i18n/index.ts';
import { PILLARS, type PillarKey } from './Effects.tsx';
import { signed } from './format.ts';
import { Icon } from './Icon.tsx';
import { prefersReducedMotion } from './motion.ts';

interface StatProps {
  pillar: PillarKey;
  value: number;
  /** Na malém štítku změna na chvíli nahradí číslo, vedle není místo. */
  isShort?: boolean | undefined;
  /** Hráč tu vede před ostatními. */
  isBest?: boolean | undefined;
}

const COUNT_MS = 600;
const SHOW_CHANGE_MS = 1200;

/** Hodnota hráče; číslo dojede na nový stav a změna se na chvíli ukáže vedle. */
export function Stat({ pillar, value, isShort, isBest }: StatProps) {
  const text = useText();
  const { icon, name, tone, unit } = PILLARS[pillar];
  const { shown, change } = useCounting(value);
  return (
    <span className="relative flex items-center gap-[0.25em] font-semibold tabular-nums">
      <span className="relative flex">
        <Icon name={icon} label={text(name)} className={`size-[0.9em] ${tone}`} />
        {isBest && (
          <Icon
            name="crown"
            label={text('prize.leads')}
            className="absolute -top-[0.42em] left-1/2 size-[0.62em] -translate-x-1/2 text-sign-yellow"
          />
        )}
      </span>
      {!(isShort && change !== 0) && <span className="pt-[0.12em]">{`${shown}${unit}`}</span>}
      {change !== 0 && (
        <span
          key={value}
          className={`stat-change rounded-plate border-2 border-ink px-[0.35em] pt-[0.12em] font-bold ${
            isShort ? '-my-[0.12em] text-detail' : 'absolute bottom-full left-0 mb-[2em]'
          } ${change > 0 ? 'bg-paper text-ink' : 'bg-ink text-paper'}`}
        >
          {signed(change, unit)}
        </span>
      )}
    </span>
  );
}

function useCounting(value: number): { shown: number; change: number } {
  const [shown, setShown] = useState(value);
  const [change, setChange] = useState(0);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    from.current = value;
    setChange(value - start);
    const startedAt = performance.now();
    let request = 0;
    const step = (now: number) => {
      const t = prefersReducedMotion() ? 1 : Math.min(1, (now - startedAt) / COUNT_MS);
      setShown(Math.round(start + (value - start) * (1 - (1 - t) ** 3)));
      if (t < 1) request = requestAnimationFrame(step);
    };
    request = requestAnimationFrame(step);
    // Skrytá karta snímky nedostává, číslo ale musí být po návratu správné.
    const settle = setTimeout(() => setShown(value), COUNT_MS + 50);
    const hide = setTimeout(() => setChange(0), SHOW_CHANGE_MS);
    return () => {
      cancelAnimationFrame(request);
      clearTimeout(settle);
      clearTimeout(hide);
    };
  }, [value]);

  return { shown, change };
}
