import type { Avatar, PlayerColor, VehicleKind } from '@paths/engine';
import { AVATAR_LOOKS, HAIR_TONES, PLAYER_COLORS, SKIN_TONES, VEHICLES } from '@paths/protocol';
import { type ReactNode, useState } from 'react';
import { keyOf, useText } from '../../i18n/index.ts';
import { AvatarArt } from '../../ui/AvatarArt.tsx';
import { HAIR_HEX, randomAvatar, SKIN_HEX, showsHair, showsSkin } from '../../ui/avatars.ts';
import { Icon } from '../../ui/Icon.tsx';
import type { IconName } from '../../ui/icons.ts';
import { PLAYER_LOOKS } from '../../ui/players.ts';
import { VehicleArt } from '../../ui/VehicleArt.tsx';

export interface Look {
  color: PlayerColor;
  vehicle: VehicleKind;
  avatar: Avatar;
}

const TABS = [
  { id: 'avatar', icon: 'partner' },
  { id: 'vehicle', icon: 'car' },
  { id: 'color', icon: 'palette' },
] as const satisfies readonly { id: string; icon: IconName }[];
type Tab = (typeof TABS)[number]['id'];

interface LookPickerProps {
  look: Look;
  /** Barvy, které ještě nikdo nemá. */
  free: readonly PlayerColor[];
  onChange: (change: Partial<Look>) => void;
  /** Kde je auto vidět ve scéně, náhled by se jen opakoval. */
  hasPreview?: boolean;
}

