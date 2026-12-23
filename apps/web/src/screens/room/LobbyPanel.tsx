import type { LobbyBot, LobbyPlayer, LobbyState } from '@paths/protocol';
import { MAX_PLAYERS } from '@paths/protocol';
import { QRCodeSVG } from 'qrcode.react';
import { type ReactNode, useState } from 'react';
import { type Room, useRoom } from '../../client/room.ts';
import { keyOf, useText } from '../../i18n/index.ts';
import { PlayerFace } from '../../ui/AvatarArt.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { VehicleArt } from '../../ui/VehicleArt.tsx';
import { LookSign } from '../lobby/LookSign.tsx';
import { canPlayInTeams, minutesFor } from '../local/setup.ts';
import { Rules } from '../table/Rules.tsx';
import { canStart, countOf, freeColors, withNewBot } from './lobbyBots.ts';

interface LobbyPanelProps {
  room: Room;
  lobby: LobbyState;
}

/** Pozvánka do místnosti, seznam hráčů a start. Nastavovat smí jen zakladatel. */
export function LobbyPanel({ room, lobby }: LobbyPanelProps) {
  const text = useText();
  const { isHost, playerId } = useRoom();
  const { players, bots, config } = lobby;
  const count = countOf(lobby);
  const isParty = count > 4;
  const minutes = minutesFor(count);
  const own = players.find((player) => player.playerId === playerId);
  const [isEditing, setEditing] = useState(false);
  const setBots = (next: LobbyBot[]) => void room.ask('lobby:configure', { bots: next });
  const start = async () => {
    if (config.teams && !canPlayInTeams(count)) {
      await room.ask('lobby:configure', { config: { ...config, teams: false } });
    }
    await room.ask('game:start', {});
  };
  if (own && isEditing) {
    return (
      <LookSign
        name={own.name}
        seat={players.indexOf(own)}
        look={own}
        free={freeColors(lobby)}
        onChange={(change) => void room.ask('lobby:update', change)}
        onDone={() => setEditing(false)}
      />
    );
  }
  return (
    <Sign
      title={text('room.scan')}
      body={
        count > 1 ? text(isParty ? 'lobby.time.PARTY' : 'lobby.time.INTIMATE', { minutes }) : ''
      }
      icon="phone"
      className="max-h-full w-[52rem] max-w-full"
    >
      <Invitation code={lobby.code} />
      <ul className="-m-1 grid min-h-0 grid-cols-2 gap-2 overflow-y-auto p-1">
        {players.map((player, seat) => (
          <PlayerRow
            key={player.playerId}
            player={player}
            seat={seat}
            onEdit={player === own ? () => setEditing(true) : undefined}
            onKick={
              isHost && player !== own
                ? () => void room.ask('lobby:kick', { playerId: player.playerId })
                : undefined
            }
          />
        ))}
        {bots.map((bot, i) => (
          <BotRow
            key={bot.color}
            bot={bot}
            seat={players.length + i}
            onChange={
              isHost
                ? (level) =>
                    setBots(bots.map((other) => (other === bot ? { ...bot, level } : other)))
                : undefined
            }
            onRemove={isHost ? () => setBots(bots.filter((other) => other !== bot)) : undefined}
          />
        ))}
        {isHost && count < MAX_PLAYERS && (
          <li className="flex">
            <button
              type="button"
              onClick={() => setBots(withNewBot(lobby, text('lobby.botNames').split(', ')))}
              className="min-h-16 flex-1 cursor-pointer rounded-button border-2 border-ink-soft/50 border-dashed pt-1 font-semibold text-body text-ink-soft hover:border-ink hover:text-ink"
            >
              {text('room.addBot')}
            </button>
          </li>
        )}
      </ul>
      {isHost && (
        <Rules
          seats={count}
          rules={config}
          onRules={(rules) => void room.ask('lobby:configure', { config: rules })}
        />
      )}
      {isHost && (
        <button
          type="button"
          onClick={start}
          disabled={!canStart(lobby)}
          className="key key-main min-h-18 rounded-button bg-brass px-6 pt-1.5 font-extrabold text-choice text-ink disabled:bg-paper disabled:font-semibold disabled:text-body disabled:text-ink-soft disabled:shadow-none"
        >
          {text(canStart(lobby) ? 'join.start' : 'room.needPlayers')}
        </button>
      )}
      {!isHost && own && <ReadyButton room={room} isReady={own.isReady} />}
    </Sign>
  );
}

