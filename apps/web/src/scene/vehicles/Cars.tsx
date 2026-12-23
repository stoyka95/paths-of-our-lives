import { useFrame } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef } from 'react';
import type { Group, Mesh, Object3D } from 'three';
import { Model } from '../../assets3d/Model.tsx';
import { solidMaterial } from '../kit/materials.ts';
import { PLAYER_HEX } from '../palette.ts';
import { sceneClock } from '../stage/clock.ts';
import { type CarView, useStage } from '../stage/store.ts';
import type { Traffic } from '../stage/traffic.ts';
import { NEAR_DETAIL, view } from '../stage/view.ts';
import { crewGeometry } from './vehicles.ts';

const GROUND = 0.13;
/** Větší než v plánovači, aby byla čitelná; do stání (1 × 1,6) se vejde. */
const SCALE = 1.14;
const MAX_LEAN = (3 * Math.PI) / 180;

export function Cars({ traffic }: { traffic: Traffic }) {
  const cars = useStage((stage) => stage.cars);
  return cars.map((car) => <Car key={car.id} car={car} traffic={traffic} />);
}

const Car = memo(function Car({ car, traffic }: { car: CarView; traffic: Traffic }) {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const crewMesh = useRef<Mesh>(null);
  const wheels = useRef<Object3D[]>([]);
  const last = useRef({ x: 0, z: 0, heading: 0, lean: 0 });

  const passengers = car.passengers.join();
  // Každá změna stavu přinese nový objekt, geometrie se ale staví jen pro novou postavu.
  const { look, skin, hair } = car.avatar;
  const crew = useMemo(
    () =>
      crewGeometry(
        car.vehicle,
        car.seat,
        { look, skin, hair },
        passengers ? (passengers.split(',') as never) : [],
      ),
    [car.vehicle, car.seat, look, skin, hair, passengers],
  );
  useEffect(() => () => crew.dispose(), [crew]);

  useFrame(() => {
    const pose = traffic.poseOf(car.id, sceneClock.time);
    if (!pose || !root.current || !body.current) return;
    const heading = Math.atan2(-pose.dx, -pose.dz);
    root.current.position.set(pose.x, GROUND, pose.z);
    root.current.rotation.y = heading;
    // Z přehledu mapy je vidět jen barevná karoserie.
    const isNear = view.distance < NEAR_DETAIL;
    if (crewMesh.current) crewMesh.current.visible = isNear;
    for (const wheel of wheels.current) wheel.visible = isNear;

    const previous = last.current;
    const { delta } = sceneClock;
    if (delta > 0) {
      const forward = (pose.x - previous.x) * pose.dx + (pose.z - previous.z) * pose.dz;
      const isJump = Math.abs(forward) > 3;
      for (const wheel of wheels.current) {
        if (!isJump) wheel.rotation.x -= forward / Math.max(0.05, wheel.position.y);
      }
      const turned = Math.atan2(
        Math.sin(heading - previous.heading),
        Math.cos(heading - previous.heading),
      );
      const wanted = Math.max(-MAX_LEAN, Math.min(MAX_LEAN, (-turned / delta) * forward * 0.12));
      previous.lean += (wanted - previous.lean) * Math.min(1, delta * 8);
      body.current.rotation.z = previous.lean;
    }
    Object.assign(previous, { x: pose.x, z: pose.z, heading });
  });

  return (
    <group ref={root} scale={SCALE}>
      <group ref={body}>
        <Model
          id={`vehicle.${car.vehicle}`}
          tint={PLAYER_HEX[car.color]}
          onReady={(model) => {
            wheels.current = [];
            model.traverse((part) => {
              if (part.name.startsWith('Wheel_')) wheels.current.push(part);
            });
          }}
        />
        <mesh ref={crewMesh} geometry={crew} material={solidMaterial} castShadow />
      </group>
    </group>
  );
});
