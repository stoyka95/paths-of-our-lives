import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  type Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { shared } from '../kit/materials.ts';
import { AIR } from '../palette.ts';
import { sceneClock } from '../stage/clock.ts';
import { useStage } from '../stage/store.ts';
import type { Traffic } from '../stage/traffic.ts';
import { NEAR_DETAIL, view } from '../stage/view.ts';

const PUFFS = 72;
const LIFE = 0.75;
/** Obláček každých tolik ujetých metrů, takže stojící auto nepráší. */
const EVERY = 0.75;
const REAR = 0.62;
const TRACK = 0.3;
/** Delší skok je nové zaparkování, ne jízda. */
const JUMP = 3;

const material = new ShaderMaterial({
  uniforms: { uTime: shared.uTime, uTint: { value: new Color(AIR.dust) } },
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute vec4 aPuff;
    uniform float uTime;
    varying vec2 vSpot;
    varying float vAlpha;
    void main() {
      vSpot = uv * 2.0 - 1.0;
      float age = (uTime - aPuff.z) / ${LIFE.toFixed(2)};
      float isAlive = step(0.0, age) * step(age, 1.0);
      vAlpha = (1.0 - age) * smoothstep(0.0, 0.12, age) * 0.34;
      vec4 seen = viewMatrix * vec4(aPuff.x, 0.2 + age * (0.2 + aPuff.w * 0.25), aPuff.y, 1.0);
      seen.xy += position.xy * (0.2 + age * (0.5 + aPuff.w * 0.4)) * isAlive;
      gl_Position = projectionMatrix * seen;
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vSpot;
    varying float vAlpha;
    uniform vec3 uTint;
    void main() {
      float near = max(0.0, 1.0 - length(vSpot));
      gl_FragColor = vec4(uTint, vAlpha * smoothstep(0.0, 0.7, near));
      #include <colorspace_fragment>
    }`,
});

function puffGeometry() {
  const plane = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  geometry.instanceCount = PUFFS;
  const puffs = new InstancedBufferAttribute(new Float32Array(PUFFS * 4).fill(-10), 4);
  puffs.setUsage(DynamicDrawUsage);
  geometry.setAttribute('aPuff', puffs);
  return { geometry, puffs };
}

/** Lehký prach za koly; ukazuje, které auto jede a jak rychle. */
export function Dust({ traffic }: { traffic: Traffic }) {
  const mesh = useRef<Mesh>(null);
  const { geometry, puffs } = useMemo(puffGeometry, []);
  const next = useRef(0);
  const last = useRef(new Map<string, { x: number; z: number; since: number }>());

  useFrame(() => {
    if (!mesh.current) return;
    const { time } = sceneClock;
    mesh.current.visible = view.distance < NEAR_DETAIL;
    for (const { id } of useStage.getState().cars) {
      const pose = traffic.poseOf(id, time);
      if (!pose) continue;
      const before = last.current.get(id);
      const moved = before ? Math.hypot(pose.x - before.x, pose.z - before.z) : 0;
      const isJump = moved > JUMP;
      let since = isJump ? 0 : (before?.since ?? 0) + moved;
      if (since > EVERY) {
        since = 0;
        const i = next.current;
        next.current = (i + 1) % PUFFS;
        const side = i % 2 === 0 ? TRACK : -TRACK;
        puffs.setXYZW(
          i,
          pose.x - pose.dx * REAR - pose.dz * side,
          pose.z - pose.dz * REAR + pose.dx * side,
          time,
          (i * 0.618) % 1,
        );
        puffs.needsUpdate = true;
      }
      last.current.set(id, { x: pose.x, z: pose.z, since });
    }
  });

  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={11}
    />
  );
}
