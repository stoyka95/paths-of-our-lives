import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import { expect, test } from 'vitest';
import { tileFace } from '../../src/game/tiles.ts';
import { sceneOf } from '../../src/ui/Picture.tsx';

test('každý druh políčka má na ceduli svůj obrázek', () => {
  const board = boardFor(content);
  for (const id of board.order) {
    const { name, icon } = tileFace(board, id);
    expect(sceneOf(icon), name).toBeDefined();
  }
});
