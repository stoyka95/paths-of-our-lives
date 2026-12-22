import { content } from '@paths/content';
import { boardFor, createGame, viewFor } from '@paths/engine';
import { describe, expect, test } from 'vitest';
import { aheadOf, playersBefore } from '../../src/game/ahead.ts';

const board = boardFor(content, false);
const houseRules = { turbo: false, hardEconomy: false, chaos: false, teasing: false };
const seats = (['red', 'blue', 'green'] as const).map((color) => ({
  name: color,
  color,
  vehicle: 'ev' as const,
  control: 'HUMAN' as const,
}));
const { state } = createGame(content, { teams: false, houseRules }, seats, 'ahead');
const view = viewFor(state, 'p0');
const [me] = view.players;
if (!me) throw new Error('Hra nemá hráče.');

describe('co hráče čeká', () => {
  test('počítá políčka k zastávce a k výplatě', () => {
    const ahead = aheadOf(board, { ...me, position: 'UNI:01' });
    const uni = board.order.filter((id) => id.startsWith('UNI:'));
    expect(ahead?.tiles).toBe(uni.length - 1);
    expect(ahead?.stop.icon).toBe('cap');
  });

  test('výplata za zastávkou se neslibuje', () => {
    for (const id of board.order) {
      const ahead = aheadOf(board, { ...me, position: id });
      if (ahead?.payday) expect(ahead.payday).toBeLessThan(ahead.tiles);
    }
  });

  test('před volbou cesty nic neslibuje', () => {
    expect(aheadOf(board, { ...me, position: 'START', nextNode: null })).toBeNull();
    expect(aheadOf(board, { ...me, position: 'START', nextNode: 'JOB:01' })).not.toBeNull();
  });

  test('v cíli už není kam jet', () => {
    expect(aheadOf(board, { ...me, position: board.order.at(-1) ?? 'START' })).toBeNull();
  });

  test('pořadí na tahu; kdo hrál, ten v kole už nečeká', () => {
    const later = { ...view, batch: ['p0'], batchQueue: [['p1'], ['p2']] };
    expect(playersBefore(later, 'p1')).toBe(0);
    expect(playersBefore(later, 'p2')).toBe(1);
    expect(playersBefore(later, 'p0')).toBeNull();
  });
});
