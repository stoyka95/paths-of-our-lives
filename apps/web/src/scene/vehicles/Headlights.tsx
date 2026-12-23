import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import {
  AdditiveBlending,
  DynamicDrawUsage,
  type InstancedMesh,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { shared } from '../kit/materials.ts';
import { sceneClock } from '../stage/clock.ts';
import { useStage } from '../stage/store.ts';
import type { Traffic } from '../stage/traffic.ts';
import { NEAR_DETAIL, view } from '../stage/view.ts';

const MAX_CARS = 8;
const LENGTH = 5;
/** Předek auta od jeho středu. */
const NOSE = 0.7;
const HEIGHT = 0.17;

const geometry = new PlaneGeometry(3.4, LENGTH)
  .rotateX(-Math.PI / 2)
  .translate(0, HEIGHT, -LENGTH / 2 - NOSE);
const material = new ShaderMaterial({
  uniforms: { uNight: shared.uNight, uGlow: shared.uGlow },
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  vertexShader: /* glsl */ `
    varying vec2 vSpot;
    void main() {
      vSpot = vec2(uv.x * 2.0 - 1.0, uv.y);
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vSpot;
    uniform float uNight;
    uniform vec3 uGlow;
    // Kužel jedné lampy, který se dál od auta rozšiřuje a slábne.
    float beam(float middle) {
      float wide = 0.1 + vSpot.y * 0.55;
      float across = (vSpot.x - middle) / wide;
      return exp(-across * across * 2.6);
    }
    void main() {
      float fade = smoothstep(0.0, 0.08, vSpot.y) * pow(1.0 - vSpot.y, 1.5);
      float light = (beam(-0.16) + beam(0.16)) * fade * smoothstep(1.0, 0.7, abs(vSpot.x));
      gl_FragColor = vec4(uGlow * light * uNight * 0.8, 1.0);
    }`,
});
const helper = new Object3D();

/** Za šera svítí auta na silnici před sebou; opravdová světla by byla příliš drahá. */
export function Headlights({ traffic }: { traffic: Traffic }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    mesh.current?.instanceMatrix.setUsage(DynamicDrawUsage);
  }, []);
  useFrame(() => {
    if (!mesh.current) return;
    mesh.current.visible = shared.uNight.value > 0.1 && view.distance < NEAR_DETAIL;
    if (!mesh.current.visible) return;
    let count = 0;
    for (const { id } of useStage.getState().cars.slice(0, MAX_CARS)) {
      const pose = traffic.poseOf(id, sceneClock.time);
      if (!pose) continue;
      helper.position.set(pose.x, 0, pose.z);
      helper.rotation.y = Math.atan2(-pose.dx, -pose.dz);
      helper.updateMatrix();
      mesh.current.setMatrixAt(count++, helper.matrix);
    }
    mesh.current.count = count;
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, MAX_CARS]}
      frustumCulled={false}
      renderOrder={10}
    />
  );
}
