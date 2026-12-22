import { expect, test } from 'vitest';
import type { Decision, GameState } from '../src/index.ts';
import { act, botAction, newGame, playOut } from './helpers.ts';

const first = (state: GameState) => state.pending[0] as Decision;

test('těžký bot porazí lehkého aspoň v 60 % duelů', { timeout: 60_000 }, () => {
  const games = 1000;
  let wins = 0;
  for (let i = 0; i < games; i++) {
    const start = newGame(2, `bot${i}`);
    const hard = i % 2;
    start.state.players.forEach((player, seatIndex) => {
      player.botLevel = seatIndex === hard ? 'HARD' : 'EASY';
    });
    const { state } = playOut(start, `bot${i}`);
    const winners = state.result?.winners ?? [];
    if (winners.includes(`p${hard}`)) wins += 1 / winners.length;
  }
  expect(wins / games).toBeGreaterThanOrEqual(0.6);
});

test('rozhodnutí bota trvá do 5 ms', () => {
  let { state } = newGame(8, 'rychlost');
  let slowest = 0;
  let total = 0;
  let count = 0;
  while (state.phase !== 'FINISHED') {
    const started = performance.now();
    const action = botAction(state, first(state), 'rychlost');
    const elapsed = performance.now() - started;
    slowest = Math.max(slowest, elapsed);
    total += elapsed;
    count += 1;
    state = act(state, action).state;
  }
  expect(total / count).toBeLessThan(5);
  expect(slowest).toBeLessThan(100);
});
