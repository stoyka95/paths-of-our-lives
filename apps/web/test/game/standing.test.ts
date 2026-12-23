import { content } from '@paths/content';
import {
  apply,
  chooseForBot,
  createGame,
  type FinalResult,
  type GameView,
  viewFor,
} from '@paths/engine';
import { describe, expect, test } from 'vitest';
import { partnerOf, standings } from '../../src/game/standing.ts';
import { COLUMNS, pointsIn } from '../../src/screens/table/Results.tsx';

const COLORS = ['red', 'blue', 'yellow', 'green'] as const;

function start(teams: boolean) {
  const houseRules = { hardEconomy: false, chaos: false, teasing: false };
  const seats = COLORS.map((color, i) => ({
    name: `Hráč ${i}`,
    color,
    vehicle: 'ev' as const,
    control: 'BOT' as const,
  }));
  return createGame(content, { teams, houseRules }, seats, 'standing').state;
}

const viewOf = (teams: boolean): GameView => viewFor(start(teams), 'TABLE');

/** Výsledek, ve kterém záleží jen na pořadí a součtech. */
function resultOf(view: GameView, seats: number[], winners: number[], totals: number[]) {
  const id = (seat: number) => view.players[seat]?.id ?? '';
  const players = Object.fromEntries(
    totals.map((total, seat) => [
      id(seat),
      {
        netWorth: 0,
        wealthPoints: 0,
        love: 0,
        rest: 0,
        knowledge: 0,
        prizes: [],
        prizePoints: 0,
        dreamId: 'zoo' as const,
        dreamDone: false,
        dreamPoints: 0,
        goalPoints: 0,
        total,
      },
    ]),
  );
  return { players, ranking: seats.map(id), winners: winners.map(id) } satisfies FinalResult;
}

describe('konečné pořadí', () => {
  test('dvojice stojí ve výsledcích spolu a jejich body se sčítají', () => {
    const view = viewOf(true);
    const all = standings(view, resultOf(view, [1, 3, 0, 2], [1, 3], [90, 40, 10, 80]));
    expect(all.map(({ members }) => members.map(({ seat }) => seat))).toEqual([
      [1, 3],
      [0, 2],
    ]);
    expect(all.map(({ total, place, isWinner }) => [total, place, isWinner])).toEqual([
      [120, 1, true],
      [100, 2, false],
    ]);
  });

  test('při sdíleném vítězství jsou obě místa první a další je třetí', () => {
    const view = viewOf(false);
    const all = standings(view, resultOf(view, [2, 0, 3, 1], [2, 0], [70, 50, 70, 60]));
    expect(all.map(({ place }) => place)).toEqual([1, 1, 3, 4]);
  });

  test('parťák sedí naproti, bez dvojic žádný není', () => {
    const teams = viewOf(true);
    expect(partnerOf(teams, teams.players[1]?.id ?? '')?.seat).toBe(3);
    const solo = viewOf(false);
    expect(partnerOf(solo, solo.players[1]?.id ?? '')).toBeNull();
  });

  test('sloupce výsledků dají dohromady přesně skóre z enginu', () => {
    let state = start(false);
    for (let decision = state.pending[0]; decision; decision = state.pending[0]) {
      const { playerId, id: decisionId } = decision;
      const view = viewFor(state, playerId);
      const optionId = chooseForBot(content, view, decision, 'NORMAL', 'standing');
      const next = apply(content, state, { type: 'DECIDE', playerId, decisionId, optionId });
      if (!next.ok) throw new Error(next.error);
      state = next.value.state;
    }
    const results = Object.values(state.result?.players ?? {});
    expect(results).toHaveLength(4);
    for (const result of results) {
      const parts = COLUMNS.filter((column) => column !== 'total');
      expect(parts.reduce((sum, column) => sum + pointsIn(column, result), 0)).toBe(result.total);
    }
  });
});
