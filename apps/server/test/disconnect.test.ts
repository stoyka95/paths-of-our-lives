import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, test } from 'vitest';
import { LIMITS } from '../src/limits.ts';
import {
  CONFIG,
  createRoom,
  joinRoom,
  onCleanup,
  startedGame,
  startWorld,
  until,
  type World,
} from './helpers.ts';

/** Partie dvou telefonů s televizí; první telefon je ten, který zlobí. */
async function game(world: World) {
  const { phones, ...room } = await startedGame(world, 2);
  const [phone, friend] = phones;
  if (!phone || !friend) throw new Error('Chybí hráči.');
  return { ...room, phone, friend };
}
const presence = (client: { received: { type: string; data: unknown }[] }) =>
  client.received.filter((item) => item.type === 'presence').map((item) => item.data);

describe('odpojení hráče', () => {
  test('krátký výpadek: spojení se obnoví samo a po přihlášení přijde celý stav', async () => {
    const world = await startWorld();
    const { tv, code, phone } = await game(world);
    phone.socket.on('connect', () => {
      void phone.send('room:resume', { code, playerToken: phone.playerToken });
    });
    phone.received.length = 0;
    phone.socket.io.engine.close();
    await until(() => presence(tv).length === 1, 'odchod');
    world.clock.advance(LIMITS.takeoverMs - 1);
    await until(() => phone.count('game:update') === 1, 'návrat');
    expect(phone.received.slice(-2).map(({ type }) => type)).toEqual([
      'lobby:state',
      'game:update',
    ]);
    expect(phone.game).toMatchObject({ sync: true, events: [], seq: tv.game?.seq });
    expect(phone.own).not.toHaveProperty('hidden');
    await tv.flush();
    expect(presence(tv)).toEqual([
      { playerId: 'p0', status: 'AWAY' },
      { playerId: 'p0', status: 'ONLINE' },
    ]);
    // Zrušené převzetí se už nesmí ozvat.
    world.clock.advance(LIMITS.takeoverMs);
    await tv.flush();
    expect(tv.game?.view.players[0]?.control).toBe('HUMAN');
  });

  test('zavřený prohlížeč: nové spojení se vrátí s uloženým klíčem', async () => {
    const world = await startWorld();
    const { code, phone } = await game(world);
    phone.socket.disconnect();
    const back = world.connect();
    expect(await back.send('room:resume', { code, playerToken: phone.playerToken })).toEqual({
      ok: true,
      playerId: 'p0',
    });
    expect(back.lobby).toMatchObject({ phase: 'PLAYING', you: 'p0' });
    expect(back.game?.view.players.map((player) => player.dream !== null)).toEqual([true, false]);
    back.received.length = 0;
    expect(await back.send('game:sync', {})).toEqual({ ok: true });
    expect(back.game).toMatchObject({ sync: true, events: [] });
  });

  test('hráč je pryč během rozhodnutí: běžný limit a výchozí volba', async () => {
    const world = await startWorld();
    const { tv, phone } = await game(world);
    world.clock.advance(30_000);
    phone.socket.disconnect();
    await until(() => presence(tv).length === 1);
    world.clock.advance(30_000);
    await tv.flush();
    // Limit 60 s vypršel po 30 s nepřítomnosti, bot ještě nenastoupil.
    expect(tv.game?.view.pending.map(({ kind }) => kind)).toEqual(['START_PATH', 'START_PATH']);
    expect(tv.game?.view.players[0]?.control).toBe('HUMAN');
  });

  test('po 60 sekundách hraje bot, po návratu hned zase hráč', async () => {
    const world = await startWorld();
    const { tv, code, phone } = await game(world);
    phone.socket.disconnect();
    await until(() => presence(tv).length === 1);
    world.clock.advance(LIMITS.takeoverMs);
    await tv.flush();
    expect(presence(tv).at(-1)).toEqual({ playerId: 'p0', status: 'BOT' });
    expect(tv.game?.view.players[0]?.control).toBe('BOT');
    const { seq = 0 } = tv.game ?? {};
    world.clock.advance(LIMITS.botDelayMs.max);
    await tv.flush();
    expect(tv.game?.seq).toBeGreaterThan(seq);

    const back = world.connect();
    await back.send('room:resume', { code, playerToken: phone.playerToken });
    await tv.flush();
    expect(presence(tv).at(-1)).toEqual({ playerId: 'p0', status: 'ONLINE' });
    expect(back.game?.view.players[0]?.control).toBe('HUMAN');
    // Rozdělaná volba čeká na něj a má celý limit; navíc smí doběhnout scéna po volbě bota.
    const { timer } = back.game ?? {};
    back.playerId = 'p0';
    if (back.own) {
      const left = (timer?.deadline ?? 0) - (timer?.serverNow ?? 0);
      expect(left).toBeGreaterThanOrEqual(timer?.total ?? Number.POSITIVE_INFINITY);
    }
  });

  test('druhé zařízení se stejným klíčem převezme řízení', async () => {
    const world = await startWorld();
    const { tv, code, phone } = await game(world);
    const other = world.connect();
    await other.send('room:resume', { code, playerToken: phone.playerToken });
    other.playerId = phone.playerId;
    await until(() => phone.closed === 'REPLACED' && phone.socket.disconnected);
    const decision = other.own;
    if (!decision || decision.hidden) throw new Error('Hráč má vybírat sen.');
    const choice = { decisionId: decision.id, optionId: decision.options[0]?.id ?? '' };
    expect(await other.send('game:decide', choice)).toEqual({ ok: true });
    // Odchod starého zařízení nesmí hráče označit za nepřítomného.
    await tv.flush();
    expect(presence(tv)).toEqual([]);
  });

  test('odejdou-li všichni, partie počká, místo aby ji dohráli boti', async () => {
    const world = await startWorld();
    const { tv, code, phone, friend, hostToken } = await game(world);
    for (const client of [tv, phone, friend]) client.socket.disconnect();
    const probe = world.connect();
    await probe.flush();
    await new Promise((resolve) => setTimeout(resolve, 30));
    world.clock.advance(20 * 60_000);
    await probe.send('room:watch', { code, hostToken });
    expect(probe.game?.view.pending.map(({ kind }) => kind)).toEqual(['DREAM', 'DREAM']);
  });
});

