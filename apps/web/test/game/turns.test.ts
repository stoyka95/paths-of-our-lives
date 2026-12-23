import { content } from '@paths/content';
import { createGame, type Decision, type GameView, viewFor } from '@paths/engine';
import { describe, expect, test } from 'vitest';
import { playersBefore, signalKey, turnOrder } from '../../src/game/turns.ts';

const COLORS = ['red', 'blue', 'yellow', 'green', 'purple'] as const;

function viewOf(players: number): GameView {
  const seats = COLORS.slice(0, players).map((color) => ({
    name: color,
    color,
    vehicle: 'ev' as const,
    control: 'HUMAN' as const,
  }));
  const houseRules = { hardEconomy: false, chaos: false, teasing: false };
  return viewFor(createGame(content, { teams: false, houseRules }, seats, 'tahy').state, 'TABLE');
}

const asked = (playerId: string, kind: Decision['kind'], id = '1'): Decision => ({
  id,
  playerId,
  kind,
  options: [],
  defaultOptionId: '',
  secret: false,
  data: {},
});

describe('kdo je na řadě', () => {
  const view: GameView = { ...viewOf(4), phase: 'RESOLVE', round: 3, batch: ['p2'] };

  test('pořadí začíná tím, kdo hraje, a jde dokola', () => {
    expect(turnOrder(view).map(({ id }) => id)).toEqual(['p2', 'p3', 'p0', 'p1']);
    expect(['p3', 'p0', 'p1'].map((id) => playersBefore(view, id))).toEqual([0, 1, 2]);
    expect(playersBefore(view, 'p2')).toBeNull();
  });

  test('v přípravě a v párty režimu pořadí není', () => {
    expect(turnOrder({ ...view, batch: [] })).toEqual([]);
    expect(turnOrder({ ...viewOf(5), batch: ['p0', 'p1'] })).toEqual([]);
  });

  test('začátek tahu se hlásí jednou za kolo, i když se otázka opakuje', () => {
    const first = signalKey(view, asked('p2', 'PREP', '1'));
    expect(first).not.toBeNull();
    expect(signalKey(view, asked('p2', 'PREP', '2'))).toBe(first);
    expect(signalKey({ ...view, round: 4 }, asked('p2', 'PREP', '3'))).not.toBe(first);
  });

  test('ozve se i v cizím tahu, uprostřed vlastního už ne', () => {
    expect(signalKey(view, asked('p0', 'PROJECT_REPLY'))).not.toBeNull();
    expect(signalKey(view, asked('p2', 'HOUSE'))).toBeNull();
    expect(signalKey({ ...view, phase: 'SETUP' }, asked('p0', 'DREAM'))).toBeNull();
  });
});
