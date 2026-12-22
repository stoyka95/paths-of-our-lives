import type { GameView } from '@paths/engine';
import { isSimultaneous } from '@paths/engine';
import { secondsOf } from '@paths/protocol';
import { type ReactNode, useState } from 'react';
import { useGame } from '../../client/gameStore.ts';
import { shownDecision } from '../../client/shown.ts';
import { keyOf, useText } from '../../i18n/index.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { DecisionSign } from './DecisionSign.tsx';
import { NewsSign } from './NewsSign.tsx';
import { WheelPanel } from './WheelPanel.tsx';

interface SidePanelProps {
  view: GameView;
  isLocal: boolean;
  timer?: ReactNode;
  onChoose: (playerId: string, decisionId: string, optionId: string) => void;
}

/** Zastavení kola a chvíle, kdy je vidět výsledek. */
const WHEEL_REST = 0.5;

/** Pravá strana hlavní obrazovky: ukazuje vždy jen to, co se právě děje. */
export function SidePanel(props: SidePanelProps) {
  const { beat, isPlaying } = useGame();
  const waiting = isPlaying ? null : shownDecision(props.view, props.isLocal);
  // Podle druhu rozhodnutí se orientuje automatická hra.
  return (
    <div data-waiting={waiting?.kind} data-beat={beat?.kind} className="contents">
      <PanelContent {...props} />
    </div>
  );
}

function PanelContent({ view, isLocal, timer, onChoose }: SidePanelProps) {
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

  const decision = isPlaying ? null : shownDecision(view, isLocal);
  const spin = beat?.kind === 'spin' ? beat : null;
  const choose =
    isLocal && decision
      ? (optionId: string) => onChoose(decision.playerId, decision.id, optionId)
      : undefined;
  if (spin || decision?.kind === 'PREP') {
    // Klíč podle hráče: kolo zůstane na místě od čekání až po výsledek.
    const playerId = spin?.spins[0]?.playerId ?? decision?.playerId;
    const seconds = spin ? secondsOf(spin, { isSimultaneous: isSimultaneous(view) }) : 0;
    return (
      <WheelPanel
        key={`wheel:${playerId}:${view.round}`}
        view={view}
        decision={decision}
        beat={spin}
        beatId={beatId}
        seconds={seconds - WHEEL_REST}
        onChoose={choose}
      />
    );
  }
  if (!decision) return null;
  if (decision.kind === 'DREAM' && isLocal) {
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
      badge={
        <PlayerBadge color={player.color} seat={player.seat} className="size-[1.5em] text-title" />
      }
    >
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-16 cursor-pointer rounded-button bg-paper px-6 pt-1 font-semibold text-choice text-ink hover:bg-sign-yellow"
      >
        {text('handoff.show')}
      </button>
    </Sign>
  );
}

interface SpinBoardProps {
  view: GameView;
  title: string;
  spins: readonly { playerId: string; value: number }[];
}

/** Hody všech hráčů najednou. */
function SpinBoard({ view, title, spins }: SpinBoardProps) {
  return (
    <Sign title={title} icon="wheel">
      <ul className="grid grid-cols-2 gap-2.5">
        {spins.map(({ playerId, value }) => {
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
              <span className="pt-1 font-extrabold text-title tabular-nums">{value}</span>
            </li>
          );
        })}
      </ul>
    </Sign>
  );
}
