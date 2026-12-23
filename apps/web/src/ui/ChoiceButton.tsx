import type { Effect } from '@paths/engine';
import type { ReactNode } from 'react';
import { Effects } from './Effects.tsx';
import { Icon } from './Icon.tsx';
import type { IconName } from './icons.ts';
import { toneColor, toneOf } from './tones.ts';

interface ChoiceButtonProps {
  title: string;
  detail?: string | undefined;
  effect?: Effect | undefined;
  icon?: IconName | undefined;
  badge?: ReactNode;
  /** Klávesa, která volbu vybere; jen na počítači. */
  hotkey?: string | undefined;
  isSelected?: boolean;
  isLocked?: boolean;
  /** Proč volba nejde, třeba kolik peněz chybí. */
  lockNote?: string | undefined;
  isCompact?: boolean;
  /** Na výšku, když stojí víc podobných voleb vedle sebe. */
  isTile?: boolean;
  /** Bez obsluhy je volba jen k přečtení (televize při hře s mobily). */
  onChoose?: (() => void) | undefined;
}

/** Volba jako plastické tlačítko: obrázek, co se stane, a co to přinese nebo stojí. */
export function ChoiceButton(props: ChoiceButtonProps) {
  const { title, detail, effect, icon, badge, hotkey, lockNote, onChoose } = props;
  const { isSelected = false, isLocked = false, isCompact = false, isTile = false } = props;
  const layout = isTile
    ? 'flex-col items-start gap-2 px-2 py-3'
    : `items-center gap-4 ${isCompact ? 'min-h-14 px-3 py-2' : 'min-h-20 px-4 py-3'}`;
  return (
    <button
      type="button"
      disabled={isLocked || !onChoose}
      aria-pressed={isSelected}
      onClick={onChoose}
      data-locked={isLocked}
      className={`choice relative flex w-full shrink-0 rounded-button border-4 text-left text-ink ${layout}`}
      style={{ '--tone': toneColor(toneOf(icon)) }}
    >
      {badge ??
        (icon && (
          <span
            className={`tile flex shrink-0 items-center justify-center rounded-plate text-choice ${
              isCompact || isTile ? 'size-[1.6em]' : 'size-[2.1em]'
            }`}
          >
            <Icon name={icon} className="size-[62%]" />
          </span>
        ))}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={`pt-[0.1em] font-bold leading-tight ${isCompact || isTile ? 'text-body' : 'text-choice'}`}
        >
          {title}
        </span>
        {detail && <span className="text-detail text-ink-soft leading-snug">{detail}</span>}
        {effect && <Effects effect={effect} className="mt-1 text-detail" />}
        {lockNote && (
          <span className="mt-1 flex items-center gap-1.5 font-semibold text-detail text-ink-soft">
            <Icon name="lock" className="size-[1em] shrink-0" />
            {lockNote}
          </span>
        )}
      </span>
      {isLocked && !lockNote && (
        <Icon name="lock" className="size-[1em] text-choice text-ink-soft" />
      )}
      {hotkey && !isLocked && (
        <kbd
          className={`hotkey flex size-[1.55em] shrink-0 items-center justify-center rounded-plate border-2 border-mist pt-[0.14em] font-bold font-sans text-detail text-ink-soft ${
            isTile ? 'absolute top-3 right-3' : ''
          }`}
        >
          {hotkey}
        </kbd>
      )}
    </button>
  );
}
