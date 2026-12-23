import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  type Points,
  ShaderMaterial,
} from 'three';
import { prefersReducedMotion } from '../../ui/motion.ts';
import { seeded } from '../kit/random.ts';
import { PARTY } from '../palette.ts';
import { sceneClock } from '../stage/clock.ts';
import { useStage } from '../stage/store.ts';

const SHELLS = 7;
const SPARKS = 110;
/** Mezi kamerou a hotelem; závěrečný záběr nebe neukazuje. */
const PLACE = { x: 32, z: 212, wide: 36, deep: 14, low: 9.5, high: 12.5 } as const;

/** Jiskry všech raket v jediné geometrii; let počítá grafická karta. */
function sparkGeometry(): BufferGeometry {
  const random = seeded(21);
  const count = SHELLS * SPARKS;
  const directions = new Float32Array(count * 3);
  const shells = new Float32Array(count * 4);
  const tints = new Float32Array(count * 3);
  const color = new Color();
  for (let shell = 0; shell < SHELLS; shell++) {
    const home = [
      PLACE.x + (random() - 0.5) * PLACE.wide,
      PLACE.low + random() * (PLACE.high - PLACE.low),
      PLACE.z + (random() - 0.5) * PLACE.deep,
      shell / SHELLS,
    ];
    color.set(PARTY.sparks[shell % PARTY.sparks.length] ?? '#ffffff');
    for (let i = 0; i < SPARKS; i++) {
      const at = shell * SPARKS + i;
      // Rovnoměrně po kouli, aby výbuch vypadal kulatě ze všech stran.
      const y = 1 - (2 * (i + 0.5)) / SPARKS;
      const ring = Math.sqrt(1 - y * y);
      const angle = i * 2.39996;
      const power = 0.86 + random() * 0.2;
      directions.set(
        [Math.cos(angle) * ring * power, y * power, Math.sin(angle) * ring * power],
        at * 3,
      );
      shells.set(home, at * 4);
      color.toArray(tints, at * 3);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(directions, 3));
  geometry.setAttribute('aShell', new BufferAttribute(shells, 4));
  geometry.setAttribute('aTint', new BufferAttribute(tints, 3));
  return geometry;
}

const sparkMaterial = () =>
  new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aShell;
      attribute vec3 aTint;
      uniform float uTime;
      uniform float uScale;
      varying vec3 vTint;
      varying float vPower;
      void main() {
        const float CYCLE = 4.2;
        float clock = uTime / CYCLE + aShell.w;
        float t = fract(clock) * CYCLE;
        float round_ = floor(clock);
        // Každý další výstřel letí jinam.
        vec3 home = aShell.xyz + vec3(sin(round_ * 2.4 + aShell.w * 9.0) * 6.0, sin(round_ * 1.7) * 0.8, 0.0);
        float climb = 0.8;
        float open = max(0.0, t - climb);
        float reach = 3.9 * (1.0 - exp(-open * 2.6));
        vec3 spot = home + position * reach;
        spot.y -= open * open * 0.75;
        // Před výbuchem letí jediná jiskra vzhůru.
        float launch = min(1.0, t / climb);
        if (t < climb) spot = vec3(home.x, mix(0.5, home.y, 1.0 - pow(1.0 - launch, 2.0)), home.z);
        float isLead = step(abs(position.y), 0.02);
        vPower = t < climb ? isLead * 0.8 : (1.0 - smoothstep(0.7, 2.1, open));
        vPower *= t < climb ? 1.0 : 0.75 + 0.25 * sin(open * 34.0 + position.x * 40.0);
        vTint = mix(aTint, vec3(1.0, 0.95, 0.85), t < climb ? 1.0 : exp(-open * 5.0));
        vec4 seen = viewMatrix * vec4(spot, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = uScale * (0.5 + 0.35 * vPower) / -seen.z;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTint;
      varying float vPower;
      void main() {
        float near = max(0.0, 1.0 - length(gl_PointCoord * 2.0 - 1.0));
        float glow = near * near + smoothstep(0.55, 0.8, near);
        if (glow * vPower < 0.01) discard;
        gl_FragColor = vec4(vTint * glow * vPower * 1.5, 1.0);
        #include <colorspace_fragment>
      }`,
  });

/** Ohňostroj nad ostrovem v závěru partie. */
export function Fireworks() {
  const isFinish = useStage((stage) => stage.shot.mode === 'FINISH');
  if (!isFinish || prefersReducedMotion()) return null;
  return <Sparks />;
}

function Sparks() {
  const points = useRef<Points>(null);
  const geometry = useMemo(() => sparkGeometry(), []);
  const material = useMemo(() => sparkMaterial(), []);
  useFrame(({ gl }) => {
    const { uTime, uScale } = material.uniforms;
    if (uTime) uTime.value = sceneClock.time;
    if (uScale) uScale.value = gl.domElement.height;
  });
  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />;
}
