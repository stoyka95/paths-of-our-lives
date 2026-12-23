import type { GameView } from '@paths/engine';
import { isSimultaneous } from '@paths/engine';
import { type Roll, SECONDS, secondsOf } from '@paths/protocol';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useGame } from '../../client/gameStore.ts';
import { isThrow, ownDecision, shownDecision, type Viewer } from '../../client/shown.ts';
import { keyOf, useText } from '../../i18n/index.ts';
import { THROW_SECONDS } from '../../scene/dice/timing.ts';
import { DieFace } from '../../ui/DieFace.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { DecisionSign } from './DecisionSign.tsx';
import { DicePanel } from './DicePanel.tsx';
import { LotteryPanel } from './LotteryPanel.tsx';
import { NewsSign } from './NewsSign.tsx';
import { WheelPanel } from './WheelPanel.tsx';

interface SidePanelProps {
  view: GameView;
  viewer: Viewer;
  timer?: ReactNode;
  /** Bez 3D scény se kostky kreslí v panelu. */
  hasOwnDice?: boolean;
  onChoose: (playerId: string, decisionId: string, optionId: string) => void;
}

/** Zastavení kola a chvíle, kdy je vidět výsledek. */
const WHEEL_REST = 0.5;
const LOTTERY_REST = 0.9;
const DICE_REST = SECONDS.spin - THROW_SECONDS;

/** Pravá strana hlavní obrazovky: ukazuje vždy jen to, co se právě děje. */
export function SidePanel(props: SidePanelProps) {
  const { beat, isPlaying } = useGame();
  const waiting = isPlaying ? null : ownDecision(props.view, props.viewer);
  const panel = useRef<HTMLDivElement>(null);
  const waitingId = waiting?.id;
  useEffect(() => {
    // Zmáčknuté tlačítko zmizelo i se zaměřením. Klávesnice a čtečka mají pokračovat u nové karty,
    // ne na začátku stránky. Kdo má zaměřené něco jiného, toho hra neruší.
    if (!waitingId || document.activeElement !== document.body) return;
    panel.current?.querySelector('h2')?.focus({ preventScroll: true });
  }, [waitingId]);
  // Podle druhu rozhodnutí se orientuje automatická hra. Zprávy čte čtečka sama,
  // vlastní volbu až se zaměřením.
  return (
    <div
      ref={panel}
      data-waiting={waiting?.kind}
      data-beat={beat?.kind}
      aria-live={waiting ? 'off' : 'polite'}
      className="contents"
    >
      <PanelContent {...props} />
    </div>
  );
}

function PanelContent({ view, viewer, timer, hasOwnDice, onChoose }: SidePanelProps) {
  const text = useText();
  const { beat, beatId, choice, isPlaying } = useGame();

  if (choice) {
    return (
      <DecisionSign
        key={choice.decision.id}
        view={view}
        decision={choice.decision}
        selectedId={choice.optionId}
      />
    );
  }
  if (beat?.kind === 'news') return <NewsSign key={beatId} view={view} beat={beat} />;
  if (beat?.kind === 'spin' && beat.spins.length > 1) {
    return <SpinBoard view={view} spins={beat.spins} title={text(keyOf('hud', 'spins'))} />;
  }

  const decision = isPlaying ? null : shownDecision(view, viewer);
  const spin = beat?.kind === 'spin' ? beat : null;
  const choose =
    decision && decision === ownDecision(view, viewer)
      ? (optionId: string) => onChoose(decision.playerId, decision.id, optionId)
      : undefined;
  // Stejný klíč po celou loterii: kolo se mezi točeními nevrací na začátek.
  const [turn] = spin?.spins ?? [];
  const table = turn?.lottery ?? decision?.data.lottery;
  const spinnerId = turn?.playerId ?? decision?.playerId;
  if (table && spinnerId) {
    const seconds = SECONDS.spinLottery - LOTTERY_REST;
    return (
      <LotteryPanel
        key="lottery"
        view={view}
        spinnerId={spinnerId}
        table={table}
        spin={turn ? { key: String(beatId), value: turn.value, seconds } : null}
        timer={turn ? undefined : timer}
        onSpin={choose && (() => choose('spin'))}
      />
    );
  }
  if (spin && !turn?.dice) {
    const seconds = secondsOf(spin, { isSimultaneous: isSimultaneous(view) }) - WHEEL_REST;
    return (
      <WheelPanel
        key={`wheel:${beatId}`}
        view={view}
        beat={spin}
        beatId={beatId}
        seconds={seconds}
      />
    );
  }
  if (spin || isThrow(decision)) {
    // Klíč podle hráče: karta zůstane na místě od čekání až po výsledek.
    const [roll] = spin?.spins ?? [];
    const seconds = spin ? secondsOf(spin, { isSimultaneous: isSimultaneous(view) }) : 0;
    return (
      <DicePanel
        key={`dice:${roll?.playerId ?? decision?.playerId}:${view.round}`}
        view={view}
        decision={decision}
        roll={roll ? { ...roll, key: String(beatId), seconds: seconds - DICE_REST } : null}
        isDuel={spin?.purpose === 'DUEL' || decision?.kind === 'DUEL_THROW'}
        timer={timer}
        hasOwnDice={hasOwnDice}
        onChoose={choose}
      />
    );
  }
  if (!decision) {
    const isWaiting = !isPlaying && view.pending.length > 0 && viewer !== 'LOCAL';
    return isWaiting ? <WaitingBoard view={view} timer={timer} /> : null;
  }
  if (decision.kind === 'DREAM' && viewer === 'LOCAL') {
    return (
      <Handoff key={decision.id} view={view} playerId={decision.playerId}>
        <DecisionSign view={view} decision={decision} timer={timer} onChoose={choose} />
      </Handoff>
    );
  }
  return (
    <DecisionSign
      key={decision.id}
      view={view}
      decision={decision}
      timer={timer}
      onChoose={choose}
    />
  );
}

