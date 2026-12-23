import { type LobbyBot, MAX_PLAYERS, PROTOCOL_VERSION } from '@paths/protocol';
import { expect, test } from 'vitest';
import {
  AVATAR,
  COLORS,
  CONFIG,
  createRoom,
  joinRoom,
  startedGame,
  startWorld,
  until,
} from './helpers.ts';

const bot = (index: number): LobbyBot => ({
  name: `Bot ${index}`,
  color: COLORS[index] ?? 'red',
  vehicle: 'van',
  avatar: AVATAR,
  level: 'NORMAL',
});
const player = (code: string, index: number) => ({
  code,
  name: 'Nováček',
  color: COLORS[index] ?? 'red',
  vehicle: 'ev' as const,
  avatar: AVATAR,
});

test('televize založí místnost a hráči se objeví v lobby', async () => {
  const world = await startWorld();
  const { tv, code, hostToken, origins } = await createRoom(world);
  expect(code).toMatch(/^[A-HJKMNP-Z2-9]{5}$/);
  expect(Buffer.from(hostToken, 'base64url')).toHaveLength(16);
  expect(origins[0]).toContain(`:${world.server.port}`);

  const phone = await joinRoom(world, code, 0);
  await tv.flush();
  expect(phone.playerId).toBe('p0');
  expect(phone.lobby?.you).toBe('p0');
  expect(tv.lobby).not.toHaveProperty('you');
  expect(tv.lobby?.players).toEqual([
    {
      playerId: 'p0',
      name: 'Hráč 1',
      color: 'red',
      vehicle: 'ev',
      avatar: AVATAR,
      isReady: false,
      presence: 'ONLINE',
    },
  ]);
  expect(JSON.stringify([tv.received, phone.received])).not.toMatch(/token/i);
});

test('do plné místnosti se devátý hráč nedostane, ani když část míst mají boti', async () => {
  const world = await startWorld();
  const { tv, code } = await createRoom(world);
  for (let i = 0; i < 5; i += 1) await joinRoom(world, code, i);
  expect(await tv.send('lobby:configure', { bots: [5, 6, 7].map(bot) })).toEqual({ ok: true });
  const late = world.connect();
  expect(await late.send('room:join', player(code, 0))).toEqual({ ok: false, code: 'ROOM_FULL' });

  expect(await tv.send('lobby:configure', { bots: [4, 5, 6, 7].map(bot) })).toEqual({
    ok: false,
    code: 'ROOM_FULL',
  });
  await tv.flush();
  expect((tv.lobby?.players.length ?? 0) + (tv.lobby?.bots.length ?? 0)).toBe(MAX_PLAYERS);
});

test('barva patří jen jednomu: hráčům, botům i při změně', async () => {
  const world = await startWorld();
  const { tv, code } = await createRoom(world);
  const first = await joinRoom(world, code, 0);
  await joinRoom(world, code, 1);
  await tv.send('lobby:configure', { bots: [bot(2)] });
  const taken = { ok: false, code: 'COLOR_TAKEN' };

  const late = world.connect();
  expect(await late.send('room:join', player(code, 0))).toEqual(taken);
  expect(await late.send('room:join', player(code, 2))).toEqual(taken);
  expect(await first.send('lobby:update', { color: 'blue' })).toEqual(taken);
  expect(await tv.send('lobby:configure', { bots: [bot(1)] })).toEqual(taken);
  expect(await tv.send('lobby:configure', { bots: [bot(4), bot(4)] })).toEqual(taken);
  expect(await first.send('lobby:update', { color: 'red', ready: true })).toEqual({ ok: true });
});

test('cizí klíč neotevře místo hráče ani práva hostitele', async () => {
  const world = await startWorld();
  const a = await createRoom(world);
  const b = await createRoom(world);
  const phone = await joinRoom(world, a.code, 0);
  const thief = world.connect();
  const bad = { ok: false, code: 'BAD_TOKEN' };

  const steal = (code: string, playerToken: string) =>
    thief.send('room:resume', { code, playerToken });
  expect(await steal(b.code, phone.playerToken)).toEqual(bad);
  expect(await steal(a.code, a.hostToken)).toEqual(bad);
  expect(await steal(a.code, 'x'.repeat(22))).toEqual(bad);
  expect(await thief.send('room:watch', { code: a.code, hostToken: b.hostToken })).toEqual(bad);
  expect(await thief.send('room:watch', { code: a.code, hostToken: phone.playerToken })).toEqual(
    bad,
  );
  expect(phone.closed).toBeNull();
});

