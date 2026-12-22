import { type ClientMessage, clientMessages, PROTOCOL_VERSION } from '@paths/protocol';
import { expect, test } from 'vitest';
import { CONFIG, createRoom, joinRoom, startWorld } from './helpers.ts';

const v = PROTOCOL_VERSION;
const names = Object.keys(clientMessages);
const bad = { ok: false, code: 'BAD_MESSAGE' };

test('každá zpráva s vadným obsahem dostane odmítnutí a server běží dál', async () => {
  const world = await startWorld();
  for (const name of names) {
    const client = world.connect();
    expect(await client.raw(name, { v, navic: 1 }), name).toEqual(bad);
    expect(await client.raw(name, { v: v + 1 }), name).toEqual({
      ok: false,
      code: 'VERSION_MISMATCH',
    });
    expect(await client.raw(name), name).toEqual(bad);
    expect(await client.raw(name, null), name).toEqual(bad);
    expect(await client.raw(name, Buffer.from('binární')), name).toEqual(bad);
    client.socket.disconnect();
    world.clock.advance(60_000);
  }
});

test('neznámé a vnitřní akce odeslat nejde', async () => {
  const world = await startWorld();
  const { tv } = await createRoom(world);
  for (const name of ['TIMEOUT', 'SET_CONTROL', 'constructor', '__proto__', 'toString']) {
    expect(await tv.raw(name, { v })).toEqual(bad);
  }
});

test('zpráva bez potvrzení se provede a server neshodí', async () => {
  const world = await startWorld();
  const { tv, code } = await createRoom(world);
  const phone = await joinRoom(world, code, 0);
  phone.socket.emit('lobby:update', { v, ready: true }, () => {});
  Reflect.apply(phone.socket.emit, phone.socket, ['lobby:update', { v, name: 'Nový' }]);
  await phone.flush();
  await tv.flush();
  expect(tv.lobby?.players[0]).toMatchObject({ isReady: true, name: 'Nový' });
});

test('mimo místnost nejde nic, co se místnosti týká', async () => {
  const world = await startWorld();
  const outside: { [K in ClientMessage]?: object } = {
    'lobby:update': {},
    'lobby:configure': { config: CONFIG },
    'lobby:kick': { playerId: 'p0' },
    'game:start': {},
    'game:decide': { decisionId: 'p0:1', optionId: 'spin' },
    'game:pause': { paused: true },
    'game:settled': { seq: 1 },
    'game:sync': {},
    'game:again': {},
  };
  const client = world.connect();
  for (const [name, payload] of Object.entries(outside)) {
    expect(await client.raw(name, { v, ...payload }), name).toEqual({
      ok: false,
      code: 'ROOM_NOT_FOUND',
    });
  }
});

test('příliš velká zpráva ukončí jen svoje spojení', async () => {
  const world = await startWorld();
  const { tv, code } = await createRoom(world);
  const phone = await joinRoom(world, code, 0);
  const reason = new Promise((resolve) => phone.socket.once('disconnect', resolve));
  phone.socket.io.reconnection(false);
  phone.raw('lobby:update', { v, name: 'x'.repeat(5000) }).catch(() => {});
  expect(await reason).toBe('transport close');
  expect(await tv.send('game:sync', {})).toEqual({ ok: true });
});
