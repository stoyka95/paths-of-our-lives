import type { NodeType } from '@paths/engine';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  Color,
  type Group,
  type InstancedBufferGeometry,
  type Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { prefersReducedMotion } from '../../ui/motion.ts';
import { LANDING, TILE_HEX } from '../palette.ts';
import { sceneClock } from '../stage/clock.ts';
import { useStage } from '../stage/store.ts';
import { HEART_SHAPE, pieces } from './pieces.ts';

/** Osm aut a k tomu výplaty, které cestou minula. */
const PLACES = 12;
const PIECES = 16;
const SECONDS = 1.45;
const RING_SIZE = 7;

/** Tvar pro každý druh políčka; hráč podle něj pozná, kam dojel, i periferním viděním. */
const SHAPES: Readonly<Partial<Record<NodeType, string>>> = {
  PAYDAY: /* glsl */ `
    float r = length(vSpot);
    float shape = 1.0 - smoothstep(0.86, 0.94, r);
    tone *= r > 0.66 ? 0.78 : 1.0;`,
  ACTION: /* glsl */ `
    vec2 q = abs(vSpot) - vec2(0.42, 0.7);
    float shape = 1.0 - smoothstep(0.1, 0.18, length(max(q, 0.0)));
    tone *= max(q.x, q.y) > -0.02 ? 1.0 : 0.72 + 0.28 * step(length(vSpot * vec2(1.0, 0.9)), 0.3);`,
  HOUSE: /* glsl */ `
    float wall = step(abs(vSpot.x), 0.6) * step(abs(vSpot.y + 0.35), 0.5);
    float slope = 0.92 * (1.0 - (vSpot.y - 0.1) / 0.8);
    float roof = step(0.1, vSpot.y) * step(abs(vSpot.x), slope);
    float shape = max(wall, roof);
    tone = mix(tone, vec3(1.0), wall * (1.0 - roof) * 0.75);`,
  CAREER: /* glsl */ `
    float stem = step(abs(vSpot.x), 0.26) * step(abs(vSpot.y + 0.4), 0.5);
    float head = step(0.0, vSpot.y) * step(abs(vSpot.x), 0.8 * (1.0 - vSpot.y / 0.9));
    float shape = max(stem, head);`,
  CLINIC: HEART_SHAPE,
  SHELTER: /* glsl */ `
    vec2 q = vec2(abs(vSpot.x), vSpot.y);
    float shape = 1.0 - smoothstep(0.42, 0.5, length((vSpot + vec2(0.0, 0.32)) * vec2(0.9, 1.0)));
    shape = max(shape, 1.0 - smoothstep(0.2, 0.26, length(q - vec2(0.26, 0.52))));
    shape = max(shape, 1.0 - smoothstep(0.19, 0.25, length(q - vec2(0.68, 0.16))));`,
  DUEL: /* glsl */ `
    vec2 q = abs(vSpot) - vec2(0.52);
    float shape = 1.0 - smoothstep(0.16, 0.24, length(max(q, 0.0)));
    float pip = min(length(vSpot), length(abs(vSpot) - vec2(0.38)));
    tone *= mix(0.28, 1.0, smoothstep(0.12, 0.18, pip));`,
  LOTTERY: /* glsl */ `
    float turnOf = atan(vSpot.x, vSpot.y) / 1.25664;
    float toTip = abs(fract(turnOf + 0.5) - 0.5) * 2.0;
    float edge = 1.0 / mix(1.0 / 0.95, 1.0 / 0.44, toTip);
    float shape = 1.0 - smoothstep(edge - 0.05, edge + 0.03, length(vSpot));`,
  EXPENSE: /* glsl */ `
    float shape = step(abs(vSpot.x), 0.62) * step(abs(vSpot.y), 0.88);
    float line = step(0.5, fract(vSpot.y * 2.6 + 0.2)) * step(abs(vSpot.x), 0.42);
    tone *= 1.0 - line * 0.45;`,
};

