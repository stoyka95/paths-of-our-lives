import {
  Color,
  FrontSide,
  MeshLambertMaterial,
  Vector2,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { FOLIAGE, WINDOW } from '../palette.ts';
import { hazeInSky, SKY_GLSL, skyUniforms } from './skyShader.ts';

/** Společné hodnoty shaderů; mění je jen `SceneClock` a světlo dne. */
export const shared = {
  uTime: { value: 0 },
  /** 0 = den, 1 = svítí okna a lampy. */
  uNight: { value: 0 },
  uWind: { value: 1 },
  uCloud: { value: 0.16 },
  /** Zvětšení desek políček, aby šly číst i z přehledu mapy. */
  uPlate: { value: 1 },
  /** Podíl jara a podzimu; zbytek je léto. */
  uSeason: { value: new Vector2() },
  uGlow: { value: new Color(WINDOW.glow) },
};

/** Stíny mraků nad krajinou i mořem. */
export const CLOUDS = /* glsl */ `
  float cloudCover(vec2 p) {
    vec2 q = p * 0.021 + vec2(uTime * 0.022, uTime * 0.009);
    float a = sin(q.x + sin(q.y * 1.7)) * sin(q.y * 1.3 + sin(q.x * 0.9) * 1.4);
    float b = sin(q.x * 2.3 + 1.7) * sin(q.y * 2.6 + 0.4) * 0.35;
    return smoothstep(0.12, 0.6, a + b);
  }
`;

/** Hladký šum 0 až 1. */
export const SPECKLE = /* glsl */ `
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
  }
`;

type Surface = 'solid' | 'ground' | 'road';

const rgb = (hex: string) => `vec3(${new Color(hex).toArray().map((part) => part.toFixed(4))})`;

/** Listnaté koruny a keře se v průběhu života přebarví; jehličí a palmy zůstanou. */
const SEASONS = /* glsl */ `
  uniform vec2 uSeason;
  vec3 inSeason(vec3 tone, float dice) {
    float light = dot(tone, vec3(0.3, 0.6, 0.1)) * 3.1;
    vec3 leaf = mix(${rgb(FOLIAGE.gold)}, ${rgb(FOLIAGE.orange)}, smoothstep(0.25, 0.5, dice));
    leaf = mix(leaf, ${rgb(FOLIAGE.red)}, smoothstep(0.7, 0.85, dice));
    tone = mix(tone, leaf * light, uSeason.y * smoothstep(0.0, 0.12, dice) * 0.92);
    return mix(tone, ${rgb(FOLIAGE.blossom)} * light, uSeason.x * step(0.74, dice) * 0.9);
  }
`;

/**
 * Kresba povrchu z polohy ve světě. Každá vrstva slábne dřív, než by se její vzor
 * vešel pod jeden pixel; z přehledu mapy by jinak zrnila.
 */
const SURFACES: Readonly<Record<Surface, string>> = {
  solid: '',
  ground: /* glsl */ `
    float patches = speckle(vGround * 0.16) * 0.6 + speckle(vGround * 0.61) * 0.4;
    diffuseColor.rgb *= 0.93 + patches * 0.12;
    float pixel = max(fwidth(vGround.x), fwidth(vGround.y));
    vec3 tone = diffuseColor.rgb;
    float grass = smoothstep(0.1, 0.24, (max(tone.g, tone.r) - tone.b) / max(tone.g, 0.01));
    // Větve šetří grafiku: co na tuhle vzdálenost není vidět, se nepočítá.
    float lawn = 0.0;
    if (grass > 0.0 && pixel < 0.4) {
      // Tráva: měkké trsy dvou odstínů a v nich krátká stébla.
      float clump = speckle(vGround * 0.95 + speckle(vGround * 2.1) * 0.9);
      lawn = (smoothstep(0.5, 0.62, clump) - 0.45) * 0.085 * (1.0 - smoothstep(0.12, 0.4, pixel));
      if (pixel < 0.09) {
        float blades = speckle(vec2(vGround.x * 13.0 + clump * 5.0, vGround.y * 4.6));
        lawn += (smoothstep(0.56, 0.8, blades) - 0.3) * 0.11 * (1.0 - smoothstep(0.02, 0.09, pixel));
      }
    }
    float paving = 0.0;
    if (grass < 1.0 && pixel < 0.16) {
      // Dlažba: řady desek s posunutou spárou, každá deska má trochu jiný odstín.
      vec2 slab = vGround / vec2(1.3, 0.86);
      slab.x += 0.5 * mod(floor(slab.y), 2.0);
      vec2 cell = floor(slab);
      vec2 edge = min(fract(slab), 1.0 - fract(slab)) * vec2(1.3, 0.86);
      float joint = 1.0 - smoothstep(0.012, 0.03 + pixel, min(edge.x, edge.y));
      float shade = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
      paving = ((shade - 0.5) * 0.06 - joint * 0.13) * (1.0 - smoothstep(0.04, 0.16, pixel));
    }
    diffuseColor.rgb *= 1.0 + mix(paving, lawn, grass);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(1.08, 0.97, 0.8), grass * uSeason.y * 0.55);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.95, 1.05, 0.9), grass * uSeason.x * 0.7);`,
  road: /* glsl */ `
    float pixel = max(fwidth(vGround.x), fwidth(vGround.y));
    float wear = speckle(vGround * 0.42) * 0.6 + speckle(vGround * 1.7) * 0.4;
    float gravel = pixel < 0.07 ? speckle(vGround * 17.0) : 0.5;
    diffuseColor.rgb *= 0.95 + wear * 0.11
      + (gravel - 0.5) * 0.12 * (1.0 - smoothstep(0.015, 0.07, pixel));`,
};

function patchWorld(shader: WebGLProgramParametersWithUniforms, surface: Surface): void {
  Object.assign(shader.uniforms, shared, skyUniforms);
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute vec2 aEffect;
      varying float vGlow;
      varying vec2 vGround;
      uniform float uTime;
      uniform float uWind;
      ${SEASONS}`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vGlow = aEffect.x;
      vec4 worldSpot = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        // Strom těsně před kamerou by zakryl půl obrazu, proto se před ní složí k zemi.
        transformed *= smoothstep(5.0, 10.0, distance(instanceMatrix[3].xyz, cameraPosition));
        worldSpot.xyz = transformed;
        worldSpot = instanceMatrix * worldSpot;
      #endif
      worldSpot = modelMatrix * worldSpot;
      if (aEffect.y > 0.0) {
        float phase = uTime * 1.4 + worldSpot.x * 0.35 + worldSpot.z * 0.22;
        transformed.x += (sin(phase) + 0.4 * sin(phase * 2.3)) * aEffect.y * uWind * 0.07;
        transformed.z += cos(phase * 0.8) * aEffect.y * uWind * 0.04;
      }
      #ifdef USE_INSTANCING
        if (aEffect.y < 0.0) {
          // Chůze: nohy se kývají v kyčlích, ruce v ramenou a proti nim.
          float hinge = position.y < 0.25 ? 0.25 : 0.46;
          float side = aEffect.y < -1.5 ? -1.0 : 1.0;
          // Každý chodec je jinak vysoký, a proto vykročí v jinou chvíli.
          float gait = uTime * 3.0 + length(instanceMatrix[1].xyz) * 90.0;
          transformed.z += sin(gait) * side * (hinge - position.y) * 0.75
            // Kdo stojí u cíle, má nohy na zemi a nehýbe jimi.
            * step(0.006, instanceMatrix[3].y);
        }
      #endif
      vGround = worldSpot.xz;
      if (aEffect.x < 0.0) {
        #ifdef USE_INSTANCING
          vec2 root = instanceMatrix[3].xz;
        #else
          vec2 root = floor(worldSpot.xz * 0.4);
        #endif
        vColor.rgb = inSeason(vColor.rgb, fract(sin(dot(root, vec2(12.9898, 78.233))) * 43758.5453));
      }`,
    );
  shader.fragmentShader = hazeInSky(shader.fragmentShader)
    .replace(
      '#include <common>',
      `#include <common>
      varying float vGlow;
      varying vec2 vGround;
      uniform float uTime;
      uniform float uNight;
      uniform float uCloud;
      uniform vec3 uGlow;
      uniform vec2 uSeason;
      ${SKY_GLSL}
      ${CLOUDS}
      ${SPECKLE}`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= 1.0 - uCloud * cloudCover(vGround);
      ${SURFACES[surface]}`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      if (vGlow > 0.0) {
        // Sklo odráží oblohu, u obzoru siluetu okolí. Každá tabule je nepatrně nakloněná.
        vec3 out_ = inverseTransformDirection(normal, viewMatrix);
        vec3 eye = inverseTransformDirection(normalize(vViewPosition), viewMatrix);
        vec3 mirrored = reflect(-eye, out_);
        mirrored.xy += (vec2(speckle(vGround * 1.7), speckle(vGround * 1.7 + 9.0)) - 0.5) * 0.12;
        float facing = 1.0 - max(dot(eye, out_), 0.0);
        float shine = (0.3 + 0.6 * facing * facing * facing) * (1.0 - uNight * 0.6);
        vec3 seen = skyAt(normalize(mirrored)) * mix(0.42, 1.0, smoothstep(0.02, 0.16, mirrored.y));
        diffuseColor.rgb *= 1.0 - shine * 0.6;
        totalEmissiveRadiance += seen * shine * 0.62;
        float lit = smoothstep(1.0 - vGlow, 1.12 - vGlow, uNight * 0.85);
        totalEmissiveRadiance += uGlow * lit * 1.15;
      }`,
    );
}

export function worldMaterial(surface: Surface = 'solid') {
  const material = new MeshLambertMaterial({ vertexColors: true });
  // Stavby nemají spodní stěny. Stín proto vrhají plochy přivrácené ke slunci, ty nemají mezery.
  material.shadowSide = FrontSide;
  material.onBeforeCompile = (shader) => patchWorld(shader, surface);
  material.customProgramCacheKey = () => `world-${surface}`;
  return material;
}

/** Jediný materiál staveb, stromů a aut: méně přepínání stavu a kratší kompilace. */
export const solidMaterial = worldMaterial();
export const groundMaterial = worldMaterial('ground');
export const roadMaterial = worldMaterial('road');
