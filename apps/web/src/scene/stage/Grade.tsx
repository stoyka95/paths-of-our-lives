import { Effect } from 'postprocessing';
import { useMemo } from 'react';
import { GRADE_GLSL } from '../kit/grade.ts';

class GradeEffect extends Effect {
  constructor() {
    super(
      'GradeEffect',
      `${GRADE_GLSL}
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        outputColor = vec4(gradeScene(inputColor.rgb), inputColor.a);
      }`,
    );
  }
}

/** Tentýž převod barev jako ve střední kvalitě, jen až za zastíněním koutů a září světel. */
export function Grade() {
  const effect = useMemo(() => new GradeEffect(), []);
  return <primitive object={effect} />;
}