test('hostitelské zprávy neprojdou od hráče ani od diváka', async () => {
  const world = await startWorld();
  const { code } = await createRoom(world);
  const phone = await joinRoom(world, code, 0);
  const guest = world.connect();
  expect(await guest.send('room:watch', { code })).toMatchObject({ ok: true, isHost: false });
  for (const client of [phone, guest]) {
    const denied = { ok: false, code: 'NOT_HOST' };
    expect(await client.send('lobby:configure', { bots: [] })).toEqual(denied);
    expect(await client.send('lobby:kick', { playerId: 'p0' })).toEqual(denied);
    expect(await client.send('game:start', {})).toEqual(denied);
    expect(await client.send('game:pause', { paused: true })).toEqual(denied);
    expect(await client.send('game:again', {})).toEqual(denied);
  }
  expect(await guest.send('lobby:update', { ready: true })).toEqual({
    ok: false,
    code: 'NOT_PLAYER',
  });
});

test('k začátku jsou potřeba dva hráči a z toho jeden člověk', async () => {
  const world = await startWorld();
  const { tv, code } = await createRoom(world);
  const few = { ok: false, code: 'NOT_ENOUGH_PLAYERS' };
  expect(await tv.send('game:start', {})).toEqual(few);
  await tv.send('lobby:configure', { bots: [bot(1), bot(2)] });
  expect(await tv.send('game:start', {})).toEqual(few);
  await joinRoom(world, code, 0);
  await tv.send('lobby:configure', { config: { ...CONFIG, teams: true } });
  expect(await tv.send('game:start', {})).toEqual(few);
  await tv.send('lobby:configure', { config: CONFIG, bots: [bot(1)] });
  expect(await tv.send('game:start', {})).toEqual({ ok: true });
  expect(tv.lobby?.phase).toBe('PLAYING');
  expect(await world.connect().send('room:join', player(code, 5))).toEqual({
    ok: false,
    code: 'GAME_RUNNING',
  });
});

test('vyhozený hráč se to dozví a ostatním se id před hrou přečíslují', async () => {
  const world = await startWorld();
  const { tv, code } = await createRoom(world);
  const first = await joinRoom(world, code, 0);
  const second = await joinRoom(world, code, 1);
  const third = await joinRoom(world, code, 2);
  expect(await tv.send('lobby:kick', { playerId: first.playerId })).toEqual({ ok: true });
  await until(() => first.closed === 'KICKED');
  expect(
    await world.connect().send('room:resume', { code, playerToken: first.playerToken }),
  ).toEqual({ ok: false, code: 'BAD_TOKEN' });
  // V lobby zůstávají id stejná, aby hostitel nevyhodil někoho jiného.
  await third.flush();
  expect(third.lobby?.you).toBe('p2');

  await tv.send('game:start', {});
  await Promise.all([second.flush(), third.flush()]);
  expect([second.lobby?.you, third.lobby?.you]).toEqual(['p0', 'p1']);
  const seen = second.game?.view.players.map((seat) => [seat.name, seat.dream !== null]);
  expect(seen).toEqual([
    ['Hráč 2', true],
    ['Hráč 3', false],
  ]);
});

test('jedno spojení může být hostitel i hráč, v libovolném pořadí', async () => {
  const world = await startWorld();
  const founder = world.connect();
  const created = await founder.send('room:create', { config: CONFIG });
  if (!created.ok) throw new Error('Místnost nevznikla.');
  const { code, hostToken } = created;
  const joined = await founder.send('room:join', player(code, 0));
  expect(joined).toMatchObject({ ok: true, playerId: 'p0', hostToken });
  if (!joined.ok) return;
  const friend = await joinRoom(world, code, 1);
  expect(await founder.send('game:start', {})).toEqual({ ok: true });
  await founder.flush();
  expect(founder.game?.view.players[0]?.dream).not.toBeNull();
  expect(founder.game?.view.players[1]?.dream).toBeNull();

  // Po návratu stačí klíč hráče a v opačném pořadí to musí dopadnout stejně.
  const back = world.connect();
  await back.send('room:resume', { code, playerToken: joined.playerToken });
  expect(await back.send('game:pause', { paused: true })).toEqual({ ok: true });
  const other = world.connect();
  await other.send('room:resume', { code, playerToken: friend.playerToken });
  expect(await other.send('room:watch', { code, hostToken })).toMatchObject({ isHost: true });
  await other.flush();
  expect(other.game?.view.players[1]?.dream).not.toBeNull();
  expect(other.game?.view.players[0]?.dream).toBeNull();
});

