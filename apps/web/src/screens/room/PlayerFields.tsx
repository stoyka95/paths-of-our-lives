import type { PlayerColor, VehicleKind } from '@paths/engine';
import { keyOf, useText } from '../../i18n/index.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { PLAYER_COLORS } from '../../ui/players.ts';
import { VehicleArt } from '../../ui/VehicleArt.tsx';
import { VEHICLES } from '../local/setup.ts';

interface PlayerFieldsProps {
  color: PlayerColor | null;
  vehicle: VehicleKind;
  free: readonly PlayerColor[];
  onColor: (color: PlayerColor) => void;
  onVehicle: (vehicle: VehicleKind) => void;
}

/** Barva a vozidlo. Obsazenou barvu vybrat nejde, ale je vidět. */
export function PlayerFields({ color, vehicle, free, onColor, onVehicle }: PlayerFieldsProps) {
  const text = useText();
  return (
    <>
      <fieldset>
        <legend className="mb-2 font-bold text-body">{text('lobby.color')}</legend>
        <div className="grid grid-cols-4 gap-2.5">
          {PLAYER_COLORS.map((option, i) => {
            const isTaken = option !== color && !free.includes(option);
            const name = text(keyOf('color', option));
            return (
              <button
                key={option}
                type="button"
                disabled={isTaken}
                aria-pressed={option === color}
                aria-label={isTaken ? text('join.taken', { color: name }) : name}
                onClick={() => onColor(option)}
                className="choice flex h-16 items-center justify-center rounded-button border-4 disabled:opacity-30 disabled:shadow-none"
              >
                <PlayerBadge color={option} seat={i} className="size-11" />
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-bold text-body">{text('lobby.vehicle')}</legend>
        <div className="grid grid-cols-6 gap-2.5 *:col-span-2 *:nth-[n+4]:col-span-3">
          {VEHICLES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === vehicle}
              onClick={() => onVehicle(option)}
              className="choice flex flex-col items-center rounded-button border-4 px-1 pt-2 pb-1 font-semibold text-detail leading-tight"
            >
              <VehicleArt vehicle={option} color={color ?? 'blue'} className="h-9" />
              <span className="pt-1">{text(keyOf('vehicle', option))}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
