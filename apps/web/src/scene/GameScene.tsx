import type { Board } from '@paths/engine';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  EffectComposer,
  HueSaturation,
  N8AO,
  SMAA,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { type ReactNode, useLayoutEffect } from 'react';
import { NeutralToneMapping, NoToneMapping } from 'three';
import { Dice } from './dice/Dice.tsx';
import { Houses } from './houses/Houses.tsx';
import { Life } from './life/Life.tsx';
import { CameraDirector } from './stage/CameraDirector.tsx';
import { tick } from './stage/clock.ts';
import { Labels } from './stage/Labels.tsx';
import { QualityGuard } from './stage/QualityGuard.tsx';
import { QUALITY } from './stage/quality.ts';
import { Sun } from './stage/Sun.tsx';
import { useStage } from './stage/store.ts';
import type { Traffic } from './stage/traffic.ts';
import { Tiles } from './tiles/Tiles.tsx';
import { Cars } from './vehicles/Cars.tsx';
import { Pins } from './vehicles/Pins.tsx';
import { World } from './world/World.tsx';

interface GameSceneProps {
  board: Board;
  traffic: Traffic;
  seats: number;
  children?: ReactNode;
}

export function GameScene({ board, traffic, seats, children }: GameSceneProps) {
  const quality = useStage((stage) => stage.quality);
  const { dpr, shadowSize, hasEffects } = QUALITY[quality];
  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <Clock />
      <QualityGuard />
      <Tone isDirect={!hasEffects} />
      <CameraDirector traffic={traffic} />
      <Sun shadowSize={shadowSize} />
      <World board={board} seats={seats} />
      <Houses />
      <Tiles board={board} />
      <Life />
      <Cars traffic={traffic} />
      <Pins traffic={traffic} />
      <Labels traffic={traffic} />
      <Dice />
      {children}
      {hasEffects && (
        <EffectComposer multisampling={0}>
          <N8AO aoRadius={2.2} distanceFalloff={0.6} intensity={2.4} quality="low" halfRes />
          <SMAA />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <HueSaturation saturation={0.05} />
          <Vignette offset={0.35} darkness={0.32} />
        </EffectComposer>
      )}
    </Canvas>
  );
}

/** Bez efektů převádí barvy přímo vykreslovač, s efekty až poslední průchod. */
function Tone({ isDirect }: { isDirect: boolean }) {
  const { gl } = useThree();
  useLayoutEffect(() => {
    gl.toneMapping = isDirect ? NeutralToneMapping : NoToneMapping;
  }, [gl, isDirect]);
  return null;
}

/** Běží první, aby celá scéna v jednom snímku viděla stejný čas. */
function Clock() {
  useFrame((_, delta) => tick(delta), -1);
  return null;
}
