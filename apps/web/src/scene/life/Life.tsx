import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, DynamicDrawUsage, type Group, type InstancedMesh, Object3D, Vector3 } from 'three';
import { Kit } from '../kit/Kit.ts';
import { solidMaterial } from '../kit/materials.ts';
import { sceneClock } from '../stage/clock.ts';
import { QUALITY } from '../stage/quality.ts';
import { useStage } from '../stage/store.ts';
import { NEAR_DETAIL, view } from '../stage/view.ts';
import { PAINTS, residentCar } from '../world/city.ts';
import { TURBINES } from '../world/countryside.ts';
import type { Street } from '../world/streets.ts';
import { heightAt } from '../world/terrain.ts';
import {
  balloonGeometry,
  birdGeometry,
  ferryGeometry,
  type Look,
  sailboatGeometry,
  turbineRotorGeometry,
  turbineTowerGeometry,
  wagonGeometry,
  walkerGeometry,
} from './models.ts';
import { RAIL_LENGTH, railPoint, TRAM } from './rail.ts';
import { residentAt, residents } from './residents.ts';
import { crowd, walkerAt } from './walks.ts';

/** Všechno, co se v kraji hýbe samo. Polohy jsou funkcí času, proto jdou snímky opakovat. */
export function Life({ streets }: { streets: readonly Street[] }) {
  const { hasDetail } = QUALITY[useStage((stage) => stage.quality)];
  return (
    <group>
      <Tram />
      <Train />
      <Turbines />
      <Boats />
      <Balloons />
      {hasDetail && <Residents streets={streets} />}
      {hasDetail && <Walkers />}
      {hasDetail && <Birds />}
    </group>
  );
}

const helper = new Object3D();

const ease = (k: number) => k * k * (3 - 2 * k);

const TRAM_STOP = 4;
const TRAM_RIDE = 15;
const TRAM_CARS = [-2.35, 0, 2.35];

function Tram() {
  const group = useRef<Group>(null);
  const ends = useMemo(() => wagonGeometry('#d2614f', 2.2, true), []);
  const middle = useMemo(() => wagonGeometry('#d2614f', 2.2, false), []);
  useFrame(() => {
    const cycle = (TRAM_STOP + TRAM_RIDE) * 2;
    const t = (sceneClock.time + 9) % cycle;
    const isBack = t > cycle / 2;
    const k = ease(Math.min(1, Math.max(0, (isBack ? t - cycle / 2 : t) - TRAM_STOP) / TRAM_RIDE));
    const along = isBack ? 1 - k : k;
    group.current?.position.set(TRAM.x, 0.07, TRAM.from + 6 + along * (TRAM.to - TRAM.from - 12));
  });
  return (
    <group ref={group}>
      {TRAM_CARS.map((z, i) => (
        <mesh
          key={z}
          geometry={i === 1 ? middle : ends}
          material={solidMaterial}
          position-z={z}
          rotation-y={i === 2 ? Math.PI : 0}
          castShadow
        />
      ))}
    </group>
  );
}

const TRAIN_CARS = 5;
const CAR_GAP = 3.35;
const TRAIN_SPEED = 9;
const TRAIN_PAUSE = 160;
const front = new Vector3();
const rear = new Vector3();

function Train() {
  const cars = useRef<Group>(null);
  const engine = useMemo(() => wagonGeometry('#2f6f8f', 3.2, true), []);
  const wagon = useMemo(() => wagonGeometry('#2f6f8f', 3.2, false), []);
  useFrame(() => {
    const head = (sceneClock.time * TRAIN_SPEED + 62) % (RAIL_LENGTH + TRAIN_PAUSE);
    cars.current?.children.forEach((car, i) => {
      const s = head - i * CAR_GAP;
      car.visible = s > 2 && s < RAIL_LENGTH - 2;
      if (!car.visible) return;
      railPoint(s + 1.2, front);
      railPoint(s - 1.2, rear);
      car.position.set((front.x + rear.x) / 2, 0.16, (front.z + rear.z) / 2);
      car.rotation.y = Math.atan2(rear.x - front.x, rear.z - front.z);
    });
  });
  return (
    <group ref={cars}>
      {Array.from({ length: TRAIN_CARS }, (_, i) => (
        <mesh
          // biome-ignore lint/suspicious/noArrayIndexKey: pořadí vozů se nemění
          key={i}
          geometry={i === 0 ? engine : wagon}
          material={solidMaterial}
          castShadow
        />
      ))}
    </group>
  );
}

