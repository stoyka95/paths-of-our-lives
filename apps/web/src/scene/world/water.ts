import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
} from 'three';
import { CLOUDS, SPECKLE, shared } from '../kit/materials.ts';
import { SKY_GLSL, skyUniforms } from '../kit/skyShader.ts';
import { WATER } from '../palette.ts';
import { pondEdge, shore, WATER_LEVEL } from './terrain.ts';

const STEP = 4;

/** Hladina moře a jezírek; hloubka ve vrcholech řídí barvu a pěnu u břehu. */
export function waterGeometry(): BufferGeometry {
  const positions: number[] = [];
  const depths: number[] = [];
  const index: number[] = [];
  const add = (x0: number, z0: number, x1: number, z1: number, step: number, sea: boolean) => {
    const columns = Math.round((x1 - x0) / step);
    const rows = Math.round((z1 - z0) / step);
    const base = positions.length / 3;
    const depth = (x: number, z: number) => (sea ? -shore(x, z) : -pondEdge(x, z) * 1.6);
    for (let i = 0; i <= columns; i++) {
      for (let j = 0; j <= rows; j++) {
        const [x, z] = [x0 + i * step, z0 + j * step];
        positions.push(x, WATER_LEVEL, z);
        depths.push(depth(x, z));
      }
    }
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        if (depth(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step) < -step * 1.5) continue;
        const a = base + i * (rows + 1) + j;
        index.push(a, a + 1, a + rows + 2, a, a + rows + 2, a + rows + 1);
      }
    }
  };
  add(-120, 60, 240, 280, STEP, true);
  add(-120, -340, 40, 60, 8, true);
  add(34, 34, 70, 70, 2, false);
  add(196, 56, 216, 76, 1.5, false);
  add(140, 158, 174, 192, 2, false);
  // Vzdálené moře až do mlhy jako několik velkých ploch.
  const far = (x0: number, z0: number, x1: number, z1: number) => {
    const base = positions.length / 3;
    positions.push(
      x0,
      WATER_LEVEL,
      z0,
      x0,
      WATER_LEVEL,
      z1,
      x1,
      WATER_LEVEL,
      z1,
      x1,
      WATER_LEVEL,
      z0,
    );
    depths.push(80, 80, 80, 80);
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  far(-620, -340, -120, 900);
  far(-120, 280, 240, 900);
  far(240, 280, 900, 900);

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('aDepth', new BufferAttribute(new Float32Array(depths), 1));
  geometry.setAttribute(
    'normal',
    new BufferAttribute(
      new Float32Array(positions.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setIndex(index);
  return geometry;
}

/**
 * Hladina má vlastní krátký shader. Úprava materiálu z knihovny se na Windows překládala
 * tři sekundy a zdržovala první zobrazení mapy.
 */
export const waterMaterial = new ShaderMaterial({
  uniforms: {
    ...UniformsUtils.clone(UniformsLib.fog),
    ...skyUniforms,
    uTime: shared.uTime,
    uNight: shared.uNight,
    uCloud: shared.uCloud,
    uNoise: shared.uNoise,
    uShallow: { value: new Color(WATER.shallow) },
    uMiddle: { value: new Color(WATER.middle) },
    uDeep: { value: new Color(WATER.deep) },
    uFoam: { value: new Color(WATER.foam) },
  },
  fog: true,
  transparent: true,
  vertexShader: /* glsl */ `
    attribute float aDepth;
    varying float vDepth;
    varying vec3 vSpot;
    void main() {
      vDepth = aDepth;
      vSpot = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying float vDepth;
    varying vec3 vSpot;
    uniform float uTime;
    uniform float uNight;
    uniform float uCloud;
    uniform vec3 uShallow;
    uniform vec3 uMiddle;
    uniform vec3 uDeep;
    uniform vec3 uFoam;
    uniform float fogNear;
    uniform float fogFar;
    ${SKY_GLSL}
    ${SPECKLE}
    ${CLOUDS}
    void main() {
      vec2 p = vSpot.xz;
      vec3 toEye = cameraPosition - vSpot;
      float far = length(toEye);
      toEye /= far;
      float pixel = max(fwidth(p.x), fwidth(p.y));

      // Dlouhé vlny jsou vidět i z výšky, drobné zmizí dřív, než by zrnily.
      vec2 bend = vec2(speckle(p * 0.05 + uTime * 0.03), speckle(p * 0.05 + 40.0 - uTime * 0.025));
      vec2 q = p + bend * 9.0;
      vec2 slope = vec2(0.8, 0.6) * cos(dot(q, vec2(0.8, 0.6)) * 0.55 + uTime * 0.9);
      // Pravidelné vlny by z výšky tvořily mřížku, proto tam zmizí a zůstanou pruhy větru.
      slope *= smoothstep(1.1, 0.35, pixel);
      slope += smoothstep(1.1, 0.35, pixel) * vec2(-0.5, 0.87) * cos(dot(q, vec2(-0.5, 0.87)) * 0.93 + uTime * 1.3) * 0.7;
      slope += vec2(0.95, -0.3) * cos(dot(q, vec2(0.95, -0.3)) * 1.7 + uTime * 1.9) * 0.45
        * smoothstep(0.9, 0.3, pixel);
      float fine = smoothstep(0.12, 0.04, pixel);
      if (fine > 0.0) {
        slope += (vec2(speckle(q * 2.3 + uTime * 0.8), speckle(q * 2.3 + 17.0 - uTime * 0.7)) - 0.5)
          * 1.6 * fine;
      }
      vec3 top = normalize(vec3(-slope.x * 0.06, 1.0, -slope.y * 0.06));

      // Barva podle hloubky, rozbitá proudy, aby moře nebylo jednolitá plocha.
      float depth = vDepth + (bend.x - 0.5) * 9.0 * smoothstep(1.0, 12.0, vDepth);
      vec3 tone = mix(uShallow, uMiddle, smoothstep(0.4, 9.0, depth));
      tone = mix(tone, uDeep, smoothstep(7.0, 40.0, depth));
      tone *= 1.0 - uCloud * cloudCover(p);
      // Vítr kreslí na hladinu dlouhé světlé pruhy, ty dělají moře mořem i z výšky.
      vec2 wind = vec2(dot(p, vec2(0.86, 0.5)), dot(p, vec2(-0.5, 0.86)));
      float streak = speckle(vec2(wind.x * 0.035 + uTime * 0.03, wind.y * 0.16) + bend * 0.8);
      float ripple = speckle(vec2(wind.x * 0.16 + uTime * 0.1, wind.y * 0.5) + bend * 2.0);
      tone *= 0.9 + 0.22 * streak * smoothstep(1.0, 6.0, vDepth) + (ripple - 0.5) * 0.1;
      vec3 light = uSunColor * (0.25 + 0.85 * uSunWay.y) + mix(uHaze, uZenith, 0.35) * 0.32;
      vec3 color = tone * light;

      // Odraz oblohy sílí k obzoru, slunce se láme do třpytu.
      float grazing = pow(1.0 - max(dot(toEye, top), 0.0), 4.0);
      vec3 mirrored = reflect(-toEye, top);
      mirrored.y = abs(mirrored.y);
      color = mix(color, skyAt(mirrored), 0.05 + 0.6 * grazing);
      float glint = pow(max(dot(mirrored, uSunWay), 0.0), 220.0);
      float sparkle = fine > 0.0 ? smoothstep(0.62, 0.8, speckle(q * 3.1 + uTime * 0.9)) * fine : 0.0;
      color += uSunColor * (glint * 0.9 + sparkle * 0.16 * (1.0 - uNight));

      float foam = 0.0;
      if (vDepth < 11.0) {
        // Dvě vlny běží k břehu a tříští se o okraj.
        float ragged = speckle(p * 0.9 + uTime * 0.12) * 1.1 + speckle(p * 0.23) * 1.3;
        float shoreline = 1.0 - smoothstep(0.15, 0.95, vDepth - 0.2 - ragged * 0.55);
        float run = fract(vDepth * 0.16 + uTime * 0.07 + ragged * 0.07);
        float crest = smoothstep(0.86, 0.97, run) * (1.0 - smoothstep(0.97, 1.0, run))
          * (1.0 - smoothstep(5.0, 11.0, vDepth)) * smoothstep(0.35, 0.6, speckle(p * 0.5 + 9.0));
        foam = min(shoreline * 0.85 + crest * 0.75, 0.92);
      } else {
        // Bílé hřebínky na volném moři
        float caps = smoothstep(0.74, 0.86, ripple * 0.62 + streak * 0.38);
        if (caps > 0.0) {
          foam = caps * 0.5 * smoothstep(0.5, 0.75, speckle(p * 0.55 - uTime * 0.25))
            * smoothstep(11.0, 20.0, vDepth);
        }
      }
      color = mix(color, uFoam * light * 0.86, foam);

      color = mix(color, skyAt(-toEye), smoothstep(fogNear, fogFar, far));
      gl_FragColor = vec4(color, clamp(0.42 + depth * 0.16 + foam, 0.0, 1.0));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