function pieceMaterial(type: NodeType): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uAge: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      attribute vec3 aTint;
      uniform float uAge;
      varying vec3 vTint;
      varying vec2 vSpot;
      varying float vFade;
      void main() {
        vTint = aTint;
        vSpot = uv * 2.0 - 1.0;
        float t = max(0.0, uAge - aSeed.w * 0.22);
        float angle = (aSeed.x + float(gl_InstanceID)) * ${((Math.PI * 2) / PIECES).toFixed(4)};
        // Vyskočí z obvodu desky ven a oblouk skončí zase u země.
        float away = 0.95 + (0.35 + aSeed.y * 0.75) * (1.0 - exp(-t * 2.4));
        vec3 spot = vec3(cos(angle) * away, 0.0, sin(angle) * away);
        spot.y = 0.25 + (2.9 + aSeed.z * 1.7) * t - 2.9 * t * t;
        float flip = cos(t * (4.0 + aSeed.y * 5.0) + aSeed.x * 6.0);
        float turn = (aSeed.x - 0.5) * 0.9 + sin(t * 3.0 + aSeed.z * 9.0) * 0.25;
        vFade = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.95, 1.2, t));
        vec2 corner = position.xy * (0.34 + aSeed.z * 0.14) * vec2(0.45 + 0.55 * abs(flip), 1.0);
        corner = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * corner;
        vec4 seen = modelViewMatrix * vec4(spot, 1.0);
        seen.xy += corner * vFade;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTint;
      varying vec2 vSpot;
      varying float vFade;
      void main() {
        vec3 tone = vTint;
        ${SHAPES[type] ?? 'float shape = 0.0;'}
        float alpha = shape * vFade;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(tone, alpha);
        #include <colorspace_fragment>
      }`,
  });
}

const ringGeometry = new PlaneGeometry(RING_SIZE, RING_SIZE).rotateX(-Math.PI / 2);
const ringMaterial = () =>
  new ShaderMaterial({
    uniforms: { uAge: { value: 0 }, uTint: { value: new Color() } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vSpot;
      void main() {
        vSpot = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vSpot;
      uniform float uAge;
      uniform vec3 uTint;
      void main() {
        float share = clamp(uAge / 0.8, 0.0, 1.0);
        float reach = 1.1 + (1.0 - pow(1.0 - share, 3.0)) * 2.1;
        float away = (length(vSpot) - reach) / mix(0.12, 0.4, share);
        gl_FragColor = vec4(uTint * exp(-away * away) * (1.0 - share) * 2.4, 1.0);
      }`,
  });

const geometries = new Map<NodeType, InstancedBufferGeometry>();
function geometryOf(type: NodeType): InstancedBufferGeometry {
  const made = geometries.get(type) ?? pieces(PIECES, LANDING[type] ?? ['#ffffff'], 31);
  geometries.set(type, made);
  return made;
}

/** Deska, na kterou auto právě dojelo, se rozezní: kruh v její barvě a drobnosti podle druhu. */
export function Landings() {
  const places = useMemo(
    () => Array.from({ length: PLACES }, (_, i) => ({ id: `landing-${i}`, index: i })),
    [],
  );
  return places.map(({ id, index }) => <Landing key={id} index={index} />);
}

function Landing({ index }: { index: number }) {
  const group = useRef<Group>(null);
  const sparks = useRef<Mesh>(null);
  const ring = useMemo(ringMaterial, []);
  const materials = useRef(new Map<NodeType, ShaderMaterial>());

  useFrame(() => {
    if (!group.current || !sparks.current) return;
    const landing = useStage.getState().landings[index];
    const age = landing ? sceneClock.time - landing.at : -1;
    group.current.visible = age >= 0 && age < SECONDS && !prefersReducedMotion();
    if (!landing || !group.current.visible) return;
    const { type } = landing;
    group.current.position.set(landing.x, 0.24, landing.z);
    if (ring.uniforms.uAge) ring.uniforms.uAge.value = age;
    ring.uniforms.uTint?.value.set(TILE_HEX[type]).lerp(WHITE, 0.15);
    sparks.current.visible = type in SHAPES;
    if (!sparks.current.visible) return;
    const material = materials.current.get(type) ?? pieceMaterial(type);
    materials.current.set(type, material);
    if (material.uniforms.uAge) material.uniforms.uAge.value = age;
    sparks.current.material = material;
    sparks.current.geometry = geometryOf(type);
  });

  return (
    <group ref={group} visible={false}>
      <mesh geometry={ringGeometry} material={ring} renderOrder={9} />
      <mesh ref={sparks} frustumCulled={false} renderOrder={12} />
    </group>
  );
}

const WHITE = new Color('#ffffff');
