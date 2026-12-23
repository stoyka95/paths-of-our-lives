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
import { layerOf, REPEAT, SURFACE_SIZE, type SurfaceLayer, surfaceTexture } from './surfaces.ts';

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
  uSurfaces: { value: surfaceTexture },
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
    // Pevná úroveň: čtení s automatickou by překladači zakázalo přeskočit nevyužitou větev.
    return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / ${NOISE_SIZE}.0, 0.0).r;
  }
`;

/** Stíny mraků nad krajinou i mořem; potřebují `SPECKLE`. */
export const CLOUDS = /* glsl */ `
  float cloudCover(vec2 p) {
    vec2 q = p * 0.0165 + vec2(uTime * 0.0175, uTime * 0.007);
    return smoothstep(0.52, 0.74, speckle(q) * 0.72 + speckle(q * 2.3 + 11.0) * 0.28);
  }
`;

type Surface = 'solid' | 'ground' | 'road' | 'leaf';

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

/** Kreslení z upečených povrchů: jedno čtení textury dá reliéf, světlost i lesk. */
const SURFACE_READ = /* glsl */ `
  uniform sampler2DArray uSurfaces;
  vec4 surfaceAt(vec2 at, float repeat, float layer) {
    return texture(uSurfaces, vec3(at / repeat, layer));
  }
  vec4 sharpSurfaceAt(vec2 at, float repeat, float layer, float sharp) {
    return textureLod(uSurfaces, vec3(at / repeat, layer), sharp);
  }
  // Skloní normálu podle reliéfu; along a up jsou osy textury ve světě.
  vec3 embossed(vec3 facing, vec3 along, vec3 up, vec2 bump, float strength) {
    vec2 tilt = (bump * 2.0 - 1.0) * strength;
    return normalize(facing + mat3(viewMatrix) * (along * tilt.x + up * tilt.y));
  }
  const vec3 EAST = vec3(1.0, 0.0, 0.0);
  const vec3 SOUTH = vec3(0.0, 0.0, 1.0);
