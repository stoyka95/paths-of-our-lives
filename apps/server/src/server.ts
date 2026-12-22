import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';

interface ClientEvents {
  ping: (ack: (reply: { ok: true }) => void) => void;
}

export interface GameServer {
  port: number;
  close: () => Promise<void>;
}

const MAX_MESSAGE_BYTES = 4096;

export async function startServer(port: number): Promise<GameServer> {
  const http = createServer((request, response) => {
    if (request.method === 'GET' && request.url === '/health') {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ status: 'ok' }));
      return;
    }
    response.writeHead(404).end();
  });

  const io = new Server<ClientEvents>(http, { maxHttpBufferSize: MAX_MESSAGE_BYTES });
  io.on('connection', (socket) => {
    socket.on('ping', (ack) => {
      // Klient může poslat cokoli, i zprávu bez potvrzení.
      if (typeof ack === 'function') ack({ ok: true });
    });
  });

  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(port, resolve);
  });

  return {
    port: (http.address() as AddressInfo).port,
    close: () => io.close(),
  };
}
