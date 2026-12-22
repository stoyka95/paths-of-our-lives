import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { ServerEvents } from '@paths/protocol';
import { type DefaultEventsMap, Server } from 'socket.io';
import { type Clock, realClock } from './clock.ts';
import { browserPort, isTrustedRequest, originsFor } from './lan.ts';
import { LIMITS } from './limits.ts';
import { createMessages, isClientMessage, isEntry } from './messages.ts';
import { RateLimiter } from './rate.ts';
import type { Connection } from './room.ts';
import { Rooms } from './rooms.ts';
import { fileSnapshots, noSnapshots } from './snapshots.ts';
import { serveStatic } from './static.ts';

export interface GameServer {
  port: number;
  close: () => Promise<void>;
}

export interface ServerOptions {
  clock?: Clock;
  /** Složka pro zálohy; bez ní místnosti restart nepřežijí. */
  dataDir?: string;
  /** Sestavený web, který má server sám podávat. */
  webDir?: string;
}

export async function startServer(
  port: number,
  { clock = realClock, dataDir, webDir }: ServerOptions = {},
): Promise<GameServer> {
  const files = webDir === undefined ? null : serveStatic(webDir);
  const http = createServer((request, response) => {
    if (request.method === 'GET' && request.url === '/health') {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ status: 'ok' }));
      return;
    }
    if (!files) {
      response.writeHead(404).end();
      return;
    }
    files(request, response).catch((error: unknown) => {
      console.error('Soubor se nepodařilo odeslat.', error);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  });

  const io = new Server<DefaultEventsMap, ServerEvents>(http, {
    maxHttpBufferSize: LIMITS.messageBytes,
    pingInterval: LIMITS.pingIntervalMs,
    pingTimeout: LIMITS.pingTimeoutMs,
    serveClient: false,
    allowRequest: ({ headers }, decide) => {
      const isWelcome = isTrustedRequest(headers) && io.engine.clientsCount < LIMITS.sockets;
      decide(null, isWelcome);
    },
  });

  const rooms = new Rooms(clock, dataDir === undefined ? noSnapshots : fileSnapshots(dataDir));
  const perSocket = new RateLimiter(clock, 1000);
  const perAddress = new RateLimiter(clock, 60_000);
  const origins = new WeakMap<Connection, string[]>();
  const receive = createMessages(rooms, (connection) => origins.get(connection) ?? []);

  io.on('connection', (socket) => {
    const connection: Connection = {
      emit: (event, ...payload) => socket.emit(event, ...payload),
      disconnect: () => socket.disconnect(),
      room: null,
      seat: null,
      isHost: false,
      hostToken: null,
    };
    const { headers, address } = socket.handshake;
    origins.set(connection, originsFor(browserPort(headers.host)));

    // Jediný vstup pro všechny zprávy, i neznámé, ať limit nejde obejít.
    socket.onAny((name: unknown, ...args: unknown[]) => {
      const last = args.at(-1);
      const reply = (answer: object) => {
        // Klient může poslat cokoli, i zprávu bez potvrzení.
        if (typeof last === 'function') last(answer);
      };
      const count = perSocket.hit(socket.id);
      if (count > LIMITS.floodPerSecond) return void socket.disconnect(true);
      if (count > LIMITS.messagesPerSecond) return reply({ ok: false, code: 'RATE_LIMITED' });
      if (name === 'ping') return reply({ ok: true });
      if (!isClientMessage(name)) return reply({ ok: false, code: 'BAD_MESSAGE' });
      if (isEntry(name) && perAddress.hit(address) > LIMITS.entriesPerMinute) {
        return reply({ ok: false, code: 'RATE_LIMITED' });
      }
      try {
        reply(receive(connection, name, args[0]));
      } catch (error) {
        // Podrobnosti patří do logu, klient se je nedozví a ostatní místnosti běží dál.
        console.error(`Zpráva ${name} skončila chybou.`, error);
        reply({ ok: false, code: 'BAD_MESSAGE' });
      }
    });
    socket.on('disconnect', () => connection.room?.leave(connection));
  });

  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(port, resolve);
  });

  return {
    port: (http.address() as AddressInfo).port,
    close: async () => {
      rooms.close();
      await io.close();
    },
  };
}
