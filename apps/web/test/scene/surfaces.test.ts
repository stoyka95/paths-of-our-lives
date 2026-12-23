import { describe, expect, it } from 'vitest';
import { surfaceCode } from '../../src/scene/kit/Kit.ts';
import { layerOf, REPEAT, SURFACE_LAYERS } from '../../src/scene/kit/surfaces.ts';

describe('upečené povrchy', () => {
  it('číslo povrchu na stěně ukazuje na stejnojmennou vrstvu', () => {
    // Shader z čísla odečte jedničku a rovnou čte vrstvu, pořadí se proto nesmí rozejít.
    for (const name of ['plaster', 'brick', 'planks', 'tiles', 'stone', 'metal'] as const) {
      expect(surfaceCode(name) - 1).toBe(layerOf(name));
    }
  });

  it('každá vrstva je v seznamu jednou a opakuje se po kladné vzdálenosti', () => {
    expect(new Set(SURFACE_LAYERS).size).toBe(SURFACE_LAYERS.length);
    for (const size of Object.values(REPEAT)) expect(size).toBeGreaterThan(0);
  });
});
