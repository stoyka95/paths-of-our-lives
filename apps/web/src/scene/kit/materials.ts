import {
  Color,
  DataTexture,
  FrontSide,
  LinearFilter,
  MeshLambertMaterial,
  RedFormat,
  RepeatWrapping,
  ShaderChunk,
  Vector2,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { FOLIAGE, WINDOW } from '../palette.ts';
import { seeded } from './random.ts';
import { SKY_GLSL, skyUniforms } from './skyShader.ts';

const NOISE_SIZE = 256;

function noiseTexture(): DataTexture {
  const random = seeded(NOISE_SIZE);
  const cells = Uint8Array.from({ length: NOISE_SIZE ** 2 }, () => random() * 255);
  const texture = new DataTexture(cells, NOISE_SIZE, NOISE_SIZE, RedFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Společné hodnoty shaderů; mění je jen `SceneClock` a světlo dne. */
export const shared = {
  uTime: { value: 0 },
  /** 0 = den, 1 = svítí okna a lampy. */
  uNight: { value: 0 },
  uWind: { value: 1 },
  /** 1 zblízka; z přehledu mapy je 0 a kresba povrchů se vůbec nepočítá. */
  uNear: { value: 1 },
  uCloud: { value: 0.16 },
  /** Zvětšení desek políček, aby šly číst i z přehledu mapy. */
  uPlate: { value: 1 },
  /** Podíl jara a podzimu; zbytek je léto. */
  uSeason: { value: new Vector2() },
  uGlow: { value: new Color(WINDOW.glow) },
  /** Síla přeháňky, 0 = sucho. */
  uRain: { value: 0 },
  uNoise: { value: noiseTexture() },
};

/**
 * Hladký šum 0 až 1. Mřížku náhodných hodnot čte z textury a prolnutí udělá grafická karta sama;
 * počítat ji v každém bodě sinusy stálo integrovanou kartu několik milisekund na snímek.
 */
export const SPECKLE = /* glsl */ `
  uniform sampler2D uNoise;
  float speckle(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    return texture2D(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / ${NOISE_SIZE}.0).r;
  }
`;

/** Stíny mraků nad krajinou i mořem; potřebují `SPECKLE`. */
export const CLOUDS = /* glsl */ `
  float cloudCover(vec2 p) {
    vec2 q = p * 0.0165 + vec2(uTime * 0.0175, uTime * 0.007);
    return smoothstep(0.52, 0.74, speckle(q) * 0.72 + speckle(q * 2.3 + 11.0) * 0.28);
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
  solid: /* glsl */ `
    if (uNear > 0.0) {
    if (vGlow < 0.0) {
      // Listí: drobná světla a stíny mezi lístky, zblízka místo hladké plochy.
      vec2 leaf = vec2(vGround.x + vHeight * 0.8, vGround.y * 0.9 - vHeight);
      float near = 1.0 - smoothstep(0.02, 0.12, fwidth(leaf.x) + fwidth(leaf.y));
      diffuseColor.rgb *= 1.0 + (speckle(leaf * 7.0) + speckle(leaf * 3.1) - 1.0) * 0.34 * near;
    }
    if (vKind > 0.5 && vKind < 6.5) {
    vec3 facing_ = inverseTransformDirection(vNormal, viewMatrix);
    float slope = max(length(facing_.xz), 0.001);
    // Souřadnice na stěně: vodorovně podél ní a nahoru po sklonu.
    vec2 wall = vec2(dot(vGround, vec2(facing_.z, -facing_.x)) / slope, vHeight / slope);
    float pixel = max(fwidth(wall.x), fwidth(wall.y));
    if (slope > 0.25 && pixel < 0.13) {
      float fine = 1.0 - smoothstep(0.012, 0.06, pixel);
      float soft = 1.0 - smoothstep(0.045, 0.13, pixel);
      float worn = speckle(wall * vec2(1.3, 0.8) + facing_.xz * 9.0);
      float tone = 1.0 + (worn - 0.5) * 0.13 * soft;
      vec2 size = vKind < 2.5 ? vec2(0.25, 0.1) : vKind < 3.5 ? vec2(2.6, 0.15)
        : vKind < 4.5 ? vec2(0.19, 0.24) : vKind < 5.5 ? vec2(0.66, 0.34) : vec2(0.34, 40.0);
      if (vKind < 1.5) {
        // Omítka: svislé stopy po dešti a jemné zrno.
        tone += (speckle(wall * vec2(6.0, 0.7)) - 0.5) * 0.07 * soft;
        if (fine > 0.0) tone += (speckle(wall * 21.0) - 0.5) * 0.06 * fine;
      } else {
        vec2 grid = wall / size;
        float row = floor(grid.y);
        grid.x += vKind < 3.5 && vKind > 2.5 ? row * 0.37 : 0.5 * mod(row, 2.0);
        vec2 inside = fract(grid);
        vec2 edge = min(inside, 1.0 - inside) * size;
        float dice = fract(sin(dot(vec2(floor(grid.x), row), vec2(127.1, 311.7))) * 43758.5453);
        float joint = 1.0 - smoothstep(0.004, 0.014 + pixel * 0.7, min(edge.x, edge.y));
        if (vKind < 2.5) {
          tone += (dice - 0.5) * 0.24 * soft;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.55, 0.48), joint * 0.5 * fine);
        } else if (vKind < 3.5) {
          tone += ((dice - 0.5) * 0.1 - (1.0 - smoothstep(0.0, 0.3, 1.0 - inside.y)) * 0.24) * soft;
        } else if (vKind < 4.5) {
          // Taška: oblá napříč a dole vrhá stín na další řadu.
          float round_ = sin(inside.x * 3.14159);
          tone += ((dice - 0.5) * 0.2 + (round_ - 0.64) * 0.22) * soft;
          tone -= (1.0 - smoothstep(0.0, 0.22, inside.y)) * 0.34 * soft;
        } else if (vKind < 5.5) {
          tone += ((dice - 0.5) * 0.13 - joint * 0.24) * soft;
        } else {
          tone -= (joint * 0.22 - smoothstep(0.86, 0.94, inside.x) * 0.14) * soft;
        }
      }
      diffuseColor.rgb *= tone;
    }
    }
    }`,
  ground: /* glsl */ `
    float patches = speckle(vGround * 0.16) * 0.6 + speckle(vGround * 0.61) * 0.4;
    diffuseColor.rgb *= 0.93 + patches * 0.12;
    float pixel = max(fwidth(vGround.x), fwidth(vGround.y));
    vec3 tone = diffuseColor.rgb;
    float grass = smoothstep(0.1, 0.24, (max(tone.g, tone.r) - tone.b) / max(tone.g, 0.01));
    // Větve šetří grafiku: co na tuhle vzdálenost není vidět, se nepočítá.
    float lawn = 0.0;
    if (grass > 0.0 && pixel < 0.24) {
      // Tráva: měkké trsy dvou odstínů a v nich krátká stébla.
      float clump = speckle(vGround * 0.95 + speckle(vGround * 2.1) * 0.9);
      lawn = (smoothstep(0.5, 0.62, clump) - 0.45) * 0.085 * (1.0 - smoothstep(0.1, 0.24, pixel));
      if (pixel < 0.09) {
        float blades = speckle(vec2(vGround.x * 13.0 + clump * 5.0, vGround.y * 4.6));
        lawn += (smoothstep(0.56, 0.8, blades) - 0.3) * 0.13 * (1.0 - smoothstep(0.02, 0.09, pixel));
        // Drobné kvítky v ostrůvcích; květiny z trojúhelníků rostou jen u silnice.
        vec2 bed = floor(vGround * 2.6);
        float dice = fract(sin(dot(bed, vec2(127.1, 311.7))) * 43758.5453);
        vec2 off = fract(vGround * 2.6) - 0.25 - vec2(fract(dice * 57.0), fract(dice * 91.0)) * 0.5;
        float petal = (1.0 - smoothstep(0.07, 0.1 + pixel, length(off))) * step(0.62, dice)
          * smoothstep(0.52, 0.66, speckle(vGround * 0.13 + 31.0)) * grass
          * (1.0 - smoothstep(0.03, 0.09, pixel)) * (1.0 - uSeason.y * 0.7);
        vec3 bloom = dice < 0.76 ? vec3(0.95) : dice < 0.9 ? vec3(0.98, 0.72, 0.13) : vec3(0.75, 0.32, 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, bloom, petal * 0.9);
      }
    }
    float paving = 0.0;
    if (grass < 1.0 && pixel < 0.12) {
      // Dlažba: řady desek s posunutou spárou, každá deska má trochu jiný odstín.
      vec2 slab = vGround / vec2(1.3, 0.86);
      slab.x += 0.5 * mod(floor(slab.y), 2.0);
      vec2 cell = floor(slab);
      vec2 edge = min(fract(slab), 1.0 - fract(slab)) * vec2(1.3, 0.86);
      float joint = 1.0 - smoothstep(0.012, 0.03 + pixel, min(edge.x, edge.y));
      float shade = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
      paving = ((shade - 0.5) * 0.06 - joint * 0.13) * (1.0 - smoothstep(0.04, 0.12, pixel));
    }
    diffuseColor.rgb *= 1.0 + mix(paving, lawn, grass);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(1.14, 0.95, 0.74), grass * uSeason.y * 0.65);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.95, 1.05, 0.9), grass * uSeason.x * 0.7);`,
  road: /* glsl */ `
    float pixel = max(fwidth(vGround.x), fwidth(vGround.y));
    float wear = speckle(vGround * 0.42) * 0.6 + speckle(vGround * 1.7) * 0.4;
    float gravel = pixel < 0.07 ? speckle(vGround * 17.0) : 0.5;
    diffuseColor.rgb *= 0.95 + wear * 0.11
      + (gravel - 0.5) * 0.12 * (1.0 - smoothstep(0.015, 0.07, pixel));`,
};

const SOFT_TAPS = /shadow = \([^;]*\) \* 0\.2;/;

/**
 * Měkký okraj stínu z menšího počtu vzorků. Knihovna počítá pro každý z pěti vzorků sinus
 * i kosinus; tady stačí jedno natočení. Z přehledu mapy je polostín užší než bod obrazu,
 * proto tam stačí vzorek jediný.
 */
const SHADOW_FILTER = ShaderChunk.shadowmap_pars_fragment.replace(
  SOFT_TAPS,
  `if (uNear > 0.0) {
    vec2 spin = vec2(cos(phi), sin(phi)) * radius;
    vec2 side = vec2(-spin.y, spin.x);
    shadow = (texture(shadowMap, vec3(shadowCoord.xy + spin * 0.9, shadowCoord.z))
      + texture(shadowMap, vec3(shadowCoord.xy - spin * 0.6, shadowCoord.z))
      + texture(shadowMap, vec3(shadowCoord.xy + side * 0.75, shadowCoord.z))
      + texture(shadowMap, vec3(shadowCoord.xy - side * 0.35, shadowCoord.z))) * 0.25;
  } else {
    shadow = texture(shadowMap, vec3(shadowCoord.xy, shadowCoord.z));
  }`,
);

function patchWorld(shader: WebGLProgramParametersWithUniforms, surface: Surface): void {
  Object.assign(shader.uniforms, shared, skyUniforms);
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute vec3 aEffect;
      varying float vGlow;
      varying float vKind;
      varying float vHeight;
      varying vec2 vGround;
      varying float vCloud;
      varying vec4 vHaze;
      uniform float uTime;
      uniform float uWind;
      uniform float uCloud;
      uniform float fogNear;
      uniform float fogFar;
      ${SKY_GLSL}
      ${SPECKLE}
      ${CLOUDS}
      ${SEASONS}`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vGlow = aEffect.x;
      vKind = aEffect.z;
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
      vHeight = worldSpot.y;
      // Mraky i opar se mění pozvolna. Ve vrcholech stojí zlomek toho, co v každém bodě obrazu.
      vCloud = 1.0 - uCloud * cloudCover(vGround);
      // Opar má barvu oblohy za daným místem: hory mizí v modré, hladina ve světlém obzoru.
      vec3 sight = worldSpot.xyz - cameraPosition;
      float along = -(viewMatrix * vec4(worldSpot.xyz, 1.0)).z;
      vHaze = along > fogNear
        ? vec4(skyAt(normalize(sight)), smoothstep(fogNear, fogFar, along))
        : vec4(uHaze, 0.0);
      if (aEffect.x < 0.0) {
        #ifdef USE_INSTANCING
          vec2 root = instanceMatrix[3].xz;
        #else
          vec2 root = floor(worldSpot.xz * 0.4);
        #endif
        vColor.rgb = inSeason(vColor.rgb, fract(sin(dot(root, vec2(12.9898, 78.233))) * 43758.5453));
      }`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vHaze.rgb, vHaze.a);`,
    )
    .replace('#include <fog_fragment>', '')
    .replace('#include <shadowmap_pars_fragment>', SHADOW_FILTER)
    .replace(
      '#include <common>',
      `#include <common>
      varying float vGlow;
      varying float vKind;
      varying float vHeight;
      varying vec2 vGround;
      varying float vCloud;
      varying vec4 vHaze;
      uniform float uNight;
      uniform vec3 uGlow;
      uniform float uNear;
      uniform vec2 uSeason;
      ${SKY_GLSL}
      ${SPECKLE}`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= vCloud;
      ${SURFACES[surface]}`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      if (vKind > 7.5) {
        // Reflektory a koncová světla: ve dne jen jasná, večer září.
        totalEmissiveRadiance += diffuseColor.rgb * (0.3 + uNight * 1.7);
      } else if (vKind > 6.5) {
        // Lak: odraz oblohy sílí po hranách a slunce v něm udělá odlesk.
        vec3 face = inverseTransformDirection(normal, viewMatrix);
        vec3 eye = inverseTransformDirection(normalize(vViewPosition), viewMatrix);
        vec3 mirrored = reflect(-eye, face);
        float edge = pow(1.0 - max(dot(eye, face), 0.0), 3.0);
        float above = smoothstep(-0.05, 0.3, mirrored.y);
        totalEmissiveRadiance += skyAt(mirrored) * above * (0.14 + 0.6 * edge) * (1.0 - uNight * 0.35);
        float toSun = max(dot(mirrored, uSunWay), 0.0);
        totalEmissiveRadiance += uSunColor * (pow(toSun, 260.0) * 1.6 + pow(toSun, 24.0) * 0.14);
      }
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
