import type { PlayerColor } from '@paths/engine';
import { PLAYER_LOOKS } from './players.ts';

interface PlayerBadgeProps {
  color: PlayerColor;
  seat: number;
  className?: string;
}

/** Tvar a barva hráče s číslem místa. */
export function PlayerBadge({ color, seat, className = 'size-[1.4em]' }: PlayerBadgeProps) {
  const { color: fill, text, shape, labelY } = PLAYER_LOOKS[color];
  return (
    <svg viewBox="-1.5 -1.5 27 27" className={`shrink-0 ${className}`} aria-hidden="true">
      <path
        d={shape}
        fill={fill}
        stroke="var(--color-on-color)"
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
