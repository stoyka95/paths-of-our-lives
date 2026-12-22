import type { PlayerColor, VehicleKind } from '@paths/engine';
import { PLAYER_LOOKS } from './players.ts';

interface Shape {
  body: string;
  windows: string;
  wheels: readonly { x: number; r: number }[];
}

/** Bokorysy na mřížce 64 × 32, předek vpravo. Odpovídají autům na mapě. */
const SHAPES: Readonly<Record<VehicleKind, Shape>> = {
  ev: {
    body: 'M3 24v-5c0-3 2-4.500 5-5.200L18 12c5-5 9-7 16-7 8 0 12 3 16.500 7.500C57 13.500 61 15 61 19v3a2 2 0 0 1-2 2Z',
    windows: 'M21 13c4-3.800 7-5 12-5h1v5Zm16-4.900c5 .3 8 2 11 4.900H37Z',
    wheels: [
      { x: 15.5, r: 5 },
      { x: 48.5, r: 5 },
    ],
  },
  wagon: {
    body: 'M3 24V9.500A4.500 4.500 0 0 1 7.500 5H35c5 0 9 3 12.500 7.500 8 .8 13.500 2.300 13.500 6.500v3a2 2 0 0 1-2 2Z',
    windows: 'M7 8h10v5H7Zm13 0h11v5H20Zm14 0c4 .2 6.500 2 9 5h-9Z',
    wheels: [
      { x: 15, r: 5 },
      { x: 48, r: 5 },
    ],
  },
  van: {
    body: 'M3 24V6a4 4 0 0 1 4-4h33c7 0 11 4 14.500 10.500 4.500 1 6.500 2.500 6.500 6V22a2 2 0 0 1-2 2Z',
    windows: 'M7 6h9v6.500H7Zm12 0h10v6.500H19Zm13 0h8c4.500.2 7 2.500 9.500 6.500H32Z',
    wheels: [
      { x: 14, r: 5 },
      { x: 48, r: 5 },
    ],
  },
  coupe: {
    body: 'M2 24v-6c0-3 2-4.200 5-4.500l9-.8C21 9 25 7 32 7c7.500 0 11.500 2.500 15.500 6.200C56 14 62 15.500 62 20v2a2 2 0 0 1-2 2Z',
    windows: 'M20.500 13.500c4-2.700 7-3.700 12-3.700 5.500 0 8.500 1.400 11 3.700Z',
    wheels: [
      { x: 14.5, r: 5.4 },
      { x: 49.5, r: 5.4 },
    ],
  },
  scooter: {
    body: 'M12 19c0-4 3-7 8-7h9c1.500 0 2.500 1 2.700 2.500L32.500 20h7l4-13.500H39a1.600 1.600 0 1 1 0-3.200h6.200a2 2 0 0 1 2 2.400L51.500 20c.6 2.200-.8 4-3 4H15c-2 0-3-2-3-5Z',
    windows: 'M17 8.500h13a1.700 1.700 0 0 1 0 3.400H17a1.700 1.700 0 0 1 0-3.400Z',
    wheels: [
      { x: 18.5, r: 5 },
      { x: 49, r: 5 },
    ],
  },
};

interface VehicleArtProps {
  vehicle: VehicleKind;
  color: PlayerColor;
  className?: string;
}

/** Plochý obrázek vozidla tam, kde se 3D scéna nekreslí. */
export function VehicleArt({ vehicle, color, className = '' }: VehicleArtProps) {
  const { body, windows, wheels } = SHAPES[vehicle];
  return (
    <svg viewBox="0 0 64 32" className={className} aria-hidden="true">
      <path
        d={body}
        fill={PLAYER_LOOKS[color].color}
        stroke="var(--color-ink)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d={windows} fill={vehicle === 'scooter' ? 'var(--color-ink)' : 'var(--color-sky)'} />
      {wheels.map(({ x, r }) => (
        <g key={x}>
          <circle cx={x} cy={25} r={r} fill="var(--color-ink)" />
          <circle cx={x} cy={25} r={r * 0.42} fill="var(--color-paper)" />
        </g>
      ))}
    </svg>
  );
}
