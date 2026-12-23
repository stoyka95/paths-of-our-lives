import type { PlayerColor } from '@paths/engine';
import { useFrame } from '@react-three/fiber';
import { memo, type RefObject, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { type Group, type InstancedMesh, type Mesh, Object3D } from 'three';
import { prefersReducedMotion } from '../../ui/motion.ts';
import { castSolids, Kit } from '../kit/Kit.ts';
import { solidMaterial } from '../kit/materials.ts';
import { smoothstep } from '../kit/random.ts';
import { sceneClock } from '../stage/clock.ts';
import { type HouseView, useStage } from '../stage/store.ts';
import { view } from '../stage/view.ts';
import { DUST_SECONDS, POP_SECONDS, popAt, puffAt } from './animation.ts';
import { flagGeometry, type Owner } from './flag.ts';
import { houseGeometry, houseModel } from './model.ts';
import { drawLot, onPlot, PLOTS, type Plot } from './plots.ts';

/** O kolik se vlajka zvětší v přehledu mapy, aby majitel zůstal poznat. */
const FAR_FLAG = 2.3;
const FLAG_NEAR = 45;
const FLAG_FAR = 170;
/** Po renovaci dům jen povyskočí, nestaví se znovu. */
const RENOVATED_FROM = 0.84;
const PUFFS = 14;

/** Domy hráčů na jejich parcelách; zbylé parcely jsou na prodej. */
export function Houses() {
  const houses = useStage((stage) => stage.houses);
  const isReady = useRef(false);
  // Efekty potomků běží dřív: domy z rozehrané hry se proto nestaví, jen nově koupené.
  useEffect(() => {
    isReady.current = true;
  }, []);
  return (
    <group>
      <Lots taken={[...new Set(houses.map((house) => house.houseId))].sort().join()} />
      {Object.entries(PLOTS).map(([houseId, plot]) => {
        const owners = houses.filter((house) => house.houseId === houseId);
        if (owners.length === 0) return null;
        return (
          <OwnedHouse
            key={houseId}
            houseId={houseId}
            plot={plot}
            owners={owners.map(({ color, seat }) => `${color}:${seat}`).join()}
            renovations={renovationsOf(owners)}
            isReady={isReady}
          />
        );
      })}
    </group>
  );
}

const renovationsOf = (owners: readonly HouseView[]) =>
  [...new Set(owners.flatMap((owner) => owner.renovation ?? []))].join();

/** Volné parcely jsou jediná geometrie, přestaví se jen po koupi nebo prodeji. */
function Lots({ taken }: { taken: string }) {
  const geometry = useMemo(() => {
    const kit = new Kit();
    const ids = taken.split(',');
    for (const [houseId, plot] of Object.entries(PLOTS)) {
      if (!ids.includes(houseId)) {
        kit.at(plot.x, 0, plot.z, plot.rotation, () => drawLot(kit, plot));
      }
    }
    return kit.build({ isStill: true });
  }, [taken]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={solidMaterial} {...castSolids} receiveShadow />;
}

interface OwnedHouseProps {
  houseId: string;
  plot: Plot;
  /** Majitelé (barva:místo) a renovace oddělené čárkou, aby se dal porovnat obsah. */
  owners: string;
  renovations: string;
  isReady: RefObject<boolean>;
}

const list = <T extends string>(joined: string) => (joined ? joined.split(',') : []) as T[];

const ownersOf = (joined: string): Owner[] =>
  list(joined).map((owner) => {
    const [color = 'red', seat = '0'] = owner.split(':');
    return { color: color as PlayerColor, seat: Number(seat) };
  });

const OwnedHouse = memo(function OwnedHouse(props: OwnedHouseProps) {
  const { houseId, plot, renovations, isReady } = props;
  const house = useRef<Mesh>(null);
  const flag = useRef<Group>(null);
  const dust = useRef<InstancedMesh>(null);
  /** Kdy se začalo stavět a z jaké velikosti dům roste. */
  const pop = useRef({ since: Number.NEGATIVE_INFINITY, from: 0 });
  const built = useRef<string | null>(null);

  const owners = useMemo(() => ownersOf(props.owners), [props.owners]);
  const color = owners[0]?.color ?? 'red';
  const geometry = houseGeometry({
    houseId,
    color,
    renovations: list(renovations),
    rotation: plot.rotation,
  });
  const [flagX, flagZ] = houseModel(houseId).flag;
  const mast = onPlot(plot, flagX, flagZ);

  useLayoutEffect(() => {
    const isNew = built.current === null;
    const isSame = built.current === renovations;
    built.current = renovations;
    if (isSame || !isReady.current || prefersReducedMotion() || sceneClock.frozen !== null) return;
    pop.current = { since: sceneClock.time, from: isNew ? 0 : RENOVATED_FROM };
  }, [renovations, isReady]);

  useFrame(() => {
    const { since, from } = pop.current;
    const age = sceneClock.time - since;
    const { wide, tall } = popAt(age, from);
    house.current?.scale.set(wide, tall, wide);
    // Vlajku hráč vztyčí, až když dům stojí.
    const raised = from > 0 ? 1 : popAt(age - POP_SECONDS * 0.55).tall;
    const far = smoothstep(FLAG_NEAR, FLAG_FAR, view.distance);
    flag.current?.scale.setScalar(raised * (1 + (FAR_FLAG - 1) * far));
    if (!dust.current) return;
    dust.current.visible = age < DUST_SECONDS;
    if (dust.current.visible) placeDust(dust.current, plot, age);
  });

  return (
    <group>
      <mesh
        ref={house}
        geometry={geometry}
        material={solidMaterial}
        position={[plot.x, 0, plot.z]}
        {...castSolids}
        receiveShadow
      />
      <group ref={flag} position={[mast.x, 0, mast.z]}>
        <mesh geometry={flagGeometry(owners)} material={solidMaterial} castShadow />
      </group>
      <instancedMesh
        ref={dust}
        args={[puffGeometry, solidMaterial, PUFFS]}
        frustumCulled={false}
        visible={false}
      />
    </group>
  );
});

const puffGeometry = (() => {
  const kit = new Kit({ shadeGround: false });
  kit.ball(0, 0, 0, 1, { color: '#d9ccb2', top: '#fbf5e8' }, { segments: 7, rings: 4 });
  return kit.build();
})();

const helper = new Object3D();

function placeDust(mesh: InstancedMesh, plot: Plot, age: number): void {
  for (let i = 0; i < PUFFS; i++) {
    const angle = (i / PUFFS) * Math.PI * 2 + (i % 2) * 0.2;
    const { reach, y, size } = puffAt(age, i);
    const { x, z } = onPlot(
      plot,
      (Math.cos(angle) * plot.w * reach) / 2,
      (Math.sin(angle) * plot.d * reach) / 2,
    );
    helper.position.set(x, y, z);
    helper.scale.setScalar(Math.max(0.001, size));
    helper.updateMatrix();
    mesh.setMatrixAt(i, helper.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}
