import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  type Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { prefersReducedMotion } from '../../ui/motion.ts';
import { seeded } from '../kit/random.ts';
import { PARTY, PLAYER_HEX } from '../palette.ts';
import { sceneClock } from '../stage/clock.ts';
import { type CelebrationKind, useStage } from '../stage/store.ts';
import type { Traffic } from '../stage/traffic.ts';

const PIECES = 90;
/** Místo pro osm hráčů, kteří slaví zároveň. */
const PLACES = 8;
const SECONDS: Readonly<Record<CelebrationKind, number>> = { confetti: 2.6, hearts: 2.4 };

/** Obdélníčky pro všechny částice; pohyb počítá grafická karta ze stáří oslavy. */
function pieces(count: number, colors: readonly string[], seed: number): InstancedBufferGeometry {
  const plane = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  geometry.instanceCount = count;
  const random = seeded(seed);
  const seeds = new Float32Array(count * 4).map(() => random());
  const tints = new Float32Array(count * 3);
  const color = new Color();
  for (let i = 0; i < count; i++) {
    color.set(colors[i % colors.length] ?? '#ffffff').toArray(tints, i * 3);
  }
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  geometry.setAttribute('aTint', new InstancedBufferAttribute(tints, 3));
  return geometry;
}

const CONFETTI_MOVE = /* glsl */ `
  // Výstřel vzhůru, odpor vzduchu a třepotavý pád.
  float t = max(0.0, uAge - aSeed.w * 0.12);
  float out_ = 1.0 - exp(-t * 3.2);
  float angle = aSeed.x * 6.2832;
  spot = vec3(cos(angle), 0.0, sin(angle)) * (0.3 + aSeed.y * 2.6) * out_;
  spot.y = 1.2 + (0.9 + aSeed.z * 2.7) * out_ - 0.8 * t * t * (0.55 + aSeed.w * 0.5);
  spot.x += sin(t * 5.0 + aSeed.z * 20.0) * 0.16;
  turn = t * (3.0 + aSeed.y * 6.0) + aSeed.x * 6.0;
  // Papírek se natáčí ke světlu hranou, proto se mu mění šířka i jas.
  float flip = cos(t * (5.0 + aSeed.w * 7.0) + aSeed.y * 6.0);
  size = vec2(0.24 * (0.2 + 0.8 * abs(flip)), 0.15);
  vShine = 0.8 + 0.3 * flip;
  vFade = (1.0 - smoothstep(1.9, 2.5, t)) * step(0.02, t);`;

const HEARTS_MOVE = /* glsl */ `
  float t = uAge - aSeed.w * 0.9;
  float rise = clamp(t / 1.5, 0.0, 1.0);
  float angle = aSeed.x * 6.2832;
  spot = vec3(cos(angle), 0.0, sin(angle)) * (0.4 + aSeed.y * 4.0) * (0.6 + rise * 0.7);
  spot.y = 1.0 + rise * (1.8 + aSeed.z * 1.6);
  spot.x += sin(t * 3.0 + aSeed.z * 20.0) * 0.18;
  turn = sin(t * 2.4 + aSeed.y * 9.0) * 0.3;
  size = vec2((0.42 + aSeed.z * 0.4) * smoothstep(0.0, 0.18, rise) * step(aSeed.y, uShare));
  vShine = 1.0;
  vFade = 1.0 - smoothstep(0.65, 1.0, rise);`;

const CONFETTI_SHAPE = 'float shape = 1.0;';
const HEART_SHAPE = /* glsl */ `
  vec2 p = vSpot * vec2(1.25, 1.2) + vec2(0.0, 0.18);
  float a = p.x * p.x + p.y * p.y - 0.62;
  float heart = a * a * a - p.x * p.x * p.y * p.y * p.y;
  float shape = 1.0 - smoothstep(-0.015, 0.015, heart);`;

function pieceMaterial(kind: CelebrationKind): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uAge: { value: 0 }, uPlace: { value: new Vector3() }, uShare: { value: 0.3 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      attribute vec3 aTint;
      uniform float uAge;
      uniform float uShare;
      uniform vec3 uPlace;
      varying vec3 vTint;
      varying vec2 vSpot;
      varying float vShine;
      varying float vFade;
      void main() {
        vec3 spot;
        vec2 size;
        float turn;
        ${kind === 'hearts' ? HEARTS_MOVE : CONFETTI_MOVE}
        vTint = aTint;
        vSpot = uv * 2.0 - 1.0;
        vec2 corner = position.xy * size;
        corner = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * corner;
        vec4 seen = viewMatrix * vec4(uPlace + spot, 1.0);
        seen.xy += corner;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTint;
      varying vec2 vSpot;
      varying float vShine;
      varying float vFade;
      void main() {
        ${kind === 'hearts' ? HEART_SHAPE : CONFETTI_SHAPE}
        float alpha = shape * vFade;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(vTint * vShine, alpha);
        #include <colorspace_fragment>
      }`,
  });
}

/** Konfety a srdíčka nad autem toho, komu se v životě něco povedlo. */
export function Party({ traffic }: { traffic: Traffic }) {
  const places = useMemo(
    () => Array.from({ length: PLACES }, (_, i) => ({ id: `place-${i}`, index: i })),
    [],
  );
  return places.map(({ id, index }) => <Burst key={id} index={index} traffic={traffic} />);
}

const geometries = {
  confetti: pieces(PIECES, Object.values(PLAYER_HEX), 5),
  hearts: pieces(PIECES, PARTY.hearts, 9),
};

function Burst({ index, traffic }: { index: number; traffic: Traffic }) {
  const mesh = useRef<Mesh>(null);
  const materials = useMemo(
    () => ({ confetti: pieceMaterial('confetti'), hearts: pieceMaterial('hearts') }),
    [],
  );
  const start = useRef<{ key: number; since: number } | null>(null);

  useFrame(() => {
    if (!mesh.current) return;
    const { celebrations } = useStage.getState();
    const party = celebrations?.parties[index];
    mesh.current.visible = false;
    if (!celebrations || !party || prefersReducedMotion()) return;
    if (start.current?.key !== celebrations.key) {
      start.current = {
        key: celebrations.key,
        since: sceneClock.frozen === null ? sceneClock.time : 0,
      };
    }
    const age = sceneClock.time - start.current.since;
    const pose = traffic.poseOf(party.playerId, sceneClock.time);
    if (!pose || age > SECONDS[party.kind]) return;
    const material = materials[party.kind];
    const { uAge, uPlace } = material.uniforms;
    if (uAge) uAge.value = age;
    if (uPlace) uPlace.value.set(pose.x, 0, pose.z);
    mesh.current.geometry = geometries[party.kind];
    mesh.current.material = material;
    mesh.current.visible = true;
  });

  return (
    <mesh
      ref={mesh}
      geometry={geometries.confetti}
      material={materials.confetti}
      frustumCulled={false}
      visible={false}
      renderOrder={15}
    />
  );
}
