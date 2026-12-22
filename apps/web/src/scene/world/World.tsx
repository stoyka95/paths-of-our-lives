import type { Board } from '@paths/engine';
import { useFrame } from '@react-three/fiber';
import { type ReactNode, useLayoutEffect, useMemo, useRef } from 'react';
import { type BufferGeometry, Color, type Group, type InstancedMesh, Object3D } from 'three';
import { castSolids } from '../kit/Kit.ts';
import { groundMaterial, roadMaterial, solidMaterial } from '../kit/materials.ts';
import { roadGeometry } from '../road/roadGeometry.ts';
import { QUALITY } from '../stage/quality.ts';
import { useStage } from '../stage/store.ts';
import { NEAR_DETAIL, view } from '../stage/view.ts';
import type { CityPlan, Plant } from './city.ts';
import { LampGlow } from './LampGlow.tsx';
import {
  broadleafGeometry,
  bushGeometry,
  coniferGeometry,
  farBroadleafGeometry,
  farConiferGeometry,
  lampGeometry,
  palmGeometry,
  tuftGeometry,
} from './plants.ts';
import { terrainGeometry } from './terrain.ts';
import { waterGeometry, waterMaterial } from './water.ts';

const SMALL_TABLE = 4;

interface WorldProps {
  board: Board;
  seats: number;
  city: CityPlan;
}

export function World({ board, seats, city }: WorldProps) {
  const { hasDetail } = QUALITY[useStage((stage) => stage.quality)];
  const terrain = useMemo(() => terrainGeometry(), []);
  const water = useMemo(() => waterGeometry(), []);
  const road = useMemo(() => roadGeometry(board, seats <= SMALL_TABLE ? 2 : 4), [board, seats]);
  const buildings = useMemo(
    () => [...city.kits].map(([name, kit]) => ({ name, geometry: kit.build({ isStill: true }) })),
    [city],
  );

  const details = useMemo(() => city.details.build({ isStill: true }), [city]);

  return (
    <group>
      <mesh geometry={terrain} material={groundMaterial} receiveShadow />
      <mesh geometry={water} material={waterMaterial} receiveShadow />
      <mesh geometry={road} material={roadMaterial} receiveShadow />
      {buildings.map(({ name, geometry }) => (
        <mesh
          key={name}
          geometry={geometry}
          material={solidMaterial}
          {...castSolids}
          receiveShadow
        />
      ))}
      {hasDetail && (
        <NearOnly>
          <mesh geometry={details} material={solidMaterial} {...castSolids} receiveShadow />
          <Plants plants={city.tufts} build={tuftGeometry} tint={['#ffffff', '#fff2c8']} flat />
        </NearOnly>
      )}
      <Plants plants={city.broadleaf} build={broadleafGeometry} tint={['#ffffff', '#ffe9b8']} />
      <Plants plants={city.conifer} build={coniferGeometry} tint={['#ffffff', '#d5e8e0']} />
      <Plants
        plants={city.farBroadleaf}
        build={farBroadleafGeometry}
        tint={['#ffffff', '#ffe9b8']}
      />
      <Plants plants={city.farConifer} build={farConiferGeometry} tint={['#ffffff', '#d5e8e0']} />
      <Plants plants={city.bush} build={bushGeometry} tint={['#ffffff', '#f4dfb4']} />
      <Plants plants={city.palm} build={palmGeometry} tint={['#ffffff', '#f3f0c4']} />
      <Plants plants={city.lamps} build={lampGeometry} tint={['#ffffff', '#ffffff']} />
      <LampGlow lamps={city.lamps} />
    </group>
  );
}

/** Drobnosti, které se z přehledu mapy nekreslí. */
function NearOnly({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  useFrame(() => {
    if (group.current) group.current.visible = view.distance < NEAR_DETAIL;
  });
  return <group ref={group}>{children}</group>;
}

interface PlantsProps {
  plants: readonly Plant[];
  build: () => BufferGeometry;
  tint: readonly [string, string];
  /** Drobnosti u země stín nevrhají, nebyl by vidět. */
  flat?: boolean;
}

const helper = new Object3D();
const color = new Color();
const other = new Color();

const COLUMN = 95;

/** Rozdělí rostliny do pruhů podle osy x, aby se mimo záběr nekreslily všechny. */
function Plants({ plants, build, ...rest }: PlantsProps) {
  const geometry = useMemo(() => build(), [build]);
  const columns = useMemo(() => {
    const groups = new Map<number, Plant[]>();
    for (const plant of plants) {
      const key = Math.floor(plant.x / COLUMN);
      groups.set(key, [...(groups.get(key) ?? []), plant]);
    }
    return [...groups];
  }, [plants]);
  return columns.map(([key, column]) => (
    <PlantColumn key={key} plants={column} geometry={geometry} {...rest} />
  ));
}

function PlantColumn({
  plants,
  geometry,
  tint,
  flat = false,
}: Omit<PlantsProps, 'build'> & { geometry: BufferGeometry }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    plants.forEach((plant, i) => {
      helper.position.set(plant.x, plant.y, plant.z);
      helper.rotation.y = plant.rotation;
      helper.scale.setScalar(plant.scale);
      helper.updateMatrix();
      mesh.current?.setMatrixAt(i, helper.matrix);
      color.set(tint[0]).lerp(other.set(tint[1]), plant.tint);
      color.multiplyScalar(0.92 + plant.tint * 0.13);
      mesh.current?.setColorAt(i, color);
    });
    if (!mesh.current) return;
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [plants, tint]);
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, solidMaterial, plants.length]}
      castShadow={!flat}
      receiveShadow
    />
  );
}
