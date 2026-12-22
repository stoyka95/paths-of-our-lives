import { io, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { type GameServer, startServer } from '../src/server.ts';

let server: GameServer;
let socket: Socket | undefined;

beforeEach(async () => {
  server = await startServer(0);
});

afterEach(async () => {
  socket?.disconnect();
  await server.close();
});

test('klient dostane potvrzení na ping', async () => {
  socket = io(`http://localhost:${server.port}`, { transports: ['websocket'] });
  expect(await socket.timeout(2000).emitWithAck('ping')).toEqual({ ok: true });
});

test('ping bez potvrzení server neshodí', async () => {
  socket = io(`http://localhost:${server.port}`, { transports: ['websocket'] });
  socket.emit('ping');
  expect(await socket.timeout(2000).emitWithAck('ping')).toEqual({ ok: true });
});

test('GET /health odpoví ok', async () => {
  const response = await fetch(`http://localhost:${server.port}/health`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});
