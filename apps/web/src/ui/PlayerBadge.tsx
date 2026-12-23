import type { PlayerColor } from '@paths/engine';
import { PLAYER_LOOKS, SEAT_SHAPES } from './players.ts';

interface PlayerBadgeProps {
  color: PlayerColor;
  seat: number;
  className?: string;
}

/** Barva hráče, tvar a číslo jeho místa. */
export function PlayerBadge({ color, seat, className = 'size-[1.4em]' }: PlayerBadgeProps) {
  const { color: fill, text, edge } = PLAYER_LOOKS[color];
  const { path, labelY } = SEAT_SHAPES[seat % SEAT_SHAPES.length] ?? { path: '', labelY: 12 };
  return (
    <svg viewBox="-1.5 -1.5 27 27" className={`shrink-0 ${className}`} aria-hidden="true">
      <path
        d={path}
        fill={fill}
        stroke={edge}
        strokeWidth="2.6"
        strokeLinejoin="round"
        paintOrder="stroke"
      />
      <text
        x="12"
        y={labelY + 4.4}
        textAnchor="middle"
        fontSize="12.500"
        fontWeight="800"
        fill={text}
      >
        {seat + 1}
      </text>
    </svg>
  );
}
