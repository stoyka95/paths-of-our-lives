import {
  GLSL3,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoToneMapping,
  OrthographicCamera,
  PlaneGeometry,
  RawShaderMaterial,
  RepeatWrapping,
  Scene,
  WebGLArrayRenderTarget,
  type WebGLRenderer,
} from 'three';

/**
 * Povrchy v pořadí vrstev; prvních šest odpovídá číslům povrchů stěn a střech.
 * Poslední tři jsou větvičky a tráva: místo lesku mají obrys, okraj musí zůstat prázdný.
 */
export const SURFACE_LAYERS = [
  'plaster',
  'brick',
  'planks',
  'tiles',
  'stone',
  'metal',
  'asphalt',
  'paving',
  'grass',
  'soil',
  'leaves',
  'needles',
  'blades',
] as const;

export type SurfaceLayer = (typeof SURFACE_LAYERS)[number];

/**
 * Kolik jednotek světa pokryje jedno opakování; jednotka odpovídá zhruba dvěma metrům.
 * Stěny mají míru společnou, aby ji shader nemusel hledat v tabulce.
 */
export const REPEAT = { wall: 2, asphalt: 3.2, paving: 2, meadow: 3.6 } as const;

export const layerOf = (name: SurfaceLayer): number => SURFACE_LAYERS.indexOf(name);

export const SURFACE_SIZE = 512;
const SHARPNESS_ASIDE = 4;

/**
 * Každá vrstva: r a g jsou sklon reliéfu, b je světlost (0,5 = beze změny) a a je lesk.
 * Všechno se opakuje bez švu, protože šum má pevnou periodu.
 */
