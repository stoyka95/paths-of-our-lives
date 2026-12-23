import type { Decision, GameView } from '@paths/engine';
import type { ReactNode } from 'react';
import { type Choice, describeDecision } from '../../game/describe.ts';
import { useText } from '../../i18n/index.ts';
import { ChoiceButton } from '../../ui/ChoiceButton.tsx';
import { Gantry, type Road } from '../../ui/Gantry.tsx';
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

/** Pohlednice, která láká na jednotlivé cesty. */
const VIEWS: Readonly<Record<string, Pick<Road, 'tone' | 'scene'>>> = {
  FAMILY: { tone: 'family', scene: 'home' },
  URBAN: { tone: 'sky', scene: 'work' },
  LAKE: { tone: 'family', scene: 'lake' },
  WIND: { tone: 'work', scene: 'wind' },
  study: { tone: 'study', scene: 'study' },
  work: { tone: 'work', scene: 'work' },
};

/** Úhly šipek odpovídají tomu, kam větve na mapě z křižovatky opravdu vedou. */
const HEADINGS: Readonly<Record<string, number>> = {
  FAMILY: 40,
  URBAN: 130,
  study: 40,
  work: 130,
  LAKE: 215,
  WIND: 145,
};

/** Cedule s jedním rozhodnutím a jeho volbami. */
export function DecisionSign({ view, decision, selectedId, timer, onChoose }: DecisionSignProps) {
  const text = useText();
  const { title, body, icon, layout, choices } = describeDecision(text, view, decision);
  const player = view.players.find((candidate) => candidate.id === decision.playerId);
  const badgeOf = (id: string | undefined) => {
    const found = view.players.find((candidate) => candidate.id === id);
    return (
      found && (
        <PlayerBadge color={found.color} seat={found.seat} className="size-[1.7em] text-choice" />
      )
    );
  };

  const hasPeople = choices.some((choice) => choice.playerId);
  const hotkeyOf = (choice: Choice, index: number) => {
    if (choice.hotkey) return choice.hotkey;
    if (!hasPeople) return index < 10 ? String((index + 1) % 10) : undefined;
    // Hráče vybírá číslo z jejich odznaku, zbylé volby jdou od nuly dolů.
    const person = view.players.find((candidate) => candidate.id === choice.playerId);
    if (person) return String(person.seat + 1);
    return ['0', '9'][choices.filter((other) => !other.playerId).indexOf(choice)];
  };
  useHotkeys((key) => {
    const choice = choices.find((other, i) => hotkeyOf(other, i) === key.toUpperCase());
    if (!choice || choice.isLocked) return false;
    onChoose?.(choice.id);
    return true;
  }, onChoose !== undefined);

  const button = (choice: Choice, index: number, look: 'full' | 'compact' | 'tile' = 'full') => (
    <ChoiceButton
      key={choice.id}
      title={choice.title}
      detail={choice.detail}
      effect={choice.effect}
      icon={choice.icon}
      badge={badgeOf(choice.playerId)}
      hotkey={onChoose && !choice.playerId ? hotkeyOf(choice, index) : undefined}
      isSelected={choice.id === selectedId}
      isLocked={choice.isLocked}
      lockNote={choice.lockNote}
      isCompact={look === 'compact'}
      isTile={look === 'tile'}
      onChoose={onChoose && (() => onChoose(choice.id))}
    />
  );

  const sign = {
    title,
    body,
    icon,
    timer,
    badge: player && (
      <PlayerBadge color={player.color} seat={player.seat} className="size-[1.5em]" />
    ),
  };

  if (layout === 'ROADS') {
    return (
      <Sign {...sign}>
        <Gantry
          roads={choices.map((choice) => ({
            ...choice,
            ...(VIEWS[choice.id] ?? { tone: 'sky', scene: 'journey' }),
            heading: HEADINGS[choice.id] ?? 90,
          }))}
          selectedId={selectedId}
          hotkeys={onChoose !== undefined}
          onChoose={onChoose}
        />
      </Sign>
    );
  }

  if (layout === 'NUMBERS') {
    const isNumber = (choice: Choice) => Number(choice.id) > 0;
    const numbers = choices.filter(isNumber);
    const skip = choices.find((choice) => !isNumber(choice));
    const hasPay = numbers.some((choice) => choice.detail);
    return (
      <Sign {...sign}>
        <div className={`grid gap-3 ${hasPay ? 'grid-cols-4' : 'grid-cols-5'}`}>
          {numbers.map((choice) => (
            <button
              key={choice.id}
              type="button"
              disabled={choice.isLocked || !onChoose}
              aria-pressed={choice.id === selectedId}
              onClick={() => onChoose?.(choice.id)}
              className={`choice border-4 font-extrabold text-ink text-title ${
                hasPay
                  ? 'flex flex-col items-center rounded-button pt-2 pb-1 leading-tight'
                  : 'aspect-square rounded-full pt-[0.12em]'
              }`}
            >
              {choice.title}
              {hasPay && (
                <span className="flex h-[1.6em] items-center font-semibold text-detail text-ink-soft">
                  {badgeOf(choice.playerId) ?? choice.detail}
                </span>
              )}
            </button>
          ))}
        </div>
        {skip && button(skip, choices.length)}
      </Sign>
    );
  }

  const isDense = choices.length > 4;
  const groups = [...new Set(choices.flatMap((choice) => choice.group ?? []))];
  const indexed = choices.map((choice, index) => ({ choice, index }));
  const people = indexed.filter(({ choice }) => choice.playerId);
  const plain = indexed.filter(({ choice }) => !choice.playerId && !choice.group);
  // Volba za skupinami („Jet dál“) zůstává pod nimi a při posouvání seznamu nezmizí.
  const lastGrouped = choices.findLastIndex((choice) => choice.group);
  const isBelow = ({ index }: { index: number }) => lastGrouped >= 0 && index > lastGrouped;
  const list = plain.filter((item) => !isBelow(item));
  const below = plain.filter(isBelow);
  return (
    <Sign {...sign}>
      <div className="-m-2 flex min-h-0 flex-col gap-3.5 overflow-y-auto p-2 pb-3">
        {people.length > 0 && (
          <div className="grid grid-cols-2 gap-3.5 *:last:odd:col-span-2">
            {people.map(({ choice, index }) => button(choice, index, 'compact'))}
          </div>
        )}
        {list.map(({ choice, index }) => button(choice, index, isDense ? 'compact' : 'full'))}
        {groups.map((group) => {
          const own = indexed.filter(({ choice }) => choice.group === group);
          // Široká volba si dům jmenuje sama, nadpis potřebují jen dlaždice.
          const hasTiles = own.some(({ choice }) => !choice.isWide);
          return (
            <fieldset key={group}>
              {hasTiles && <legend className="pb-2 font-bold text-body">{group}</legend>}
              <div className="flex flex-col gap-3.5">
                {hasTiles && (
                  <div className="grid grid-cols-3 gap-3">
                    {own
                      .filter(({ choice }) => !choice.isWide)
                      .map(({ choice, index }) => button(choice, index, 'tile'))}
                  </div>
                )}
                {own
                  .filter(({ choice }) => choice.isWide)
                  .map(({ choice, index }) => button(choice, index, 'compact'))}
              </div>
            </fieldset>
          );
        })}
      </div>
      {below.map(({ choice, index }) => button(choice, index, 'compact'))}
    </Sign>
  );
}
