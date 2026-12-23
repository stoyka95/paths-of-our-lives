import { ShaderChunk } from 'three';
import { expect, test } from 'vitest';
import '../../src/scene/kit/grade.ts';

test('doladění barev se zapojí do převodu z knihovny', () => {
  // Po aktualizaci knihovny by se text k nahrazení mohl změnit a obraz by potichu zešedl.
  expect(ShaderChunk.tonemapping_pars_fragment).toContain('vec3 gradeScene(vec3 color)');
  expect(ShaderChunk.tonemapping_pars_fragment).toContain('return gradeScene(');
});