test('jedno spojení neobsadí dvě místa', async () => {
  const world = await startWorld();
  const { code } = await createRoom(world);
  const phone = await joinRoom(world, code, 0);
  expect(await phone.send('room:join', player(code, 1))).toEqual({
    ok: false,
    code: 'BAD_MESSAGE',
  });
});

test('nejvýš 10 zpráv za sekundu, záplava spojení ukončí', async () => {
  const { clock, connect } = await startWorld();
  const client = connect();
  const replies = await Promise.all(Array.from({ length: 12 }, () => client.send('game:sync', {})));
  const limited = replies.filter((reply) => !reply.ok && reply.code === 'RATE_LIMITED');
  expect(limited).toHaveLength(2);
  clock.advance(1000);
  expect(await client.send('game:sync', {})).toEqual({ ok: false, code: 'ROOM_NOT_FOUND' });

  for (let i = 0; i < 80; i += 1)
    client.socket.emit('game:sync', { v: PROTOCOL_VERSION }, () => {});
  await until(() => client.socket.disconnected);
});

test('nejvýš 20 pokusů o vstup za minutu z jedné adresy, i přes víc spojení', async () => {
  const { clock, connect } = await startWorld();
  const watch = { code: 'AAAAA' };
  const missing = { ok: false, code: 'ROOM_NOT_FOUND' };
  for (let i = 0; i < 4; i += 1) {
    const client = connect();
    for (let j = 0; j < 5; j += 1) expect(await client.send('room:watch', watch)).toEqual(missing);
  }
  const limited = { ok: false, code: 'RATE_LIMITED' };
  expect(await connect().send('room:watch', watch)).toEqual(limited);
  expect(await connect().send('room:create', { config: CONFIG })).toEqual(limited);
  clock.advance(60_000);
  expect(await connect().send('room:watch', watch)).toEqual(missing);
});

test('prázdná místnost zanikne po 30 minutách, obsazená ne', async () => {
  const world = await startWorld();
  const empty = await createRoom(world);
  const full = await createRoom(world);
  empty.tv.socket.disconnect();
  const probe = world.connect();
  await probe.flush();
  world.clock.advance(29 * 60_000);
  expect(await probe.send('room:watch', { code: empty.code })).toMatchObject({ ok: true });
  // Odchodem z místnosti se odpočet spustí znovu.
  await probe.send('room:watch', { code: full.code });
  world.clock.advance(30 * 60_000);
  expect(await probe.send('room:watch', { code: empty.code })).toEqual({
    ok: false,
    code: 'ROOM_NOT_FOUND',
  });
  expect(await full.tv.send('game:sync', {})).toEqual({ ok: true });
});

test('místnost, ve které se den nic neděje, se zavře i s připojenými', async () => {
  const world = await startWorld();
  const { tv } = await createRoom(world);
  world.clock.advance(26 * 60 * 60_000);
  await until(() => tv.closed === 'EXPIRED');
});

test('po dohrané hře se místnost vrátí do lobby, uprostřed hry ne', async () => {
  const world = await startWorld();
  const { tv, phones } = await startedGame(world, 2);
  expect(await tv.send('game:again', {})).toEqual({ ok: false, code: 'GAME_RUNNING' });
  // Nikdo nehraje: partii dohrají limity a výchozí volby.
  for (let i = 0; i < 3000 && tv.lobby?.phase !== 'FINISHED'; i += 1) {
    world.clock.advance(60_000);
    if (i % 10 === 0) await tv.flush();
  }
  expect(tv.lobby?.phase).toBe('FINISHED');
  expect(tv.game?.view.result?.ranking).toHaveLength(2);
  expect(await tv.send('game:again', {})).toEqual({ ok: true });
  await phones[0]?.flush();
  expect(phones[0]?.lobby).toMatchObject({ phase: 'LOBBY', players: [{}, {}] });
  expect(await tv.send('game:start', {})).toEqual({ ok: true });
});
