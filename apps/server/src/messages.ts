import {
  type ClientMessage,
  type ClientPayload,
  clientMessages,
  type ErrorCode,
  PROTOCOL_VERSION,
  type Reply,
} from '@paths/protocol';
import type { Connection, Room } from './room.ts';
import type { Rooms } from './rooms.ts';

type Schemas = {
  [K in ClientMessage]: {
    safeParse(payload: unknown): { success: true; data: ClientPayload<K> } | { success: false };
  };
};
type Handlers = {
  [K in ClientMessage]: (connection: Connection, payload: ClientPayload<K>) => Reply<K>;
};
type Failed = { ok: false; code: ErrorCode };

const schemas: Schemas = clientMessages;
const fail = (code: ErrorCode): Failed => ({ ok: false, code });
const done = (code: ErrorCode | null) => (code === null ? ({ ok: true } as const) : fail(code));

export const isClientMessage = (name: unknown): name is ClientMessage =>
  typeof name === 'string' && Object.hasOwn(clientMessages, name);

/** Zprávy, kterými se dá hádat kód místnosti nebo klíč. */
export const isEntry = (name: ClientMessage): boolean => name.startsWith('room:');

function isOtherVersion(payload: unknown): boolean {
  if (typeof payload !== 'object' || payload === null || !('v' in payload)) return false;
  return typeof payload.v === 'number' && payload.v !== PROTOCOL_VERSION;
}

/** Převede zprávy na volání místnosti. Kdo zprávu poslal, určuje jen spojení, nikdy obsah. */
export function createMessages(rooms: Rooms, originsOf: (connection: Connection) => string[]) {
  const inRoom = (connection: Connection, run: (room: Room) => ErrorCode | null) =>
    done(connection.room ? run(connection.room) : 'ROOM_NOT_FOUND');

  const handlers: Handlers = {
    'room:create': (connection, { config }) => {
      const created = rooms.create(config);
      if (!created) return fail('SERVER_FULL');
      const { room, hostToken } = created;
      room.watch(connection, hostToken);
      return { ok: true, code: room.code, hostToken, origins: originsOf(connection) };
    },
    'room:watch': (connection, { code, hostToken }) => {
      const room = rooms.find(code);
      const error = room ? room.watch(connection, hostToken) : 'ROOM_NOT_FOUND';
      if (error) return fail(error);
      return { ok: true, isHost: connection.isHost, origins: originsOf(connection) };
    },
    'room:join': (connection, payload) =>
      rooms.find(payload.code)?.join(connection, payload) ?? fail('ROOM_NOT_FOUND'),
    'room:resume': (connection, { code, playerToken }) =>
      rooms.find(code)?.resume(connection, playerToken) ?? fail('ROOM_NOT_FOUND'),
    'lobby:update': (connection, payload) =>
      inRoom(connection, (room) => room.updateSeat(connection, payload)),
    'lobby:configure': (connection, payload) =>
      inRoom(connection, (room) => room.configure(connection, payload)),
    'lobby:kick': (connection, { playerId }) =>
      inRoom(connection, (room) => room.kick(connection, playerId)),
    'game:start': (connection) => inRoom(connection, (room) => room.start(connection)),
    'game:decide': (connection, { decisionId, optionId }) =>
      inRoom(connection, (room) => room.decide(connection, decisionId, optionId)),
    'game:pause': (connection, { paused }) =>
      inRoom(connection, (room) => room.pause(connection, paused)),
    'game:settled': (connection, { seq }) =>
      inRoom(connection, (room) => {
        room.settled(connection, seq);
        return null;
      }),
    'game:sync': (connection) =>
      inRoom(connection, (room) => {
        room.sync(connection);
        return null;
      }),
    'game:again': (connection) => inRoom(connection, (room) => room.again(connection)),
  };

  return <K extends ClientMessage>(
    connection: Connection,
    name: K,
    payload: unknown,
  ): Reply<K> | Failed => {
    if (isOtherVersion(payload)) return fail('VERSION_MISMATCH');
    const parsed = schemas[name].safeParse(payload);
    return parsed.success ? handlers[name](connection, parsed.data) : fail('BAD_MESSAGE');
  };
}
