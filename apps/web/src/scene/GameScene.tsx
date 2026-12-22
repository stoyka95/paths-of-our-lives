import type { Board } from '@paths/engine';
import { Canvas, useFrame } from '@react-three/fiber';
import { type ReactNode, useMemo } from 'react';
import { Drift } from './air/Drift.tsx';
import { Dice } from './dice/Dice.tsx';
import { Houses } from './houses/Houses.tsx';
import { Life } from './life/Life.tsx';
import { Fireworks } from './party/Fireworks.tsx';
import { Party } from './party/Party.tsx';
import { CameraDirector } from './stage/CameraDirector.tsx';
import { tick } from './stage/clock.ts';
import { Labels } from './stage/Labels.tsx';
import { Picture } from './stage/Picture.tsx';
import { QualityGuard } from './stage/QualityGuard.tsx';
import { QUALITY } from './stage/quality.ts';
import { Sky } from './stage/Sky.tsx';
import { Sun } from './stage/Sun.tsx';
import { obstaclesOf } from './stage/sight.ts';
import { useStage } from './stage/store.ts';
import type { Traffic } from './stage/traffic.ts';
import { Tiles } from './tiles/Tiles.tsx';
import { Cars } from './vehicles/Cars.tsx';
import { Pins } from './vehicles/Pins.tsx';
import { buildCity } from './world/city.ts';
import { World } from './world/World.tsx';

interface GameSceneProps {
  board: Board;
  traffic: Traffic;
  seats: number;
  children?: ReactNode;
}

export function GameScene({ board, traffic, seats, children }: GameSceneProps) {
  const quality = useStage((stage) => stage.quality);
  const city = useMemo(buildCity, []);
  const obstacles = useMemo(() => obstaclesOf(city), [city]);
  const { dpr, shadowSize, hasEffects, hasDetail } = QUALITY[quality];
  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <Clock />
      <QualityGuard />
      <CameraDirector traffic={traffic} obstacles={obstacles} />
      <Sky />
      <Sun shadowSize={shadowSize} />
      <World board={board} seats={seats} city={city} />
      <Houses />
      <Tiles board={board} />
      <Life streets={city.streets} />
      {hasDetail && <Drift />}
      <Cars traffic={traffic} />
      <Pins traffic={traffic} />
      <Labels traffic={traffic} />
      <Dice />
      <Party traffic={traffic} />
      <Fireworks />
      {children}
      <Picture key={hasEffects ? 'effects' : 'direct'} hasEffects={hasEffects} />
    </Canvas>
  );
}

/** Běží první, aby celá scéna v jednom snímku viděla stejný čas. */
function Clock() {
  useFrame((_, delta) => tick(delta), -1);
  return null;
}
