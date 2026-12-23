import {
  type Decision,
  type GameView,
  numberPay,
  type PlayerView,
  type WorkMode,
} from '@paths/engine';
import type { Roll } from '@paths/protocol';
import { type ReactNode, useEffect, useState } from 'react';
import { describeDecision } from '../../game/describe.ts';
import { keyOf, useText } from '../../i18n/index.ts';
import { ChoiceButton } from '../../ui/ChoiceButton.tsx';
import { DieFace } from '../../ui/DieFace.tsx';
import { FlatDice } from '../../ui/FlatDice.tsx';
import { money } from '../../ui/format.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { ThrowButton } from '../../ui/ThrowButton.tsx';

interface DicePanelProps {
  view: GameView;
  /** Buď se čeká na hod (`decision`), nebo se kostky právě kutálejí (`roll`). */
  decision: Decision | null;
  roll: (Roll & { key: string; seconds: number }) | null;
  /** Hází se v souboji: místo tempa práce je vidět, kdo proti komu stojí. */
  isDuel?: boolean;
  timer?: ReactNode;
  /** Mobil nemá scénu, kostky proto kreslí přímo v panelu. */
  hasOwnDice?: boolean | undefined;
  onChoose?: ((optionId: string) => void) | undefined;
}

/** Co se dá zařídit ještě před hodem. */
const EXTRAS: readonly string[] = ['number', 'token', 'renovate', 'repay'];
const MODES: readonly WorkMode[] = ['FULL', 'FLEX_REST', 'FLEX_TOKEN'];

/** Tah začíná tady: jak rychle pracovat, jestli splácet, a hod kostkami. */
export function DicePanel(props: DicePanelProps) {
  const { view, decision, roll, isDuel = false, timer, hasOwnDice = false, onChoose } = props;
  const text = useText();
  const player = view.players.find((candidate) => candidate.id === (roll ?? decision)?.playerId);
  const canThrow = decision !== null && onChoose !== undefined;

  if (!player) return null;
  const described = decision && describeDecision(text, view, decision);
  const extras = described?.choices.filter((choice) => EXTRAS.includes(choice.id)) ?? [];
  const { name, color, seat } = player;
  return (
    <Sign
      title={described?.title ?? text(keyOf('decision', isDuel ? 'DUEL_THROW' : 'PREP'), { name })}
      body={described?.body}
      icon="dice"
      timer={roll ? undefined : timer}
      badge={<PlayerBadge color={color} seat={seat} className="size-[1.5em]" />}
    >
      <div className="-m-2 flex min-h-0 flex-col gap-4 overflow-y-auto p-2">
        {isDuel && <Versus view={view} throwerId={player.id} />}
        {hasOwnDice && (
          <FlatDice
            color={color}
            isSmall={extras.length > 0}
            roll={
              roll?.dice
                ? { key: roll.key, values: roll.dice, seconds: roll.seconds, force: roll.force }
                : null
            }
            onThrow={canThrow ? () => onChoose('spin') : undefined}
          />
        )}
        {roll?.dice && (
          <Sum
            key={roll.key}
            roll={roll}
            dice={roll.dice}
            color={color}
            name={name}
            hasOwnDice={hasOwnDice}
            winners={view.players.filter((owner) => owner.number === roll.value)}
            pay={money(numberPay(view.players.length, roll.value))}
          />
        )}
        {decision && (
          <>
            {player.career && !isDuel && <WorkPace current={player.workMode} onChoose={onChoose} />}
            {extras.length > 0 && (
              <div className="grid grid-cols-2 gap-3 *:last:odd:col-span-2">
                {extras.map((choice) => (
                  <ChoiceButton
                    key={choice.id}
                    isCompact
                    title={choice.title}
                    detail={choice.detail}
                    effect={choice.effect}
                    icon={choice.icon}
                    isLocked={choice.isLocked}
                    lockNote={choice.lockNote}
                    onChoose={onChoose && (() => onChoose(choice.id))}
                  />
                ))}
              </div>
            )}
            <Numbers view={view} />
          </>
        )}
      </div>
      {/* Mimo posuvnou část: hod musí být vidět, i když je před ním hodně možností. */}
      {canThrow && (
        <ThrowButton onThrow={(force) => onChoose(force === 'NORMAL' ? 'spin' : `spin:${force}`)} />
      )}
    </Sign>
  );
}

