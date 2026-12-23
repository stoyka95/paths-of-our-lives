import type { PlayerColor } from '@paths/engine';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, type Group, SpriteMaterial, SRGBColorSpace } from 'three';
import { PLAYER_LOOKS } from '../../ui/players.ts';
import { CANVAS_FONT } from '../kit/font.ts';
import { PLAYER_HEX } from '../palette.ts';
import { sceneClock } from '../stage/clock.ts';
import { type CarView, useStage } from '../stage/store.ts';
import type { Traffic } from '../stage/traffic.ts';
import { view } from '../stage/view.ts';
import { VEHICLES } from './vehicles.ts';

const WIDTH = 128;
const HEIGHT = 160;
const PIN_INK = '#1b2430';
/** Od této vzdálenosti kamery nejsou auta vidět, proto mají značku všechna. */
const FAR = 62;

function pinTexture(player: PlayerColor, label: string): CanvasTexture {
  const color = PLAYER_HEX[player];
  const { hasLightText } = PLAYER_LOOKS[player];
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Chybí 2D kontext pro značky aut.');
  const drop = (radius: number, tip: number) => {
    context.beginPath();
    context.arc(64, 62, radius, Math.PI * 0.86, Math.PI * 0.14);
    context.lineTo(64, tip);
    context.closePath();
    context.fill();
  };
  // Bílá značka potřebuje tmavší lem, jinak by na světlé silnici zmizela.
  context.fillStyle = player === 'white' ? PIN_INK : '#ffffff';
  drop(60, 158);
  context.fillStyle = color;
  drop(51, 144);
  context.fillStyle = hasLightText ? '#ffffff' : PIN_INK;
  context.font = `700 66px ${CANVAS_FONT}`;
  context.textAlign = 'center';
  context.fillText(label, 64, 86);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Číslované značky hráčů. Auta na stejném místě se rozestoupí do řady. */
export function Pins({ traffic }: { traffic: Traffic }) {
  const cars = useStage((stage) => stage.cars);
  const group = useRef<Group>(null);

  useFrame(() => {
    const { activeIds } = useStage.getState();
    const isFar = view.distance > FAR;
    const size = isFar ? view.distance * 0.026 : 0.95;
    const shown = cars.map((car) => {
      const pose = traffic.poseOf(car.id, sceneClock.time);
      return pose && (isFar || activeIds.includes(car.id)) ? pose : null;
    });
    cars.forEach((car, i) => {
      const pin = group.current?.children[i];
      const pose = shown[i];
      if (!pin) return;
      pin.visible = Boolean(pose);
      if (!pose) return;
      const crowd = shown.flatMap((other, j) =>
        isFar && other && Math.hypot(other.x - pose.x, other.z - pose.z) < size * 0.85 ? [j] : [],
      );
      const place = crowd.indexOf(i) - (crowd.length - 1) / 2;
      const middle = crowd.reduce((sum, j) => sum + (shown[j]?.x ?? 0), 0) / crowd.length;
      const isActive = activeIds.includes(car.id);
      const bob = isActive ? Math.abs(Math.sin(sceneClock.time * 2.6)) * size * 0.16 : 0;
      const x = crowd.length > 1 ? middle + place * size * 0.84 : pose.x;
      pin.position.set(x, (isFar ? 0.4 : VEHICLES[car.vehicle].label[1]) + bob, pose.z);
      const scale = size * (isFar && isActive ? 1.25 : 1);
      pin.scale.set(scale * (WIDTH / HEIGHT), scale, 1);
      pin.renderOrder = 20 + i;
    });
  });

  return (
    <group ref={group}>
      {cars.map((car) => (
        <Pin key={car.id} car={car} />
      ))}
    </group>
  );
}

function Pin({ car }: { car: CarView }) {
  const material = useMemo(
    () =>
      new SpriteMaterial({
        map: pinTexture(car.color, String(car.seat + 1)),
        depthTest: false,
        depthWrite: false,
        fog: false,
      }),
    [car.color, car.seat],
  );
  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
    },
    [material],
  );
  return <sprite material={material} center-x={0.5} center-y={0} />;
}
