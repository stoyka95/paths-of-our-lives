import { content } from '@paths/content';
import { chooseForBot } from '@paths/engine';
import type { GameUpdate, RoomConfig, RoomUpdate } from '@paths/protocol';
import { startServer } from '@paths/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { GameClient } from '../../src/client/GameClient.ts';
import { LocalClient } from '../../src/client/LocalClient.ts';
import { Room, useRoom } from '../../src/client/room.ts';

const CONFIG: RoomConfig = {
  teams: false,
  houseRules: { hardEconomy: false, chaos: false, teasing: false },
};
const avatar = { look: 'bun', skin: 'olive', hair: 'silver' } as const;
const BOT = { name: 'Bot', color: 'blue', vehicle: 'van', avatar } as const;
const EMA = { name: 'Ema', color: 'red', vehicle: 'ev', avatar } as const;

/**
 * Čas běží stokrát rychleji a krátké pauzy botů se přeskočí. Dlouhý budík se nesmí zahodit:
 * přijde-li hlášení o dohrání pozdě, jen on hru znovu rozjede.
 */
const fastClock = {
  now: () => performance.now() * 100,
  after: (ms: number, run: () => void) => {
    const timer = setTimeout(run, ms > 3000 ? ms / 100 : 0);
    return () => clearTimeout(timer);
  },
};

const cleanups: (() => void | Promise<void>)[] = [];

beforeEach(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
});

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  vi.unstubAllGlobals();
});

interface Opened {
  client: GameClient;
  playerId: string;
}

async function openLocal(): Promise<Opened> {
  const client = LocalClient.start({
    options: CONFIG,
    seats: [
      { ...EMA, control: 'HUMAN' },
      { ...BOT, control: 'BOT' },
    ],
    seed: 'clients',
  });
  return { client, playerId: 'p0' };
}

async function openRoom(): Promise<Opened & { client: Room; code: string; url: string }> {
  const server = await startServer(0, { clock: fastClock });
  cleanups.push(() => server.close());
  const url = `http://127.0.0.1:${server.port}`;
  const client = new Room(url);
  cleanups.push(() => client.close());
  const code = await client.create(CONFIG);
  if (!code) throw new Error('Místnost se nezaložila.');
  client.enter(code, 'BOTH');
  await vi.waitFor(() => expect(useRoom.getState().isHost).toBe(true));
  expect(await client.join(EMA)).toBe(true);
  await client.ask('lobby:configure', { bots: [{ ...BOT, level: 'NORMAL' }] });
  await client.ask('lobby:update', { ready: true });
  expect(await client.ask('game:start', {})).toEqual({ ok: true });
  await vi.waitFor(() => expect(useRoom.getState().hasGame).toBe(true));
  return { client, playerId: useRoom.getState().playerId ?? '', code, url };
}

const mine = ({ view }: GameUpdate, playerId: string) =>
  view.pending.find((decision) => decision.playerId === playerId);

/** Odehraje za člověka celou partii a vrátí všechny zprávy, které obrazovka dostala. */
function play({ client, playerId }: Opened): Promise<GameUpdate[]> {
  return new Promise((resolve) => {
    const updates: GameUpdate[] = [];
    client.subscribe((update) => {
      updates.push(update);
      if (update.view.phase === 'FINISHED') return resolve(updates);
      // Posluchač nesmí hru posunout dřív, než zprávu dostanou všichni.
      queueMicrotask(() => {
        const decision = mine(update, playerId);
        if (decision && !('hidden' in decision)) {
          const optionId = chooseForBot(content, update.view, decision, 'NORMAL', 'clients');
          client.choose({ playerId, decisionId: decision.id, optionId });
        }
        client.settled(update.seq);
      });
    });
  });
}

describe.each([
  ['v prohlížeči', openLocal],
  ['na serveru', openRoom],
])('hra %s', (_, open: () => Promise<Opened>) => {
  test('nový posluchač hned dostane poslední stav', async () => {
    const { client } = await open();
    const updates: GameUpdate[] = [];
    client.subscribe((update) => updates.push(update));
    expect(updates).toHaveLength(1);
    expect(updates[0]?.view.players.map((player) => player.name)).toEqual(['Ema', 'Bot']);
  });

  test('zastaralá volba hru nezmění', async () => {
    const { client, playerId } = await open();
    const updates: GameUpdate[] = [];
    client.subscribe((update) => updates.push(update));
    client.choose({ playerId, decisionId: 'neexistuje', optionId: 'A' });
    const decision = updates[0] && mine(updates[0], playerId);
    if (!decision || 'hidden' in decision) throw new Error('Člověk má začínat volbou.');
    const optionId = decision.options[0]?.id ?? '';
    client.choose({ playerId, decisionId: decision.id, optionId });
    // Na serveru mezitím může zahrát i bot, proto zpráv může přijít víc.
    await vi.waitFor(() => expect(updates.length).toBeGreaterThan(1));
    expect(updates[1]?.seq).toBe((updates[0]?.seq ?? 0) + 1);
  });

  test('odpojený posluchač už nic nedostane', async () => {
    const { client } = await open();
    const updates: GameUpdate[] = [];
    client.subscribe((update) => updates.push(update))();
    await play({ client, playerId: 'p0' });
    expect(updates).toHaveLength(1);
  }, 30_000);

  test('celá partie dojde do konce a žádná zpráva se neztratí', async () => {
    const updates = await play(await open());
    const first = updates[0]?.seq ?? 0;
    expect(updates.map((update) => update.seq)).toEqual(updates.map((_, i) => first + i));
    expect(updates.at(-1)?.view.players.every((player) => player.dream !== null)).toBe(true);
  }, 30_000);
});

describe('spojení se serverem', () => {
  test('po obnovení stránky se hráč vrátí na své místo', async () => {
    const { client, playerId, code, url } = await openRoom();
    client.close();
    const again = new Room(url);
    cleanups.push(() => again.close());
    again.enter(code, 'BOTH');
    await vi.waitFor(() => expect(useRoom.getState().hasGame).toBe(true));
    expect(useRoom.getState()).toMatchObject({ playerId, isHost: true, error: null });
  });

  test('limit se přepočítá na hodiny tohoto zařízení', async () => {
    await openRoom();
    const { timer } = useRoom.getState();
    // Hodiny serveru jdou úplně jinak, zbývající čas ale musí sedět.
    if (timer) {
      const left = timer.deadline - Date.now();
      expect(left).toBeLessThanOrEqual(timer.total);
      expect(left).toBeGreaterThan(0);
    }
  });

  test('na požádání přijde celý stav bez událostí', async () => {
    const { client } = await openRoom();
    const room: Room = client;
    const updates: RoomUpdate[] = [];
    room.subscribe((update) => updates.push(update));
    await client.ask('game:sync', {});
    // Boti mezitím můžou odehrát další tahy, proto se hledá přímo odpověď na žádost.
    const answers = () => updates.slice(1).filter((update) => update.sync);
    await vi.waitFor(() => expect(answers()).toHaveLength(1));
    const [answer] = answers();
    const before = updates.findLast((update) => !update.sync && update.seq <= (answer?.seq ?? 0));
    expect(answer).toMatchObject({ events: [], seq: before?.seq });
  });

  test('do neexistující místnosti se nevstoupí', async () => {
    const { url } = await openRoom();
    const lost = new Room(url);
    cleanups.push(() => lost.close());
    lost.enter('ZZZZZ', 'CONTROLLER');
    await vi.waitFor(() => expect(useRoom.getState().error).toBe('ROOM_NOT_FOUND'));
  });
});
