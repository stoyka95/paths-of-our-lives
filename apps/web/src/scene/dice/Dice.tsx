import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  ExtrudeGeometry,
  type Group,
  Matrix4,
  Path,
  PlaneGeometry,
  Quaternion,
  Shape,
  Sphere,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { prefersReducedMotion } from '../../ui/motion.ts';
import { PLAYER_LOOKS } from '../../ui/players.ts';
import { DICE_TRAY, PLAYER_HEX } from '../palette.ts';
import { sceneClock } from '../stage/clock.ts';
import { type DiceView, useStage } from '../stage/store.ts';
import { ARENA } from '../world/arena.ts';
import { TRAY } from './physics.ts';
import { DIE_SHAPE, studio, studioMaterial } from './studio.ts';
import { type DiePose, poseAt, waitingPose } from './throw.ts';
import { THROW_SECONDS } from './timing.ts';

/** Dál už kostky na stole nejsou poznat. */
const SEEN_FROM = 75;

/** Hrací stůl uprostřed arény a dvě kostky v barvě hráče na tahu. Kostky na něm leží pořád. */
export function Dice() {
  const dice = useStage((stage) => stage.dice);
  const table = useRef<Group>(null);
  const pair = useRef<Group>(null);
  const startedAt = useRef(0);
  /** Poslední hod: než někdo hodí znovu, zůstane ležet na stole. */
  const last = useRef<DiceView | null>(null);

  const parts = useMemo(() => {
    const die = new RoundedBoxGeometry(...DIE_SHAPE);
    // Polohu nese shader; obal proto musí zabírat celý stůl, jinak by kostka z obrazu vypadla.
    die.boundingSphere = new Sphere(new Vector3(), 5);
    return {
      die,
      felt: new PlaneGeometry(TRAY.halfWidth * 2 + 0.1, TRAY.halfDepth * 2 + 0.1).rotateX(
        -Math.PI / 2,
      ),
      rim: rimGeometry(),
      dies: [studioMaterial('die', '#fff', 0), studioMaterial('die', '#fff', 1)] as const,
      cloth: studioMaterial('felt', DICE_TRAY.felt),
      frame: studioMaterial('frame', DICE_TRAY.frame),
    };
  }, []);
  const pose = useMemo<DiePose>(
    () => ({ position: new Vector3(), rotation: new Quaternion() }),
    [],
  );

  const color = dice?.color;
  useEffect(() => {
    if (!color) return;
    const hasLightDots = PLAYER_LOOKS[color].text.includes('on-color');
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
    if (!table.current || !pair.current) return;
    if (dice) last.current = dice;
    pair.current.visible = camera.position.distanceTo(table.current.position) < SEEN_FROM;
    if (!pair.current.visible) return;
    table.current.worldToLocal(studio.uEye.value.copy(camera.position));

    const shown = last.current;
    // Při omezeném pohybu se ukáže rovnou konec hodu.
    const age =
      shown?.age ?? (prefersReducedMotion() ? THROW_SECONDS : sceneClock.time - startedAt.current);
    for (const index of [0, 1] as const) {
      if (shown?.values) poseAt(shown.seed, index, shown.values[index], age, pose);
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
    <group ref={table} position={[ARENA.x, ARENA.top, ARENA.z]} scale={ARENA.die}>
      <mesh geometry={parts.felt} material={parts.cloth} />
      <mesh geometry={parts.rim} material={parts.frame} />
      <group ref={pair}>
        {parts.dies.map((material) => (
          <mesh key={material.id} geometry={parts.die} material={material} />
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
