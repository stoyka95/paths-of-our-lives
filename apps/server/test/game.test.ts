import { content } from '@paths/content';
import { chooseForBot, type GameView, isSimultaneous } from '@paths/engine';
import { type RoomUpdate, secondsOf, toBeats } from '@paths/protocol';
import { describe, expect, test } from 'vitest';
import { LIMITS, limitMs } from '../src/limits.ts';
import {
  AVATAR,
  CONFIG,
  createRoom,
  joinRoom,
  startedGame,
  startWorld,
  type TestClient,
} from './helpers.ts';

const DREAMS = new Set<string>(content.dreams.map((dream) => dream.id));
const FORBIDDEN = new Set([
  'rng',
  'actionDeck',
  'decisionSeq',
  'tokenHash',
  'hostTokenHash',
  'seed',
]);

/** Projde celou zprávu a vrátí názvy položek i všechny texty v ní. */
function walk(value: unknown, keys: Set<string>, texts: Set<string>): void {
  if (typeof value === 'string') texts.add(value);
  if (typeof value !== 'object' || value === null) return;
  for (const [key, inner] of Object.entries(value)) {
    keys.add(key);
    walk(inner, keys, texts);
  }
}

/** Nic z přijatých zpráv nesmí prozradit cizí tajemství. Vrací počet zkontrolovaných stavů. */
function expectNoSecrets(client: TestClient): number {
  let checked = 0;
  let own: readonly string[] = [];
  for (const { type, data } of client.received) {
    const keys = new Set<string>();
    const texts = new Set<string>();
    walk(data, keys, texts);
    expect([...keys].filter((key) => FORBIDDEN.has(key))).toEqual([]);
    if (type !== 'game:update') continue;
    checked += 1;
    if (data.view.phase === 'FINISHED') continue;

    const mine = data.view.players.find((player) => player.id === client.playerId);
    if (mine) own = mine.dream?.offered ?? [];
    for (const player of data.view.players) {
      if (player.id === client.playerId) expect(player.dream).not.toBeNull();
      else expect(player.dream).toBeNull();
    }
    // Id snu se nesmí objevit nikde, ani v události nebo v textu volby.
    expect([...texts].filter((text) => DREAMS.has(text) && !own.includes(text))).toEqual([]);
    for (const decision of data.view.pending) {
      if (decision.kind !== 'DREAM' || decision.playerId === client.playerId) continue;
      expect(Object.keys(decision).sort()).toEqual(['hidden', 'id', 'kind', 'playerId']);
    }
  }
  return checked;
}

const updates = (client: TestClient): RoomUpdate[] =>
  client.received.flatMap((item) => (item.type === 'game:update' ? [item.data] : []));

/** Odpoví na všechno, co na hráče čeká, stejně jako by to udělal bot. */
async function answer(phone: TestClient): Promise<void> {
  const decision = phone.own;
  const view = phone.game?.view;
  if (!decision || !view || decision.hidden) return;
  const optionId = chooseForBot(content, view, decision, 'NORMAL', 'test');
  await phone.send('game:decide', { decisionId: decision.id, optionId });
}

const sizeOf = (view: GameView) => Buffer.byteLength(JSON.stringify(view)) / 1024;

test('8 telefonů dohraje celou partii a nikdo nedostane cizí tajemství', async () => {
  const world = await startWorld();
  const { tv, phones, code } = await startedGame(world, 8);
  const guest = world.connect();
  await guest.send('room:watch', { code });
  const all = [tv, guest, ...phones];

  for (let i = 0; i < 2000 && tv.lobby?.phase !== 'FINISHED'; i += 1) {
    await Promise.all(phones.map(answer));
    await tv.send('game:settled', { seq: tv.game?.seq ?? 0 });
    world.clock.advance(1000);
    await Promise.all(all.map((client) => client.flush()));
  }
  expect(tv.game?.view.phase).toBe('FINISHED');
  expect(tv.game?.view.players.every((player) => player.dream !== null)).toBe(true);

  for (const client of all) expect(expectNoSecrets(client)).toBeGreaterThan(100);
  // Volba snu se neohlásí ani jako příčina změny.
  const secret = new Set(
    updates(tv).flatMap(({ view }) =>
      view.pending.flatMap((decision) => (decision.hidden ? [decision.id] : [])),
    ),
  );
  expect(secret.size).toBe(8);
  for (const client of all) {
    expect(
      updates(client).filter(({ decided }) => decided && secret.has(decided.decisionId)),
    ).toEqual([]);
  }
  // Pořadová čísla jdou po jedné, takže klient pozná ztracenou zprávu.
  const seqs = updates(tv).map(({ seq }) => seq);
  expect(seqs).toEqual(seqs.map((_, i) => i + 1));

  const sizes = updates(tv).map(({ view }) => sizeOf(view));
  const average = sizes.reduce((sum, size) => sum + size, 0) / sizes.length;
  console.info(
    `view 8 hráčů: průměr ${average.toFixed(1)} KB, nejvýš ${Math.max(...sizes).toFixed(1)} KB, ` +
      `${sizes.length} zpráv, ${tv.game?.view.round} kol`,
  );
  expect(Math.max(...sizes)).toBeLessThan(40);
}, 25_000);