/** QR kód a kód místnosti; adresa se dá přepnout, když má počítač víc sítí. */
function Invitation({ code }: { code: string }) {
  const text = useText();
  const origins = useRoom((room) => room.origins);
  const [chosen, setChosen] = useState<string | null>(null);
  const origin = chosen ?? origins[0] ?? window.location.origin;
  const address = new URL(origin).host;
  return (
    <div className="flex items-center gap-6 rounded-button bg-paper p-5">
      <QRCodeSVG
        value={`${origin}/play/${code}`}
        title={text('room.code', { code })}
        marginSize={1}
        fgColor="#1f2a37"
        className="size-[15rem] shrink-0"
      />
      <div className="flex min-w-0 flex-col gap-2">
        <p data-testid="room-code" className="font-extrabold text-hero leading-none tracking-wide">
          {code}
        </p>
        <p className="text-body leading-snug">{text('room.or', { address })}</p>
        <p className="text-detail text-ink-soft">{text('room.sameWifi')}</p>
        {origins.length > 1 && (
          <select
            value={origin}
            onChange={(event) => setChosen(event.target.value)}
            aria-label={text('room.address')}
            className="min-h-12 cursor-pointer self-start rounded-plate bg-sky px-3 pt-1 font-semibold text-detail"
          >
            {origins.map((option) => (
              <option key={option} value={option}>
                {new URL(option).host}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

interface PlayerRowProps {
  player: LobbyPlayer;
  seat: number;
  /** Jen vlastní řádek na obrazovce hráče bez telefonu. */
  onEdit?: (() => void) | undefined;
  onKick?: (() => void) | undefined;
}

function PlayerRow({ player, seat, onEdit, onKick }: PlayerRowProps) {
  const text = useText();
  const { isReady, presence } = player;
  const state =
    presence === 'AWAY' ? 'room.away' : isReady ? ('room.ready' as const) : 'room.notReady';
  return (
    <Row player={player} seat={seat} onEdit={onEdit} onRemove={onKick}>
      <span
        className={`flex items-center gap-1 text-detail ${isReady && presence !== 'AWAY' ? 'font-semibold text-wealth' : 'text-ink-soft'}`}
      >
        {isReady && presence !== 'AWAY' && <Icon name="check" className="size-[1em]" />}
        <span className="pt-[0.12em]">{text(state)}</span>
      </span>
    </Row>
  );
}

const LEVELS = ['EASY', 'NORMAL', 'HARD'] as const;

interface BotRowProps {
  bot: LobbyBot;
  seat: number;
  onChange?: ((level: LobbyBot['level']) => void) | undefined;
  onRemove?: (() => void) | undefined;
}

function BotRow({ bot, seat, onChange, onRemove }: BotRowProps) {
  const text = useText();
  return (
    <Row player={bot} seat={seat} onRemove={onRemove}>
      {onChange ? (
        <select
          value={bot.level}
          onChange={(event) => {
            const next = LEVELS.find((level) => level === event.target.value);
            if (next) onChange(next);
          }}
          aria-label={text('lobby.control')}
          className="-ml-1 cursor-pointer rounded-plate bg-sky px-1 pt-0.5 text-detail"
        >
          {LEVELS.map((level) => (
            <option key={level} value={level}>
              {text(keyOf('lobby', 'bot', level))}
            </option>
          ))}
        </select>
      ) : (
        <span className="text-detail text-ink-soft">{text(keyOf('lobby', 'bot', bot.level))}</span>
      )}
    </Row>
  );
}

interface RowProps {
  player: Pick<LobbyBot, 'name' | 'color' | 'vehicle' | 'avatar'>;
  seat: number;
  onEdit?: (() => void) | undefined;
  onRemove?: (() => void) | undefined;
  children: ReactNode;
}

function Row({ player, seat, onEdit, onRemove, children }: RowProps) {
  const text = useText();
  const { name, color, vehicle, avatar } = player;
  return (
    <li className="reveal flex min-h-16 items-center gap-3 rounded-button bg-paper py-1.5 pr-1.5 pl-3">
      {onEdit ? (
        <button
          type="button"
          onClick={onEdit}
          aria-label={text('look.edit', { name })}
          className="flex min-h-touch cursor-pointer items-center rounded-button bg-sky p-1.5 hover:bg-brass"
        >
          <PlayerFace player={{ avatar, color, seat }} className="text-[1.35rem]" />
        </button>
      ) : (
        <PlayerFace player={{ avatar, color, seat }} className="text-[1.35rem]" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate pt-1 font-bold text-body leading-tight">{name}</p>
        {children}
      </div>
      <VehicleArt vehicle={vehicle} color={color} className="h-14 shrink-0" />
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={text('lobby.remove', { name })}
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-plate text-ink-soft hover:bg-sky hover:text-ink"
        >
          <Icon name="close" className="size-5" />
        </button>
      )}
    </li>
  );
}

export function ReadyButton({ room, isReady }: { room: Room; isReady: boolean }) {
  const text = useText();
  return (
    <button
      type="button"
      onClick={() => void room.ask('lobby:update', { ready: !isReady })}
      className={`key min-h-18 shrink-0 rounded-button px-6 pt-1 font-extrabold text-choice text-ink ${isReady ? 'bg-paper' : 'key-main bg-brass'}`}
    >
      {text(isReady ? 'join.unready' : 'join.ready')}
    </button>
  );
}
