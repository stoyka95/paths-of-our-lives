import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import type { IconName } from './icons.ts';
import { Picture, sceneOf } from './Picture.tsx';
import { toneColor, toneOf } from './tones.ts';

interface SignProps {
  title: string;
  body?: string | undefined;
  /** Určuje i barvu karty: stejný znak a barvu má políčko na mapě. */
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
 * Herní karta: obrázek, pod ním barevné záhlaví s velkým znakem a světlá plocha s obsahem.
 * Obrázek ustoupí jako první, takže nikdy nevezme místo volbám.
 */
export function Sign(props: SignProps) {
  const { title, body, icon, badge, timer, children, isHero, className = '' } = props;
  const scene = isHero ? undefined : sceneOf(icon);
  return (
    <section
      className={`card relative flex min-h-0 flex-col overflow-hidden rounded-sign bg-mist text-ink ${className}`}
      style={{ '--tone': toneColor(toneOf(icon)) }}
    >
      {scene && (
        <div className="card-picture relative min-h-0 overflow-hidden">
          <Picture scene={scene} className="absolute inset-x-0 bottom-0 h-full w-full" />
        </div>
      )}
      <header className="card-head relative shrink-0 px-6 py-5 text-paper portrait:px-5 portrait:py-4">
        <div className={`relative flex gap-5 ${body ? 'items-start' : 'items-center'}`}>
          {(icon || badge) && <Medal icon={icon} badge={badge} isHero={isHero} />}
          <div className="min-w-0 flex-1">
            <h2
              tabIndex={-1}
              className={`text-balance outline-none pt-[0.1em] font-extrabold leading-[1.06] ${isHero ? 'text-hero' : 'text-title'}`}
            >
              {title}
            </h2>
            {body && <p className="mt-1.5 max-w-[60ch] text-body leading-snug">{body}</p>}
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

/** Kruh s bílým okrajem jako políčko na silnici; hráč je připnutý v rohu. */
function Medal({ icon, badge, isHero }: MedalProps) {
  if (!icon) return badge;
  return (
    <span className={`relative shrink-0 ${isHero ? 'text-hero' : 'text-title'}`}>
      <span className="medal flex size-[1.9em] items-center justify-center rounded-full border-[0.11em] border-paper">
        <Icon name={icon} className="size-[1.1em]" />
      </span>
      {badge && (
        <span className="absolute -right-[0.35em] -bottom-[0.3em] text-choice">{badge}</span>
      )}
    </span>
  );
}