test('rozhodnout smí jen ten, komu volba patří, a jen jednou', async () => {
  const world = await startWorld();
  const { tv, phones } = await startedGame(world, 2);
  const [first, second] = phones;
  if (!first || !second) return;
  const decision = first.own;
  if (!decision || decision.hidden) throw new Error('Hráč má vybírat sen.');
  const [option] = decision.options;
  const choice = { decisionId: decision.id, optionId: option?.id ?? '' };
  const stale = { ok: false, code: 'STALE_DECISION' };

  expect(await second.send('game:decide', choice)).toEqual(stale);
  expect(await tv.send('game:decide', choice)).toEqual({ ok: false, code: 'NOT_PLAYER' });
  expect(await first.send('game:decide', { ...choice, optionId: 'neexistuje' })).toEqual({
    ok: false,
    code: 'ILLEGAL_OPTION',
  });
  expect(await first.send('game:decide', choice)).toEqual({ ok: true });
  expect(await first.send('game:decide', choice)).toEqual(stale);
});

describe('tempo', () => {
  test('po limitu platí výchozí volba', async () => {
    const world = await startWorld();
    const { tv, phones } = await startedGame(world, 2);
    const total = limitMs({ phase: 'SETUP', config: { ...CONFIG, mode: 'INTIMATE' } }, 'DREAM');
    expect(total).toBe(60_000);
    const { timer } = tv.game ?? {};
    expect(timer).toMatchObject({ total });
    expect((timer?.deadline ?? 0) - (timer?.serverNow ?? 0)).toBe(total);

    world.clock.advance(total - 1);
    await tv.flush();
    expect(tv.game?.seq).toBe(1);
    world.clock.advance(1);
    await phones[0]?.flush();
    expect(phones[0]?.own?.kind).toBe('START_PATH');
    const me = phones[0]?.game?.view.players[0];
    expect(me?.dream?.chosen).toBe(me?.dream?.offered[0]);
  });

  /** Dojde až tam, kde se poprvé jelo, tedy kde po změně běží animace. */
  async function firstDrive() {
    const world = await startWorld();
    const game = await startedGame(world, 2);
    const isDriving = () =>
      game.tv.game?.events.some((event) => event.type === 'MOVED') && game.tv.game.timer !== null;
    for (let i = 0; i < 200 && !isDriving(); i += 1) {
      // Dohrané animace předchozích změn, ať se měří jen ta poslední.
      await game.tv.send('game:settled', { seq: game.tv.game?.seq ?? 0 });
      await Promise.all(game.phones.map(answer));
      await Promise.all([game.tv, ...game.phones].map((client) => client.flush()));
      if (isDriving()) break;
      world.clock.advance(200);
      await Promise.all([game.tv, ...game.phones].map((client) => client.flush()));
    }
    const update = game.tv.game;
    if (!update?.timer) throw new Error('Nikdo nevyjel.');
    const options = { isSimultaneous: isSimultaneous(update.view) };
    const playback =
      toBeats(update.events, options).reduce((sum, beat) => sum + secondsOf(beat, options), 0) *
      1000;
    return { ...game, world, update, timer: update.timer, playback };
  }

  test('limit začne po animacích a nejvýš o 2 sekundy později', async () => {
    const { timer, playback } = await firstDrive();
    const wait = timer.deadline - timer.serverNow - timer.total;
    expect(playback).toBeGreaterThan(1000);
    // Termíny jsou celé milisekundy, odhad délky ne.
    expect(wait).toBe(Math.round(playback) + LIMITS.settleGraceMs);
  });

  test('dohraje-li televize dřív, limit běží hned; staré číslo a divák ho nezkrátí', async () => {
    const { tv, code, world, update } = await firstDrive();
    const guest = world.connect();
    await guest.send('room:watch', { code });
    const before = tv.count('game:timer');
    expect(await tv.send('game:settled', { seq: update.seq - 1 })).toEqual({ ok: true });
    expect(await guest.send('game:settled', { seq: update.seq })).toEqual({ ok: true });
    expect(tv.count('game:timer')).toBe(before);

    expect(await tv.send('game:settled', { seq: update.seq })).toEqual({ ok: true });
    expect(tv.count('game:timer')).toBe(before + 1);
    const { timer } = tv.game ?? {};
    expect((timer?.deadline ?? 0) - (timer?.serverNow ?? 0)).toBe(timer?.total);
  });

  test('přepínáním tempa práce si hráč limit neprodlouží', async () => {
    const world = await startWorld();
    const { tv, phones } = await startedGame(world, 2);
    const active = () =>
      phones.find((phone) => {
        const decision = phone.own;
        return (
          decision?.kind === 'PREP' &&
          !decision.hidden &&
          decision.options.some((option) => option.id.startsWith('mode:'))
        );
      });
    for (let i = 0; i < 900 && !active(); i += 1) {
      await Promise.all(phones.map(answer));
      await tv.send('game:settled', { seq: tv.game?.seq ?? 0 });
      world.clock.advance(200);
      await Promise.all([tv, ...phones].map((client) => client.flush()));
    }
    const phone = active();
    if (!phone) throw new Error('Nikdo nezačal pracovat.');
    await tv.send('game:settled', { seq: tv.game?.seq ?? 0 });
    await phone.flush();
    const deadline = phone.game?.timer?.deadline;
    for (let i = 0; i < 4; i += 1) {
      world.clock.advance(1000);
      const decision = phone.own;
      if (!decision || decision.hidden) throw new Error('Rozhodnutí zmizelo.');
      const mode = decision.options.find((option) => option.id.startsWith('mode:'));
      const choice = { decisionId: decision.id, optionId: mode?.id ?? '' };
      expect(await phone.send('game:decide', choice)).toEqual({ ok: true });
      await phone.flush();
      expect(phone.game?.timer?.deadline).toBe(deadline);
    }
  });

  test('pauza zastaví limit i boty a po ní zbývá stejně času', async () => {
    const world = await startWorld();
    const { tv, phones } = await startedGame(world, 2);
    world.clock.advance(10_000);
    expect(await tv.send('game:pause', { paused: true })).toEqual({ ok: true });
    expect(tv.game).toMatchObject({ isPaused: true, timer: null });
    const decision = phones[0]?.own;
    if (!decision || decision.hidden) throw new Error('Hráč má vybírat sen.');
    expect(
      await phones[0]?.send('game:decide', {
        decisionId: decision.id,
        optionId: decision.options[0]?.id ?? '',
      }),
    ).toEqual({ ok: false, code: 'STALE_DECISION' });

    world.clock.advance(600_000);
    await tv.send('game:pause', { paused: false });
    const { timer, seq, isPaused } = tv.game ?? {};
    expect([seq, isPaused]).toEqual([1, false]);
    expect((timer?.deadline ?? 0) - (timer?.serverNow ?? 0)).toBe(50_000);
  });

  test('hrají-li všichni najednou, boti rozhodnou společně a na člověka nečekají', async () => {
    const world = await startWorld();
    const { tv, code } = await createRoom(world);
    const phone = await joinRoom(world, code, 0);
    const colors = ['blue', 'yellow', 'green', 'purple', 'orange', 'teal', 'pink'] as const;
    await tv.send('lobby:configure', {
      bots: colors.map((color) => ({
        name: color,
        color,
        vehicle: 'ev',
        avatar: AVATAR,
        level: 'HARD',
      })),
    });
    await tv.send('game:start', {});
    await phone.flush();
    for (let ms = 0; ms < LIMITS.botDelayMs.max && phone.game?.seq === 1; ms += 50) {
      world.clock.advance(50);
      await phone.flush();
    }
    expect(phone.game?.seq).toBe(2);
    expect(phone.game?.decided).toBeUndefined();
    expect(phone.game?.view.pending.filter(({ kind }) => kind === 'DREAM')).toHaveLength(1);
    expect(phone.own?.kind).toBe('DREAM');
  });

  test('v malé partii hrají boti po jednom a s prodlevou', async () => {
    const world = await startWorld();
    const { tv, code } = await createRoom(world);
    await joinRoom(world, code, 0);
    const bot = {
      name: 'Bot',
      color: 'pink',
      vehicle: 'ev',
      avatar: AVATAR,
      level: 'EASY',
    } as const;
    await tv.send('lobby:configure', { bots: [bot] });
    await tv.send('game:start', {});
    world.clock.advance(LIMITS.botDelayMs.min - 1);
    await tv.flush();
    expect(tv.game?.seq).toBe(1);
    for (
      let ms = LIMITS.botDelayMs.min;
      ms < LIMITS.botDelayMs.max && tv.game?.seq === 1;
      ms += 50
    ) {
      world.clock.advance(50);
      await tv.flush();
    }
    expect(tv.game?.seq).toBe(2);
  });
});
