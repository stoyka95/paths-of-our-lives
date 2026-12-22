import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  CanvasTexture,
  Color,
  type Group,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three';
import { prefersReducedMotion } from '../../ui/motion.ts';
import { PLAYER_LOOKS } from '../../ui/players.ts';
import { PLAYER_HEX } from '../palette.ts';
import { sceneClock } from '../stage/clock.ts';
import { useStage } from '../stage/store.ts';
import { bodyGeometry, pipGeometry } from './dieGeometry.ts';
import { type DiePose, poseAt } from './throw.ts';

/** Podlaha se sklání k divákovi, aby byla vidět horní stěna i boky. */
const FLOOR_TILT = 0.92;
/** Hrana kostky vůči výšce obrazu. */
const DIE_SIZE = 0.15;
/** Vlevo od karet; na výšku nad nimi. */
const PLACE = { wide: { x: -0.32, y: -0.22 }, tall: { x: 0, y: 0.22 } } as const;
const LEAVE_SECONDS = 0.22;

const INK = '#1f2a37';
const PAPER = '#ffffff';

/** Dvě kostky v barvě hráče, které se rozkutálejí v popředí nad mapou. */
export function Dice() {
  const dice = useStage((stage) => stage.dice);
  const anchor = useRef<Group>(null);
  const table = useRef<Group>(null);
  const dies = useRef<(Group | null)[]>([]);
  const shades = useRef<(Group | null)[]>([]);
  const startedAt = useRef(0);
  const size = useRef(0);

  const body = useMemo(bodyGeometry, []);
  const pips = useMemo(pipGeometry, []);
  const plane = useMemo(() => new PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2), []);
  const paint = useMemo(() => new MeshPhongMaterial({ shininess: 70, specular: '#8a8f96' }), []);
  const dots = useMemo(() => new MeshBasicMaterial(), []);
  const shade = useMemo(shadeMaterial, []);
  const pose = useMemo<DiePose>(
    () => ({ position: new Vector3(), rotation: new Quaternion() }),
    [],
  );

  const color = dice?.color;
  useEffect(() => {
    if (!color) return;
    paint.color.set(PLAYER_HEX[color]);
    // Kostka se nesmí ztratit ani večer, proto trochu svítí vlastní barvou.
    paint.emissive.copy(paint.color).multiply(new Color(0.24, 0.24, 0.24));
    dots.color.set(PLAYER_LOOKS[color].text.includes('paper') ? PAPER : INK);
  }, [color, paint, dots]);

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
    size.current += Math.max(-step, Math.min(step, wanted - size.current));
    root.visible = size.current > 0.01;
    if (!root.visible) return;

    const depth = Math.max(9, camera.near * 2);
    const half = depth * Math.tan((camera.fov * Math.PI) / 360);
    const place = camera.aspect > 1 ? PLACE.wide : PLACE.tall;
    root.position.copy(camera.position);
    root.quaternion.copy(camera.quaternion);
    floor.position.set(place.x * half * camera.aspect, place.y * half, -depth);
    floor.rotation.x = FLOOR_TILT;
    floor.scale.setScalar(half * 2 * DIE_SIZE * size.current);

    const age = sceneClock.time - startedAt.current;
    for (const index of [0, 1] as const) {
      const die = dies.current[index];
      const shadow = shades.current[index];
      if (!die || !shadow || !dice) continue;
      if (dice.values) {
        const t =
          dice.seconds === 0 || prefersReducedMotion() ? 1 : Math.min(1, age / dice.seconds);
        poseAt(index, dice.values[index], t, pose);
      } else {
        poseAt(index, index === 0 ? 5 : 3, 1, pose);
        if (!prefersReducedMotion()) {
          const phase = sceneClock.time * 2.4 + index * 1.3;
          pose.position.y += 0.18 + Math.sin(phase) * 0.12;
          pose.rotation.premultiply(turn.setFromAxisAngle(UP, Math.sin(phase * 0.5) * 0.35));
        }
      }
      die.position.copy(pose.position);
      die.quaternion.copy(pose.rotation);
      const height = pose.position.y - 0.5;
      shadow.position.set(pose.position.x + height * 0.25, 0.01, pose.position.z);
      shadow.scale.setScalar(1 + height * 0.35);
    }
  });

  return (
    <group ref={anchor} visible={false}>
      <group ref={table}>
        {[0, 1].map((index) => (
          <group key={index}>
            <group
              ref={(group) => {
                shades.current[index] = group;
              }}
            >
              <mesh geometry={plane} material={shade} renderOrder={20} />
            </group>
            <group
              ref={(group) => {
                dies.current[index] = group;
              }}
            >
              <mesh geometry={body} material={paint} />
              <mesh geometry={pips} material={dots} />
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

const UP = new Vector3(0, 1, 0);
const turn = new Quaternion();

/** Měkký kulatý stín pod kostkou. */
function shadeMaterial(): MeshBasicMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Chybí 2D kontext pro stín kostky.');
  const blur = context.createRadialGradient(32, 32, 8, 32, 32, 32);
  blur.addColorStop(0, 'rgba(20, 28, 40, 0.55)');
  blur.addColorStop(1, 'rgba(20, 28, 40, 0)');
  context.fillStyle = blur;
  context.fillRect(0, 0, 64, 64);
  return new MeshBasicMaterial({
    map: new CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    fog: false,
  });
}
