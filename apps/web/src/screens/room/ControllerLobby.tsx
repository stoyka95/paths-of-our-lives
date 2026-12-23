import type { LobbyPlayer, LobbyState } from '@paths/protocol';
import type { Room } from '../../client/room.ts';
import { useText } from '../../i18n/index.ts';
import { PlayerFace } from '../../ui/AvatarArt.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { LookPicker } from '../lobby/LookPicker.tsx';
import { ReadyButton } from './LobbyPanel.tsx';
import { freeColors } from './lobbyBots.ts';

interface ControllerLobbyProps {
  room: Room;
  lobby: LobbyState;
  player: LobbyPlayer;
}

/** Hráč už je uvnitř a čeká; vzhled může ještě změnit. */
export function ControllerLobby({ room, lobby, player }: ControllerLobbyProps) {
  const text = useText();
  const seat = lobby.players.indexOf(player);
  return (
    <Sign
      title={player.name}
      body={text(player.isReady ? 'join.wait' : 'room.notReady')}
      badge={<PlayerFace player={{ ...player, seat }} className="text-choice" />}
      className="w-full"
    >
      <LookPicker
        look={player}
        free={freeColors(lobby)}
        onChange={(change) => void room.ask('lobby:update', change)}
        hasPreview
      />
      <ReadyButton room={room} isReady={player.isReady} />
    </Sign>
  );
}