`;

const layer = (name: SurfaceLayer) => layerOf(name).toFixed(1);
const repeat = (name: keyof typeof REPEAT) => REPEAT[name].toFixed(1);

/** Kresba povrchů. Proměnná `gloss` určuje odlesk, `normal` se skloní podle reliéfu. */
const SURFACES: Readonly<Record<Exclude<Surface, 'leaf'>, string>> = {
  solid: /* glsl */ `
    if (uNear > 0.0) {
      // Velikost bodu obrazu ve světě se musí spočítat mimo větev, čtení až v ní:
      // okna, lišty a stromy povrch nemají a nic za něj neplatí.
      vec3 spot = vec3(vGround, vHeight);
      vec3 wide = dFdx(spot);
      vec3 tall = dFdy(spot);
      if (vGlow < 0.0) {
        // Listí: drobná světla a stíny mezi lístky, zblízka místo hladké plochy.
        vec2 leaf = vec2(vGround.x + vHeight * 0.8, vGround.y * 0.9 - vHeight);
        diffuseColor.rgb *= 1.0 + (speckle(leaf * 7.0) + speckle(leaf * 3.1) - 1.0) * 0.3;
      } else if (vKind > 0.5 && vKind < 6.5) {
        float sharp = 0.25 * log2(dot(wide, wide) * dot(tall, tall)) + ${Math.log2(SURFACE_SIZE / REPEAT.wall).toFixed(1)};
        vec3 facing_ = inverseTransformDirection(normal, viewMatrix);
        float slope = length(facing_.xz);
        if (slope > 0.2) {
          // Souřadnice na stěně: vodorovně podél ní a nahoru po sklonu.
          vec3 along = vec3(facing_.z, 0.0, -facing_.x) / slope;
          vec4 seen = sharpSurfaceAt(vec2(dot(vGround, along.xz), vHeight / slope), ${repeat('wall')}, floor(vKind - 0.5), sharp);
          // Spára mezi cihlami je z malty, ne ze světlejší cihly.
          float mortar = vKind > 1.5 && vKind < 2.5 ? smoothstep(0.66, 0.76, seen.b) * 0.8 : 0.0;
          diffuseColor.rgb = mix(diffuseColor.rgb * seen.b * 2.0, vec3(0.56, 0.5, 0.44), mortar);
          normal = embossed(normal, along, cross(facing_, along), seen.rg, 1.1);
          gloss = seen.a;
        } else {
          // Plochá střecha: štěrk nebo lepenka.
          diffuseColor.rgb *= sharpSurfaceAt(vGround, ${repeat('wall')}, ${layer('soil')}, sharp).b * 2.0;
        }
      }
    }`,
  ground: /* glsl */ `
    float patches = speckle(vGround * 0.16) * 0.6 + speckle(vGround * 0.61) * 0.4;
    vec3 tone = diffuseColor.rgb;
    // Podle barvy: zelená je tráva, teplá hlína nebo písek, šedá dlažba.
    float warm = smoothstep(0.36, 0.48, (max(tone.g, tone.r) - tone.b) / max(tone.g, 0.01));
    float grass = warm * smoothstep(-0.12, 0.02, (tone.g - tone.r) / max(tone.g, 0.01));
    diffuseColor.rgb *= 0.9 + patches * 0.18;
    // Louka má teplejší a studenější místa, jednolitá zeleň vypadá jako koberec.
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.14, 1.03, 0.86), vec3(0.86, 0.99, 0.96), patches), grass * 0.7);
    if (uNear > 0.0) {
      bool isPaved = warm < 0.5;
      float kind = isPaved ? ${layer('paving')} : grass > 0.5 ? ${layer('grass')} : ${layer('soil')};
      vec4 seen = surfaceAt(vGround, isPaved ? ${repeat('paving')} : ${repeat('meadow')}, kind);
      // Velké skvrny rozbijí opakování vzoru.
      float far = isPaved ? 0.5 : speckle(vGround * 1.3 + 3.7) * 0.6 + 0.2;
      diffuseColor.rgb *= (seen.b * 2.0) * (0.55 + far * 0.9);
      normal = embossed(normal, EAST, SOUTH, seen.rg, 0.85);
      gloss = seen.a;
    }
    diffuseColor.rgb *= mix(vec3(1.0), vec3(1.14, 0.95, 0.74), grass * uSeason.y * 0.65);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.95, 1.05, 0.9), grass * uSeason.x * 0.7);`,
  road: /* glsl */ `
    float wear = speckle(vGround * 0.42) * 0.6 + speckle(vGround * 1.7) * 0.4;
    diffuseColor.rgb *= 0.88 + wear * 0.24;
    // V každém pruhu vyjezdila kola dvě tmavší stopy, u krajnice leží světlý prach.
    float across = abs(vKind);
    float track = 1.0 - smoothstep(0.03, 0.24, abs(abs(across - 0.71) - 0.34));
    diffuseColor.rgb *= 1.0 - track * step(0.01, across) * 0.26 + smoothstep(1.18, 1.42, across) * 0.32;
    if (uNear > 0.0) {
      vec4 seen = surfaceAt(vGround, ${repeat('asphalt')}, ${layer('asphalt')});
      // Bílé čáry jsou nastříkané na asfaltu: zrno v nich prosvítá jen trochu.
      float painted = smoothstep(0.45, 0.7, diffuseColor.g);
      diffuseColor.rgb *= mix(seen.b * 2.0, 0.72 + seen.b * 0.5, painted);
      normal = embossed(normal, EAST, SOUTH, seen.rg, 0.8);
      gloss = seen.a * (0.7 + wear * 0.7);
    }`,
};

/**
 * Okno s hloubkou: za sklem je pokoj, do kterého je vidět podle úhlu pohledu, po stranách
 * záclony nebo žaluzie a přes sklo rám. Všechno na jediném čtyřúhelníku.
 */
const PANE = /* glsl */ `
  vec3 roomBehind(vec2 at, vec3 way, float id, float lit) {
    // Paprsek do kvádru za oknem; okno je jeho přední stěna.
    vec3 inside = vec3(at * 2.0 - 1.0, 0.0);
    vec3 ray = vec3(way.xy, max(way.z, 0.12));
    vec3 reach = (sign(ray) - inside) / (ray + vec3(1e-4));
    float back = 1.9 / ray.z;
    float side = min(reach.x, reach.y);
    vec3 spot = inside + ray * min(back, side);
    vec3 paper = mix(vec3(0.62, 0.5, 0.36), vec3(0.4, 0.5, 0.56), step(0.5, fract(id * 7.3)));
    vec3 tone = back < side ? paper * 0.62 : reach.y < reach.x
      ? (ray.y > 0.0 ? vec3(0.7) : vec3(0.34, 0.24, 0.16)) : paper * 0.45;
    // Nábytek u zadní stěny.
    if (back < side && spot.y < -0.25 && abs(spot.x - fract(id * 13.0) + 0.5) < 0.45) tone *= 0.45;
    float deep = clamp(spot.z / 1.9, 0.0, 1.0);
    vec3 shade = tone * mix(0.62, 0.2, deep);
    return mix(shade, tone * uGlow * (1.7 - deep * 0.5) + uGlow * 0.35, lit);
  }
