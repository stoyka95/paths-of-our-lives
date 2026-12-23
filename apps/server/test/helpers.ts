import {
  type ClientEvents,
  type ClientMessage,
  type ClientPayload,
  type LobbyState,
  PROTOCOL_VERSION,
  type Reply,
  type RoomConfig,
  type RoomUpdate,
  type ServerEvents,
} from '@paths/protocol';
import { io, type Socket } from 'socket.io-client';
import { afterEach } from 'vitest';
import type { Clock } from '../src/clock.ts';
import { type GameServer, type ServerOptions, startServer } from '../src/server.ts';

export const CONFIG: RoomConfig = {
  teams: false,
  houseRules: { hardEconomy: false, chaos: false, teasing: false },
};
export const COLORS = [
  'red',
  'blue',
  'yellow',
  'green',
  'purple',
  'orange',
  'teal',
  'pink',
] as const;

export const AVATAR = { look: 'bun', skin: 'olive', hair: 'silver' } as const;

/** Hodiny, které jdou jen tehdy, když jim test řekne. */
export class ManualClock implements Clock {
  private time = 1_000_000;
  private timers: { at: number; run: () => void }[] = [];

  now(): number {
    return this.time;
  }

  after(ms: number, run: () => void): () => void {
    const timer = { at: this.time + ms, run };
    this.timers.push(timer);
    return () => {
      this.timers = this.timers.filter((candidate) => candidate !== timer);
    };
  }

  advance(ms: number): void {
    const end = this.time + ms;
    for (;;) {
      const next = this.timers
        .filter((timer) => timer.at <= end)
        .reduce<(typeof this.timers)[number] | null>(
          (first, timer) => (first && first.at <= timer.at ? first : timer),
          null,
        );
      if (!next) break;
      this.time = Math.max(this.time, next.at);
      this.timers = this.timers.filter((timer) => timer !== next);
      next.run();
    }
    this.time = end;
  }
}

/** Zprávy jdou skutečnou sítí, proto se na jejich doručení čeká. */
export async function until(isDone: () => boolean, what = 'podmínka'): Promise<void> {
  const start = performance.now();
  while (!isDone()) {
    if (performance.now() - start > 3000) throw new Error(`Nenastalo: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
}

type Payload<K extends ClientMessage> = Omit<ClientPayload<K>, 'v'>;
export type Received = {
  [K in keyof ServerEvents]: { type: K; data: Parameters<ServerEvents[K]>[0] };
}[keyof ServerEvents];

export class TestClient {
  readonly socket: Socket<ServerEvents, ClientEvents>;
  /** Totéž spojení bez typů, aby šlo poslat i to, co poctivý klient neposílá. */
  private readonly untyped: Socket;
  readonly received: Received[] = [];
  lobby: LobbyState | null = null;
  game: RoomUpdate | null = null;
  closed: string | null = null;
  playerId = '';
  playerToken = '';

  constructor(port: number) {
    this.untyped = io(`http://localhost:${port}`, { transports: ['websocket'], forceNew: true });
    this.socket = this.untyped;
    this.socket.on('lobby:state', (data) => {
      this.lobby = data;
      this.received.push({ type: 'lobby:state', data });
    });
    this.socket.on('game:update', (data) => {
      this.game = data;
      this.received.push({ type: 'game:update', data });
    });
    this.socket.on('game:timer', (data) => {
      this.received.push({ type: 'game:timer', data });
      if (this.game) this.game = { ...this.game, ...data };
    });
    this.socket.on('presence', (data) => this.received.push({ type: 'presence', data }));
    this.socket.on('room:closed', (data) => {
      this.closed = data.reason;
      this.received.push({ type: 'room:closed', data });
    });
  }

  send<K extends ClientMessage>(type: K, payload: Payload<K>): Promise<Reply<K>> {
    return this.raw(type, { ...payload, v: PROTOCOL_VERSION }) as Promise<Reply<K>>;
  }

  /** Cokoli, i to, co by typy nepustily. */
  raw(type: string, ...args: unknown[]): Promise<unknown> {
    const { promise, resolve, reject } = Promise.withResolvers<unknown>();
    const timer = setTimeout(() => reject(new Error(`Bez odpovědi: ${type}`)), 3000);
    this.untyped.emit(type, ...args, (reply: unknown) => {
      clearTimeout(timer);
      resolve(reply);
    });
    return promise;
  }

  /** Doručí vše, co server do této chvíle poslal: odpověď přijde až po předchozích zprávách. */
  async flush(): Promise<void> {
    await this.raw('ping');
  }

  count(type: Received['type']): number {
    return this.received.filter((item) => item.type === type).length;
  }

  get own() {
    return this.game?.view.pending.find((decision) => decision.playerId === this.playerId);
  }
}

const cleanups: (() => unknown)[] = [];
/** Úklid běží odzadu, takže co vzniklo dřív, zmizí později. */
export const onCleanup = (run: () => unknown): void => {
  cleanups.push(run);
};
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

export interface World {
  clock: ManualClock;
  server: GameServer;
  connect: () => TestClient;
  restart: () => Promise<void>;
}

export async function startWorld(options: Omit<ServerOptions, 'clock'> = {}): Promise<World> {
  const clock = new ManualClock();
  const world: World = {
    clock,
    server: await startServer(0, { ...options, clock }),
    connect: () => {
      const client = new TestClient(world.server.port);
      cleanups.push(() => client.socket.disconnect());
      return client;
    },
    restart: async () => {
      await world.server.close();
      world.server = await startServer(0, { ...options, clock });
    },
  };
  cleanups.push(() => world.server.close());
  return world;
}

function expectOk<T extends { ok: boolean }>(reply: T): Extract<T, { ok: true }> {
  if (!reply.ok) throw new Error(`Server odmítl: ${JSON.stringify(reply)}`);
  return reply as Extract<T, { ok: true }>;
}

export async function createRoom(world: World, config = CONFIG) {
  const tv = world.connect();
  const { code, hostToken, origins } = expectOk(await tv.send('room:create', { config }));
  return { tv, code, hostToken, origins };
}

export async function joinRoom(world: World, code: string, index: number, socket?: TestClient) {
  const player = socket ?? world.connect();
  const reply = expectOk(
    await player.send('room:join', {
      code,
      name: `Hráč ${index + 1}`,
      color: COLORS[index] ?? 'red',
      vehicle: 'ev',
      avatar: AVATAR,
    }),
  );
  player.playerId = reply.playerId;
  player.playerToken = reply.playerToken;
  return player;
}

/** Místnost s televizí a hráči, partie právě začala. */
export async function startedGame(world: World, players: number, config = CONFIG) {
  const room = await createRoom(world, config);
  const phones: TestClient[] = [];
  for (let i = 0; i < players; i += 1) phones.push(await joinRoom(world, room.code, i));
  expectOk(await room.tv.send('game:start', {}));
  await Promise.all([room.tv, ...phones].map((client) => client.flush()));
  return { ...room, phones };
}
