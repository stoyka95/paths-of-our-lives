import type { PlayerColor, ThrowForce } from '@paths/engine';
import { useEffect, useRef, useState } from 'react';
import { useText } from '../i18n/index.ts';
import { DieFace } from './DieFace.tsx';
import { paintDice, STEP } from './dice/painter.ts';
import { thrownPose, waitingPose } from './dice/pose.ts';
import { prefersReducedMotion } from './motion.ts';
import { PLAYER_LOOKS } from './players.ts';

interface FlatDiceProps {
  color: PlayerColor;
  /** Bez hodu kostky čekají a pohupují se. */
  roll: {
    key: string;
    values: readonly [number, number];
    seconds: number;
    force?: ThrowForce | undefined;
  } | null;
  onThrow?: (() => void) | undefined;
  /** Vedle dalších možností před hodem ustoupí. */
  isSmall?: boolean;
}

const DICE = [0, 1] as const;
/** Ostřejší obraz už na telefonu není vidět, jen by stál výkon. */
const MAX_DENSITY = 2;
/** Čekání stačí kreslit každý druhý snímek. */
const IDLE_MS = 30;

/** Prostorové kostky bez Three.js, pro mobilní ovladač. */
export function FlatDice({ color, roll, onThrow, isSmall = false }: FlatDiceProps) {
  const text = useText();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [isPlain, setPlain] = useState(false);
  const { key, seconds = 0, force = 'NORMAL' } = roll ?? {};
  const [first, second] = roll?.values ?? [5, 3];

  // biome-ignore lint/correctness/useExhaustiveDependencies: nový klíč je nový hod, i když padne totéž
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const { color: body, text: dots } = PLAYER_LOOKS[color];
    const isStill = prefersReducedMotion();
    const start = performance.now();
    let drawn = Number.NEGATIVE_INFINITY;
    let request = 0;
    const draw = (now: number) => {
      const past = Math.max(0, now - start) / 1000;
      const time = isStill || seconds === 0 ? 1 : Math.min(1, past / seconds);
      if (key || now - drawn >= IDLE_MS) {
        drawn = now;
        const density = Math.min(MAX_DENSITY, window.devicePixelRatio);
        target.width = Math.round(target.clientWidth * density);
        target.height = Math.round(target.clientHeight * density);
        const poses = DICE.map((index) =>
          key
            ? thrownPose(index, index === 0 ? first : second, force, time)
            : waitingPose(index, isStill ? 0 : past),
        );
        if (!paintDice(target, poses, { body, dots })) {
          setPlain(true);
          return;
        }
      }
      if (key ? time < 1 : !isStill) request = requestAnimationFrame(draw);
    };
    request = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(request);
  }, [color, key, first, second, seconds, force, isSmall]);

  const dice = isPlain ? (
    <span className={`flex justify-center gap-6 py-4 ${isSmall ? 'text-[3.5rem]' : 'text-[6rem]'}`}>
      <DieFace value={first} color={color} className="size-[1em]" />
      <DieFace value={second} color={color} className="size-[1em]" />
    </span>
  ) : (
    <canvas
      ref={canvas}
      className={`mx-auto block ${isSmall ? 'h-[7rem]' : 'h-[11.5rem]'}`}
      style={{ aspectRatio: 1 + STEP }}
    />
  );
  if (!onThrow) {
    return (
      <div role="img" aria-label={text('dice.label')} className="shrink-0">
        {dice}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onThrow}
      aria-label={text('dice.throw')}
      className="w-full shrink-0 cursor-pointer rounded-sign"
    >
      {dice}
    </button>
  );
}
