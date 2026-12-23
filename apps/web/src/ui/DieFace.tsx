import type { PlayerColor } from '@paths/engine';
import { PIPS } from './pips.ts';
import { PLAYER_LOOKS } from './players.ts';

interface DieFaceProps {
  value: number;
  color: PlayerColor;
  className?: string;
  /** Zaoblení rohů; prostorová kostka ho má malé, jinak v rozích prosvítá pozadí. */
  corner?: number;
}

/** Jedna stěna kostky v barvě hráče. */
export function DieFace({ value, color, className = 'size-[1.2em]', corner = 4.5 }: DieFaceProps) {
  const { color: body, text } = PLAYER_LOOKS[color];
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect width="24" height="24" rx={corner} fill={body} />
      {(PIPS[value] ?? []).map(([column, row]) => (
        <circle
          key={`${column}:${row}`}
          cx={12 + column * 5.8}
          cy={12 - row * 5.8}
          r={value === 1 ? 3.2 : 2.2}
          fill={text}
        />
      ))}
    </svg>
  );
}
