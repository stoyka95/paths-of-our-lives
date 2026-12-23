import type { Decision, GameView, PlayerView } from '@paths/engine';
import { useEffect, useRef, useState } from 'react';
import { signalKey } from '../../game/turns.ts';
import { useText } from '../../i18n/index.ts';
import { chime } from '../../sound/chime.ts';
import { useSound } from '../../sound/store.ts';
import { AvatarArt } from '../../ui/AvatarArt.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { PLAYER_LOOKS } from '../../ui/players.ts';
import { buzz } from './device.ts';

const SHOWN_MS = 1500;
/** Kdo do té doby neodpoví, asi se dívá jinam. */
const REMIND_MS = 12_000;

interface TurnSignalProps {
  view: GameView;
  waiting: Decision | null;
  player: PlayerView;
}

function call(isStrong: boolean): void {
  if (useSound.getState().isMuted) return;
  buzz(isStrong ? 'TURN' : 'ASK');
  if (isStrong) chime();
}

/** Ohlásí majiteli telefonu, že je na řadě: celým displejem, zvukem a vibrací. */
export function TurnSignal({ view, waiting, player }: TurnSignalProps) {
  const text = useText();
  const [isShown, setShown] = useState(false);
  const told = useRef<string | null>(null);
  const waitingId = waiting?.id;

  // biome-ignore lint/correctness/useExhaustiveDependencies: ohlašuje se nová otázka, ne změna stavu
  useEffect(() => {
    if (!waiting) return;
    const key = signalKey(view, waiting);
    const isNew = key !== null && key !== told.current;
    if (key) told.current = key;
    call(isNew);
    const isTurn = isNew && waiting.kind === 'PREP';
    if (isTurn) setShown(true);
    const hide = setTimeout(() => setShown(false), SHOWN_MS);
    const remind = setTimeout(() => call(true), REMIND_MS);
    return () => {
      setShown(false);
      clearTimeout(hide);
      clearTimeout(remind);
    };
  }, [waitingId]);

  if (!isShown) return null;
  const { color, text: ink } = PLAYER_LOOKS[player.color];
  return (
    // Hrát jde hned, klepnutí projde skrz.
    <div
      aria-hidden="true"
      className="turn-signal pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center gap-4"
      style={{ backgroundColor: color, color: ink }}
    >
      <span className="relative">
        <AvatarArt avatar={player.avatar} className="size-72" />
        <PlayerBadge
          color={player.color}
          seat={player.seat}
          className="absolute right-3 bottom-3 size-20"
        />
      </span>
      <strong className="px-6 text-center font-extrabold text-hero leading-tight">
        {text('turn.mine')}
      </strong>
    </div>
  );
}
