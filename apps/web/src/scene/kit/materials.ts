import {
  Color,
  FrontSide,
  MeshLambertMaterial,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { WINDOW } from '../palette.ts';

/** Společné hodnoty shaderů; mění je jen `SceneClock` a světlo dne. */
export const shared = {
  uTime: { value: 0 },
  /** 0 = den, 1 = svítí okna a lampy. */
  uNight: { value: 0 },
  uWind: { value: 1 },
  uCloud: { value: 0.16 },
  /** Zvětšení desek políček, aby šly číst i z přehledu mapy. */
  uPlate: { value: 1 },
  uGlow: { value: new Color(WINDOW.glow) },
};

const CLOUDS = /* glsl */ `
  float cloudCover(vec2 p) {
    vec2 q = p * 0.021 + vec2(uTime * 0.022, uTime * 0.009);
    float a = sin(q.x + sin(q.y * 1.7)) * sin(q.y * 1.3 + sin(q.x * 0.9) * 1.4);
    float b = sin(q.x * 2.3 + 1.7) * sin(q.y * 2.6 + 0.4) * 0.35;
    return smoothstep(0.12, 0.6, a + b);
  }
`;

interface WorldOptions {
  /** Jemné zrnění trávy a půdy, jen pro terén. */
  grain?: boolean;
}

function patchWorld(shader: WebGLProgramParametersWithUniforms, grain: boolean): void {
  Object.assign(shader.uniforms, shared);
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute vec2 aEffect;
      varying float vGlow;
      varying vec2 vGround;
      uniform float uTime;
      uniform float uWind;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vGlow = aEffect.x;
      vec4 worldSpot = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        worldSpot = instanceMatrix * worldSpot;
      #endif
      worldSpot = modelMatrix * worldSpot;
      if (aEffect.y > 0.0) {
        float phase = uTime * 1.4 + worldSpot.x * 0.35 + worldSpot.z * 0.22;
        transformed.x += (sin(phase) + 0.4 * sin(phase * 2.3)) * aEffect.y * uWind * 0.07;
        transformed.z += cos(phase * 0.8) * aEffect.y * uWind * 0.04;
      }
      vGround = worldSpot.xz;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying float vGlow;
      varying vec2 vGround;
      uniform float uTime;
      uniform float uNight;
      uniform float uCloud;
      uniform vec3 uGlow;
      ${CLOUDS}
      float speckle(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        vec4 h = fract(sin(vec4(
          dot(i, vec2(127.1, 311.7)),
          dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)),
          dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)),
          dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7)))) * 43758.5453);
        return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
      }`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= 1.0 - uCloud * cloudCover(vGround);
      ${
        grain
          ? `float patches = speckle(vGround * 0.16) * 0.6 + speckle(vGround * 0.61) * 0.4;
             float tufts = speckle(vGround * 3.7);
             diffuseColor.rgb *= 0.93 + patches * 0.12 + tufts * 0.035;`
          : ''
      }`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      if (vGlow > 0.0) {
        float lit = smoothstep(1.0 - vGlow, 1.12 - vGlow, uNight * 0.85);
        totalEmissiveRadiance += uGlow * lit * 1.15;
      }`,
    );
}

export function worldMaterial({ grain = false }: WorldOptions = {}) {
  const material = new MeshLambertMaterial({ vertexColors: true });
  // Stavby nemají spodní stěny. Stín proto vrhají plochy přivrácené ke slunci, ty nemají mezery.
  material.shadowSide = FrontSide;
  material.onBeforeCompile = (shader) => patchWorld(shader, grain);
  material.customProgramCacheKey = () => `world-${grain}`;
  return material;
}

/** Jediný materiál staveb, stromů a aut: méně přepínání stavu a kratší kompilace. */
export const solidMaterial = worldMaterial();
export const groundMaterial = worldMaterial({ grain: true });
