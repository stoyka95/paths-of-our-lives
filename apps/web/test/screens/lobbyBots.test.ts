import type { LobbyBot, LobbyPlayer } from '@paths/protocol';
import { expect, test } from 'vitest';
import { canStart, freeColors, withNewBot } from '../../src/screens/room/lobbyBots.ts';
import { PLAYER_COLORS } from '../../src/ui/players.ts';

const NAMES = ['Adam', 'Bára'];
const ema: LobbyPlayer = {
  playerId: 'p0',
  name: 'Adam',
  color: 'red',
  vehicle: 'ev',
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
  expect(freeColors({ players: [ema], bots })).toEqual([]);
  expect(PLAYER_COLORS).toHaveLength(8);
});

test('začít jde až ve dvou a nikdy bez člověka', () => {
  const bots = withNewBot({ players: [], bots: [] }, NAMES);
  expect(canStart({ players: [ema], bots: [] })).toBe(false);
  expect(canStart({ players: [], bots: withNewBot({ players: [], bots }, NAMES) })).toBe(false);
  expect(canStart({ players: [ema], bots })).toBe(true);
});
