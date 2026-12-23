import { Color, DoubleSide, PlaneGeometry, ShaderMaterial } from 'three';
import { shared } from '../kit/materials.ts';
import { AIR } from '../palette.ts';
import { Swarm, swarmBox, swarmGeometry, WRAP } from './Swarm.tsx';

/** Dvě křídla vedle sebe; uprostřed je tělo, kolem kterého se sklápějí. */
const wings = new PlaneGeometry(0.4, 0.27, 2, 1);
const geometry = swarmGeometry(wings, 22, 29);
const [gold, blue, white] = AIR.butterflies.map((hex) => ({ value: new Color(hex) }));
const material = new ShaderMaterial({
  uniforms: {
    ...swarmBox(36, 2, 30),
    uTime: shared.uTime,
    uSeason: shared.uSeason,
    uGold: gold ?? { value: new Color() },
    uBlue: blue ?? { value: new Color() },
    uWhite: white ?? { value: new Color() },
  },
  side: DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec4 aSeed;
    uniform float uTime;
    uniform vec2 uSeason;
    uniform vec3 uGold;
    uniform vec3 uBlue;
    uniform vec3 uWhite;
    varying vec3 vTone;
    varying vec2 vSpot;
    ${WRAP}
    void main() {
      vSpot = uv * 2.0 - 1.0;
      float t = uTime * 0.55 + aSeed.w * 50.0;
      vec2 around = vec2(sin(t) * 1.6 + sin(t * 2.7) * 0.6, cos(t * 0.8) * 1.4 + sin(t * 2.1) * 0.5);
      // Letí tam, kam se dráha právě stáčí.
      vec2 way = vec2(cos(t) * 1.6 + cos(t * 2.7) * 1.62, -sin(t * 0.8) * 1.12 + cos(t * 2.1) * 1.05);
      vec3 spot = wrapped(aSeed.xyz * uBox + vec3(around.x, 0.0, around.y));
      spot.y = 0.7 + aSeed.y * 0.9 + sin(t * 5.0) * 0.16;
      float flap = 0.25 + sin(uTime * (15.0 + aSeed.x * 6.0) + aSeed.w * 9.0) * 0.95;
      vec3 p = vec3(position.x * cos(flap), abs(position.x) * sin(flap), position.y);
      p *= step(uSeason.y, 0.9 - aSeed.z * 0.6);
      vec2 face = normalize(way + vec2(0.001));
      p = vec3(p.x * -face.y + p.z * face.x, p.y, p.x * face.x + p.z * face.y);
      vTone = aSeed.z < 0.4 ? uGold : aSeed.z < 0.7 ? uBlue : uWhite;
      vTone *= 0.85 + 0.25 * sin(flap);
      gl_Position = projectionMatrix * viewMatrix * vec4(spot + p, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vTone;
    varying vec2 vSpot;
    void main() {
      // Křídlo je dvojice laloků, vepředu větší.
      vec2 p = vec2(abs(vSpot.x), vSpot.y);
      float fore = length((p - vec2(0.55, 0.3)) / vec2(0.46, 0.66));
      float hind = length((p - vec2(0.42, -0.5)) / vec2(0.36, 0.46));
      if (min(fore, hind) > 1.0 && p.x > 0.08) discard;
      gl_FragColor = vec4(p.x < 0.08 ? vec3(0.03) : vTone, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** Motýli poletují nad loukami od jara, dokud se nezačne barvit listí. */
export const Butterflies = () => (
  <Swarm
    geometry={geometry}
    material={material}
    isOut={() => shared.uSeason.value.y < 0.9 && shared.uRain.value < 0.2}
  />
);
