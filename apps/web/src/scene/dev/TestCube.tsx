import { OrbitControls, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Mesh } from 'three';
import type { FixtureProps } from './fixtures.tsx';

// Dopolední světlo z DESIGN.md kap. 4.
const SKY = '#dcecf6';
const SUN = '#fff4e3';
const GROUND = '#cfe0cf';
const CUBE = '#0a5aa8';

export function TestCube({ frozenTime }: FixtureProps) {
  const cube = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (cube.current) cube.current.rotation.y = (frozenTime ?? clock.elapsedTime) * 0.4;
  });

  return (
    <>
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={[SKY, 18, 45]} />
      <hemisphereLight args={[SKY, GROUND, 1.5]} />
      <directionalLight
        castShadow
        color={SUN}
        intensity={2.4}
        position={[7, 7, -3]}
        shadow-mapSize={[2048, 2048]}
        shadow-normalBias={0.02}
      />
      <RoundedBox
        ref={cube}
        args={[2, 2, 2]}
        radius={0.08}
        position={[0, 1, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={CUBE} roughness={0.85} />
      </RoundedBox>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color={GROUND} roughness={0.85} />
      </mesh>
      {frozenTime === null && <OrbitControls target={[0, 1, 0]} maxPolarAngle={1.5} />}
    </>
  );
}
