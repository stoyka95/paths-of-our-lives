import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  CanvasTexture,
  ExtrudeGeometry,
  type Group,
  Matrix4,
  MeshBasicMaterial,
  Path,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Shape,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { prefersReducedMotion } from '../../ui/motion.ts';
import { PLAYER_LOOKS } from '../../ui/players.ts';
import { DICE_TRAY, PLAYER_HEX } from '../palette.ts';
import { sceneClock } from '../stage/clock.ts';
import { useStage } from '../stage/store.ts';
import { TRAY } from './physics.ts';
import { DIE_SHAPE, studio, studioMaterial } from './studio.ts';
import { type DiePose, poseAt, waitingPose } from './throw.ts';
import { THROW_SECONDS } from './timing.ts';

/** Podnos se sklání k divákovi, aby byla vidět horní stěna kostek i boky. */
const FLOOR_TILT = 0.95;
/** Hrana kostky vůči výšce obrazu. */
const DIE_SIZE = 0.096;
/** Vlevo od karet; na výšku nad nimi. */
const PLACE = { wide: { x: -0.56, y: -0.22 }, tall: { x: 0, y: 0.24 } } as const;
const LEAVE_SECONDS = 0.28;
/** Odkud se podnos vysune, v délkách kostky. */
const HIDDEN_BELOW = 7;

/** Dřevěný podnos s plstí a dvě kostky v barvě hráče. */
export function Dice() {
  const dice = useStage((stage) => stage.dice);
  const anchor = useRef<Group>(null);
  const table = useRef<Group>(null);
  const startedAt = useRef(0);
  const shown = useRef(0);

  const parts = useMemo(
    () => ({
      die: new RoundedBoxGeometry(...DIE_SHAPE),
      felt: new PlaneGeometry(TRAY.halfWidth * 2 + 0.1, TRAY.halfDepth * 2 + 0.1).rotateX(
        -Math.PI / 2,
      ),
      rim: rimGeometry(),
      under: new PlaneGeometry(TRAY.halfWidth * 2 + 2.6, TRAY.halfDepth * 2 + 2.6).rotateX(
        -Math.PI / 2,
      ),
      dies: [studioMaterial('die', '#fff', 0), studioMaterial('die', '#fff', 1)] as const,
      cloth: studioMaterial('felt', DICE_TRAY.felt),
      wood: studioMaterial('wood', DICE_TRAY.wood),
      shade: shadeMaterial(),
    }),
    [],
  );
  const pose = useMemo<DiePose>(
    () => ({ position: new Vector3(), rotation: new Quaternion() }),
    [],
  );

  const color = dice?.color;
  useEffect(() => {
    if (!color) return;
    const hasLightDots = PLAYER_LOOKS[color].text.includes('paper');
    for (const { uniforms } of parts.dies) {
      uniforms.uPaint?.value.set(PLAYER_HEX[color]);
      uniforms.uDots?.value.set(hasLightDots ? DICE_TRAY.paper : DICE_TRAY.ink);
    }
  }, [color, parts]);

  const key = dice?.key;
  useEffect(() => {
    if (key) startedAt.current = sceneClock.time;
  }, [key]);

  useFrame(({ camera }) => {
    const root = anchor.current;
    const floor = table.current;
    if (!root || !floor || !(camera instanceof PerspectiveCamera)) return;
    const wanted = dice ? 1 : 0;
    const step = sceneClock.frozen === null ? sceneClock.delta / LEAVE_SECONDS : 1;
    shown.current += Math.max(-step, Math.min(step, wanted - shown.current));
    root.visible = shown.current > 0.01;
    if (!root.visible) return;

    const depth = Math.max(9, camera.near * 2);
    const half = depth * Math.tan((camera.fov * Math.PI) / 360);
    const place = camera.aspect > 1 ? PLACE.wide : PLACE.tall;
    const unit = half * 2 * DIE_SIZE;
    const hidden = (1 - shown.current) ** 2;
    root.position.copy(camera.position);
    root.quaternion.copy(camera.quaternion);
    floor.position.set(
      place.x * half * camera.aspect,
      place.y * half - hidden * HIDDEN_BELOW * unit,
      -depth,
    );
    floor.rotation.x = FLOOR_TILT;
    floor.scale.setScalar(unit);
    root.updateMatrixWorld(true);
    floor.worldToLocal(studio.uEye.value.copy(camera.position));

    if (!dice) return;
    // Při omezeném pohybu se ukáže rovnou konec hodu.
    const age =
      dice.age ?? (prefersReducedMotion() ? THROW_SECONDS : sceneClock.time - startedAt.current);
    for (const index of [0, 1] as const) {
      if (dice.values) poseAt(dice.seed, index, dice.values[index], age, pose);
      else waitingPose(index, pose);
      const { uPose } = parts.dies[index].uniforms;
      uPose?.value.compose(pose.position, pose.rotation, ONE);
      studio.uSpots.value[index]?.copy(pose.position);
      studio.uTurns.value[index]?.setFromMatrix4(
        turn.makeRotationFromQuaternion(pose.rotation.invert()),
      );
    }
  });

  return (
    <group ref={anchor} visible={false}>
      <group ref={table}>
        <mesh geometry={parts.under} material={parts.shade} position-y={-0.5} renderOrder={19} />
        <mesh geometry={parts.felt} material={parts.cloth} />
        <mesh geometry={parts.rim} material={parts.wood} />
        {parts.dies.map((material) => (
          // Polohu nese shader, obal na původním místě by kostku z obrazu vyřadil.
          <mesh key={material.id} geometry={parts.die} material={material} frustumCulled={false} />
        ))}
      </group>
    </group>
  );
}