`;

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
    shadow = (textureLod(shadowMap, vec3(shadowCoord.xy + spin * 0.9, shadowCoord.z), 0.0)
      + textureLod(shadowMap, vec3(shadowCoord.xy - spin * 0.6, shadowCoord.z), 0.0)
      + textureLod(shadowMap, vec3(shadowCoord.xy + side * 0.75, shadowCoord.z), 0.0)
      + textureLod(shadowMap, vec3(shadowCoord.xy - side * 0.35, shadowCoord.z), 0.0)) * 0.25;
  } else {
    shadow = textureLod(shadowMap, vec3(shadowCoord.xy, shadowCoord.z), 0.0);
  }`,
);

/** Rozevře větvičku do čtverce natočeného ke kameře; kresbou míří ven z koruny. */
const OPEN_SPRIG = /* glsl */ `
  vCard = vec3(0.0, 0.0, -1.0);
  if (aEffect.z > 0.5) {
    float sheet = floor((aEffect.z - 0.5) / 4.0);
    float corner = aEffect.z - 1.0 - sheet * 4.0;
    vec2 spread = vec2(corner > 0.5 && corner < 2.5 ? 1.0 : 0.0, corner > 1.5 ? 1.0 : 0.0);
    float dice = fract(sin(dot(position, vec3(12.99, 78.23, 37.72))) * 4375.85) - 0.5;
    // Listí roste ven, smrkové větve navíc visí a tráva stojí.
    vec2 up = normalize(transformedNormal.xy + vec2(0.001, 0.0));
    if (sheet > 0.5) up = normalize(vec2(up.x, -0.55));
    if (sheet > 1.5) up = vec2(0.0, 1.0);
    float turn = dice * (sheet > 1.5 ? 0.3 : sheet > 0.5 ? 0.7 : 2.0);
    up = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * up;
    vec2 open_ = (spread * 2.0 - 1.0) * aEffect.y * fold;
    #ifdef USE_INSTANCING
      open_ *= length(instanceMatrix[1].xyz);
    #endif
    mvPosition.xy += vec2(up.y, -up.x) * open_.x + up * open_.y;
    gl_Position = projectionMatrix * mvPosition;
    vCard = vec3(spread, sheet);
  }
`;

const SPRIG = /* glsl */ `
  vec4 sprig = texture(uSurfaces, vec3(vCard.xy, max(vCard.z, 0.0) + ${layer('leaves')}));
  float cover = (sprig.a - 0.42) / max(fwidth(sprig.a), 0.02) + 0.5;
  if (vCard.z > -0.5) {
    #ifdef FINE
      // Efekty kreslí do obrazu bez vyhlazování vzorky, hrany tam uhladí až SMAA.
      if (cover < 0.5) discard;
      diffuseColor.a = 1.0;
    #else
      if (cover < 0.1) discard;
      diffuseColor.a = min(cover, 1.0);
    #endif
    diffuseColor.rgb *= sprig.b * 2.0;
    if (vCard.z > 1.5) diffuseColor.rgb *= mix(vec3(1.0), vec3(1.5, 1.05, 0.6), uSeason.y * 0.75);
    normal = normalize(normal + vec3(sprig.rg * 2.0 - 1.0, 0.0) * 0.5);
  }
`;

