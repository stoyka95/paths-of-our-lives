import { Canvas } from '@react-three/fiber';
import { NeutralToneMapping } from 'three';
import { findFixture } from './fixtures.tsx';
import { SceneReady } from './SceneReady.tsx';

/** Pevné stavy scény pro snímky: /dev/scene?fixture=<název>&time=<sekundy>. */
export default function DevScene() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('fixture') ?? 'test-cube';
  const Fixture = findFixture(name);
  if (!Fixture) throw new Error(`Neznámý scénář: ${name}`);

  const time = params.get('time');
  return (
    <div className="h-dvh w-dvw">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [6, 5, 8], fov: 35 }}
        gl={{ toneMapping: NeutralToneMapping, antialias: true }}
      >
        <Fixture frozenTime={time === null ? null : Number(time)} />
        <SceneReady />
      </Canvas>
    </div>
  );
}