const ONE = new Vector3(1, 1, 1);
const turn = new Matrix4();

const RIM_WIDTH = 0.3;
const RIM_BEVEL = 0.07;

function roundedRect<T extends Path>(path: T, halfWidth: number, halfDepth: number, r: number): T {
  path.moveTo(-halfWidth + r, -halfDepth);
  path.lineTo(halfWidth - r, -halfDepth);
  path.absarc(halfWidth - r, -halfDepth + r, r, -Math.PI / 2, 0, false);
  path.absarc(halfWidth - r, halfDepth - r, r, 0, Math.PI / 2, false);
  path.absarc(-halfWidth + r, halfDepth - r, r, Math.PI / 2, Math.PI, false);
  path.absarc(-halfWidth + r, -halfDepth + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

/** Lišta kolem dna: zaoblené rohy a sražené hrany, které chytí světlo. */
function rimGeometry(): ExtrudeGeometry {
  const { halfWidth, halfDepth, rim } = TRAY;
  const wide = RIM_WIDTH + RIM_BEVEL;
  const outer = roundedRect(new Shape(), halfWidth + wide, halfDepth + wide, 0.5);
  outer.holes.push(roundedRect(new Path(), halfWidth + RIM_BEVEL, halfDepth + RIM_BEVEL, 0.2));
  const geometry = new ExtrudeGeometry(outer, {
    depth: rim,
    bevelSize: RIM_BEVEL,
    bevelThickness: RIM_BEVEL,
    bevelSegments: 4,
    curveSegments: 8,
  });
  return geometry.rotateX(-Math.PI / 2).translate(0, -0.12, 0) as ExtrudeGeometry;
}

/** Měkký stín pod podnosem, aby nesplýval s krajinou. */
function shadeMaterial(): MeshBasicMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Chybí 2D kontext pro stín podnosu.');
  context.filter = 'blur(9px)';
  context.fillStyle = 'rgba(20, 28, 40, 0.6)';
  context.beginPath();
  context.roundRect(22, 22, 84, 84, 16);
  context.fill();
  return new MeshBasicMaterial({
    map: new CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    fog: false,
  });
}
