import { type GameView, isSimultaneous, type PlayerView } from '@paths/engine';
import type { Beat, LobbyState } from '@paths/protocol';
import { useEffect, useState } from 'react';
import { useGame } from '../../client/gameStore.ts';
import { quietDriver } from '../../client/quietDriver.ts';
import { type Room, useRoom } from '../../client/room.ts';
import { ownDecision } from '../../client/shown.ts';
import { usePlayer } from '../../client/usePlayer.ts';
import { useText } from '../../i18n/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import type { IconName } from '../../ui/icons.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { PLAYER_LOOKS } from '../../ui/players.ts';
import { Sign } from '../../ui/Sign.tsx';
import { Stat } from '../../ui/Stat.tsx';
import { Loading } from '../Loading.tsx';
import { LifeRows, SecretDream } from '../table/LifeDialog.tsx';
import { SidePanel } from '../table/SidePanel.tsx';
import { buzz, useWakeLock } from './device.ts';
import { OwnResult } from './OwnResult.tsx';
import { PausedSign, RoomNotices } from './RoomNotices.tsx';
import { RoomTimer } from './RoomTimer.tsx';

const TABS = [
  { id: 'game', icon: 'dice' },
  { id: 'life', icon: 'briefcase' },
  { id: 'dream', icon: 'star' },
] as const satisfies readonly { id: string; icon: IconName }[];
type Tab = (typeof TABS)[number]['id'];

interface ControllerProps {
  room: Room;
  lobby: LobbyState;
  playerId: string;
}

/** Mobilní ovladač: vždy jen jedna věc a ovládání u palce. */
export function Controller({ room, lobby, playerId }: ControllerProps) {
  const text = useText();
  const { view, isPlaying } = useGame();
  const [tab, setTab] = useState<Tab>('game');
  const player = usePlayer(room, quietDriver);
  useWakeLock();

  const waiting = view && !isPlaying ? ownDecision(view, playerId) : null;
  const waitingId = waiting?.id;
  useEffect(() => {
    if (!waitingId) return;
    buzz();
    setTab('game');
  }, [waitingId]);

  const me = view?.players.find((candidate) => candidate.id === playerId);
  if (!view || !me) return <Loading />;
  const presence = lobby.players.find((candidate) => candidate.playerId === playerId)?.presence;
  const isOver = view.phase === 'FINISHED' && view.result !== null && !isPlaying;
  return (
    <main
      data-screen="controller"
      data-waiting={waiting?.kind}
      className="relative mx-auto flex h-dvh max-w-xl flex-col"
    >
      <Header player={me} />
      {presence === 'BOT' && <BotNotice onTake={() => void room.ask('game:sync', {})} />}
      <div className="flex min-h-0 flex-1 flex-col justify-center p-3">
        {tab === 'game' &&
          (isOver && view.result ? (
            <OwnResult view={view} result={view.result} player={me} />
          ) : (
            <OwnPanel
              view={view}
              playerId={playerId}
              onChoose={(owner, decisionId, optionId) => {
                player.current?.markOwn(decisionId);
                room.choose({ playerId: owner, decisionId, optionId });
              }}
            />
          ))}
        {tab === 'life' && (
          <div className="min-h-0 overflow-y-auto rounded-sign bg-paper p-5">
            <LifeRows view={view} player={me} />
          </div>
        )}
        {tab === 'dream' &&
          (me.dream?.chosen ? (
            <SecretDream view={view} player={me} />
          ) : (
            <p className="text-center text-body">{text('tab.dream.none')}</p>
          ))}
      </div>
      <nav className="grid grid-cols-3 gap-1 bg-paper p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {TABS.map(({ id, icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className="flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-button font-semibold text-detail text-ink-soft leading-none aria-pressed:bg-sign-yellow aria-pressed:text-ink"
          >
            <Icon name={icon} className="size-6" />
            <span className="pt-1.5">{text(`tab.${id}`)}</span>
          </button>
        ))}
      </nav>
      <PausedSign room={room} />
      <RoomNotices code={lobby.code} />
    </main>
  );
}

function Header({ player }: { player: PlayerView }) {
  const text = useText();
  const { color, text: onColor } = PLAYER_LOOKS[player.color];
  return (
    <header
      className="flex flex-col gap-2.5 rounded-b-sign px-4 pt-3 pb-4"
      style={{ background: color, color: onColor }}
    >
      <div className="flex items-center gap-3 text-title">
        <PlayerBadge color={player.color} seat={player.seat} className="size-[1.4em]" />
        <h1 className="min-w-0 flex-1 truncate pt-1 font-extrabold">{player.name}</h1>
        <span className="flex items-center gap-1.5 font-bold text-choice tabular-nums">
          <Icon name="token" label={text('pillar.tokens')} className="size-[1.2em]" />
          <span className="pt-1">{player.tokens}</span>
        </span>
      </div>
      <div className="flex justify-around rounded-button bg-paper px-3 py-2 text-choice text-ink">
        <Stat pillar="cash" value={player.cash} isShort />
        <Stat pillar="happiness" value={player.happiness} isShort />
        <Stat pillar="knowledge" value={player.knowledge} isShort />
      </div>
    </header>
  );
}

function BotNotice({ onTake }: { onTake: () => void }) {
  const text = useText();
  return (
    <div className="mx-3 mt-3 flex items-center gap-3 rounded-button border-2 border-ink bg-sign-yellow py-2 pr-2 pl-4">
      <Icon name="robot" className="size-7 shrink-0" />
      <p className="min-w-0 flex-1 pt-1 font-semibold text-body leading-tight">
        {text('bot.playing')}
      </p>
      <button
        type="button"
        onClick={onTake}
        className="key min-h-12 rounded-button bg-paper px-4 pt-1 font-bold text-body"
      >
        {text('bot.take')}
      </button>
    </div>
  );
}

const concerns = (beat: Beat | null, playerId: string): boolean => {
  if (beat?.kind === 'spin') return beat.spins.some((spin) => spin.playerId === playerId);
  if (beat?.kind !== 'news') return false;
  return beat.items.some(
    (item) =>
      item.playerId === playerId || item.changes.some((change) => change.playerId === playerId),
  );
};

type OwnPanelProps = Pick<Parameters<typeof SidePanel>[0], 'view' | 'onChoose'> & {
  playerId: string;
};

/** Cizí tahy patří na televizi; tady je jen to, co se týká tohoto hráče. */
function OwnPanel({ view, playerId, onChoose }: OwnPanelProps) {
  const { beat, choice, isPlaying } = useGame();
  const hasTimer = useRoom((room) => room.timer !== null);
  const isMine = isPlaying
    ? choice === null && concerns(beat, playerId)
    : ownDecision(view, playerId) !== null || (isSimultaneous(view) && view.pending.length > 0);
  if (!isMine) return <Watch view={view} />;
  return (
    <SidePanel
      view={view}
      viewer={playerId}
      timer={hasTimer ? <RoomTimer /> : undefined}
      hasOwnDice
      onChoose={onChoose}
    />
  );
}

function Watch({ view }: { view: GameView }) {
  const text = useText();
  const active = isSimultaneous(view)
    ? undefined
    : view.players.find((candidate) => candidate.id === view.batch[0]);
  return (
    <Sign
      title={active ? text('hud.onTurn', { name: active.name }) : text('hud.waiting')}
      body={text('hud.watch')}
      icon="map"
      badge={
        active && <PlayerBadge color={active.color} seat={active.seat} className="size-[1.6em]" />
      }
    />
  );
}
