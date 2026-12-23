import { type LobbyState, MAX_NAME, MAX_PLAYERS } from '@paths/protocol';
import { useState } from 'react';
import type { Room } from '../../client/room.ts';
import { useText } from '../../i18n/index.ts';
import { starterAvatar, starterVehicle } from '../../ui/avatars.ts';
import { Sign } from '../../ui/Sign.tsx';
import { type Look, LookPicker } from '../lobby/LookPicker.tsx';
import { countOf, freeColors } from './lobbyBots.ts';

/** Vstup do místnosti: jméno, postava, auto a barva. */
export function JoinForm({ room, lobby }: { room: Room; lobby: LobbyState }) {
  const text = useText();
  const free = freeColors(lobby);
  const [name, setName] = useState('');
  // Každý příchozí začíná s jinou postavou a autem, i když si nic nevybere.
  const [look, setLook] = useState<Look>(() => ({
    color: free[0] ?? 'red',
    vehicle: starterVehicle(countOf(lobby)),
    avatar: starterAvatar(countOf(lobby)),
  }));
  const [isSending, setSending] = useState(false);
  // Vybranou barvu mohl mezitím dostat někdo jiný.
  const color = free.includes(look.color) ? look.color : (free[0] ?? null);
  const isFull = countOf(lobby) >= MAX_PLAYERS;
  const submit = async () => {
    if (!color) return;
    setSending(true);
    await room.join({ ...look, name: name.trim(), color });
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
          className="flex min-h-0 flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label className="flex shrink-0 flex-col gap-1.5 font-bold text-body">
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
          <LookPicker
            look={{ ...look, color: color ?? look.color }}
            free={free}
            onChange={(change) => setLook({ ...look, ...change })}
            hasPreview
          />
          <button
            type="submit"
            disabled={isSending}
            className="key key-main min-h-16 shrink-0 rounded-button bg-brass px-6 pt-1 font-extrabold text-choice text-ink disabled:opacity-60"
          >
            {text('join.go')}
          </button>
        </form>
      )}
    </Sign>
  );
}