interface HandoffProps {
  view: GameView;
  playerId: string;
  children: ReactNode;
}

/** Sny jsou tajné: než se ukážou, musí si zařízení vzít ten správný hráč. */
function Handoff({ view, playerId, children }: HandoffProps) {
  const text = useText();
  const humans = view.players.filter((player) => player.control === 'HUMAN');
  const [isOpen, setOpen] = useState(humans.length < 2);
  const player = humans.find((candidate) => candidate.id === playerId);
  if (isOpen || !player) return children;
  return (
    <Sign
      title={text('handoff.title', { name: player.name })}
      body={text('handoff.body')}
      icon="star"
      badge={<PlayerBadge color={player.color} seat={player.seat} className="size-[1.5em]" />}
    >
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="key key-main min-h-18 rounded-button bg-sign-yellow px-6 pt-1 font-extrabold text-choice text-ink"
      >
        {text('handoff.show')}
      </button>
    </Sign>
  );
}

interface SpinBoardProps {
  view: GameView;
  title: string;
  spins: readonly Roll[];
}

/** Hody všech hráčů najednou. */
function SpinBoard({ view, title, spins }: SpinBoardProps) {
  return (
    <Sign title={title} icon="dice">
      <ul className="grid grid-cols-2 gap-2.5">
        {spins.map(({ playerId, value, dice }) => {
          const player = view.players.find((candidate) => candidate.id === playerId);
          return (
            <li
              key={playerId}
              className="flex items-center gap-3 rounded-button bg-paper px-3 py-1 text-ink"
            >
              {player && <PlayerBadge color={player.color} seat={player.seat} />}
              <span className="min-w-0 flex-1 truncate pt-1 font-semibold text-body">
                {player?.name}
              </span>
              {player && dice && (
                <span className="flex gap-1 text-choice">
                  <DieFace value={dice[0]} color={player.color} />
                  <DieFace value={dice[1]} color={player.color} />
                </span>
              )}
              <span className="w-[1.3em] pt-1 text-right font-extrabold text-title tabular-nums">
                {value}
              </span>
            </li>
          );
        })}
      </ul>
    </Sign>
  );
}

/** Kdo ještě vybírá. Co vybírá, se neprozradí. */
function WaitingBoard({ view, timer }: { view: GameView; timer: ReactNode }) {
  const text = useText();
  const waiting = new Set(view.pending.map((decision) => decision.playerId));
  const players = view.players.filter((player) => player.control === 'HUMAN');
  return (
    <Sign title={text('hud.waiting')} icon="card" timer={timer}>
      <ul className="flex flex-col gap-2">
        {players.map(({ id, name, color, seat }) => (
          <li
            key={id}
            className="flex items-center gap-3 rounded-button bg-paper px-3 py-1.5 text-body text-ink"
          >
            <PlayerBadge color={color} seat={seat} />
            <span className="min-w-0 flex-1 truncate pt-1 font-semibold">{name}</span>
            <span className="pt-1 text-detail text-ink-soft">
              {text(waiting.has(id) ? 'hud.choosing' : 'hud.done')}
            </span>
            <Icon
              name={waiting.has(id) ? 'card' : 'check'}
              className={`size-[1.1em] ${waiting.has(id) ? 'choosing text-sign-blue' : 'text-wealth'}`}
            />
          </li>
        ))}
      </ul>
    </Sign>
  );
}