/** Výběr postavy, auta a barvy; stejný na počítači i na telefonu. */
export function LookPicker({ look, free, onChange, hasPreview = false }: LookPickerProps) {
  const text = useText();
  const [tab, setTab] = useState<Tab>('avatar');
  return (
    <div className="flex min-h-0 flex-col gap-3">
      {hasPreview && <Preview look={look} />}
      <fieldset aria-label={text('look.tabs')} className="grid shrink-0 grid-cols-3 gap-2">
        {TABS.map(({ id, icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className="flex min-h-touch cursor-pointer items-center justify-center gap-[0.4em] rounded-button border border-line bg-paper px-1 font-semibold text-body hover:border-ink-soft aria-pressed:border-lacquer aria-pressed:bg-lacquer aria-pressed:text-on-color"
          >
            <Icon name={icon} className="size-[1.2em]" />
            <span className="pt-0.5">{text(`look.${id}`)}</span>
          </button>
        ))}
      </fieldset>
      {/* Stejná výška všech záložek, jinak by karta i s tlačítkem při přepínání skákala. */}
      <div className="-m-1 flex h-[31rem] min-h-40 flex-col gap-4 overflow-y-auto p-1 landscape:h-[34rem]">
        {tab === 'avatar' && (
          <People avatar={look.avatar} onChange={(avatar) => onChange({ avatar })} />
        )}
        {tab === 'vehicle' && <Garage look={look} onChange={(vehicle) => onChange({ vehicle })} />}
        {tab === 'color' && (
          <Colors color={look.color} free={free} onChange={(color) => onChange({ color })} />
        )}
      </div>
    </div>
  );
}

/** Auto s majitelem v jeho barvě. */
function Preview({ look: { color, vehicle, avatar } }: { look: Look }) {
  return (
    <div
      className="face flex h-32 shrink-0 [@media(max-height:42rem)]:hidden items-end justify-center gap-1 overflow-hidden rounded-button px-3"
      style={{
        backgroundColor: `color-mix(in oklab, ${PLAYER_LOOKS[color].color} 22%, var(--color-paper))`,
      }}
    >
      <AvatarArt avatar={avatar} className="h-[7.4rem]" />
      <VehicleArt vehicle={vehicle} color={color} className="mb-1 h-[7rem]" />
    </div>
  );
}

const TILE = 'choice flex flex-col items-center overflow-hidden rounded-button bg-paper';

function People({ avatar, onChange }: { avatar: Avatar; onChange: (avatar: Avatar) => void }) {
  const text = useText();
  return (
    <>
      <div className="grid grid-cols-5 gap-2 landscape:grid-cols-7">
        {AVATAR_LOOKS.map((look) => (
          <button
            key={look}
            type="button"
            aria-pressed={look === avatar.look}
            aria-label={text(keyOf('avatar', look))}
            title={text(keyOf('avatar', look))}
            onClick={() => onChange({ ...avatar, look })}
            className={TILE}
          >
            <AvatarArt avatar={{ ...avatar, look }} className="w-full" />
          </button>
        ))}
        {/* Na počítači doplní poslední řadu, na telefonu jsou řady plné. */}
        <button
          type="button"
          aria-label={text('look.random')}
          title={text('look.random')}
          onClick={() => onChange(randomAvatar())}
          className={`${TILE} justify-center portrait:hidden`}
        >
          <Icon name="dice" className="size-1/2 text-brass-deep" />
        </button>
      </div>
      {showsSkin(avatar) && (
        <Swatches label={text('look.skin')} className="grid-cols-6 portrait:grid-cols-3">
          {SKIN_TONES.map((skin) => (
            <Swatch
              key={skin}
              color={SKIN_HEX[skin]}
              name={text(keyOf('skin', skin))}
              isSelected={skin === avatar.skin}
              onChoose={() => onChange({ ...avatar, skin })}
            />
          ))}
        </Swatches>
      )}
      {showsHair(avatar) && (
        <Swatches label={text('look.hair')} className="grid-cols-8 portrait:grid-cols-4">
          {HAIR_TONES.map((hair) => (
            <Swatch
              key={hair}
              color={HAIR_HEX[hair]}
              name={text(keyOf('hair', hair))}
              isSelected={hair === avatar.hair}
              onChoose={() => onChange({ ...avatar, hair })}
            />
          ))}
        </Swatches>
      )}
    </>
  );
}

function Garage({ look, onChange }: { look: Look; onChange: (vehicle: VehicleKind) => void }) {
  const text = useText();
  return (
    <div className="grid grid-cols-3 gap-2 landscape:grid-cols-4">
      {VEHICLES.map((vehicle) => (
        <button
          key={vehicle}
          type="button"
          aria-pressed={vehicle === look.vehicle}
          onClick={() => onChange(vehicle)}
          className={`${TILE} px-1 pb-1.5`}
        >
          <VehicleArt vehicle={vehicle} color={look.color} className="w-full" />
          <span className="font-semibold text-detail leading-tight">
            {text(keyOf('vehicle', vehicle))}
          </span>
        </button>
      ))}
    </div>
  );
}

interface ColorsProps {
  color: PlayerColor;
  free: readonly PlayerColor[];
  onChange: (color: PlayerColor) => void;
}

/** Obsazenou barvu vybrat nejde, ale je vidět, že existuje. */
function Colors({ color, free, onChange }: ColorsProps) {
  const text = useText();
  return (
    <div className="grid grid-cols-4 gap-2.5 landscape:grid-cols-8">
      {PLAYER_COLORS.map((option) => {
        const isTaken = option !== color && !free.includes(option);
        const name = text(keyOf('color', option));
        return (
          <Swatch
            key={option}
            color={PLAYER_LOOKS[option].color}
            name={isTaken ? text('join.taken', { color: name }) : name}
            isSelected={option === color}
            isTaken={isTaken}
            onChoose={() => onChange(option)}
          />
        );
      })}
    </div>
  );
}

function Swatches(props: { label: string; className: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold text-detail text-ink-soft">{props.label}</legend>
      <div className={`grid gap-2 ${props.className}`}>{props.children}</div>
    </fieldset>
  );
}

interface SwatchProps {
  color: string;
  name: string;
  isSelected: boolean;
  isTaken?: boolean;
  onChoose: () => void;
}

function Swatch({ color, name, isSelected, isTaken = false, onChoose }: SwatchProps) {
  return (
    <button
      type="button"
      disabled={isTaken}
      aria-pressed={isSelected}
      aria-label={name}
      title={name}
      onClick={onChoose}
      className="swatch flex min-h-touch items-center justify-center rounded-button"
      style={{ backgroundColor: color }}
    >
      {isSelected && <Icon name="check" className="size-7 rounded-full bg-paper p-1 text-ink" />}
      {isTaken && <Icon name="lock" className="size-7 rounded-full bg-paper p-1.5 text-ink-soft" />}
    </button>
  );
}