/** Komu které číslo vydělává; podle toho se dá zvolit i síla hodu. */
function Numbers({ view }: { view: GameView }) {
  const text = useText();
  const owners = view.players
    .flatMap(({ id, number, color, seat }) =>
      number === null ? [] : [{ id, number, color, seat }],
    )
    .sort((a, b) => a.number - b.number);
  if (owners.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-detail text-ink-soft">
      {text('number.owned')}
      {owners.map(({ id, number, color, seat }) => (
        <span key={id} className="flex items-center gap-1 text-ink">
          <PlayerBadge color={color} seat={seat} className="size-[1.4em]" />
          <span className="font-bold tabular-nums">{number}</span>
        </span>
      ))}
    </p>
  );
}

/** Kdo proti komu hází a kolik už komu padlo. */
function Versus({ view, throwerId }: { view: GameView; throwerId: string }) {
  const duel = view.currentInteraction;
  if (duel?.kind !== 'DUEL') return null;
  return (
    <div className="grid grid-cols-2 gap-3">
      {[duel.ownerId, duel.rivalId].map((id) => {
        const player = view.players.find((candidate) => candidate.id === id);
        if (!player) return null;
        return (
          <span
            key={id}
            className={`flex items-center gap-2 rounded-button border-2 px-3 py-2 ${id === throwerId ? 'border-ink' : 'border-sky'}`}
          >
            <PlayerBadge color={player.color} seat={player.seat} className="size-[1.5em]" />
            <span className="min-w-0 flex-1 truncate font-semibold text-body">{player.name}</span>
            <span className="font-extrabold text-title tabular-nums">{duel.thrown[id] ?? '–'}</span>
          </span>
        );
      })}
    </div>
  );
}

interface SumProps {
  /** Kostky už letí nad součtem, podruhé by se jen opakovaly. */
  hasOwnDice: boolean;
  roll: Roll & { seconds: number };
  dice: readonly [number, number];
  color: Parameters<typeof DieFace>[0]['color'];
  name: string;
  /** Komu součet patří a kolik mu právě vydělal. */
  winners: readonly PlayerView[];
  pay: string;
}

/** Součet se ukáže, až kostky dojedou; do té doby letí v panelu. */
function Sum({ roll, dice, color, name, winners, pay, hasOwnDice }: SumProps) {
  const text = useText();
  const [isOpen, setOpen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), roll.seconds * 1000);
    return () => clearTimeout(timer);
  }, [roll.seconds]);
  return (
    <output
      className={`relative flex flex-col items-center gap-2 py-2 ${isOpen ? 'result-sign' : ''}`}
    >
      {/* Místo pro součet drží panel stejně vysoký; než kostky dopadnou, letí v něm. */}
      {!isOpen && !hasOwnDice && (
        <span className="absolute inset-0 flex items-center justify-center">
          <FlatDice
            color={color}
            roll={{ key: dice.join('-'), values: dice, seconds: roll.seconds, force: roll.force }}
          />
        </span>
      )}
      <span className={isOpen ? 'contents' : 'invisible contents'}>
        <span className="pt-[0.08em] font-extrabold text-result leading-none tabular-nums">
          {roll.value}
        </span>
        <span className="flex items-center gap-3 font-bold text-title">
          <DieFace value={dice[0]} color={color} />
          <DieFace value={dice[1]} color={color} />
        </span>
        {roll.force && roll.force !== 'NORMAL' && (
          <span className="font-semibold text-detail text-ink-soft">
            {text(keyOf('dice', 'force', roll.force))}
          </span>
        )}
        {winners.map((owner) => (
          <span
            key={owner.id}
            className="flex items-center gap-2 rounded-button bg-wealth px-3 py-1.5 font-bold text-body text-white"
          >
            <PlayerBadge color={owner.color} seat={owner.seat} className="size-[1.4em]" />
            {text('number.earned', { name: owner.name, pay })}
          </span>
        ))}
      </span>
      {isOpen && (
        <span className="sr-only">{text('dice.result', { name, value: roll.value })}</span>
      )}
    </output>
  );
}

interface WorkPaceProps {
  current: WorkMode;
  onChoose?: ((optionId: string) => void) | undefined;
}

function WorkPace({ current, onChoose }: WorkPaceProps) {
  const text = useText();
  return (
    <fieldset>
      <legend className="mb-2 font-bold text-body">{text('mode.title')}</legend>
      <div className="grid grid-cols-3 gap-3">
        {MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            disabled={!onChoose}
            aria-pressed={mode === current}
            onClick={() => mode !== current && onChoose?.(`mode:${mode}`)}
            className="choice min-h-14 rounded-button px-2 pt-1 font-bold text-detail text-ink leading-tight"
          >
            {text(keyOf('mode', mode))}
          </button>
        ))}
      </div>
      <p className="mt-3 text-detail text-ink-soft">{text(keyOf('mode', current, 'how'))}</p>
    </fieldset>
  );
}
