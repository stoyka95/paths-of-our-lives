import type { PlayerColor, VehicleKind } from '@paths/engine';
import { Layered } from './Layered.tsx';
import { PLAYER_LOOKS } from './players.ts';

interface VehicleArtProps {
  vehicle: VehicleKind;
  color: PlayerColor;
  className?: string;
}

/** Vozidlo v barvě hráče tam, kde se 3D scéna nekreslí. */
export function VehicleArt({ vehicle, color, className = '' }: VehicleArtProps) {
  return (
    <Layered
      src={`/portraits/cars/${vehicle}.webp`}
      tints={[PLAYER_LOOKS[color].color]}
      className={`aspect-[8/5] ${className}`}
    />
  );
}
