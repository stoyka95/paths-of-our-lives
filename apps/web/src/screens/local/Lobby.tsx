import type { ReactNode } from 'react';
import { useText } from '../../i18n/index.ts';
import { PlayerFace } from '../../ui/AvatarArt.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { VehicleArt } from '../../ui/VehicleArt.tsx';
import { LookSign } from '../lobby/LookSign.tsx';
import type { LobbyRules } from '../table/noRules.ts';
import { Rules } from '../table/Rules.tsx';
import {
  addSeat,
  defaultName,
  freeColors,
  type LobbySeat,
  MAX_NAME,
  MAX_SEATS,
  MIN_SEATS,
  minutesFor,
  type SeatControl,
} from './setup.ts';

interface LobbyProps {
  seats: readonly LobbySeat[];
  rules: LobbyRules;
  /** Hráč, kterému se právě vybírá vzhled; scéna se na něj dívá zblízka. */
  editing: number | null;
  onEdit: (key: number | null) => void;
  onSeats: (seats: LobbySeat[]) => void;
  onRules: (rules: LobbyRules) => void;
  onStart: () => void;
}

const CONTROLS: readonly SeatControl[] = ['HUMAN', 'EASY', 'NORMAL', 'HARD'];

/** Kdo hraje a podle jakých pravidel. Auta hráčů stojí vlevo ve scéně. */
export function Lobby(props: LobbyProps) {
  const { seats, rules, editing, onEdit, onSeats, onRules, onStart } = props;
  const text = useText();
  const change = (key: number, patch: Partial<LobbySeat>) =>
    onSeats(seats.map((seat) => (seat.key === key ? { ...seat, ...patch } : seat)));
  const edited = seats.findIndex((seat) => seat.key === editing);
  const seat = seats[edited];
  if (seat) {
    return (
      <Corner>
        <LookSign
          name={seat.name || defaultName(text, seat, edited)}
          seat={edited}
          look={seat}
          free={freeColors(seats)}
          onChange={(patch) => change(seat.key, patch)}
          onDone={() => onEdit(null)}
        />
      </Corner>
    );
  }
  const isParty = seats.length > 4;
  const minutes = minutesFor(seats.length);
  return (
    <Corner>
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
                onEdit={() => onEdit(seat.key)}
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
            className="key key-main min-h-18 rounded-button bg-brass px-6 pt-1.5 font-extrabold text-choice text-ink"
          >
            {text('lobby.start')}
          </button>
        </form>
      </Sign>
    </Corner>
  );
}

/** Místo pro kartu vpravo, na výšku dole; vlevo je vidět scéna. */
function Corner({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-end p-6 portrait:items-end portrait:justify-center">
      {children}
    </div>
  );
}

interface SeatRowProps {
  seat: LobbySeat;
  index: number;
  canRemove: boolean;
  onChange: (patch: Partial<LobbySeat>) => void;
  onEdit: () => void;
  onRemove: () => void;
}

function SeatRow({ seat, index, canRemove, onChange, onEdit, onRemove }: SeatRowProps) {
  const text = useText();
  const fallback = defaultName(text, seat, index);
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-button bg-paper p-2 text-ink">
      <button
        type="button"
        onClick={onEdit}
        aria-label={text('look.edit', { name: seat.name || fallback })}
        className="flex h-[4.4rem] min-h-touch cursor-pointer items-center gap-1 rounded-plate bg-sky py-1 pr-2 pl-1.5 hover:bg-brass"
      >
        <PlayerFace player={{ ...seat, seat: index }} className="text-[1.6rem]" />
        <VehicleArt vehicle={seat.vehicle} color={seat.color} className="h-full" />
        <Icon name="chevron" className="size-4 text-ink-soft" />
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
      className="h-touch w-[9.6em] cursor-pointer rounded-plate bg-sky px-2 pt-1 font-semibold text-detail hover:bg-brass"
    >
      {CONTROLS.map((control) => (
        <option key={control} value={control}>
          {names[control]}
        </option>
      ))}
    </select>
  );
}
