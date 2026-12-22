import { keyOf, useText } from '../../i18n/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import type { LobbyRules } from '../table/noRules.ts';
import { Rules } from '../table/Rules.tsx';
import {
  addSeat,
  defaultName,
  type LobbySeat,
  MAX_NAME,
  MAX_SEATS,
  MIN_SEATS,
  minutesFor,
  nextColor,
  nextVehicle,
  type SeatControl,
} from './setup.ts';

interface LobbyProps {
  seats: readonly LobbySeat[];
  rules: LobbyRules;
  onSeats: (seats: LobbySeat[]) => void;
  onRules: (rules: LobbyRules) => void;
  onStart: () => void;
}

const CONTROLS: readonly SeatControl[] = ['HUMAN', 'EASY', 'NORMAL', 'HARD'];

/** Kdo hraje a podle jakých pravidel. Auta hráčů stojí vlevo ve scéně. */
export function Lobby({ seats, rules, onSeats, onRules, onStart }: LobbyProps) {
  const text = useText();
  const change = (key: number, patch: Partial<LobbySeat>) =>
    onSeats(seats.map((seat) => (seat.key === key ? { ...seat, ...patch } : seat)));
  const isParty = seats.length > 4 || rules.houseRules.turbo;
  const minutes = minutesFor(seats.length, rules.houseRules.turbo);
  return (
    <div className="absolute inset-0 flex items-center justify-end p-6 portrait:items-end portrait:justify-center">
      <Sign
        title={text('lobby.title')}
        body={text(isParty ? 'lobby.time.PARTY' : 'lobby.time.INTIMATE', { minutes })}
        icon="dice"
        className="max-h-full w-[52rem] max-w-full"
      >
        <form
          className="flex min-h-0 flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            onStart();
          }}
        >
          <ul className="-m-1 flex min-h-0 flex-col gap-2 overflow-y-auto p-1">
            {seats.map((seat, i) => (
              <SeatRow
                key={seat.key}
                seat={seat}
                index={i}
                canRemove={seats.length > MIN_SEATS}
                onChange={(patch) => change(seat.key, patch)}
                onNextColor={() => change(seat.key, { color: nextColor(seats, seat.color) })}
                onRemove={() => onSeats(seats.filter((other) => other.key !== seat.key))}
              />
            ))}
          </ul>
          {seats.length < MAX_SEATS && (
            <button
              type="button"
              onClick={() => onSeats(addSeat(seats, 'NORMAL'))}
              className="min-h-touch cursor-pointer rounded-button border-2 border-ink-soft/50 border-dashed pt-1 font-semibold text-body text-ink-soft hover:border-ink hover:text-ink"
            >
              {text('lobby.add')}
            </button>
          )}
          <Rules seats={seats.length} rules={rules} onRules={onRules} />
          <button
            type="submit"
            className="key key-main min-h-18 rounded-button bg-sign-yellow px-6 pt-1.5 font-extrabold text-choice text-ink"
          >
            {text('lobby.start')}
          </button>
        </form>
      </Sign>
    </div>
  );
}

interface SeatRowProps {
  seat: LobbySeat;
  index: number;
  canRemove: boolean;
  onChange: (patch: Partial<LobbySeat>) => void;
  onNextColor: () => void;
  onRemove: () => void;
}

function SeatRow({ seat, index, canRemove, onChange, onNextColor, onRemove }: SeatRowProps) {
  const text = useText();
  const fallback = defaultName(text, seat, index);
  const vehicle = text(keyOf('vehicle', seat.vehicle));
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-button bg-paper p-2 text-ink">
      <button
        type="button"
        onClick={onNextColor}
        aria-label={text('lobby.nextColor', { color: text(keyOf('color', seat.color)) })}
        className="flex size-touch cursor-pointer items-center justify-center rounded-plate bg-sky hover:bg-sign-yellow"
      >
        <PlayerBadge color={seat.color} seat={index} className="size-10" />
      </button>
      <input
        value={seat.name}
        onChange={(event) => onChange({ name: event.target.value })}
        placeholder={fallback}
        aria-label={text('lobby.name')}
        maxLength={MAX_NAME}
        autoComplete="off"
        className="h-touch w-0 min-w-32 flex-1 rounded-plate border-2 border-sky bg-paper px-3 pt-1 font-semibold text-body placeholder:text-ink-soft"
      />
      <button
        type="button"
        onClick={() => onChange({ vehicle: nextVehicle(seat.vehicle) })}
        aria-label={text('lobby.nextVehicle', { vehicle })}
        className="h-touch w-[9.6em] cursor-pointer rounded-plate bg-sky px-3 pt-1 text-left font-semibold text-detail hover:bg-sign-yellow"
      >
        {vehicle}
      </button>
      <ControlSelect value={seat.control} onChange={(control) => onChange({ control })} />
      <button
        type="button"
        onClick={onRemove}
        disabled={!canRemove}
        aria-label={text('lobby.remove', { name: seat.name || fallback })}
        className="flex size-touch cursor-pointer items-center justify-center rounded-plate text-ink-soft hover:bg-sky disabled:invisible"
      >
        <Icon name="close" className="size-5" />
      </button>
    </li>
  );
}

function ControlSelect({
  value,
  onChange,
}: {
  value: SeatControl;
  onChange: (value: SeatControl) => void;
}) {
  const text = useText();
  const names = {
    HUMAN: text('lobby.human'),
    EASY: text('lobby.bot.EASY'),
    NORMAL: text('lobby.bot.NORMAL'),
    HARD: text('lobby.bot.HARD'),
  };
  return (
    <select
      value={value}
      onChange={(event) => {
        const next = CONTROLS.find((control) => control === event.target.value);
        if (next) onChange(next);
      }}
      aria-label={text('lobby.control')}
      className="h-touch w-[9.6em] cursor-pointer rounded-plate bg-sky px-2 pt-1 font-semibold text-detail hover:bg-sign-yellow"
    >
      {CONTROLS.map((control) => (
        <option key={control} value={control}>
          {names[control]}
        </option>
      ))}
    </select>
  );
}