describe('odpojení televize', () => {
  test('hra se po 10 sekundách pozastaví a s televizí zase běží', async () => {
    const world = await startWorld();
    const { tv, code, phone, hostToken } = await game(world);
    tv.socket.disconnect();
    // Odpojení nemá pro ostatní žádnou zprávu, dokud se hra nezastaví.
    await new Promise((resolve) => setTimeout(resolve, 30));
    world.clock.advance(LIMITS.screenLostMs - 1);
    await phone.flush();
    expect(phone.game?.isPaused).toBe(false);
    world.clock.advance(1);
    await phone.flush();
    expect(phone.game).toMatchObject({ isPaused: true, timer: null });
    world.clock.advance(5 * 60_000);

    const guest = world.connect();
    await guest.send('room:watch', { code });
    expect(guest.game?.isPaused).toBe(true);
    const back = world.connect();
    expect(await back.send('room:watch', { code, hostToken })).toMatchObject({ isHost: true });
    expect(back.game).toMatchObject({ isPaused: false, sync: true, seq: 1 });
    await phone.flush();
    const { timer, isPaused } = phone.game ?? {};
    expect(isPaused).toBe(false);
    expect((timer?.deadline ?? 0) - (timer?.serverNow ?? 0)).toBe(50_000);
  });

  test('online hra bez televize se odchodem hostitele nezastaví', async () => {
    const world = await startWorld();
    const { tv: founder, code } = await createRoom(world);
    await joinRoom(world, code, 0, founder);
    const friend = await joinRoom(world, code, 1);
    await founder.send('game:start', {});
    founder.socket.disconnect();
    await until(() => presence(friend).length === 1);
    world.clock.advance(LIMITS.takeoverMs + LIMITS.botDelayMs.max);
    await friend.flush();
    expect(friend.game?.isPaused).toBe(false);
    expect(friend.game?.view.players[0]?.control).toBe('BOT');
  });
});

