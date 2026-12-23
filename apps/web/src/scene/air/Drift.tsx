import { Color, DoubleSide, PlaneGeometry, ShaderMaterial } from 'three';
import { shared } from '../kit/materials.ts';
import { FOLIAGE } from '../palette.ts';
import { Swarm, swarmBox, swarmGeometry, WRAP } from './Swarm.tsx';

const geometry = swarmGeometry(new PlaneGeometry(0.15, 0.1), 110, 41);
const material = new ShaderMaterial({
  uniforms: {
    uTime: shared.uTime,
    uSeason: shared.uSeason,
    ...swarmBox(44, 11, 38),
    uBlossom: { value: new Color(FOLIAGE.blossom) },
    uGold: { value: new Color(FOLIAGE.gold) },
    uRed: { value: new Color(FOLIAGE.red) },
  },
  side: DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec4 aSeed;
    uniform float uTime;
    uniform vec2 uSeason;
    uniform vec3 uBlossom;
    uniform vec3 uGold;
    uniform vec3 uRed;
    varying vec3 vTone;
    ${WRAP}
    void main() {
      float t = uTime + aSeed.w * 40.0;
      vec3 way = vec3(1.1 + aSeed.x * 0.5, -0.55 - aSeed.y * 0.35, 0.35);
      vec3 spot = aSeed.xyz * uBox + way * uTime;
      spot.x += sin(t * 1.3) * 0.5;
      spot.z += cos(t * 0.9) * 0.5;
      vec3 at = wrapped(spot);
      float high = at.y - uCenter.y;
      // Lístek vznikne nad scénou a u země zmizí, nikdy neblikne uprostřed obrazu.
      float shown = smoothstep(0.0, 0.8, high) * smoothstep(uBox.y, uBox.y - 1.5, high);
      shown *= step(aSeed.w, max(uSeason.x * 0.8, uSeason.y));
      float a = t * (1.2 + aSeed.y);
      float b = t * 1.7 + aSeed.x * 6.0;
      vec3 p = position * shown;
      p = vec3(p.x, p.y * cos(b), p.y * sin(b));
      p = vec3(p.x * cos(a) - p.z * sin(a), p.y, p.x * sin(a) + p.z * cos(a));
      vTone = uSeason.x > uSeason.y ? uBlossom : mix(uGold, uRed, aSeed.z);
      vTone *= 0.8 + 0.3 * abs(sin(b));
      gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vTone;
    void main() {
      gl_FragColor = vec4(vTone, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** Na jaře poletují okvětní lístky, na podzim listí. */
export const Drift = () => (
  <Swarm
    geometry={geometry}
    material={material}
    isOut={() => Math.max(shared.uSeason.value.x, shared.uSeason.value.y) > 0.05}
  />
);
