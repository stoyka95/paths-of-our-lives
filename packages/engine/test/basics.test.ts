import { content } from '@paths/content';
import { describe, expect, test } from 'vitest';
import { boardFor, distanceToEnd, pct, walk } from '../src/index.ts';
import { createRng, nextInt } from '../src/rng.ts';

describe('1 konvence', () => {
  test('pct zaokrouhluje polovinu nahoru', () => {
    expect(pct(50, 80)).toBe(40);
    expect(pct(45, 90)).toBe(41); // 40,5
    expect(pct(55, 75)).toBe(41); // 41,25
    expect(pct(1, 50)).toBe(1); // 0,5
    expect(pct(1, 49)).toBe(0);
    expect(pct(0, 125)).toBe(0);
  });

  test('kolo má rovnoměrné rozdělení', () => {
    const rng = createRng('rozdělení', 1);
    const counts = new Array<number>(10).fill(0);
    for (let i = 0; i < 100_000; i++) {
      const value = nextInt(rng, 'seat:0', 10);
      counts[value] = (counts[value] ?? 0) + 1;
    }
    for (const count of counts) {
      expect(count).toBeGreaterThanOrEqual(9_500);
      expect(count).toBeLessThanOrEqual(10_500);
    }
  });

  test('stejný seed dá stejnou řadu a proudy se neovlivňují', () => {
    const a = createRng('x', 2);
    const b = createRng('x', 2);
    for (let i = 0; i < 50; i++) nextInt(b, 'world', 10);
    const roll = (rng: typeof a) => Array.from({ length: 30 }, () => nextInt(rng, 'seat:1', 10));
    expect(roll(a)).toEqual(roll(b));
    expect(roll(createRng('x', 2))).not.toEqual(roll(createRng('y', 2)));
  });
});

describe('3 herní plán', () => {
  const board = boardFor(content, false);

  test('159 políček a START, nejkratší cesta 108', () => {
    expect(board.order).toHaveLength(160);
    expect(distanceToEnd(board, 'START')).toBe(108);
  });

  test('nejdelší cesta má 115 políček a každé políčko vede do důchodu', () => {
    const longest = (id: string): number => {
      const next = board.nodes[id]?.next ?? [];
      return next.length === 0 ? 0 : 1 + Math.max(...next.map(longest));
    };
    expect(longest('START')).toBe(115);
    for (const node of Object.values(board.nodes)) {
      if (node.next.length === 0) expect(node.stop).toBe('RETIREMENT');
    }
  });

  test('křižovatky jsou zastávky a spojení cest', () => {
    const joins = Object.values(board.nodes)
      .filter((node) => node.isJunction && node.type !== 'STOP')
      .map((node) => node.id);
    expect(joins.sort()).toEqual(['CITY1:01', 'COUNTRY:01', 'MID:01']);
  });

  test('turbo zkrátí CITY2 a COUNTRY', () => {
    const turbo = boardFor(content, true);
    const count = (segment: string) =>
      Object.values(turbo.nodes).filter((node) => node.segment === segment).length;
    expect(count('CITY2')).toBe(1);
    expect(turbo.nodes['CITY2:01']?.stop).toBe('ROUTE');
    expect(count('COUNTRY')).toBe(5);
  });

  test('5 zastávka zastaví pohyb a volba určí úsek', () => {
    expect(walk(board, 'CITY1:18', null, 10).at(-1)).toBe('CITY1:20');
    expect(walk(board, 'CITY2:11', 'URBAN:01', 2)).toEqual(['CITY2:11', 'URBAN:01', 'URBAN:02']);
  });
});
