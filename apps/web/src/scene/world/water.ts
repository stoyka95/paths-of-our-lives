import {
  BufferAttribute,
  BufferGeometry,
  Color,
  MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { shared } from '../kit/materials.ts';
import { hazeInSky, SKY_GLSL, skyUniforms } from '../kit/skyShader.ts';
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

function patchWater(shader: WebGLProgramParametersWithUniforms): void {
  Object.assign(shader.uniforms, shared, skyUniforms, {
    uDeep: { value: new Color(WATER.deep) },
    uFoam: { value: new Color(WATER.foam) },
  });
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute float aDepth;
      varying float vDepth;
      varying vec2 vSpot;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vDepth = aDepth;
      vSpot = position.xz;`,
    );
  shader.fragmentShader = hazeInSky(shader.fragmentShader)
    .replace(
      '#include <common>',
      `#include <common>
      varying float vDepth;
      varying vec2 vSpot;
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      ${SKY_GLSL}
      // Vlnka drobnější než pár pixelů by v dálce dělala pruhy, proto zmizí dřív.
      vec2 ripple(vec2 p, float t, float pixel) {
        vec2 g = vec2(0.0);
        g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.55 + t * 0.9);
        g += vec2(-0.5, 0.87) * cos(dot(p, vec2(-0.5, 0.87)) * 0.93 + t * 1.3) * 0.7;
        g += vec2(0.95, -0.3) * cos(dot(p, vec2(0.95, -0.3)) * 1.7 + t * 1.9) * 0.45 * smoothstep(0.9, 0.3, pixel);
        g += vec2(0.2, 0.98) * cos(dot(p, vec2(0.2, 0.98)) * 3.1 + t * 2.6) * 0.3 * smoothstep(0.5, 0.15, pixel);
        return g;
      }`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float depthMix = smoothstep(0.0, 34.0, vDepth);
      diffuseColor.rgb = mix(diffuseColor.rgb, uDeep, depthMix);
      float drift = sin(vSpot.x * 0.21 + uTime * 0.3) + sin(vSpot.y * 0.17 - uTime * 0.2);
      float wash = vDepth - 1.6 + drift * 0.5;
      float edge = 1.0 - smoothstep(0.0, 0.9, abs(wash - 0.2));
      float second = 1.0 - smoothstep(0.0, 0.35, abs(wash - 2.6 - 0.7 * sin(uTime * 0.6)));
      diffuseColor.rgb = mix(diffuseColor.rgb, uFoam, clamp(edge * 0.85 + second * 0.4, 0.0, 0.9));`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      float calm = smoothstep(150.0, 25.0, length(vViewPosition));
      vec2 tiltedness = ripple(vSpot, uTime, max(fwidth(vSpot.x), fwidth(vSpot.y))) * 0.055 * calm;
      normal = normalize((viewMatrix * vec4(-tiltedness.x, 1.0, -tiltedness.y, 0.0)).xyz);`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      vec3 eye = inverseTransformDirection(normalize(vViewPosition), viewMatrix);
      vec3 top = inverseTransformDirection(normal, viewMatrix);
      float grazing = pow(1.0 - max(dot(eye, top), 0.0), 3.0);
      float mirror = 0.06 + 0.62 * grazing;
      diffuseColor.rgb *= 1.0 - mirror * 0.7;
      totalEmissiveRadiance += skyAt(reflect(-eye, top)) * mirror * 0.8;`,
    );
}

export const waterMaterial = new MeshStandardMaterial({
  color: WATER.shallow,
  roughness: 0.24,
  metalness: 0,
});
waterMaterial.onBeforeCompile = patchWater;
