import type { Board } from '@paths/engine';
import { Canvas, useFrame } from '@react-three/fiber';
import { type ReactNode, useMemo, useState } from 'react';
import { Air } from './air/Air.tsx';
import { Dice } from './dice/Dice.tsx';
import { Houses } from './houses/Houses.tsx';
import { setFine } from './kit/materials.ts';
import { bakeSurfaces, heatSurfaces } from './kit/surfaces.ts';
import { Life } from './life/Life.tsx';
import { Fireworks } from './party/Fireworks.tsx';
import { Landings } from './party/Landings.tsx';
import { Party } from './party/Party.tsx';
import { CameraDirector } from './stage/CameraDirector.tsx';
import { tick } from './stage/clock.ts';
import { Labels } from './stage/Labels.tsx';
import { Picture } from './stage/Picture.tsx';
import { QualityGuard } from './stage/QualityGuard.tsx';
import { densityOf, QUALITY } from './stage/quality.ts';
import { Sky } from './stage/Sky.tsx';
import { Sun } from './stage/Sun.tsx';
import { obstaclesOf } from './stage/sight.ts';
import { useStage } from './stage/store.ts';
import type { Traffic } from './stage/traffic.ts';
import { Warmup } from './stage/Warmup.tsx';
import { Tiles } from './tiles/Tiles.tsx';
import { Cars } from './vehicles/Cars.tsx';
import { Dust } from './vehicles/Dust.tsx';
import { Headlights } from './vehicles/Headlights.tsx';
import { Pins } from './vehicles/Pins.tsx';
import { buildCity } from './world/city.ts';
import { World } from './world/World.tsx';

interface GameSceneProps {
  board: Board;
  traffic: Traffic;
  seats: number;
  children?: ReactNode;
}

export function GameScene(props: GameSceneProps) {
  const quality = useStage((stage) => stage.quality);
  const [isWarm, setWarm] = useState(false);
  const sharpness = useStage((stage) => stage.sharpness);
  const { shadowSize, hasEffects } = QUALITY[quality];
  // Ještě před prvním překladem shaderů, jinak by se překládaly dvakrát.
  useMemo(() => setFine(hasEffects), [hasEffects]);
  const dpr = densityOf({ quality, sharpness }, window.devicePixelRatio);
  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        // Dotaz na chyby čeká u každého shaderu na grafickou kartu; hráči k ničemu není.
        gl.debug.checkShaderErrors = import.meta.env.DEV;
        // Upečou se těsně před prvním snímkem, až bude překlad hotový.
        heatSurfaces(gl);
        // Telefon může grafickou paměť odebrat a vrátit prázdnou.
        gl.domElement.addEventListener('webglcontextrestored', () => {
          heatSurfaces(gl);
          bakeSurfaces(gl);
        });
      }}
    >
      <Clock />
      <QualityGuard />
      <Sky />
      <Sun shadowSize={shadowSize} />
      {isWarm ? <Town {...props} /> : <Warmup />}
      <Picture
        key={hasEffects ? 'effects' : 'direct'}
        hasEffects={hasEffects}
        hasTown={isWarm}
        onWarm={() => setWarm(true)}
      />
    </Canvas>
  );
}

/** Celá mapa. Skládá se zhruba sekundu, a proto až ve chvíli, kdy se shadery už překládají. */
function Town({ board, traffic, seats, children }: GameSceneProps) {
  const quality = useStage((stage) => stage.quality);
  const city = useMemo(buildCity, []);
  const obstacles = useMemo(() => obstaclesOf(city), [city]);
  const { hasDetail } = QUALITY[quality];
  return (
    <>
      <CameraDirector traffic={traffic} obstacles={obstacles} />
      <World board={board} seats={seats} city={city} />
      <Houses />
      <Tiles board={board} />
      <Life streets={city.streets} />
      {hasDetail && <Air />}
      <Cars traffic={traffic} />
      {hasDetail && <Dust traffic={traffic} />}
      <Headlights traffic={traffic} />
      <Pins traffic={traffic} />
      <Labels traffic={traffic} />
      <Dice />
      <Landings />
      <Party traffic={traffic} />
      <Fireworks />
      {children}
    </>
  );
}

/** Běží první, aby celá scéna v jednom snímku viděla stejný čas. */
function Clock() {
  useFrame((_, delta) => tick(delta), -1);
  return null;
}
