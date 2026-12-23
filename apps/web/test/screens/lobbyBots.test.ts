import type { LobbyBot, LobbyPlayer } from '@paths/protocol';
import { PLAYER_COLORS } from '@paths/protocol';
import { expect, test } from 'vitest';
import { canStart, freeColors, withNewBot } from '../../src/screens/room/lobbyBots.ts';

const NAMES = ['Adam', 'Bára'];
const ema: LobbyPlayer = {
  playerId: 'p0',
  name: 'Adam',
  color: 'red',
  vehicle: 'ev',
  avatar: { look: 'bun', skin: 'olive', hair: 'silver' },
  isReady: false,
  presence: 'ONLINE',
};

test('nový bot nemá barvu ani jméno, které už někdo má', () => {
  const [bot] = withNewBot({ players: [ema], bots: [] }, NAMES);
  expect(bot).toMatchObject({ name: 'Bára', level: 'NORMAL' });
  expect(bot?.color).not.toBe('red');
});

test('boti zaplní nejvýš osm míst a každý má jinou barvu i jméno', () => {
  let bots: LobbyBot[] = [];
  for (let i = 0; i < 12; i++) bots = withNewBot({ players: [ema], bots }, NAMES);
  expect(bots).toHaveLength(7);
  expect(new Set(bots.map((bot) => bot.color)).size).toBe(7);
  expect(new Set(bots.map((bot) => bot.name)).size).toBe(7);
  // Sami od sebe dostanou jen prvních osm barev, které se od sebe liší nejvíc.
  const first = PLAYER_COLORS.slice(0, 8);
  expect(freeColors({ players: [ema], bots })).toEqual(PLAYER_COLORS.slice(8));
  expect(first).toEqual(expect.arrayContaining(bots.map((bot) => bot.color)));
  expect(new Set(bots.map((bot) => bot.avatar.look)).size).toBe(7);
});

test('začít jde až ve dvou a nikdy bez člověka', () => {
  const bots = withNewBot({ players: [], bots: [] }, NAMES);
  expect(canStart({ players: [ema], bots: [] })).toBe(false);
  expect(canStart({ players: [], bots: withNewBot({ players: [], bots }, NAMES) })).toBe(false);
  expect(canStart({ players: [ema], bots })).toBe(true);
});
