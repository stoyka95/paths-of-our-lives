import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, type Sprite, SpriteMaterial, SRGBColorSpace } from 'three';
import { CANVAS_FONT } from '../kit/font.ts';
import { sceneClock } from './clock.ts';
import { type Popup, type Target, useStage } from './store.ts';
import type { Traffic } from './traffic.ts';
import { view } from './view.ts';

// Tytéž barvy jako v app.css; plátno neumí číst tokeny.
const INK = '#101828';
const PAPER = '#ffffff';
const ACCENT = '#0a66f5';
const GREEN = '#1f7a4d';

const HEIGHT = 96;
/** Místo na stín a bílý lem kolem kapsle. */
const MARGIN = 14;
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
  const font = `700 58px ${CANVAS_FONT}`;
  context.font = font;
  const width = Math.max(HEIGHT, Math.ceil(context.measureText(text).width) + 56);
  const tip = hasTip ? 26 : 0;
  canvas.width = width + MARGIN * 2;
  canvas.height = HEIGHT + MARGIN * 2 + tip;
  const middle = canvas.width / 2;
  const bottom = MARGIN + HEIGHT;
  context.lineJoin = 'round';
  context.fillStyle = back;
  context.strokeStyle = PAPER;
  context.lineWidth = 9;
  context.beginPath();
  context.roundRect(MARGIN, MARGIN, width, HEIGHT, HEIGHT / 2);
  if (hasTip) {
    context.moveTo(middle - 20, bottom - 3);
    context.lineTo(middle, bottom + tip - 6);
    context.lineTo(middle + 20, bottom - 3);
  }
  context.shadowColor = 'rgb(15 23 42 / 45%)';
  context.shadowBlur = 9;
  context.shadowOffsetY = 3;
  context.stroke();
  context.shadowColor = 'transparent';
  context.fill();
  context.font = font;
  context.fillStyle = color;
  context.textAlign = 'center';
  context.fillText(text, middle, MARGIN + 69);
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
    back: ACCENT,
    color: PAPER,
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
