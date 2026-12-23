import { Color, PlaneGeometry, ShaderMaterial } from 'three';
import { shared } from '../kit/materials.ts';
import { AIR } from '../palette.ts';
import { Swarm, swarmBox, swarmGeometry, WRAP } from './Swarm.tsx';

const geometry = swarmGeometry(new PlaneGeometry(1, 1), 620, 53);
const material = new ShaderMaterial({
  uniforms: {
    ...swarmBox(46, 15, 40),
    uTime: shared.uTime,
    uRain: shared.uRain,
    uTint: { value: new Color(AIR.rain) },
  },
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute vec4 aSeed;
    uniform float uTime;
    uniform float uRain;
    varying float vAlpha;
    varying float vAlong;
    ${WRAP}
    void main() {
      vAlong = uv.y;
      vec3 way = vec3(1.6, -17.0 - aSeed.w * 5.0, 0.6);
      vec3 spot = wrapped(aSeed.xyz * uBox + way * uTime);
      vec4 low = viewMatrix * vec4(spot, 1.0);
      vec4 high = viewMatrix * vec4(spot - way * 0.034, 1.0);
      vec2 along = normalize(high.xy - low.xy + vec2(0.0, 0.0001));
      vec4 seen = mix(low, high, uv.y);
      seen.xy += vec2(along.y, -along.x) * position.x * 0.038;
      // Kapka těsně před kamerou by přeškrtla celý obraz.
      vAlpha = smoothstep(4.0, 9.0, -seen.z) * step(aSeed.w, uRain) * uRain;
      gl_Position = projectionMatrix * seen;
    }`,
  fragmentShader: /* glsl */ `
    varying float vAlpha;
    varying float vAlong;
    uniform vec3 uTint;
    void main() {
      gl_FragColor = vec4(uTint, vAlpha * 0.62 * (1.0 - vAlong));
      #include <colorspace_fragment>
    }`,
});

/** Krátká přeháňka na konci léta. */
export const Rain = () => (
  <Swarm
    geometry={geometry}
    material={material}
    isOut={() => shared.uRain.value > 0.03}
    renderOrder={13}
  />
);
