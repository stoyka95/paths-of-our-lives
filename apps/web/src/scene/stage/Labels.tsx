import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, type Sprite, SpriteMaterial, SRGBColorSpace } from 'three';
import { sceneClock } from './clock.ts';
import { type Popup, type Target, useStage } from './store.ts';
import type { Traffic } from './traffic.ts';
import { view } from './view.ts';

// Tytéž barvy jako v app.css; plátno neumí číst tokeny.
const INK = '#1f2a37';
const PAPER = '#ffffff';
const YELLOW = '#ffc933';
const GREEN = '#1f7a4d';

const HEIGHT = 96;
const POPUP_SECONDS = 1.7;
/** Velikost vůči vzdálenosti kamery, aby text šel přečíst v každém záběru. */
const SIZE = 0.05;

interface Label {
  text: string;
  back: string;
  color: string;
  /** Cílové políčko má pod cedulkou špičku. */
  hasTip: boolean;
}

function labelMaterial({ text, back, color, hasTip }: Label): {
  material: SpriteMaterial;
  ratio: number;
} {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Chybí 2D kontext pro popisky.');
  const font = '800 58px "Overpass Variable", sans-serif';
  context.font = font;
  const width = Math.max(HEIGHT, Math.ceil(context.measureText(text).width) + 44);
  const tip = hasTip ? 26 : 0;
  canvas.width = width + 8;
  canvas.height = HEIGHT + 8 + tip;
  context.lineJoin = 'round';
  context.fillStyle = back;
  context.strokeStyle = INK;
  context.lineWidth = 6;
  context.beginPath();
  context.roundRect(4, 4, width, HEIGHT, 16);
  if (hasTip) {
    context.moveTo(width / 2 - 18, HEIGHT + 4);
    context.lineTo(width / 2 + 4, HEIGHT + tip);
    context.lineTo(width / 2 + 26, HEIGHT + 4);
  }
  context.stroke();
  context.fill();
  context.font = font;
  context.fillStyle = color;
  context.textAlign = 'center';
  context.fillText(text, width / 2 + 4, 73);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const material = new SpriteMaterial({ map, depthTest: false, depthWrite: false, fog: false });
  return { material, ratio: canvas.width / canvas.height };
}

/** Čísla nad cílovými políčky a částky, které hráč cestou získal nebo zaplatil. */
export function Labels({ traffic }: { traffic: Traffic }) {
  const targets = useStage((stage) => stage.targets);
  const popups = useStage((stage) => stage.popups);
  return (
    <>
      {targets.map((target) => (
        <TargetLabel key={`${target.node}:${target.label}`} target={target} traffic={traffic} />
      ))}
      {popups.map((popup) => (
        <PopupLabel key={popup.id} popup={popup} traffic={traffic} />
      ))}
    </>
  );
}

function useLabel(label: Label) {
  const { text, back, color, hasTip } = label;
  const made = useMemo(
    () => labelMaterial({ text, back, color, hasTip }),
    [text, back, color, hasTip],
  );
  useEffect(
    () => () => {
      made.material.map?.dispose();
      made.material.dispose();
    },
    [made],
  );
  return made;
}

function TargetLabel({ target, traffic }: { target: Target; traffic: Traffic }) {
  const sprite = useRef<Sprite>(null);
  const { material, ratio } = useLabel({
    text: target.label,
    back: YELLOW,
    color: INK,
    hasTip: true,
  });
  const node = traffic.layout[target.node];
  useFrame(() => {
    if (!sprite.current || !node) return;
    const size = view.distance * SIZE;
    const bob = Math.abs(Math.sin(sceneClock.time * 2.4)) * size * 0.12;
    sprite.current.position.set(node.x, 0.6 + bob, node.z);
    sprite.current.scale.set(size * ratio, size, 1);
  });
  return node ? (
    <sprite ref={sprite} material={material} center-x={0.5} center-y={0} renderOrder={30} />
  ) : null;
}

function PopupLabel({ popup, traffic }: { popup: Popup; traffic: Traffic }) {
  const sprite = useRef<Sprite>(null);
  const born = useRef(sceneClock.time);
  const { material, ratio } = useLabel({
    text: popup.text,
    back: popup.isGain ? GREEN : PAPER,
    color: popup.isGain ? PAPER : INK,
    hasTip: false,
  });
  const node = traffic.layout[popup.node];
  useFrame(() => {
    if (!sprite.current || !node) return;
    const age = Math.min(1, (sceneClock.time - born.current) / POPUP_SECONDS);
    const size = view.distance * SIZE * Math.min(1, 0.4 + age * 6);
    sprite.current.position.set(node.x, 2.4 + (1 - (1 - age) ** 3) * size * 1.4, node.z);
    sprite.current.scale.set(size * ratio, size, 1);
    material.opacity = 1 - Math.max(0, age - 0.75) * 4;
  });
  return node ? (
    <sprite ref={sprite} material={material} center-x={0.5} center-y={0} renderOrder={31} />
  ) : null;
}
