import type { Effect } from '@paths/engine';
import type { ReactNode } from 'react';
import { Effects } from './Effects.tsx';
import { Icon } from './Icon.tsx';
import type { IconName } from './icons.ts';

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
  isCompact?: boolean;
  /** Bez obsluhy je volba jen k přečtení (televize při hře s mobily). */
  onChoose?: (() => void) | undefined;
}

export function ChoiceButton({
  title,
  detail,
  effect,
  icon,
  badge,
  hotkey,
  isSelected = false,
  isLocked = false,
  isCompact = false,
  onChoose,
}: ChoiceButtonProps) {
  return (
    <button
      type="button"
      disabled={isLocked || !onChoose}
      aria-pressed={isSelected}
      onClick={onChoose}
      data-locked={isLocked}
      className={`choice flex w-full items-center gap-4 rounded-button border-4 border-paper bg-paper text-left text-ink ${
        isCompact ? 'min-h-12 px-3 py-1.5' : 'min-h-16 px-4 py-2.5'
      }`}
    >
      {badge ?? (icon && <Icon name={icon} className="size-[1.3em] text-choice text-ink-soft" />)}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`font-semibold leading-tight ${isCompact ? 'text-body' : 'text-choice'}`}>
          {title}
        </span>
        {detail && <span className="text-detail text-ink-soft leading-snug">{detail}</span>}
        {effect && <Effects effect={effect} className="mt-0.5 text-body" />}
      </span>
      {isLocked && <Icon name="lock" className="size-[1em] text-choice text-ink-soft" />}
      {hotkey && !isLocked && (
        <kbd className="hotkey flex size-[1.7em] shrink-0 items-center justify-center rounded-plate bg-sky pt-[0.14em] font-bold font-sans text-detail text-ink-soft">
          {hotkey}
        </kbd>
      )}
    </button>
  );
}
