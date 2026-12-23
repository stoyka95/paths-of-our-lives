import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import type { IconName } from './icons.ts';
import { toneColor, toneOf } from './tones.ts';

interface SignProps {
  title: string;
  body?: string | undefined;
  /** Určuje i barvu znaku: stejnou má políčko na mapě. */
  icon?: IconName | undefined;
  /** Hráč, kterého se karta týká. */
  badge?: ReactNode;
  /** Ubývající čas; kreslí se do záhlaví. */
  timer?: ReactNode;
  children?: ReactNode;
  /** Vrchol hry (vítěz) má větší nadpis. */
  isHero?: boolean;
  className?: string;
}

/**
 * Herní karta: skleněná deska, v rohu znak a slabá záře v barvě tématu.
 */
export function Sign(props: SignProps) {
  const { title, body, icon, badge, timer, children, isHero, className = '' } = props;
  return (
    <section
      className={`glass card relative flex min-h-0 flex-col overflow-hidden rounded-sign text-ink ${className}`}
      style={{ '--tone': toneColor(toneOf(icon)) }}
    >
      <header
        className={`relative shrink-0 px-6 pt-6 portrait:px-5 portrait:pt-5 ${children ? 'pb-1' : 'pb-6 portrait:pb-5'}`}
      >
        <div className={`relative flex gap-5 ${body ? 'items-start' : 'items-center'}`}>
          {(icon || badge) && <Medal icon={icon} badge={badge} isHero={isHero} />}
          <div className="min-w-0 flex-1">
            <h2
              tabIndex={-1}
              className={`text-balance outline-none font-bold leading-[1.06] ${isHero ? 'text-hero' : 'text-title'}`}
            >
              {title}
            </h2>
            {body && (
              <p className="mt-1.5 max-w-[60ch] text-body text-ink-soft leading-snug">{body}</p>
            )}
          </div>
        </div>
        {timer}
      </header>
      {children && <div className="flex min-h-0 flex-col gap-4 p-5 portrait:p-3.5">{children}</div>}
    </section>
  );
}

interface MedalProps {
  icon: IconName | undefined;
  badge: ReactNode;
  isHero: boolean | undefined;
}

/** Znak karty; hráč je připnutý v rohu. */
function Medal({ icon, badge, isHero }: MedalProps) {
  if (!icon) return badge;
  return (
    <span className={`relative shrink-0 ${isHero ? 'text-hero' : 'text-title'}`}>
      <span className="medal flex size-[1.9em] items-center justify-center rounded-plate">
        <Icon name={icon} className="size-[1.1em]" />
      </span>
      {badge && (
        <span className="absolute -right-[0.35em] -bottom-[0.3em] text-choice">{badge}</span>
      )}
    </span>
  );
}
