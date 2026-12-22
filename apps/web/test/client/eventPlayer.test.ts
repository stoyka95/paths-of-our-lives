import type { PlayerColor } from '@paths/engine';
import type { GameUpdate } from '@paths/protocol';
import { afterEach, expect, test } from 'vitest';
import { EventPlayer, type StageDriver, type Timing } from '../../src/client/EventPlayer.ts';
import { EMPTY_GAME, useGame } from '../../src/client/gameStore.ts';
import { LocalClient } from '../../src/client/LocalClient.ts';

const COLORS: readonly PlayerColor[] = ['red', 'blue', 'yellow', 'green', 'purple', 'orange'];

function start(players: number, seed: string) {
  const houseRules = { turbo: false, hardEconomy: false, chaos: true, teasing: true };
  const seats = COLORS.slice(0, players).map((color, i) => ({
    name: `Bot ${i + 1}`,
    color,
    vehicle: 'ev' as const,
    control: 'BOT' as const,
  }));
  return LocalClient.start({ options: { teams: false, houseRules }, seats, seed });
}

/** Scéna bez grafiky: každé políčko trvá čtvrt sekundy. */
const stage: StageDriver = {
  sync: () => {},
  popup: () => {},
  drive: ({ moves }) => ({
    duration: 3,
    marks: moves.flatMap(({ playerId, path }) =>
      path.map((node, i) => ({ at: i / 4, playerId, node })),
    ),
  }),
};

const instant: Timing = {
  isHidden: () => false,
  wait: () => ({ done: Promise.resolve(), cut: () => {} }),
};

function playGame(
  players: number,
  seed: string,
  timing: Timing,
  watch: (update: GameUpdate, isDone: boolean) => void = () => {},
): Promise<GameUpdate> {
  return new Promise((resolve) => {
    const client = start(players, seed);
    let last: GameUpdate | null = null;
    const player = new EventPlayer(stage, timing, (seq) => {
      if (!last) return;
      watch(last, true);
      if (last.view.phase === 'FINISHED') resolve(last);
      else client.settled(seq);
    });
    client.subscribe((update) => {
      last = update;
      watch(update, false);
      player.push(update);
    });
  });
}

afterEach(() => useGame.setState(EMPTY_GAME));

test.each([3, 6])('partie %i botů se přehraje od začátku do konce', async (players) => {
  let steps = 0;
  const last = await playGame(players, 'player', instant, (update, isDone) => {
    if (!isDone) return;
    steps += 1;
    expect(useGame.getState().view).toBe(update.view);
    expect(useGame.getState().beat).toBeNull();
  });
  expect(steps).toBeGreaterThan(40);
  expect(last.view.result?.winners.length).toBeGreaterThan(0);
});

test('hodnoty hráče se nezmění dřív, než auto dojede k políčku', async () => {
  let checked = 0;
  const timing: Timing = {
    isHidden: () => false,
    wait: () => {
      const { beat, view } = useGame.getState();
      if (beat?.kind === 'drive' && view) {
        for (const { playerId, path } of beat.moves) {
          const player = view.players.find((candidate) => candidate.id === playerId);
          expect(player?.position).toBe(path[0]);
          checked += 1;
        }
      }
      return { done: Promise.resolve(), cut: () => {} };
    },
  };
  await playGame(3, 'arrive', timing);
  expect(checked).toBeGreaterThan(20);
});

test('skrytá karta nic nepřehrává a skončí ve správném stavu', async () => {
  let waits = 0;
  const hidden: Timing = {
    isHidden: () => true,
    wait: () => {
      waits += 1;
      return { done: Promise.resolve(), cut: () => {} };
    },
  };
  const last = await playGame(4, 'hidden', hidden);
  expect(waits).toBe(0);
  expect(useGame.getState().view).toBe(last.view);
});

test('stejné semínko dá v prohlížeči stejnou partii', async () => {
  const first = await playGame(4, 'same', instant);
  useGame.setState(EMPTY_GAME);
  const second = await playGame(4, 'same', instant);
  expect(second.view).toEqual(first.view);
});
