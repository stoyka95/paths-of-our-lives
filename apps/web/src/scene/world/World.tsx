import type { Board } from '@paths/engine';
import { useFrame } from '@react-three/fiber';
import { type ReactNode, useMemo, useRef } from 'react';
import type { Group } from 'three';
import { castSolids, splitByCell } from '../kit/Kit.ts';
import { groundMaterial, roadMaterial, solidMaterial } from '../kit/materials.ts';
import { roadGeometry } from '../road/roadGeometry.ts';
import { QUALITY } from '../stage/quality.ts';
import { useStage } from '../stage/store.ts';
import { NEAR_DETAIL, view } from '../stage/view.ts';
import type { CityPlan } from './city.ts';
import { contactGeometry, contactMaterial } from './contact.ts';
import { Flora } from './Flora.tsx';
import { Districts, Monuments } from './Growing.tsx';
import { LampGlow } from './LampGlow.tsx';
import { PLANTS } from './plants.ts';
import { pavementGeometry } from './streets.ts';
import { terrainGeometry } from './terrain.ts';
import { waterGeometry, waterMaterial } from './water.ts';

const SMALL_TABLE = 4;
/** Čtverec drobností; menší by přidal volání, větší by se kreslil zbytečně. */
const DETAIL_CELL = 64;

/** Rozpětí odstínů, aby dva sousední stromy nebyly stejné. */
const PLAIN = ['#ffffff', '#ffffff'] as const;
const SUNNY = ['#ffffff', '#ffe9b8'] as const;
const COOL = ['#ffffff', '#d5e8e0'] as const;
const DRY = ['#ffffff', '#f4dfb4'] as const;
const EXOTIC = ['#ffffff', '#f3f0c4'] as const;
const MEADOW = ['#ffffff', '#fff2c8'] as const;

interface WorldProps {
  board: Board;
  seats: number;
  city: CityPlan;
}

export function World({ board, seats, city }: WorldProps) {
  const { hasDetail } = QUALITY[useStage((stage) => stage.quality)];
  const terrain = useMemo(() => terrainGeometry(), []);
  const water = useMemo(() => waterGeometry(), []);
  const road = useMemo(
    () => roadGeometry(board, seats <= SMALL_TABLE ? 2 : 4, city.streets),
    [board, seats, city],
  );
  const pavement = useMemo(() => pavementGeometry(), []);
  const buildings = useMemo(
    () => [...city.kits].map(([name, kit]) => ({ name, geometry: kit.build({ isStill: true }) })),
    [city],
  );

  const contact = useMemo(() => contactGeometry(city.placements), [city]);
  const broadleaf = useMemo(() => [...city.broadleaf, ...city.farBroadleaf], [city]);
  const conifer = useMemo(() => [...city.conifer, ...city.farConifer], [city]);
  const details = useMemo(
    () => splitByCell(city.details.build({ isStill: true }), DETAIL_CELL),
    [city],
  );

  return (
    <group>
      <mesh geometry={terrain} material={groundMaterial} receiveShadow />
      <mesh geometry={pavement} material={groundMaterial} receiveShadow />
      <mesh geometry={contact} material={contactMaterial} />
      <mesh geometry={water} material={waterMaterial} renderOrder={-1} />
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
      <Districts districts={city.growing} />
      <Monuments />
      {hasDetail && (
        <NearOnly>
          {details.map((geometry) => (
            <mesh
              key={geometry.uuid}
              geometry={geometry}
              material={solidMaterial}
              {...castSolids}
              receiveShadow
            />
          ))}
          <Facades kits={city.facades} />
          <Flora plants={city.tufts} levels={PLANTS.tuft} tint={MEADOW} flat />
        </NearOnly>
      )}
      <Flora plants={broadleaf} levels={PLANTS.broadleaf} tint={SUNNY} />
      <Flora plants={conifer} levels={PLANTS.conifer} tint={COOL} />
      <Flora plants={city.bush} levels={PLANTS.bush} tint={DRY} />
      <Flora plants={city.palm} levels={PLANTS.palm} tint={EXOTIC} />
      <Flora plants={city.lamps} levels={PLANTS.lamp} tint={PLAIN} />
      <LampGlow lamps={city.lamps} />
    </group>
  );
}

/** Dál od kamery než tohle jsou zábradlí a okenice menší než obrazový bod. */
const FACADE_REACH = 48;

/** Drobnosti na domech po blocích: kreslí se jen ty nejbližší. */
function Facades({ kits }: { kits: CityPlan['facades'] }) {
  const levels = useStage((stage) => stage.growth.districts);
  const group = useRef<Group>(null);
  const blocks = useMemo(
    () =>
      [...kits].map(([cell, { kit, region, level }]) => {
        const geometry = kit.build({ isStill: true });
        geometry.computeBoundingSphere();
        return { cell, region, level, geometry, sphere: geometry.boundingSphere };
      }),
    [kits],
  );
  useFrame(({ camera }) => {
    group.current?.children.forEach((mesh, i) => {
      const block = blocks[i];
      if (!block?.sphere) return;
      mesh.visible =
        levels[block.region] >= block.level &&
        block.sphere.distanceToPoint(camera.position) < FACADE_REACH;
    });
  });
  return (
    <group ref={group}>
      {blocks.map(({ cell, geometry }) => (
        <mesh key={cell} geometry={geometry} material={solidMaterial} receiveShadow />
      ))}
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
