import { content } from '@paths/content';
import { boardFor, type NodeId } from '@paths/engine';
import { describe, expect, it } from 'vitest';
import { landingsOf } from '../../src/client/landings.ts';
import { layoutOf } from '../../src/scene/road/layout.ts';

const board = boardFor(content);
const layout = layoutOf(board);
const typeOf = (id: NodeId | undefined) => (id ? board.nodes[id]?.type : undefined);

/** Cesta, na které leží výplata uvnitř, ne na začátku ani na konci. */
function pathOverPayday(): NodeId[] {
  for (let i = 1; i < board.order.length - 1; i++) {
    const path = board.order.slice(i - 1, i + 2);
    if (typeOf(path[1]) === 'PAYDAY' && typeOf(path[2]) !== 'PAYDAY') return path;
  }
  throw new Error('Na mapě není výplata.');
}

describe('landingsOf', () => {
  const path = pathOverPayday();

  it('ozve se výplata při průjezdu a cíl těsně před zaparkováním', () => {
    const landings = landingsOf(board, layout, [{ path, marks: [0, 1, 2], end: 3 }], 10);
    expect(landings.map(({ type }) => type)).toEqual(['PAYDAY', typeOf(path[2])]);
    expect(landings[0]?.at).toBe(11);
    expect(landings[1]?.at).toBeGreaterThan(12);
    expect(landings[1]?.at).toBeLessThan(13);
    expect(landings[0]).toMatchObject({ x: layout[path[1] as NodeId]?.x });
  });

  it('políčko, ze kterého auto vyjíždí, mlčí', () => {
    const [, payday, goal] = path as [NodeId, NodeId, NodeId];
    const landings = landingsOf(
      board,
      layout,
      [{ path: [payday, goal], marks: [0, 1], end: 2 }],
      0,
    );
    expect(landings).toHaveLength(1);
  });
});
