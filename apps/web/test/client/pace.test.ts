import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import type { GameUpdate } from '@paths/protocol';
import { afterEach, expect, test } from 'vitest';
import { EventPlayer, type Timing } from '../../src/client/EventPlayer.ts';
import { EMPTY_GAME, useGame } from '../../src/client/gameStore.ts';
import { LocalClient } from '../../src/client/LocalClient.ts';
import { createStageDriver } from '../../src/client/stageDriver.ts';
import { layoutOf } from '../../src/scene/road/layout.ts';
import { Traffic } from '../../src/scene/stage/traffic.ts';
import { PLAYER_COLORS } from '../../src/ui/players.ts';

const LIMIT_SECONDS = 45;

/** Odehraje partii botů a sečte, jak dlouho by se každé kolo přehrávalo. */
function measureRounds(count: number, seed: string): Promise<number[]> {
  const houseRules = { turbo: false, hardEconomy: false, chaos: false, teasing: true };
  const seats = PLAYER_COLORS.slice(0, count).map((color, i) => ({
    name: `Bot ${i + 1}`,
    color,
    vehicle: 'ev' as const,
    control: 'BOT' as const,
  }));
  const client = LocalClient.start({ options: { teams: false, houseRules }, seats, seed });
  const board = boardFor(content, false);
  const stage = createStageDriver(board, new Traffic(layoutOf(board)), 'TABLE');
  const rounds: number[] = [];
  let round = 0;
  const timing: Timing = {
    isHidden: () => false,
    wait: (ms) => {
      rounds[round] = (rounds[round] ?? 0) + ms / 1000;
      return { done: Promise.resolve(), cut: () => {} };
    },
  };
  return new Promise((resolve) => {
    let last: GameUpdate | null = null;
    const player = new EventPlayer(stage, timing, (seq) => {
      if (last?.view.phase === 'FINISHED') resolve(rounds);
      else client.settled(seq);
    });
    client.subscribe((update) => {
      last = update;
      round = update.view.round;
      player.push(update);
    });
  });
}

afterEach(() => useGame.setState(EMPTY_GAME));

test('kolo osmi botů v párty režimu trvá průměrně do 45 sekund', async () => {
  const rounds = (await measureRounds(8, 'pace')).slice(1);
  const average = rounds.reduce((sum, seconds) => sum + seconds, 0) / rounds.length;
  expect(average).toBeLessThan(LIMIT_SECONDS);
});
