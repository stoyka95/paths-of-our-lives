import type { Decision, GameView } from '@paths/engine';
import type { ReactNode } from 'react';
import { type Choice, describeDecision } from '../../game/describe.ts';
import { useText } from '../../i18n/index.ts';
import { ChoiceButton } from '../../ui/ChoiceButton.tsx';
import { Gantry } from '../../ui/Gantry.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { useHotkeys } from '../../ui/useHotkeys.ts';

interface DecisionSignProps {
  view: GameView;
  decision: Decision;
  selectedId?: string | undefined;
  timer?: ReactNode;
  /** Bez obsluhy se volby jen ukazují. */
  onChoose?: ((optionId: string) => void) | undefined;
}

/** Úhly šipek odpovídají tomu, kam větve na mapě z křižovatky opravdu vedou. */
const HEADINGS: Readonly<Record<string, number>> = { FAMILY: 40, URBAN: 130, study: 40, work: 130 };

/** Cedule s jedním rozhodnutím a jeho volbami. */
export function DecisionSign({ view, decision, selectedId, timer, onChoose }: DecisionSignProps) {
  const text = useText();
  const { title, body, icon, layout, choices } = describeDecision(text, view, decision);
  const player = view.players.find((candidate) => candidate.id === decision.playerId);
  const badgeOf = (id: string | undefined) => {
    const found = view.players.find((candidate) => candidate.id === id);
    return found && <PlayerBadge color={found.color} seat={found.seat} className="size-[1.6em]" />;
  };

  const hotkeyOf = (choice: Choice, index: number) =>
    choice.hotkey ?? (index < 10 ? String((index + 1) % 10) : undefined);
  useHotkeys((key) => {
    const choice = choices.find((other, i) => hotkeyOf(other, i) === key.toUpperCase());
    if (!choice || choice.isLocked) return false;
    onChoose?.(choice.id);
    return true;
  }, onChoose !== undefined);

  const button = (choice: Choice, index: number, isCompact = false) => (
    <ChoiceButton
      key={choice.id}
      title={choice.title}
      detail={choice.detail}
      effect={choice.effect}
      icon={choice.icon}
      badge={badgeOf(choice.playerId)}
      hotkey={onChoose && hotkeyOf(choice, index)}
      isSelected={choice.id === selectedId}
      isLocked={choice.isLocked}
      isCompact={isCompact}
      onChoose={onChoose && (() => onChoose(choice.id))}
    />
  );

  const sign = {
    title,
    body,
    icon,
    timer,
    badge: player && (
      <PlayerBadge color={player.color} seat={player.seat} className="size-[1.5em] text-title" />
    ),
  };

  if (layout === 'ROADS') {
    return (
      <div className="flex flex-col gap-3">
        <Sign {...sign} />
        <Gantry
          roads={choices.map((choice) => ({ ...choice, heading: HEADINGS[choice.id] ?? 90 }))}
          selectedId={selectedId}
          hotkeys={onChoose !== undefined}
          onChoose={onChoose}
        />
      </div>
    );
  }

  if (layout === 'NUMBERS') {
    const numbers = choices.filter((choice) => choice.id !== 'skip');
    const skip = choices.find((choice) => choice.id === 'skip');
    return (
      <Sign {...sign}>
        <div className="grid grid-cols-5 gap-2.5">
          {numbers.map((choice) => (
            <button
              key={choice.id}
              type="button"
              disabled={choice.isLocked || !onChoose}
              aria-pressed={choice.id === selectedId}
              onClick={() => onChoose?.(choice.id)}
              className="choice aspect-square rounded-button border-4 border-paper bg-paper pt-[0.12em] font-extrabold text-ink text-title"
            >
              {choice.title}
            </button>
          ))}
        </div>
        {skip && button(skip, choices.length)}
      </Sign>
    );
  }

  const isDense = choices.length > 4;
  const groups = [...new Set(choices.flatMap((choice) => choice.group ?? []))];
  return (
    <Sign {...sign}>
      <div className="-m-1 flex min-h-0 flex-col gap-2.5 overflow-y-auto p-1">
        {choices.map((choice, i) => (choice.group ? null : button(choice, i, isDense)))}
        {groups.map((group) => (
          <fieldset key={group} className="order-1 flex flex-col gap-2">
            <legend className="pt-1 pb-1.5 font-semibold text-body">{group}</legend>
            {choices.map((choice, i) => (choice.group === group ? button(choice, i, true) : null))}
          </fieldset>
        ))}
      </div>
    </Sign>
  );
}
