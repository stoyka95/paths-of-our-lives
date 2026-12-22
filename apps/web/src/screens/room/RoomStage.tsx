import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import { type LobbyState, MAX_PLAYERS } from '@paths/protocol';
import { type ReactNode, useMemo } from 'react';
import { type Room, useRoom } from '../../client/room.ts';
import type { Viewer } from '../../client/shown.ts';
import { layoutOf } from '../../scene/road/layout.ts';
import { Traffic } from '../../scene/stage/traffic.ts';
import { GameTable } from '../table/GameTable.tsx';
import { Parade } from '../table/Parade.tsx';
import { Stage } from '../table/Stage.tsx';
import { countOf } from './lobbyBots.ts';
import { PausedSign, RoomNotices } from './RoomNotices.tsx';
import { RoomTimer } from './RoomTimer.tsx';

interface RoomStageProps {
  room: Room;
  lobby: LobbyState;
  viewer: Viewer;
  /** Co je vedle aut, dokud se nehraje. */
  children: ReactNode;
}

const goHome = () => window.location.assign('/');

/** Mapa místnosti: na televizi společná, bez televize ji má u sebe každý hráč. */
export default function RoomStage({ room, lobby, viewer, children }: RoomStageProps) {
  const { hasGame, isHost } = useRoom();
  const { turbo } = lobby.config.houseRules;
  const board = useMemo(() => boardFor(content, turbo), [turbo]);
  const traffic = useMemo(() => new Traffic(layoutOf(board)), [board]);
  const { players, bots } = lobby;
  const cars = useMemo(
    () => [
      ...players.map(({ color, vehicle }) => ({ key: color, color, vehicle })),
      ...bots.map(({ color, vehicle }) => ({ key: color, color, vehicle })),
    ],
    [players, bots],
  );
  return (
    <Stage board={board} traffic={traffic} seats={hasGame ? countOf(lobby) : MAX_PLAYERS}>
      {hasGame ? (
        <GameTable
          client={room}
          board={board}
          traffic={traffic}
          viewer={viewer}
          timer={<RoomTimer />}
          onHome={goHome}
          onAgain={isHost ? () => void room.ask('game:again', {}) : undefined}
          onPause={isHost ? () => void room.ask('game:pause', { paused: true }) : undefined}
          leaveHow={viewer === 'TABLE' ? 'menu.leave.table' : 'menu.leave.player'}
        />
      ) : (
        <>
          <Parade seats={cars} traffic={traffic} />
          <div className="absolute inset-0 flex items-center justify-end p-6 portrait:items-end portrait:justify-center">
            {children}
          </div>
        </>
      )}
      <PausedSign room={room} />
      <RoomNotices code={lobby.code} />
    </Stage>
  );
}
