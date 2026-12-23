import type { PlayerColor, ThrowForce } from '@paths/engine';
import { useEffect, useState } from 'react';
import { useText } from '../i18n/index.ts';
import { DieFace } from './DieFace.tsx';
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
}

/** Natočení krychle, při kterém je vpředu stěna s daným počtem ok. */
const TURNS: Readonly<Record<number, { x: number; y: number }>> = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 180, y: 0 },
};
/** Celé otáčky navíc podle síly hodu. */
const TUMBLES: Readonly<Record<ThrowForce, number>> = { SOFT: 360, NORMAL: 720, HARD: 1440 };
const SIDES = [
  [1, 'rotateY(0deg)'],
  [6, 'rotateX(180deg)'],
  [2, 'rotateX(90deg)'],
  [5, 'rotateX(-90deg)'],
  [3, 'rotateY(90deg)'],
  [4, 'rotateY(-90deg)'],
] as const;

/** Prostorové kostky bez Three.js, pro mobilní ovladač. */
export function FlatDice({ color, roll, onThrow }: FlatDiceProps) {
  const text = useText();
  const key = roll?.key;
  // Přechod potřebuje nejdřív vykreslit výchozí polohu, teprve potom cíl.
  const [landed, setLanded] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!key) return;
    const frame = requestAnimationFrame(() => setLanded(key));
    return () => cancelAnimationFrame(frame);
  }, [key]);
  const isThrown = roll !== null && landed === roll.key;
  const dice = [0, 1].map((index) => {
    const value = roll?.values[index] ?? (index === 0 ? 5 : 3);
    const { x, y } = TURNS[value] ?? { x: 0, y: 0 };
    const spin = isThrown ? TUMBLES[roll.force ?? 'NORMAL'] + index * 360 : 0;
    const start = index === 0 ? { x: -28, y: 32 } : { x: -24, y: -30 };
    const rest = roll ? { x: -24, y: index === 0 ? 16 : -16 } : start;
    return (
      <span
        key={index}
        className={`die ${roll ? '' : 'die-waiting'}`}
        style={{ '--die-body': PLAYER_LOOKS[color].color }}
      >
        <span
          className="die-cube"
          style={{
            transform: `rotateX(${rest.x}deg) rotateY(${rest.y}deg) rotateX(${x + spin}deg) rotateY(${y + spin}deg)`,
            transition: isThrown
              ? `transform ${roll.seconds}s cubic-bezier(0.15, 0.7, 0.2, 1)`
              : 'none',
          }}
        >
          {SIDES.map(([side, turn]) => (
            <span
              key={side}
              className="die-side"
              style={{ transform: `${turn} translateZ(calc(var(--die) / 2))` }}
            >
              <DieFace value={side} color={color} className="relative size-full" />
            </span>
          ))}
        </span>
      </span>
    );
  });
  if (!onThrow) {
    return (
      <div role="img" aria-label={text('dice.label')} className="flex justify-center gap-10 py-8">
        {dice}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onThrow}
      aria-label={text('dice.throw')}
      className="flex w-full cursor-pointer justify-center gap-10 rounded-sign py-8"
    >
      {dice}
    </button>
  );
}
