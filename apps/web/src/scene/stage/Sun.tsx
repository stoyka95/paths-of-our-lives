import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  type DirectionalLight,
  Fog,
  type HemisphereLight,
  MathUtils,
  Object3D,
  Vector3,
} from 'three';
import { shared } from '../kit/materials.ts';
import { skyUniforms } from '../kit/skyShader.ts';
import { sceneClock } from './clock.ts';
import { dampen, lightAt, rainAt, seasonAt } from './daylight.ts';
import { useStage } from './store.ts';
import { NEAR_DETAIL, view } from './view.ts';

const NOON = 0.5;
/** Změna denní doby nikdy netrvá méně než 1,5 s. */
const SPEED = 1 / 1.5;

/** O kolik dál sahají stíny za každý stupeň pohledu k obzoru. */
const TILT_REACH = 1.6;

/**
 * Stíny se obnovují jen v každém druhém snímku, z výšky v každém čtvrtém. Zpoždění není vidět
 * a karta ušetří druhé kreslení celého kraje.
 */
const SHADOW_EVERY = { near: 2, far: 4 };

const right = new Vector3();
const up = new Vector3();
const forward = new Vector3();
const middle = new Vector3();

export function Sun({ shadowSize }: { shadowSize: number }) {
  const sun = useRef<DirectionalLight>(null);
  const fill = useRef<HemisphereLight>(null);
  const target = useMemo(() => new Object3D(), []);
  const { gl, scene } = useThree();
  const sinceShadow = useRef(Number.POSITIVE_INFINITY);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  const fog = useMemo(() => new Fog('#ffffff', 100, 500), []);
  const current = useRef<number | null>(null);
  const light = useMemo(() => lightAt(NOON), []);

  useFrame(() => {
    const { progress, shot } = useStage.getState();
    const wanted = shot.mode === 'OVERVIEW' ? NOON : progress;
    const from = current.current ?? wanted;
    const step = sceneClock.delta * SPEED;
    current.current =
      sceneClock.frozen === null ? from + Math.max(-step, Math.min(step, wanted - from)) : wanted;
    lightAt(current.current, light);
    shared.uRain.value = rainAt(current.current);
    dampen(light, shared.uRain.value);
    shared.uTime.value = sceneClock.time;
    shared.uPlate.value = 1 + 0.5 * MathUtils.smoothstep(view.distance, 60, 170);
    shared.uNight.value = light.night;
    shared.uNear.value = view.distance < NEAR_DETAIL ? 1 : 0;

    fog.color.copy(light.haze);
    fog.near = view.distance * 1.1 + 25;
    fog.far = view.distance * 1.5 + 290;
    scene.fog = fog;
    scene.background = fog.color;
    skyUniforms.uHaze.value.copy(light.haze);
    skyUniforms.uZenith.value.copy(light.zenith);
    skyUniforms.uSunColor.value.copy(light.sun);
    skyUniforms.uSunWay.value.set(light.x, light.y, light.z).normalize();
    const { spring, autumn } = seasonAt(current.current);
    shared.uSeason.value.set(spring, autumn);

    if (fill.current) {
      fill.current.color.copy(light.sky);
      fill.current.groundColor.copy(light.ground);
      fill.current.intensity = light.skyPower;
    }
    if (!sun.current) return;
    sun.current.color.copy(light.sun);
    sun.current.intensity = light.sunPower;

    // Mezi obnovami musí zůstat i poloha slunce, jinak by se stíny posouvaly s kamerou.
    sinceShadow.current += 1;
    const every = view.distance < NEAR_DETAIL ? SHADOW_EVERY.near : SHADOW_EVERY.far;
    if (sinceShadow.current < every && !gl.shadowMap.needsUpdate) return;
    sinceShadow.current = 0;
    gl.shadowMap.needsUpdate = true;

    // Stín pokrývá jen to, co je v záběru; střed skáče po texelech, aby se okraje netřásly.
    const reach = Math.min(190, view.distance * 0.62 + 12 + view.tilt * TILT_REACH);
    const camera = sun.current.shadow.camera;
    if (camera.right !== reach) {
      Object.assign(camera, { left: -reach, right: reach, top: reach, bottom: -reach });
      camera.updateProjectionMatrix();
    }
    forward.set(-light.x, -light.y, -light.z).normalize();
    right.set(0, 1, 0).cross(forward).normalize();
    up.copy(forward).cross(right);
    const texel = (reach * 2) / shadowSize;
    // Kamera se dívá k severu, proto se zvednutým pohledem posune i střed stínů.
    middle.copy(view.target);
    middle.z -= view.tilt * TILT_REACH * 0.8;
    const snap = (axis: Vector3) => {
      const along = middle.dot(axis);
      return Math.round(along / texel) * texel - along;
    };
    target.position.copy(middle).addScaledVector(right, snap(right)).addScaledVector(up, snap(up));
    sun.current.position.copy(target.position).addScaledVector(forward, -260);
    target.updateMatrixWorld();
  });

  return (
    <>
      <hemisphereLight ref={fill} />
      <primitive object={target} />
      <directionalLight
        ref={sun}
        target={target}
        castShadow={shadowSize > 0}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-near={40}
        shadow-camera-far={520}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
        shadow-radius={3}
      />
    </>
  );
}
