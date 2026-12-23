import { AdditiveBlending, Color, PlaneGeometry, ShaderMaterial } from 'three';
import { shared } from '../kit/materials.ts';
import { AIR } from '../palette.ts';
import { Swarm, swarmBox, swarmGeometry, WRAP } from './Swarm.tsx';

const geometry = swarmGeometry(new PlaneGeometry(1, 1), 70, 17);
const material = new ShaderMaterial({
  uniforms: {
    ...swarmBox(38, 2.6, 34),
    uTime: shared.uTime,
    uNight: shared.uNight,
    uGlow: { value: new Color(AIR.firefly) },
  },
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute vec4 aSeed;
    uniform float uTime;
    varying vec2 vSpot;
    varying float vPower;
    ${WRAP}
    void main() {
      vSpot = uv * 2.0 - 1.0;
      float t = uTime * 0.5 + aSeed.w * 60.0;
      vec3 spot = aSeed.xyz * uBox;
      spot += vec3(sin(t) + sin(t * 2.3) * 0.4, 0.0, cos(t * 0.8) + sin(t * 1.9) * 0.4);
      spot = wrapped(spot);
      spot.y = 0.4 + aSeed.y * 1.6 + sin(t * 1.7) * 0.25;
      // Každá bliká vlastním tempem a většinu času je zhasnutá.
      vPower = smoothstep(0.1, 0.9, sin(uTime * (0.9 + aSeed.x) + aSeed.w * 40.0));
      vec4 seen = viewMatrix * vec4(spot, 1.0);
      seen.xy += position.xy * 0.34 * step(0.02, vPower);
      gl_Position = projectionMatrix * seen;
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vSpot;
    varying float vPower;
    uniform float uNight;
    uniform vec3 uGlow;
    void main() {
      float near = max(0.0, 1.0 - length(vSpot));
      float core = smoothstep(0.72, 0.9, near);
      gl_FragColor = vec4(uGlow * (near * near * 0.7 + core * 1.6) * vPower * uNight, 1.0);
    }`,
});

/** Světlušky vylétnou, jakmile se setmí. */
export const Fireflies = () => (
  <Swarm
    geometry={geometry}
    material={material}
    isOut={() => shared.uNight.value > 0.15}
    renderOrder={14}
  />
);
