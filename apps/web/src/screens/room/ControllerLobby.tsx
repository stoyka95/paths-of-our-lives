import type { LobbyPlayer, LobbyState } from '@paths/protocol';
import type { Room } from '../../client/room.ts';
import { useText } from '../../i18n/index.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { ReadyButton } from './LobbyPanel.tsx';
import { freeColors } from './lobbyBots.ts';
import { PlayerFields } from './PlayerFields.tsx';

interface ControllerLobbyProps {
  room: Room;
  lobby: LobbyState;
  player: LobbyPlayer;
}

/** Hráč už je uvnitř a čeká; barvu a vozidlo může ještě změnit. */
export function ControllerLobby({ room, lobby, player }: ControllerLobbyProps) {
  const text = useText();
  const seat = lobby.players.indexOf(player);
  return (
    <Sign
      title={player.name}
      body={text(player.isReady ? 'join.wait' : 'room.notReady')}
      icon="phone"
      badge={<PlayerBadge color={player.color} seat={seat} className="size-[1.6em]" />}
      className="w-full"
    >
      <PlayerFields
        color={player.color}
        vehicle={player.vehicle}
        free={freeColors(lobby)}
        onColor={(color) => void room.ask('lobby:update', { color })}
        onVehicle={(vehicle) => void room.ask('lobby:update', { vehicle })}
      />
      <ReadyButton room={room} isReady={player.isReady} />
    </Sign>
  );
}
