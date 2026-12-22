import type { PlayerColor, VehicleKind } from '@paths/engine';
import { type LobbyState, MAX_NAME, MAX_PLAYERS } from '@paths/protocol';
import { useState } from 'react';
import type { Room } from '../../client/room.ts';
import { useText } from '../../i18n/index.ts';
import { Sign } from '../../ui/Sign.tsx';
import { countOf, freeColors } from './lobbyBots.ts';
import { PlayerFields } from './PlayerFields.tsx';

/** Vstup do místnosti: jméno, barva, vozidlo. */
export function JoinForm({ room, lobby }: { room: Room; lobby: LobbyState }) {
  const text = useText();
  const free = freeColors(lobby);
  const [name, setName] = useState('');
  const [wanted, setWanted] = useState<PlayerColor | null>(null);
  const [vehicle, setVehicle] = useState<VehicleKind>('ev');
  const [isSending, setSending] = useState(false);
  // Vybranou barvu mohl mezitím dostat někdo jiný.
  const color = wanted && free.includes(wanted) ? wanted : (free[0] ?? null);
  const isFull = countOf(lobby) >= MAX_PLAYERS;
  const submit = async () => {
    if (!color) return;
    setSending(true);
    await room.join({ name: name.trim(), color, vehicle });
    setSending(false);
  };
  return (
    <Sign
      title={text('join.title')}
      body={text('room.code', { code: lobby.code })}
      icon="phone"
      className="w-full"
    >
      {isFull ? (
        <p className="text-body">{text('error.ROOM_FULL', { code: lobby.code })}</p>
      ) : (
        <form
          className="-m-2 flex min-h-0 flex-col gap-5 overflow-y-auto p-2"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label className="flex flex-col gap-2 font-bold text-body">
            {text('lobby.name')}
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={MAX_NAME}
              required
              pattern=".*\S.*"
              autoComplete="nickname"
              enterKeyHint="done"
              className="h-14 w-full rounded-button border-2 border-ink-soft/40 bg-paper px-4 pt-1 font-semibold text-choice"
            />
          </label>
          <PlayerFields
            color={color}
            vehicle={vehicle}
            free={free}
            onColor={setWanted}
            onVehicle={setVehicle}
          />
          <button
            type="submit"
            disabled={isSending}
            className="key key-main mb-2 min-h-16 rounded-button bg-sign-yellow px-6 pt-1 font-extrabold text-choice text-ink disabled:opacity-60"
          >
            {text('join.go')}
          </button>
        </form>
      )}
    </Sign>
  );
}