function Turbines() {
  const towers = useRef<InstancedMesh>(null);
  const rotors = useRef<Group>(null);
  const tower = useMemo(() => turbineTowerGeometry(), []);
  const rotor = useMemo(() => turbineRotorGeometry(), []);
  useLayoutEffect(() => {
    if (!towers.current) return;
    for (const [i, [x, z, scale]] of TURBINES.entries()) {
      helper.position.set(x, heightAt(x, z) - 0.1, z);
      helper.rotation.set(0, turbineYaw(x), 0);
      helper.scale.setScalar(scale);
      helper.updateMatrix();
      towers.current.setMatrixAt(i, helper.matrix);
    }
    towers.current.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(() => {
    rotors.current?.children.forEach((turbine, i) => {
      const blades = turbine.children[0];
      if (blades) blades.rotation.z = sceneClock.time * (0.9 + i * 0.07) + i;
    });
  });
  return (
    <group>
      <instancedMesh
        ref={towers}
        args={[tower, solidMaterial, TURBINES.length]}
        castShadow
        frustumCulled={false}
      />
      {/* Listy zůstávají zvlášť: přepis instancí v každém snímku stál na Intelu 5 ms. */}
      <group ref={rotors}>
        {TURBINES.map(([x, z, scale]) => (
          <group
            key={x}
            position={[x, heightAt(x, z) - 0.1, z]}
            scale={scale}
            rotation-y={turbineYaw(x)}
          >
            <mesh
              geometry={rotor}
              material={solidMaterial}
              position={[0, 11.05, 0.78]}
              castShadow
            />
          </group>
        ))}
      </group>
    </group>
  );
}

const turbineYaw = (x: number) => 0.35 + x * 0.01;

const SAILS = [
  { x: 24, z: 188, radius: 5, sail: '#d9826f' },
  { x: -34, z: 208, radius: 8, sail: '#6fa3a8' },
  { x: -46, z: 132, radius: 10, sail: '#d8b262' },
  { x: -52, z: 82, radius: 8, sail: '#7f98b8' },
  { x: 158, z: 177, radius: 5, sail: '#d9826f' },
] as const;

function Boats() {
  const sails = useRef<Group>(null);
  const ferry = useRef<Group>(null);
  const geometries = useMemo(() => SAILS.map(({ sail }) => sailboatGeometry(sail)), []);
  const ferryShape = useMemo(() => ferryGeometry(), []);
  useFrame(() => {
    const { time } = sceneClock;
    sails.current?.children.forEach((boat, i) => {
      const path = SAILS[i];
      if (!path) return;
      const angle = time * 0.05 + i * 1.9;
      boat.position.set(
        path.x + Math.cos(angle) * path.radius,
        -0.42 + Math.sin(time * 1.1 + i) * 0.05,
        path.z + Math.sin(angle) * path.radius * 0.6,
      );
      boat.rotation.set(0, Math.PI - angle, Math.sin(time * 0.8 + i * 2) * 0.06 + 0.08);
    });
    const drift = (time * 1.1) % 230;
    ferry.current?.position.set(150 - drift, -0.4 + Math.sin(time * 0.9) * 0.04, 232);
  });
  return (
    <group>
      <group ref={sails}>
        {geometries.map((geometry) => (
          <mesh key={geometry.uuid} geometry={geometry} material={solidMaterial} castShadow />
        ))}
      </group>
      <group ref={ferry} rotation-y={Math.PI / 2}>
        <mesh geometry={ferryShape} material={solidMaterial} castShadow />
      </group>
    </group>
  );
}

const BALLOONS = [
  { x: 62, z: 66, y: 19, light: '#f4efe4', dark: '#d2614f' },
  { x: 232, z: 20, y: 24, light: '#f4efe4', dark: '#3f8f95' },
] as const;

function Balloons() {
  const group = useRef<Group>(null);
  const geometries = useMemo(
    () => BALLOONS.map(({ light, dark }) => balloonGeometry(light, dark)),
    [],
  );
  useFrame(() => {
    const { time } = sceneClock;
    group.current?.children.forEach((balloon, i) => {
      const base = BALLOONS[i];
      if (!base) return;
      balloon.position.set(
        base.x + Math.sin(time * 0.03 + i * 2) * 12,
        base.y + Math.sin(time * 0.17 + i) * 1.6,
        base.z + Math.cos(time * 0.025 + i) * 8,
      );
    });
  });
  return (
    <group ref={group}>
      {geometries.map((geometry) => (
        <mesh key={geometry.uuid} geometry={geometry} material={solidMaterial} castShadow />
      ))}
    </group>
  );
}

const LOOKS: readonly Look[] = [
  { skin: '#f0c8a4', hair: '#4a3528', top: '#d9826f', legs: '#46525f', extra: 'backpack' },
  { skin: '#8a5a3c', hair: '#2c2522', top: '#f2efe8', legs: '#5f7896', extra: 'bag' },
  { skin: '#e8b48c', hair: '#b9803f', top: '#6fa3a8', legs: '#e8b48c', extra: 'dress' },
  { skin: '#c98f68', hair: '#2c2522', top: '#d8b262', legs: '#39434f', extra: 'hat' },
  { skin: '#f0c8a4', hair: '#d9b36a', top: '#4f7fc0', legs: '#6b5c4d' },
  { skin: '#a8714b', hair: '#2c2522', top: '#c9486a', legs: '#a8714b', extra: 'dress' },
  { skin: '#e8b48c', hair: '#7a4a2f', top: '#6f9a4e', legs: '#4b5563', extra: 'bag' },
  { skin: '#f0c8a4', hair: '#8f8d8a', top: '#7b6aa8', legs: '#3b4652' },
];

/** Dál už zaparkované a jedoucí auto nikdo nerozezná. */
const RESIDENTS_REACH = 55;

/** Auta obyvatel ve vedlejších ulicích: pomalá a tlumená, aby se nepletla s auty hráčů. */
function Residents({ streets }: { streets: readonly Street[] }) {
  const mesh = useRef<InstancedMesh>(null);
  const cars = useMemo(
    () =>
      residents(streets, PAINTS.length).map((car) => ({
        ...car,
        color: new Color(PAINTS[car.paint]),
      })),
    [streets],
  );
  const geometry = useMemo(() => {
    const kit = new Kit({ shadeGround: false });
    // Bílá karoserie; lak dostane až instance.
    residentCar(kit, 0, 0, 0, '#ffffff');
    return kit.build();
  }, []);
  useLayoutEffect(() => {
    mesh.current?.instanceMatrix.setUsage(DynamicDrawUsage);
  }, []);
  useFrame(({ camera }) => {
    if (!mesh.current) return;
    let count = 0;
    for (const car of view.distance < NEAR_DETAIL ? cars : []) {
      const { x, z, heading } = residentAt(car, sceneClock.time);
      if (Math.hypot(x - camera.position.x, z - camera.position.z) > RESIDENTS_REACH) continue;
      helper.position.set(x, 0, z);
      helper.rotation.set(0, heading, 0);
      helper.scale.setScalar(1);
      helper.updateMatrix();
      mesh.current.setMatrixAt(count, helper.matrix);
      mesh.current.setColorAt(count++, car.color);
    }
    mesh.current.count = count;
    mesh.current.visible = count > 0;
    if (count === 0) return;
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, solidMaterial, cars.length]}
      castShadow
      frustumCulled={false}
    />
  );
}

/** Dál od kamery má chodec na výšku pár bodů. */
const WALKERS_REACH = 45;

function Walkers() {
  const meshes = useRef<(InstancedMesh | null)[]>([]);
  const people = useMemo(() => {
    const all = crowd(LOOKS.length);
    return LOOKS.map((look, i) => ({
      geometry: walkerGeometry(look),
      walkers: all.filter((walker) => walker.look === i),
    }));
  }, []);
  useFrame(({ camera }) => {
    people.forEach(({ walkers }, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      mesh.visible = view.distance < NEAR_DETAIL;
      if (!mesh.visible) return;
      let count = 0;
      walkers.forEach((walker) => {
        const spot = walkerAt(walker, sceneClock.time);
        if (!spot) return;
        const { x, z } = camera.position;
        if (Math.hypot(spot.x - x, spot.z - z) > WALKERS_REACH) return;
        helper.position.set(spot.x, spot.step, spot.z);
        helper.rotation.set(0, spot.heading, 0);
        helper.scale.setScalar(0.92 + (walker.phase % 1) * 0.16);
        helper.updateMatrix();
        mesh.setMatrixAt(count++, helper.matrix);
      });
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    });
  });
  return people.map(({ geometry, walkers }, i) => (
    <instancedMesh
      key={geometry.uuid}
      ref={(mesh) => {
        meshes.current[i] = mesh;
        mesh?.instanceMatrix.setUsage(DynamicDrawUsage);
      }}
      args={[geometry, solidMaterial, walkers.length]}
      castShadow
      frustumCulled={false}
    />
  ));
}

const FLOCK = 9;

function Birds() {
  const mesh = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => birdGeometry(), []);
  useFrame(() => {
    const { time } = sceneClock;
    for (let i = 0; i < FLOCK; i++) {
      const angle = time * 0.16 + (i % 3) * 0.16 + (i < 5 ? 0 : 2.6);
      const radius = 15 + (i % 4) * 1.8;
      const x = (i < 5 ? 34 : -6) + Math.cos(angle) * radius;
      const z = (i < 5 ? 172 : 128) + Math.sin(angle) * radius * 0.7;
      helper.position.set(x, 7 + (i % 3) + Math.sin(time * 0.5 + i) * 0.6, z);
      helper.rotation.set(0, Math.PI - angle, 0);
      helper.scale.set(1, 0.3 + Math.sin(time * 6 + i * 1.3) * 1.1, 1);
      helper.updateMatrix();
      mesh.current?.setMatrixAt(i, helper.matrix);
    }
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  });
  useLayoutEffect(() => {
    if (!mesh.current) return;
    mesh.current.frustumCulled = false;
    // Bez toho karta před každým přepsáním poloh čeká na předchozí snímek (Intel UHD: 4 ms).
    mesh.current.instanceMatrix.setUsage(DynamicDrawUsage);
  }, []);
  return <instancedMesh ref={mesh} args={[geometry, solidMaterial, FLOCK]} />;
}
