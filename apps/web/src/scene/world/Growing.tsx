import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  type BufferGeometry,
  Color,
  DynamicDrawUsage,
  type Group,
  type InstancedMesh,
  type Mesh,
  Object3D,
} from 'three';
import { prefersReducedMotion } from '../../ui/motion.ts';
import { castSolids, type Kit } from '../kit/Kit.ts';
import { solidMaterial } from '../kit/materials.ts';
import { sceneClock } from '../stage/clock.ts';
import type { Pillar } from '../stage/growth.ts';
import { useStage } from '../stage/store.ts';
import { NEAR_DETAIL, view } from '../stage/view.ts';
import type { GrowingDistrict } from './city.ts';
import {
  CABIN_COLORS,
  cabinGeometry,
  jibGeometry,
  MONUMENTS,
  monumentGeometry,
  WHEEL,
  wheelGeometry,
} from './monuments.ts';

/** Jak dlouho se čtvrť nebo stavba zvedá ze země. */
const RISE_SECONDS = 2.4;

const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/** Dostavba začíná u hotové části, jen první stupeň roste od země. */
const BUILT_PART = 0.6;

/** Zvedne objekt, když `level` stoupne. Při prvním zobrazení a v nové hře už stojí. */
function useRise<T extends Object3D>(level: number): RefObject<T | null> {
  const target = useRef<T>(null);
  const last = useRef<number | null>(null);
  const from = useRef(0);
  const since = useRef(Number.NEGATIVE_INFINITY);
  useLayoutEffect(() => {
    const before = last.current;
    last.current = level;
    if (before === null || level <= before || prefersReducedMotion() || sceneClock.frozen !== null)
      return;
    from.current = before === 0 ? 0 : BUILT_PART;
    since.current = sceneClock.time;
  }, [level]);
  useFrame(() => {
    // Nulová výška by zničila normály.
    const risen = ease((sceneClock.time - since.current) / RISE_SECONDS);
    const tall = Math.max(0.01, from.current + (1 - from.current) * risen);
    target.current?.scale.setY(tall);
  });
  return target;
}

function useKitGeometry(kit: Kit): BufferGeometry {
  return useMemo(() => kit.build({ isStill: true }), [kit]);
}

/** Domy, které ve čtvrti přibudou až během hry. */
export function Districts({ districts }: { districts: readonly GrowingDistrict[] }) {
  const levels = useStage((stage) => stage.growth.districts);
  return districts.map((district) => (
    <District
      key={`${district.region} ${district.level}`}
      kit={district.kit}
      isBuilt={levels[district.region] >= district.level}
    />
  ));
}

function District({ kit, isBuilt }: { kit: Kit; isBuilt: boolean }) {
  const geometry = useKitGeometry(kit);
  const mesh = useRise<Mesh>(isBuilt ? 1 : 0);
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={solidMaterial}
      visible={isBuilt}
      {...castSolids}
      receiveShadow
    />
  );
}

const PILLARS = Object.keys(MONUMENTS) as Pillar[];

/** Tři společné stavby kraje: věž, ruské kolo a hvězdárna. */
export function Monuments() {
  return PILLARS.map((pillar) => <Landmark key={pillar} pillar={pillar} />);
}

function Landmark({ pillar }: { pillar: Pillar }) {
  const level = useStage((stage) => stage.growth.pillars[pillar]);
  const { x, z, crane } = MONUMENTS[pillar];
  const geometry = useMemo(() => monumentGeometry(pillar, level), [pillar, level]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const rising = useRise<Group>(level);
  return (
    <group position={[x, 0, z]}>
      <group ref={rising}>
        <mesh geometry={geometry} material={solidMaterial} {...castSolids} receiveShadow />
        {pillar === 'happiness' && level >= 3 && <Wheel hasCabins={level === 4} />}
      </group>
      {level > 0 && level < 4 && <Jib x={crane[0]} y={crane[2]} z={crane[1]} />}
    </group>
  );
}

function Jib({ x, y, z }: { x: number; y: number; z: number }) {
  const mesh = useRef<Mesh>(null);
  const geometry = useMemo(() => jibGeometry(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(() => {
    const { time } = sceneClock;
    if (mesh.current) mesh.current.rotation.y = -0.4 + Math.sin(time * 0.14) * 0.9;
  });
  return (
    <mesh ref={mesh} position={[x, y, z]} geometry={geometry} material={solidMaterial} castShadow />
  );
}

const TURN_SECONDS = 48;
const spot = new Object3D();

function Wheel({ hasCabins }: { hasCabins: boolean }) {
  const rim = useRef<Mesh>(null);
  const cabins = useRef<InstancedMesh>(null);
  const angle = useRef(0);
  const last = useRef<number | null>(null);
  const wheel = useMemo(() => wheelGeometry(), []);
  const cabin = useMemo(() => cabinGeometry(), []);
  useLayoutEffect(() => {
    // Bez toho karta před každým přepsáním poloh čeká na předchozí snímek (Intel UHD: 4 ms).
    cabins.current?.instanceMatrix.setUsage(DynamicDrawUsage);
    for (let i = 0; i < WHEEL.cabins; i++) {
      cabins.current?.setColorAt(i, new Color(CABIN_COLORS[i % CABIN_COLORS.length]));
    }
  }, []);
  useFrame(() => {
    const { time } = sceneClock;
    const passed = time - (last.current ?? time);
    const isFirst = last.current === null;
    last.current = time;
    // V přehledu mapy kolo stojí: přepisování poloh tam na Intel UHD stálo 5 ms na snímek.
    if (!isFirst && (!hasCabins || view.distance > NEAR_DETAIL)) return;
    angle.current += (passed / TURN_SECONDS) * Math.PI * 2;
    const turn = angle.current;
    if (rim.current) rim.current.rotation.z = turn;
    if (!cabins.current) return;
    for (let i = 0; i < WHEEL.cabins; i++) {
      const at = turn + (i / WHEEL.cabins) * Math.PI * 2;
      spot.position.set(-Math.sin(at) * WHEEL.radius, Math.cos(at) * WHEEL.radius, 0);
      spot.updateMatrix();
      cabins.current.setMatrixAt(i, spot.matrix);
    }
    cabins.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position-y={WHEEL.y}>
      <mesh ref={rim} geometry={wheel} material={solidMaterial} castShadow />
      <instancedMesh
        ref={cabins}
        args={[cabin, solidMaterial, WHEEL.cabins]}
        visible={hasCabins}
        castShadow
        frustumCulled={false}
      />
    </group>
  );
}