function patchWorld(shader: WebGLProgramParametersWithUniforms, surface: Surface): void {
  Object.assign(shader.uniforms, shared, skyUniforms);
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute vec3 aEffect;
      varying float vGlow;
      varying float vKind;
      varying float vPane;
      varying float vHeight;
      varying vec2 vGround;
      varying float vCloud;
      varying vec4 vHaze;
      ${surface === 'leaf' ? 'varying vec3 vCard;' : ''}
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
      vPane = aEffect.y;
      float swing = aEffect.y;
      float fold = 1.0;
      ${surface === 'leaf' ? 'if (aEffect.z > 0.5) { vKind = 0.0; swing = position.y * 0.4; }' : ''}
      vec4 worldSpot = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        // Strom těsně před kamerou by zakryl půl obrazu, proto se před ní složí k zemi.
        fold = smoothstep(5.0, 10.0, distance(instanceMatrix[3].xyz, cameraPosition));
        transformed *= fold;
        worldSpot.xyz = transformed;
        worldSpot = instanceMatrix * worldSpot;
      #endif
      worldSpot = modelMatrix * worldSpot;
      // Okno se nevlní, místo toho nese svou svislou souřadnici zvětšenou o jednu.
      if (swing > 0.0 && aEffect.x <= 0.0) {
        float phase = uTime * 1.4 + worldSpot.x * 0.35 + worldSpot.z * 0.22;
        transformed.x += (sin(phase) + 0.4 * sin(phase * 2.3)) * swing * uWind * 0.07;
        transformed.z += cos(phase * 0.8) * swing * uWind * 0.04;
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
  if (surface === 'leaf') {
    shader.vertexShader = shader.vertexShader
      .replace('#include <project_vertex>', `#include <project_vertex>\n${OPEN_SPRIG}`)
      .replace(
        '#include <worldpos_vertex>',
        // Střed větvičky leží uvnitř koruny, stín se proto čte až na jejím povrchu.
        `#include <worldpos_vertex>
        #ifdef USE_SHADOWMAP
          if (aEffect.z > 0.5) worldPosition.xyz += inverseTransformDirection(transformedNormal, viewMatrix) * aEffect.y;
        #endif`,
      );
  }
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
      varying float vPane;
      varying float vHeight;
      varying vec2 vGround;
      varying float vCloud;
      varying vec4 vHaze;
      ${surface === 'leaf' ? 'varying vec3 vCard;' : ''}
      uniform float uNight;
      uniform vec3 uGlow;
      uniform float uNear;
      uniform vec2 uSeason;
      ${SKY_GLSL}
      ${SPECKLE}
      ${SURFACE_READ}
      ${PANE}`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= vCloud;`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      float gloss = 0.0;
      ${surface === 'leaf' ? SPRIG + SURFACES.solid : SURFACES[surface]}`,
    )
    .replace(
      '#include <lights_fragment_begin>',
      // Po výpočtu světel zůstane v `directLight` slunce i se stínem; odlesk ho jen využije.
      `#include <lights_fragment_begin>
      #if NUM_DIR_LIGHTS > 0
        #ifdef FINE
        if (gloss > 0.0) {
          vec3 toEye = normalize(vViewPosition);
          float peak = max(dot(normal, normalize(directLight.direction + toEye)), 0.0);
          float tight = mix(10.0, 90.0, gloss);
          float graze = 1.0 - max(dot(normal, toEye), 0.0);
          totalEmissiveRadiance += directLight.color * pow(peak, tight) * gloss * (0.1 + graze * graze * 0.5);
        }
        #endif
      #endif`,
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
        float above = smoothstep(-0.02, 0.14, mirrored.y);
        // Pod obzorem se v laku zrcadlí tmavá silnice, na přechodu vznikne ostrá linka.
        diffuseColor.rgb *= 0.7 + 0.3 * above;
        totalEmissiveRadiance += skyAt(mirrored) * above * (0.2 + 0.7 * edge) * (1.0 - uNight * 0.35);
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
        float lit = smoothstep(1.0 - vGlow, 1.12 - vGlow, uNight * 0.85);
        if (uNear > 0.0 && vPane > 0.5) {
          vec2 at = vec2(vKind * 2.5, vPane - 1.0);
          vec2 thin = fwidth(at);
          vec3 along = normalize(vec3(out_.z, 0.0001, -out_.x));
          vec3 in_ = -eye;
          vec3 behind = roomBehind(at, vec3(dot(in_, along), in_.y, dot(in_, -out_)), vGlow, lit);
          // Záclony: každé okno je má jinak zatažené.
          float drawn = fract(vGlow * 31.7);
          float cloth = smoothstep(0.0, 0.03, abs(at.x - 0.5) - 0.5 + 0.34 * drawn);
          float blind = drawn < 0.24 ? step(1.0 - fract(vGlow * 91.0) * 0.8, at.y) : 0.0;
          vec3 fabric = mix(vec3(0.86, 0.83, 0.76), vec3(0.62, 0.7, 0.74), step(0.6, fract(vGlow * 17.0)))
            * (0.72 + 0.28 * sin(at.x * 62.0)) * (blind > 0.0 ? 0.8 + 0.2 * step(0.35, fract(at.y * 14.0)) : 1.0);
          behind = mix(behind, fabric * mix(vec3(0.5), uGlow * 1.25, lit), max(cloth, blind) * 0.92);
          // Rám a dělicí příčka.
          vec2 rim = min(at, 1.0 - at);
          float bars = max(1.0 - smoothstep(0.05, 0.05 + thin.x, rim.x), 1.0 - smoothstep(0.04, 0.04 + thin.y, rim.y));
          bars = max(bars, 1.0 - smoothstep(0.022, 0.022 + thin.x, abs(at.x - 0.5)));
          diffuseColor.rgb = mix(vec3(0.0), vec3(0.8, 0.79, 0.76), bars);
          totalEmissiveRadiance += (behind * (1.0 - shine * 0.8) + seen * shine * 0.8) * (1.0 - bars);
        } else {
          diffuseColor.rgb *= 1.0 - shine * 0.6;
          totalEmissiveRadiance += seen * shine * 0.62 + uGlow * lit * 1.15;
        }
      }`,
    );
}

export function worldMaterial(surface: Surface = 'solid') {
  const material = new MeshLambertMaterial({ vertexColors: true });
  // Stavby nemají spodní stěny. Stín proto vrhají plochy přivrácené ke slunci, ty nemají mezery.
  material.shadowSide = FrontSide;
  // Okraje listů vyhladí karta sama při vyhlazování hran.
  if (surface === 'leaf') material.alphaToCoverage = true;
  material.onBeforeCompile = (shader) => patchWorld(shader, surface);
  material.customProgramCacheKey = () => `world-${surface}`;
  return material;
}

/** Odlesk slunce na površích; na slabé kartě by stál desetinu snímku, proto se tam nepřekládá. */
export function setFine(isFine: boolean): void {
  for (const material of [solidMaterial, leafMaterial, groundMaterial, roadMaterial]) {
    const { FINE, ...others } = material.defines ?? {};
    if ((FINE !== undefined) === isFine) continue;
    material.defines = isFine ? { ...others, FINE: '' } : others;
    material.needsUpdate = true;
  }
}

/** Jediný materiál staveb, stromů a aut: méně přepínání stavu a kratší kompilace. */
export const solidMaterial = worldMaterial();
/** Koruny a tráva z větviček. Zahazuje body obrazu, což je dražší, proto jen pro rostliny zblízka. */
export const leafMaterial = worldMaterial('leaf');
export const groundMaterial = worldMaterial('ground');
export const roadMaterial = worldMaterial('road');