const BAKE = /* glsl */ `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  uniform int uLayer;

  float dice(vec2 cell) {
    vec3 p = fract(vec3(cell.xyx) * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float wave(vec2 p, vec2 period) {
    vec2 i = floor(p);
    vec2 f = p - i;
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 a = mod(i, period);
    vec2 b = mod(i + 1.0, period);
    return mix(mix(dice(a), dice(vec2(b.x, a.y)), f.x), mix(dice(vec2(a.x, b.y)), dice(b), f.x), f.y);
  }
  float fbm(vec2 uv, vec2 cells) {
    float sum = 0.0;
    float gain = 0.5;
    for (int i = 0; i < 5; i++) {
      sum += wave(uv * cells, cells) * gain;
      cells *= 2.0;
      gain *= 0.5;
    }
    return sum / 0.96875;
  }
  // Nejbližší zrnko: vzdálenost a jeho náhodné číslo.
  vec2 grains(vec2 uv, float cells) {
    vec2 p = uv * cells;
    vec2 i = floor(p);
    vec2 best = vec2(9.0, 0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 cell = i + vec2(x, y);
      vec2 at = mod(cell, cells);
      vec2 spot = cell + 0.15 + 0.7 * vec2(dice(at), dice(at + 91.7));
      float away = length(p - spot);
      if (away < best.x) best = vec2(away, dice(at + 47.1));
    }
    return best;
  }
  // Zdivo: x výška, y číslo kusu, z = 1 ve spáře.
  vec3 bond(vec2 uv, vec2 count, float joint, float round_) {
    vec2 p = uv * count;
    float row = floor(p.y);
    p.x += 0.5 * mod(row, 2.0);
    vec2 cell = vec2(mod(floor(p.x), count.x), row);
    vec2 inside = fract(p);
    vec2 edge = min(inside, 1.0 - inside) * (count.y / count);
    float gap = min(edge.x, edge.y);
    return vec3(smoothstep(joint, joint + round_, gap), dice(cell), 1.0 - smoothstep(joint * 0.7, joint + 0.02, gap));
  }

  // x = výška, y = světlost, z = lesk
  vec3 surfaceAt(vec2 uv) {
    if (uLayer == 0) {
      float rough = fbm(uv, vec2(24.0));
      float trowel = fbm(uv + vec2(fbm(uv, vec2(4.0)) * 0.06, 0.0), vec2(7.0, 5.0));
      float stain = fbm(uv, vec2(9.0, 2.0));
      return vec3(rough * 0.35 + trowel * 0.4, 0.5 + (trowel - 0.5) * 0.12 + (stain - 0.5) * 0.12, 0.12);
    }
    if (uLayer == 1) {
      vec3 wall = bond(uv, vec2(10.0, 30.0), 0.09, 0.12);
      float rough = fbm(uv, vec2(40.0));
      float tone = 0.5 + (wall.y - 0.5) * 0.3 + (rough - 0.5) * 0.22;
      return vec3(wall.x * 0.75 + rough * 0.22, mix(tone, 0.8, wall.z * 0.72), 0.1);
    }
    if (uLayer == 2) {
      float row = floor(uv.y * 12.0);
      float inside = fract(uv.y * 12.0);
      float shift = dice(vec2(row, 3.0));
      float seam = abs(fract(uv.x + shift) - 0.5);
      float grain = fbm(vec2(uv.x, uv.y + shift), vec2(3.0, 64.0));
      float lap = 1.0 - inside;
      float cut = smoothstep(0.0, 0.0025, seam);
      return vec3(lap * 0.9 * cut + grain * 0.12,
        0.5 + (dice(vec2(row, floor(uv.x + shift + 0.5))) - 0.5) * 0.09 + (grain - 0.5) * 0.18
          - smoothstep(0.8, 1.0, inside) * 0.3 - (1.0 - cut) * 0.2, 0.2);
    }
    if (uLayer == 3) {
      vec2 p = uv * 10.0;
      float row = floor(p.y);
      p.x += 0.5 * mod(row, 2.0);
      vec2 inside = fract(p);
      float each = dice(vec2(mod(floor(p.x), 10.0), row));
      float barrel = sqrt(max(0.0, 1.0 - pow(abs(inside.x * 2.0 - 1.0), 2.4)));
      float rough = fbm(uv, vec2(36.0));
      float drop_ = smoothstep(0.0, 0.12, inside.y);
      return vec3((barrel * 0.8 + (1.0 - inside.y) * 0.6) * mix(0.4, 1.0, drop_) + rough * 0.08,
        0.52 + (each - 0.5) * 0.24 + (rough - 0.5) * 0.24 - (1.0 - drop_) * 0.26 - (1.0 - barrel) * 0.22, 0.22);
    }
    if (uLayer == 4) {
      vec3 wall = bond(uv, vec2(4.0, 6.0), 0.026, 0.06);
      float rough = fbm(uv, vec2(18.0));
      return vec3(wall.x * 0.8 + rough * 0.4,
        0.5 + (wall.y - 0.5) * 0.16 + (rough - 0.5) * 0.24 - wall.z * 0.2, 0.14);
    }
    if (uLayer == 5) {
      float inside = fract(uv.x * 5.0);
      float rib = smoothstep(0.07, 0.03, abs(inside - 0.5));
      float brushed = fbm(uv, vec2(90.0, 3.0));
      return vec3(rib, 0.5 + (brushed - 0.5) * 0.14 + rib * 0.06
        - smoothstep(0.03, 0.0, abs(abs(inside - 0.5) - 0.09)) * 0.12, 0.6);
    }
    if (uLayer == 6) {
      vec2 stone = grains(uv, 74.0);
      vec2 fine = grains(uv + 0.37, 128.0);
      float pebble = 1.0 - smoothstep(0.15, 0.55, stone.x);
      float worn = fbm(uv, vec2(5.0));
      // Trhliny: úzký hřbet dvou šumů, jen v některých místech.
      float ridge = abs(fbm(uv, vec2(3.0)) - 0.5);
      float crack = (1.0 - smoothstep(0.0, 0.006, ridge)) * smoothstep(0.52, 0.6, fbm(uv + 0.31, vec2(4.0)));
      return vec3(pebble * 0.55 + (1.0 - fine.x) * 0.3 - crack * 0.9,
        0.5 + (stone.y - 0.5) * pebble * 0.42 + (fine.y - 0.5) * 0.16 + (worn - 0.5) * 0.2 - crack * 0.24, 0.24 + worn * 0.16);
    }
    if (uLayer == 7) {
      vec3 wall = bond(uv, vec2(5.0, 8.0), 0.026, 0.05);
      float rough = fbm(uv, vec2(30.0));
      return vec3(wall.x * 0.7 + rough * 0.24,
        0.5 + (wall.y - 0.5) * 0.17 + (rough - 0.5) * 0.18 - wall.z * 0.2, 0.2);
    }
    if (uLayer == 8) {
      // Stébla: hodně protažený šum, natočený podle trsu.
      float clump = fbm(uv, vec2(9.0));
      vec2 bent = uv + vec2(clump, wave(uv * 11.0, vec2(11.0))) * 0.045;
      float blades = fbm(bent, vec2(96.0, 26.0)) * 0.6 + fbm(bent.yx + 0.2, vec2(88.0, 30.0)) * 0.4;
      float tall = smoothstep(0.32, 0.7, blades);
      return vec3(tall * 0.9 + clump * 0.5,
        0.5 + (tall - 0.5) * 0.24 + (clump - 0.5) * 0.24, 0.1);
    }
    if (uLayer == 10) {
      // Trs listů od středu ven; vnitřní leží navrchu.
      vec3 best = vec3(0.0);
      for (int i = 27; i >= 0; i--) {
        float n = float(i);
        float turn = n * 2.4 + dice(vec2(n, 1.0)) * 0.7;
        vec2 out_ = vec2(cos(turn), sin(turn));
        vec2 stalk = 0.5 + out_ * sqrt(n / 28.0) * 0.3;
        float bend = turn + (dice(vec2(n, 2.0)) - 0.5) * 1.5;
        vec2 way = vec2(cos(bend), sin(bend));
        vec2 from = uv - stalk;
        float long_ = dot(from, way) / (0.125 + 0.035 * dice(vec2(n, 3.0)));
        float side = dot(from, vec2(-way.y, way.x));
        float wide = 0.056 * max(0.0, 1.0 - long_ * long_) * (1.15 - long_ * 0.35);
        float inside = wide - abs(side);
        if (inside > 0.0) {
          float rib = smoothstep(0.004, 0.0, abs(side));
          best = vec3(0.3 + (1.0 - n / 28.0) * 0.4 + inside * 4.0 - rib * 0.1,
            0.36 + dice(vec2(n, 4.0)) * 0.2 + (1.0 - n / 28.0) * 0.06 + rib * 0.09 + long_ * 0.05,
            smoothstep(0.0, 0.006, inside));
        }
      }
      return best.z > 0.0 ? best : vec3(0.0, 0.42, 0.0);
    }
    if (uLayer == 11) {
      // Smrková větev: hlavní prut a postranní proutky s jehlicemi.
      vec3 best = vec3(0.0, 0.4, 0.0);
      for (int i = 0; i < 17; i++) {
        float n = float(i);
        bool isStem = i == 16;
        float sign_ = mod(n, 2.0) * 2.0 - 1.0;
        vec2 stalk = isStem ? vec2(0.5, 0.04) : vec2(0.5, 0.06 + n * 0.047);
        float lean = isStem ? 0.0 : sign_ * (0.95 - n * 0.022);
        vec2 way = vec2(sin(lean), cos(lean));
        float reach = isStem ? 0.9 : 0.4 * (1.0 - n * 0.045) * (0.85 + 0.3 * dice(vec2(n, 6.0)));
        vec2 from = uv - stalk;
        float long_ = dot(from, way) / reach;
        float side = abs(dot(from, vec2(-way.y, way.x)));
        float comb = 0.62 + 0.38 * sin((long_ * reach - side * 0.7) * 260.0);
        float wide = 0.05 * comb * smoothstep(1.0, 0.75, long_) * step(0.0, long_);
        float inside = wide - side;
        if (inside > 0.0) {
          best = vec3(0.4 + inside * 8.0, 0.38 + long_ * 0.16 + comb * 0.06 - smoothstep(0.006, 0.0, side) * 0.1,
            smoothstep(0.0, 0.006, inside));
        }
      }
      return best;
    }
    if (uLayer == 12) {
      // Trs trávy: ohnutá stébla různé výšky.
      vec3 best = vec3(0.0, 0.42, 0.0);
      for (int i = 0; i < 26; i++) {
        float n = float(i);
        float root = 0.5 + (dice(vec2(n, 7.0)) - 0.5) * 0.5;
        float tall = 0.45 + 0.5 * dice(vec2(n, 8.0));
        float lean = (root - 0.5) * 0.7 + (dice(vec2(n, 9.0)) - 0.5) * 0.3;
        float rise = (uv.y - 0.01) / tall;
        float inside = 0.013 * (1.0 - rise) + 0.002 - abs(uv.x - root - lean * rise * rise);
        if (rise > 0.0 && rise < 1.0 && inside > 0.0) {
          best = vec3(0.4 + inside * 10.0, 0.34 + rise * 0.2 + dice(vec2(n, 5.0)) * 0.1,
            smoothstep(0.0, 0.004, inside));
        }
      }
      return best;
    }
    vec2 clod = grains(uv, 34.0);
    float rough = fbm(uv, vec2(14.0));
    float lump = 1.0 - smoothstep(0.1, 0.7, clod.x);
    return vec3(lump * 0.4 + rough * 0.7,
      0.5 + (clod.y - 0.5) * lump * 0.18 + (rough - 0.5) * 0.36, 0.08);
  }

  void main() {
    const float STEP = 1.0 / ${SURFACE_SIZE.toFixed(1)};
    vec3 here = surfaceAt(vUv);
    float right = surfaceAt(fract(vUv + vec2(STEP, 0.0))).x;
    float up = surfaceAt(fract(vUv + vec2(0.0, STEP))).x;
    vec2 slope = clamp((here.x - vec2(right, up)) * 1.6, -1.0, 1.0);
    outColor = vec4(slope * 0.5 + 0.5, clamp(here.y, 0.0, 1.0), here.z);
  }
`;

