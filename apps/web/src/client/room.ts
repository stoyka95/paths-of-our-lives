import {
  type ClientMessage,
  type ClientPayload,
  type CloseReason,
  type ErrorCode,
  type LobbyState,
  PROTOCOL_VERSION,
  type Reply,
  type RoomConfig,
  type RoomUpdate,
  type ServerEvents,
  type TimerInfo,
} from '@paths/protocol';
import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';
import type { Choose, GameClient } from './GameClient.ts';

/** Chyba spojení, kterou server sám poslat nemohl. */
export type RoomError = ErrorCode | 'NO_SERVER';

/** Co obrazovka o místnosti ví. */
export interface RoomStatus {
  /** `LOST`: spojení vypadlo a samo se obnovuje, poslední stav zůstává vidět. */
  status: 'CONNECTING' | 'ONLINE' | 'LOST';
  lobby: LobbyState | null;
  playerId: string | null;
  isHost: boolean;
  origins: readonly string[];
  /** Konec limitu podle hodin tohoto zařízení. */
  timer: { deadline: number; total: number } | null;
  isPaused: boolean;
  closed: CloseReason | null;
  error: RoomError | null;
  hasGame: boolean;
}

const EMPTY: RoomStatus = {
  status: 'CONNECTING',
  lobby: null,
  playerId: null,
  isHost: false,
  origins: [],
  timer: null,
  isPaused: false,
  closed: null,
  error: null,
  hasGame: false,
};

export const useRoom = create<RoomStatus>(() => EMPTY);

interface Tokens {
  playerToken?: string;
  hostToken?: string;
}

const keyFor = (code: string) => `paths.room.${code}`;

export function readTokens(code: string): Tokens {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(keyFor(code)) ?? '{}');
    if (typeof stored !== 'object' || stored === null) return {};
    const read = (key: string) => {
      const value: unknown = Reflect.get(stored, key);
      return typeof value === 'string' ? { [key]: value } : {};
    };
    return { ...read('playerToken'), ...read('hostToken') };
  } catch {
    return {};
  }
}

function saveTokens(code: string, tokens: Tokens): void {
  try {
    localStorage.setItem(keyFor(code), JSON.stringify({ ...readTokens(code), ...tokens }));
  } catch (error) {
    console.warn('Klíč k místnosti se nepodařilo uložit.', error);
  }
}

function forgetTokens(code: string): void {
  try {
    localStorage.removeItem(keyFor(code));
  } catch (error) {
    console.warn('Klíč k místnosti se nepodařilo smazat.', error);
  }
}

type Payload<K extends ClientMessage> = Omit<ClientPayload<K>, 'v'>;
/** Odchozí zprávy hlídá `ask`, protože jejich typ závisí na názvu zprávy. */
type AnyEvents = Socket extends Socket<infer Events> ? Events : never;
type RoomSocket = Socket<ServerEvents, AnyEvents>;

/** Hlavní obrazovka jen ukazuje; ovladač patří hráči; mapa na jednom zařízení je obojí. */
export type RoomRole = 'SCREEN' | 'CONTROLLER' | 'BOTH';

// Rezerva i na chvíli, kdy pomalejší zařízení zrovna staví mapu.
const REPLY_TIMEOUT_MS = 10_000;

/** Spojení s místností na serveru. Pro obrazovku se chová stejně jako hra v prohlížeči. */
export class Room implements GameClient {
  private readonly socket: RoomSocket;
  private readonly listeners = new Set<(update: RoomUpdate) => void>();
  private last: RoomUpdate | null = null;
  private place: { code: string; role: RoomRole } | null = null;

  constructor(url?: string) {
    useRoom.setState(EMPTY);
    this.socket = url ? io(url) : io();
    this.socket.on('connect', () => {
      useRoom.setState({ status: 'ONLINE', error: null });
      void this.identify();
    });
    this.socket.on('disconnect', () => {
      if (!useRoom.getState().closed) useRoom.setState({ status: 'LOST' });
    });
    this.socket.on('connect_error', () => {
      const { lobby } = useRoom.getState();
      useRoom.setState(lobby ? { status: 'LOST' } : { error: 'NO_SERVER' });
    });
    this.socket.on('lobby:state', (lobby) => {
      const hasGame = lobby.phase !== 'LOBBY';
      if (!hasGame) this.last = null;
      useRoom.setState({ lobby, hasGame, playerId: lobby.you ?? null });
    });
    this.socket.on('presence', ({ playerId, status }) =>
      useRoom.setState(({ lobby }) => ({
        lobby: lobby && {
          ...lobby,
          players: lobby.players.map((player) =>
            player.playerId === playerId ? { ...player, presence: status } : player,
          ),
        },
      })),
    );
    this.socket.on('game:timer', ({ timer, isPaused }) =>
      useRoom.setState({ timer: toLocalClock(timer), isPaused }),
    );
    this.socket.on('game:update', (update) => this.receive(update));
    this.socket.on('room:closed', ({ reason }) => {
      useRoom.setState({ closed: reason });
      this.socket.disconnect();
    });
  }

