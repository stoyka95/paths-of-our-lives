import { ShaderChunk } from 'three';

/**
 * Doladění obrazu po převodu jasu: kontrast, sytost, chladné stíny a teplá světla.
 * Je to část převodu barev, takže ho má i střední kvalita a nic navíc nekreslí.
 */
export const GRADE_GLSL = /* glsl */ `
  vec3 gradeScene(vec3 color) {
    // Křivka Khronos Neutral: zachová odstín a přepaly nechá přejít do bílé.
    float low = min(color.r, min(color.g, color.b));
    color -= low < 0.08 ? low - 6.25 * low * low : 0.04;
    float peak = max(color.r, max(color.g, color.b));
    if (peak >= 0.76) {
      float pressed = 1.0 - 0.0576 / (peak - 0.52);
      color *= pressed / peak;
      color = mix(color, vec3(pressed), 1.0 - 1.0 / (0.15 * (peak - pressed) + 1.0));
    }
    // Kontrast se počítá v odmocnině, tam jsou kroky jasu pro oko stejně velké.
    vec3 seen = sqrt(clamp(color, 0.0, 1.0));
    seen = mix(seen, seen * seen * (3.0 - 2.0 * seen), 0.3);
    float tone = dot(seen, vec3(0.3, 0.59, 0.11));
    float most = max(seen.r, max(seen.g, seen.b)) - min(seen.r, min(seen.g, seen.b));
    seen = mix(vec3(tone), seen, 1.16 - most * 0.16);
    seen += mix(vec3(-0.012, 0.0, 0.026), vec3(0.014, 0.005, -0.016), smoothstep(0.15, 0.75, tone));
    seen = clamp(seen, 0.0, 1.0);
    return seen * seen;
  }
`;

/** Knihovna má pro vlastní převod připravené prázdné místo; doplní se dřív, než vznikne první shader. */
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `${GRADE_GLSL}
  vec3 CustomToneMapping( vec3 color ) { return gradeScene( color * toneMappingExposure ); }`,
);
