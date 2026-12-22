import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import type { IconName } from './icons.ts';

interface SignProps {
  title: string;
  body?: string | undefined;
  icon?: IconName | undefined;
  /** Hráč, kterého se cedule týká. */
  badge?: ReactNode;
  /** Ubývající čas; kreslí se do okraje cedule. */
  timer?: ReactNode;
  children?: ReactNode;
  /** Vrchol hry (vítěz) má větší nadpis. */
  isHero?: boolean;
  className?: string;
}

/** Dálniční cedule: modrá plocha s tenkou bílou linkou uvnitř okraje. */
export function Sign(props: SignProps) {
  const { title, body, icon, badge, timer, children, isHero, className = '' } = props;
  return (
    <section
      className={`relative flex min-h-0 flex-col rounded-sign bg-sign-blue p-1.5 text-paper ${className}`}
    >
      <div className="flex min-h-0 flex-col gap-5 rounded-button border-2 border-paper p-5">
        <header className={`flex gap-4 ${body ? 'items-start' : 'items-center'}`}>
          {badge ??
            (icon && (
              <Icon
                name={icon}
                className={`${isHero ? 'size-[2.4em]' : 'size-[1.7em]'} text-title`}
              />
            ))}
          <div className="min-w-0 flex-1">
            <h2
              className={`text-balance pt-[0.1em] leading-[1.08] ${isHero ? 'font-extrabold text-hero' : 'font-bold text-title'}`}
            >
              {title}
            </h2>
            {body && <p className="mt-2 max-w-[60ch] text-body leading-snug">{body}</p>}
          </div>
        </header>
        {children}
      </div>
      {timer}
    </section>
  );
}
