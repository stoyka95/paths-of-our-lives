import { useRoom } from '../../client/room.ts';
import { useText } from '../../i18n/index.ts';
import { Loading } from '../Loading.tsx';
import { LobbyPanel } from './LobbyPanel.tsx';
import { problemOf, RoomMessage } from './RoomMessage.tsx';
import RoomStage from './RoomStage.tsx';
import { useRoomClient } from './useRoomClient.ts';

/** Hlavní obrazovka na televizi: hru ukazuje, ale nehraje. */
export default function TableScreen({ code }: { code: string }) {
  const text = useText();
  const room = useRoomClient(code, 'SCREEN');
  const state = useRoom();
  const problem = problemOf(text, code, state);
  if (problem) return <RoomMessage message={problem} />;
  if (!room || !state.lobby) return <Loading />;
  return (
    <RoomStage room={room} lobby={state.lobby} viewer="TABLE">
      <LobbyPanel room={room} lobby={state.lobby} />
    </RoomStage>
  );
}