  /** Založí místnost a uloží klíč hostitele; obrazovka místnosti se pak přihlásí sama. */
  async create(config: RoomConfig): Promise<string | null> {
    const reply = await this.ask('room:create', { config });
    if (!reply.ok) return null;
    saveTokens(reply.code, { hostToken: reply.hostToken });
    return reply.code;
  }

  /** Vstoupí do místnosti a po každém výpadku se do ní sám vrátí. */
  enter(code: string, role: RoomRole): void {
    this.place = { code, role };
    if (this.socket.connected) void this.identify();
  }

  async join(player: Omit<Payload<'room:join'>, 'code'>): Promise<boolean> {
    if (!this.place) return false;
    const { code } = this.place;
    const reply = await this.ask('room:join', { code, ...player });
    if (!reply.ok) return false;
    const { playerId, playerToken, hostToken } = reply;
    saveTokens(code, { playerToken, ...(hostToken ? { hostToken } : {}) });
    useRoom.setState({ playerId });
    return true;
  }

  async ask<K extends ClientMessage>(
    type: K,
    payload: Payload<K>,
  ): Promise<Reply<K> | { ok: false; code: RoomError }> {
    try {
      const reply: Reply<K> = await this.socket
        .timeout(REPLY_TIMEOUT_MS)
        .emitWithAck(type, { ...payload, v: PROTOCOL_VERSION });
      useRoom.setState({ error: reply.ok ? null : reply.code });
      return reply;
    } catch {
      useRoom.setState({ error: 'NO_SERVER' });
      return { ok: false, code: 'NO_SERVER' };
    }
  }

  subscribe(listener: (update: RoomUpdate) => void): () => void {
    this.listeners.add(listener);
    if (this.last) listener({ ...this.last, events: [] });
    return () => this.listeners.delete(listener);
  }

  choose({ decisionId, optionId }: Choose): void {
    void this.ask('game:decide', { decisionId, optionId });
  }

  settled(seq: number): void {
    if (useRoom.getState().isHost) void this.ask('game:settled', { seq });
  }

  close(): void {
    this.listeners.clear();
    this.socket.off();
    this.socket.disconnect();
  }

  /** Nejdřív divák, protože ten uvidí i místnost, do které se teprve chystá, potom hráč. */
  private async identify(): Promise<void> {
    if (!this.place) return;
    const { code, role } = this.place;
    const { hostToken, playerToken } = readTokens(code);
    const canHost = role !== 'CONTROLLER' && hostToken !== undefined;
    let watched = await this.ask('room:watch', { code, ...(canHost ? { hostToken } : {}) });
    if (!watched.ok && watched.code === 'BAD_TOKEN') {
      forgetTokens(code);
      watched = await this.ask('room:watch', { code });
    }
    if (!watched.ok) return;
    useRoom.setState({ isHost: watched.isHost, origins: watched.origins });
    if (role === 'SCREEN' || !playerToken) return;
    const resumed = await this.ask('room:resume', { code, playerToken });
    if (resumed.ok) useRoom.setState({ playerId: resumed.playerId });
    else if (resumed.code === 'BAD_TOKEN') {
      // Klíč patří starší místnosti se stejným kódem; hráč se prostě připojí znovu.
      forgetTokens(code);
      useRoom.setState({ error: null });
    }
  }

  private receive(update: RoomUpdate): void {
    const expected = this.last ? this.last.seq + 1 : null;
    if (!update.sync && expected !== null && update.seq > expected) {
      void this.ask('game:sync', {});
    }
    this.last = update;
    useRoom.setState({
      hasGame: true,
      timer: toLocalClock(update.timer),
      isPaused: update.isPaused,
    });
    for (const listener of this.listeners) listener(update);
  }
}

function toLocalClock(timer: TimerInfo | null): RoomStatus['timer'] {
  if (!timer) return null;
  return { deadline: timer.deadline - timer.serverNow + Date.now(), total: timer.total };
}
