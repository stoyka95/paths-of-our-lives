import { lazy, Suspense } from 'react';
import { useRoom } from '../../client/room.ts';
import { useText } from '../../i18n/index.ts';
import { Loading } from '../Loading.tsx';
import { Controller } from './Controller.tsx';
import { ControllerLobby } from './ControllerLobby.tsx';
import { JoinForm } from './JoinForm.tsx';
import { LobbyPanel } from './LobbyPanel.tsx';
import { problemOf, RoomMessage } from './RoomMessage.tsx';
import { RoomNotices } from './RoomNotices.tsx';
import { useRoomClient } from './useRoomClient.ts';

// Mapu si stáhne jen ten, kdo hraje bez televize.
const RoomStage = lazy(() => import('./RoomStage.tsx'));

const hasMap = () => new URLSearchParams(window.location.search).has('map');

/** Obrazovka hráče: na mobilu ovladač, s `?map` celá hra v jednom okně. */
export default function ControllerScreen({ code }: { code: string }) {
  const text = useText();
  const showsMap = hasMap();
  const room = useRoomClient(code, showsMap ? 'BOTH' : 'CONTROLLER');
  const state = useRoom();
  const { lobby, playerId, hasGame } = state;
  const problem = problemOf(text, code, state);
  if (problem) return <RoomMessage message={problem} />;
  if (!room || !lobby) return <Loading />;

  if (showsMap) {
    return (
      <Suspense fallback={<Loading />}>
        <RoomStage room={room} lobby={lobby} viewer={playerId ?? 'TABLE'}>
          {playerId ? (
            <LobbyPanel room={room} lobby={lobby} />
          ) : (
            <div className="flex max-h-full w-[36rem] max-w-full">
              <JoinForm room={room} lobby={lobby} />
            </div>
          )}
        </RoomStage>
      </Suspense>
    );
  }

  const player = lobby.players.find((candidate) => candidate.playerId === playerId);
  if (hasGame && playerId) return <Controller room={room} lobby={lobby} playerId={playerId} />;
  if (hasGame) {
    return (
      <main className="page flex min-h-dvh flex-col items-start justify-center gap-6 p-6">
        <p className="font-bold text-title leading-snug">{text('error.GAME_RUNNING', { code })}</p>
        <a
          href="?map"
          className="key key-main inline-flex min-h-14 items-center rounded-button bg-accent px-6 font-bold text-choice"
        >
          {text('join.watch')}
        </a>
      </main>
    );
  }
  return (
    // Na výšku je tlačítko pořád vidět; na šířku se nevejde a posouvá se celá stránka.
    <main className="page mx-auto flex h-dvh max-w-xl flex-col justify-center gap-4 p-3 [@media(max-height:34rem)]:h-auto">
      {player ? (
        <ControllerLobby room={room} lobby={lobby} player={player} />
      ) : (
        <JoinForm room={room} lobby={lobby} />
      )}
      <RoomNotices code={code} />
    </main>
  );
}
