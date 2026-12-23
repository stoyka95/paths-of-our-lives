import { describe, expect, test } from 'vitest';
import {
  type ClientMessage,
  type ClientPayload,
  CODE_ALPHABET,
  clientMessages,
  MAX_NAME,
  PROTOCOL_VERSION,
} from '../src/index.ts';

const v = PROTOCOL_VERSION;
const code = 'AB2CD';
const token = 'x'.repeat(22);
const config = {
  teams: false,
  houseRules: { hardEconomy: false, chaos: false, teasing: false },
};
const avatar = { look: 'bun', skin: 'olive', hair: 'silver' } as const;
const bot = { name: 'Bot', color: 'red', vehicle: 'ev', avatar, level: 'EASY' } as const;
const player = { v, code, name: 'Eva', color: 'blue', vehicle: 'van', avatar } as const;

const VALID: { [K in ClientMessage]: ClientPayload<K>[] } = {
  'room:create': [{ v, config }],
  'room:watch': [
    { v, code },
    { v, code, hostToken: token },
  ],
  'room:join': [player],
  'room:resume': [{ v, code, playerToken: token }],
  'lobby:update': [{ v }, { v, name: 'Jan', color: 'pink', vehicle: 'coupe', ready: true }],
  'lobby:configure': [{ v }, { v, config, bots: [bot] }],
  'lobby:kick': [{ v, playerId: 'p0' }],
  'game:start': [{ v }],
  'game:decide': [{ v, decisionId: 'p0:1', optionId: 'spin' }],
  'game:pause': [{ v, paused: true }],
  'game:settled': [{ v, seq: 0 }],
  'game:sync': [{ v }],
  'game:again': [{ v }],
};

/** Chyby, které jsou zajímavé právě pro danou zprávu; společné se zkouší u všech. */
const INVALID: { [K in ClientMessage]: unknown[] } = {
  'room:create': [
    { v },
    { v, config: { ...config, teams: 'ano' } },
    { v, config: { ...config, houseRules: {} } },
    { v, config: { ...config, houseRules: { ...config.houseRules, secret: true } } },
  ],
  'room:watch': [
    { v },
    { v, code: 'ab2cd' },
    { v, code: 'AB0CD' },
    { v, code: 'AB2CDE' },
    { v, code: '../..' },
    { v, code: 'AB2CD\n' },
    { v, code, hostToken: 'krátký' },
    { v, code, hostToken: 'x'.repeat(65) },
  ],
  'room:join': [
    { ...player, name: '   ' },
    { ...player, name: 'x'.repeat(MAX_NAME + 1) },
    { ...player, color: 'beige' },
    { ...player, vehicle: 'tank' },
    { ...player, avatar: { ...avatar, look: 'ghost' } },
    { ...player, avatar: { ...avatar, hat: 'big' } },
    { ...player, playerId: 'p3' },
  ],
  'room:resume': [
    { v, code },
    { v, code, playerToken: 12 },
  ],
  'lobby:update': [
    { v, ready: 'ano' },
    { v, name: '' },
    { v, playerId: 'p1', ready: true },
  ],
  'lobby:configure': [
    { v, bots: Array(9).fill(bot) },
    { v, bots: [{ ...bot, level: 'GOD' }] },
    { v, bots: {} },
  ],
  'lobby:kick': [{ v }, { v, playerId: '' }, { v, playerId: ['p0'] }],
  'game:start': [{ v, seed: 'moje' }],
  'game:decide': [
    { v, decisionId: 'p0:1' },
    { v, decisionId: 'p0:1', optionId: 'x'.repeat(81) },
    { v, decisionId: 'p0:1', optionId: 'spin', playerId: 'p1' },
    { v, decisionId: { $ne: null }, optionId: 'spin' },
  ],
  'game:pause': [{ v }, { v, paused: 1 }],
  'game:settled': [
    { v, seq: -1 },
    { v, seq: 1.5 },
    { v, seq: '3' },
    { v, seq: Number.NaN },
  ],
  'game:sync': [{ v, viewer: 'p1' }],
  'game:again': [{ v, force: true }],
};

describe.each(Object.entries(clientMessages))('%s', (name, schema) => {
  const valid = Object.entries(VALID).find(([type]) => type === name)?.[1] ?? [];
  const invalid = Object.entries(INVALID).find(([type]) => type === name)?.[1] ?? [];

  test('platné zprávy projdou beze změny', () => {
    expect(valid.length).toBeGreaterThan(0);
    for (const payload of valid) expect(schema.parse(payload)).toEqual(payload);
  });

  test('neplatné zprávy neprojdou', () => {
    expect(invalid.length).toBeGreaterThan(0);
    for (const payload of invalid) {
      expect(schema.safeParse(payload).success, JSON.stringify(payload)).toBe(false);
    }
  });

  test('neprojde jiná verze, cizí položka ani něco jiného než objekt', () => {
    const [first] = valid;
    for (const payload of [
      { ...first, v: v + 1 },
      { ...first, v: undefined },
      { ...first, navic: 1 },
      undefined,
      null,
      'text',
      [],
      42,
    ]) {
      expect(schema.safeParse(payload).success, JSON.stringify(payload)).toBe(false);
    }
  });
});

test('jméno se zbaví okrajových mezer', () => {
  const parsed = clientMessages['room:join'].parse({ ...player, name: '  Eva  ' });
  expect(parsed.name).toBe('Eva');
});

test('kód smí mít právě znaky z abecedy', () => {
  for (const char of '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const { success } = clientMessages['room:watch'].safeParse({ v, code: char.repeat(5) });
    expect(success, char).toBe(CODE_ALPHABET.includes(char));
  }
});
