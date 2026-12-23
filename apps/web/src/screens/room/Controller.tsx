import { isSimultaneous, type PlayerView } from '@paths/engine';
import type { Beat, LobbyState } from '@paths/protocol';
import { useEffect, useState } from 'react';
import { useGame } from '../../client/gameStore.ts';
import { quietDriver } from '../../client/quietDriver.ts';
import { type Room, useRoom } from '../../client/room.ts';
import { ownDecision } from '../../client/shown.ts';
import { usePlayer } from '../../client/usePlayer.ts';
import { useText } from '../../i18n/index.ts';
import { useChime } from '../../sound/chime.ts';
import { useSound } from '../../sound/store.ts';
import { Icon } from '../../ui/Icon.tsx';
import type { IconName } from '../../ui/icons.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { PLAYER_LOOKS } from '../../ui/players.ts';
import { Stat } from '../../ui/Stat.tsx';
import { Loading } from '../Loading.tsx';
import { AssetPanel } from '../table/AssetPanel.tsx';
import { GoalList, PrizeList } from '../table/Goals.tsx';
import { LifeRows, SecretDream } from '../table/LifeDialog.tsx';
import { SidePanel } from '../table/SidePanel.tsx';
import { useWakeLock } from './device.ts';
import { OwnResult } from './OwnResult.tsx';
import { PausedSign, RoomNotices } from './RoomNotices.tsx';
import { RoomTimer } from './RoomTimer.tsx';
import { TurnBar } from './TurnBar.tsx';
import { TurnSignal } from './TurnSignal.tsx';
import { Watch } from './Watch.tsx';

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
  useChime();

  const waiting = view && !isPlaying ? ownDecision(view, playerId) : null;
  const waitingId = waiting?.id;
  useEffect(() => {
    if (waitingId) setTab('game');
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
      {!isOver && (
        <TurnBar view={view} player={me} isAsked={waiting !== null} onOpen={() => setTab('game')} />
      )}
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
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
            <div className="shrink-0">
              <AssetPanel view={view} player={me} />
            </div>
            <div className="shrink-0 rounded-sign bg-paper p-5">
              <LifeRows view={view} player={me} />
            </div>
          </div>
        )}
        {tab === 'dream' && (
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-sign bg-paper p-4 *:shrink-0">
            {me.dream?.chosen ? (
              <SecretDream view={view} player={me} />
            ) : (
              <p className="text-center text-body">{text('tab.dream.none')}</p>
            )}
            <h2 className="pt-2 font-bold text-body">{text('goals.title')}</h2>
            <GoalList view={view} player={me} />
            <h2 className="pt-2 font-bold text-body">{text('prizes.title')}</h2>
            <PrizeList view={view} />
          </div>
        )}
      </div>
      <nav className="grid grid-cols-3 gap-1 bg-paper p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {TABS.map(({ id, icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className="flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-button font-semibold text-detail text-ink-soft leading-none aria-pressed:bg-lacquer aria-pressed:text-on-color"
          >
            <Icon name={icon} className="size-6" />
            <span className="pt-1.5">{text(`tab.${id}`)}</span>
          </button>
        ))}
      </nav>
      <TurnSignal view={view} waiting={waiting} player={me} />
      <PausedSign room={room} />
      <RoomNotices code={lobby.code} />
    </main>
  );
}

function Header({ player }: { player: PlayerView }) {
  const text = useText();
  const isMuted = useSound((sound) => sound.isMuted);
  return (
    <header
      className="deck flex flex-col gap-2 border-t-8 px-4 pt-2 pb-3"
      style={{ borderColor: PLAYER_LOOKS[player.color].color }}
    >
      <div className="flex items-center gap-3 text-title">
        <PlayerBadge color={player.color} seat={player.seat} className="size-[1.4em]" />
        <h1 className="min-w-0 flex-1 truncate pt-1 font-extrabold">{player.name}</h1>
        <span className="flex items-center gap-1.5 font-bold text-choice tabular-nums">
          <Icon name="token" label={text('pillar.tokens')} className="size-[1.2em]" />
          <span className="pt-1">{player.tokens}</span>
        </span>
        <button
          type="button"
          onClick={() => useSound.setState({ isMuted: !isMuted })}
          aria-label={text('turn.signal')}
          aria-pressed={!isMuted}
          className="-mr-2 flex size-12 cursor-pointer items-center justify-center rounded-button"
        >
          <Icon name={isMuted ? 'mute' : 'sound'} className="size-6" />
        </button>
      </div>
      <div className="flex justify-around rounded-button bg-mist px-3 py-2 text-choice">
        <Stat pillar="cash" value={player.cash} isShort />
        <Stat pillar="love" value={player.love} isShort />
        <Stat pillar="rest" value={player.rest} isShort />
        <Stat pillar="knowledge" value={player.knowledge} isShort />
      </div>
    </header>
  );
}

function BotNotice({ onTake }: { onTake: () => void }) {
  const text = useText();
  return (
    <div className="deck mx-3 mt-3 flex items-center gap-3 rounded-button py-2 pr-2 pl-4">
      <Icon name="robot" className="size-7 shrink-0 text-brass-deep" />
      <p className="min-w-0 flex-1 pt-1 font-semibold text-body leading-tight">
        {text('bot.playing')}
      </p>
      <button
        type="button"
        onClick={onTake}
        className="key min-h-12 rounded-button bg-mist px-4 pt-1 font-bold text-body"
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
  const me = view.players.find((candidate) => candidate.id === playerId);
  if (!isMine && me) return <Watch view={view} player={me} />;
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
