import type { Decision, GameView, WorkMode } from '@paths/engine';
import type { Roll } from '@paths/protocol';
import { type ReactNode, useEffect, useState } from 'react';
import { describeDecision } from '../../game/describe.ts';
import { keyOf, useText } from '../../i18n/index.ts';
import { ChoiceButton } from '../../ui/ChoiceButton.tsx';
import { DieFace } from '../../ui/DieFace.tsx';
import { FlatDice } from '../../ui/FlatDice.tsx';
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

const MODES: readonly WorkMode[] = ['FULL', 'FLEX_REST', 'FLEX_TOKEN'];

/** Tah začíná tady: jak rychle pracovat, jestli splácet, a hod kostkami. */
export function DicePanel(props: DicePanelProps) {
  const { view, decision, roll, isDuel = false, timer, hasOwnDice = false, onChoose } = props;
  const text = useText();
  const player = view.players.find((candidate) => candidate.id === (roll ?? decision)?.playerId);
  const canThrow = decision !== null && onChoose !== undefined;

  if (!player) return null;
  const described = decision && describeDecision(text, view, decision);
  const repay = described?.choices.find((choice) => choice.id === 'repay');
  const { name, color, seat } = player;
  return (
    <Sign
      title={described?.title ?? text(keyOf('decision', isDuel ? 'DUEL_THROW' : 'PREP'), { name })}
      body={described?.body}
      icon="dice"
      timer={roll ? undefined : timer}
      badge={<PlayerBadge color={color} seat={seat} className="size-[1.5em]" />}
    >
      {isDuel && <Versus view={view} throwerId={player.id} />}
      {hasOwnDice && (
        <FlatDice
          color={color}
          roll={
            roll?.dice
              ? { key: roll.key, values: roll.dice, seconds: roll.seconds, force: roll.force }
              : null
          }
          onThrow={canThrow ? () => onChoose('spin') : undefined}
        />
      )}
      {roll?.dice && <Sum key={roll.key} roll={roll} dice={roll.dice} color={color} name={name} />}
      {decision && (
        <>
          {player.career && !isDuel && <WorkPace current={player.workMode} onChoose={onChoose} />}
          {repay && (
            <ChoiceButton
              isCompact
              title={repay.title}
              detail={repay.detail}
              effect={repay.effect}
              icon={repay.icon}
              isLocked={repay.isLocked}
              onChoose={onChoose && (() => onChoose('repay'))}
            />
          )}
          {canThrow && (
            <ThrowButton
              onThrow={(force) => onChoose(force === 'NORMAL' ? 'spin' : `spin:${force}`)}
            />
          )}
        </>
      )}
    </Sign>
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
  roll: Roll & { seconds: number };
  dice: readonly [number, number];
  color: Parameters<typeof DieFace>[0]['color'];
  name: string;
}

const TUMBLE_MS = 110;

/** Součet se ukáže, až kostky dojedou; do té doby se malé kostky převracejí. */
function Sum({ roll, dice, color, name }: SumProps) {
  const text = useText();
  const [isOpen, setOpen] = useState(false);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), roll.seconds * 1000);
    const tumble = setInterval(() => setTurn((count) => count + 1), TUMBLE_MS);
    return () => {
      clearTimeout(timer);
      clearInterval(tumble);
    };
  }, [roll.seconds]);
  const face = (index: 0 | 1) => ((turn * (index + 2) + index * 3) % 6) + 1;
  return (
    <output
      className={`relative flex flex-col items-center gap-2 py-2 ${isOpen ? 'result-sign' : ''}`}
    >
      {/* Místo pro součet drží panel stejně vysoký; než dopadnou, vyplní ho velké kostky. */}
      {!isOpen && (
        <span className="absolute inset-0 flex items-center justify-center gap-4 text-result">
          <DieFace value={face(0)} color={color} />
          <DieFace value={face(1)} color={color} />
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
            className="choice min-h-14 rounded-button border-4 px-2 pt-1 font-bold text-detail text-ink leading-tight"
          >
            {text(keyOf('mode', mode))}
          </button>
        ))}
      </div>
      <p className="mt-3 text-detail text-ink-soft">{text(keyOf('mode', current, 'how'))}</p>
    </fieldset>
  );
}