describe('restart serveru', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(join(tmpdir(), 'paths-'));
    onCleanup(() => rmSync(dataDir, { recursive: true, force: true }));
  });

  test('místnost se načte ze zálohy a hráči pokračují se svými klíči', async () => {
    const world = await startWorld({ dataDir });
    const { code, phone, friend, hostToken, tv } = await game(world);
    const decision = phone.own;
    if (!decision || decision.hidden) throw new Error('Hráč má vybírat sen.');
    const optionId = decision.options[1]?.id ?? '';
    await phone.send('game:decide', { decisionId: decision.id, optionId });
    await world.restart();

    const back = world.connect();
    const reply = await back.send('room:resume', { code, playerToken: phone.playerToken });
    expect(reply).toEqual({ ok: true, playerId: 'p0' });
    expect(back.game).toMatchObject({ sync: true, isPaused: true });
    expect(back.game?.view.players[0]?.dream?.chosen).toBe(optionId);
    const screen = world.connect();
    expect(await screen.send('room:watch', { code, hostToken })).toMatchObject({ isHost: true });
    await back.flush();
    expect(back.game?.isPaused).toBe(false);
    expect(back.game?.timer).not.toBeNull();

    // Kdo se po restartu nevrátí, toho po minutě zastoupí bot.
    world.clock.advance(LIMITS.takeoverMs);
    await screen.flush();
    expect(screen.game?.view.players.map(({ control }) => control)).toEqual(['HUMAN', 'BOT']);
    for (const client of [phone, friend, tv]) client.socket.disconnect();
  });

  test('po pádu bez rozloučení platí stav z posledního kola', async () => {
    const world = await startWorld({ dataDir });
    const { code, tv, hostToken } = await game(world);
    const file = join(dataDir, `${code}.json`);
    for (let i = 0; i < 200 && (tv.game?.view.round ?? 0) < 3; i += 1) {
      world.clock.advance(5000);
      await tv.flush();
    }
    const backup = readFileSync(file, 'utf8');
    expect(backup).not.toContain(hostToken);
    world.clock.advance(20_000);
    await tv.flush();
    // Restart zapíše novější stav; pád napodobí vrácení staršího souboru.
    await world.restart();
    writeFileSync(file, backup);
    const back = world.connect();
    await back.send('room:watch', { code, hostToken });
    expect(back.game?.view.round).toBeGreaterThanOrEqual(3);
    expect(readdirSync(dataDir)).toEqual([`${code}.json`]);
    tv.socket.disconnect();
  });

  test('poškozená záloha je jako žádná a zpět do lobby zálohu smaže', async () => {
    const world = await startWorld({ dataDir });
    writeFileSync(join(dataDir, 'AAAAA.json'), '{"version":1,"code":"AAAAA"');
    writeFileSync(join(dataDir, 'BBBBB.json'), '{"version":1,"code":"BBBBB","game":{}}');
    const probe = world.connect();
    for (const code of ['AAAAA', 'BBBBB']) {
      expect(await probe.send('room:watch', { code })).toEqual({
        ok: false,
        code: 'ROOM_NOT_FOUND',
      });
    }
    const { tv, code } = await game(world);
    for (let i = 0; i < 3000 && tv.lobby?.phase !== 'FINISHED'; i += 1) {
      world.clock.advance(60_000);
      if (i % 10 === 0) await tv.flush();
    }
    expect(existsSync(join(dataDir, `${code}.json`))).toBe(true);
    await tv.send('game:again', {});
    expect(existsSync(join(dataDir, `${code}.json`))).toBe(false);
  });

  test('prázdná rozehraná místnost opustí paměť, ale ze zálohy se vrátí', async () => {
    const world = await startWorld({ dataDir });
    const { tv, code, phone, friend, hostToken } = await game(world);
    const lobby = await createRoom(world, CONFIG);
    for (const client of [tv, phone, friend, lobby.tv]) client.socket.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 30));
    world.clock.advance(LIMITS.emptyRoomMs);
    const back = world.connect();
    expect(await back.send('room:watch', { code, hostToken })).toMatchObject({ ok: true });
    expect(back.lobby?.phase).toBe('PLAYING');
    expect(await back.send('room:watch', { code: lobby.code })).toMatchObject({ ok: false });
  });
});