function createTarget(): WebGLArrayRenderTarget {
  const target = new WebGLArrayRenderTarget(SURFACE_SIZE, SURFACE_SIZE, SURFACE_LAYERS.length, {
    depthBuffer: false,
    generateMipmaps: true,
    magFilter: LinearFilter,
    minFilter: LinearMipmapLinearFilter,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    anisotropy: SHARPNESS_ASIDE,
  });
  return target;
}

const target = createTarget();

/** Textura se všemi povrchy; prázdná, dokud neproběhne `bakeSurfaces`. */
export const surfaceTexture = target.texture;

/** Vykreslí povrchy na grafické kartě. Trvá zlomek snímku a nic se kvůli tomu nestahuje. */
export function bakeSurfaces(gl: WebGLRenderer): void {
  const material = new RawShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { uLayer: { value: 0 } },
    vertexShader: /* glsl */ `
      in vec3 position;
      in vec2 uv;
      out vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: BAKE,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new Scene().add(quad);
  const camera = new OrthographicCamera();
  const { toneMapping } = gl;
  const before = gl.getRenderTarget();
  gl.toneMapping = NoToneMapping;
  for (let layer = 0; layer < SURFACE_LAYERS.length; layer++) {
    const uniform = material.uniforms.uLayer;
    if (uniform) uniform.value = layer;
    gl.setRenderTarget(target, layer);
    gl.render(scene, camera);
  }
  gl.setRenderTarget(before);
  gl.toneMapping = toneMapping;
  quad.geometry.dispose();
  material.dispose();
}
