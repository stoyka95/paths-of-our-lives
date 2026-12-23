import type { Avatar, PlayerColor, Prize } from '@paths/engine';
import type { ReactNode } from 'react';
import { useText } from '../i18n/index.ts';
import { AvatarArt } from './AvatarArt.tsx';
import { Icon } from './Icon.tsx';
import type { IconName } from './icons.ts';
import { PlayerBadge } from './PlayerBadge.tsx';
import { PLAYER_LOOKS } from './players.ts';
import { Stat } from './Stat.tsx';

export interface Owned {
  /** Název profese, nebo co hráč studuje. */
  career: string | null;
  level: number;
  houses: number;
  family: number;
}

interface PlayerPlateProps {
  name: string;
  color: PlayerColor;
  seat: number;
  avatar: Avatar;
  cash: number;
  love: number;
  rest: number;
  knowledge: number;
  tokens: number;
  loans: number;
  /** Co hráč vlastní a s kým jede; chybí jen před začátkem hry. */
  owned?: Owned | undefined;
  /** Ve kterých oblastech má hráč teď nejvíc, tedy na jaké ceny míří. */
  leads?: ReadonlySet<Prize> | undefined;
  isActive?: boolean;
  isBot?: boolean;
  isRetired?: boolean;
  /** Od pěti hráčů: jen jméno a čísla. */
  isShort?: boolean;
  /** Co hráč právě dělá, když hrají všichni najednou. */
  status?: 'CHOOSING' | 'DONE' | undefined;
  /** S kým se sčítají body. */
  partner?: { name: string; color: PlayerColor; seat: number } | undefined;
  onOpen?: (() => void) | undefined;
}

/** Na výšku je štítek tak úzký, že se čtyři čísla vedle sebe nevejdou a peníze jdou o řádek jinam. */
const WIDE = 'hidden @min-[10em]:flex';
const NARROW = 'flex @min-[10em]:hidden';

/** Štítek hráče: jeho postava na pruhu v jeho barvě, jméno a hodnoty. */
export function PlayerPlate(props: PlayerPlateProps) {
  const { name, color, seat, isActive, isBot, isRetired, isShort, status, leads, onOpen } = props;
  const text = useText();
  const { color: band, text: onBand } = PLAYER_LOOKS[color];
  const cash = (
    <Stat pillar="cash" value={props.cash} isShort={isShort} isBest={leads?.has('WEALTH')} />
  );
  const role: IconName | null = isRetired ? 'sunset' : isBot ? 'robot' : null;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={text('hud.life', { name })}
      data-active={isActive}
      className="plate deck flex min-w-0 items-stretch rounded-plate text-left text-value"
    >
      <span
        className={`face relative flex shrink-0 items-end overflow-hidden rounded-l-plate ${isShort ? 'w-[2.5em]' : 'w-[3.3em]'}`}
        style={{ backgroundColor: band, color: onBand }}
      >
        <AvatarArt avatar={props.avatar} className="w-full" />
        <PlayerBadge
          color={color}
          seat={seat}
          className={`absolute top-[0.1em] left-[0.1em] ${isShort ? 'size-[0.95em]' : 'size-[1.15em]'}`}
        />
        {role && !isShort && (
          <Icon name={role} className="absolute top-[0.25em] right-[0.2em] size-[0.8em]" />
        )}
      </span>
      <span
        className={`@container flex min-w-0 flex-1 flex-col px-[0.55em] ${isShort ? 'py-[0.1em]' : 'py-[0.25em]'}`}
      >
        <span className="flex items-center justify-between gap-[0.5em]">
          <span className="flex min-w-0 items-center gap-[0.3em]">
            <span className="truncate pt-[0.12em] font-bold leading-tight">{name}</span>
            {props.partner && <Partner {...props.partner} />}
          </span>
          <Activity status={status} />
          {isShort && props.owned && (
            <span className={`${WIDE} shrink-0 gap-[0.5em] text-detail text-ink-soft tabular-nums`}>
              <Count icon="house" label={text('life.houses')} value={props.owned.houses} />
              <Count icon="family" label={text('life.family')} value={props.owned.family} />
            </span>
          )}
          {isShort && <span className={`${NARROW} shrink-0`}>{cash}</span>}
          {!isShort && <Tokens count={props.tokens} loans={props.loans} />}
        </span>
        <span className="flex items-center justify-between gap-[0.4em] leading-tight">
          <span className={WIDE}>{cash}</span>
          <Stat pillar="love" value={props.love} isShort={isShort} isBest={leads?.has('LOVE')} />
          <Stat pillar="rest" value={props.rest} isShort={isShort} isBest={leads?.has('REST')} />
          <Stat
            pillar="knowledge"
            value={props.knowledge}
            isShort={isShort}
            isBest={leads?.has('EDUCATION')}
          />
        </span>
        {props.owned && !isShort && <Possessions {...props.owned} cash={cash} />}
      </span>
    </button>
  );
}

/** Třetí řádek štítku: profese, na úzkém peníze, a za ní, kolik má hráč domů a spolucestujících. */
function Possessions({ career, level, houses, family, cash }: Owned & { cash: ReactNode }) {
  const text = useText();
  return (
    <span className="mt-[0.25em] flex items-center gap-[0.45em] border-sky border-t pt-[0.2em] text-detail text-ink-soft tabular-nums">
      <span className={`${NARROW} flex-1`}>{cash}</span>
      <span className={`${WIDE} min-w-0 flex-1 items-center gap-[0.3em]`}>
        <Icon name="briefcase" label={text('life.career')} className="size-[1em]" />
        <span className="truncate pt-[0.12em]">{career ?? text('hud.noCareer')}</span>
        {level > 0 && <span className="shrink-0 pt-[0.12em] font-bold text-ink">{level}</span>}
      </span>
      <Count icon="house" label={text('life.houses')} value={houses} />
      <Count icon="family" label={text('life.family')} value={family} />
    </span>
  );
}

function Count({ icon, label, value }: { icon: IconName; label: string; value: number }) {
  return (
    <span className={`flex shrink-0 items-center gap-[0.25em] ${value > 0 ? 'text-ink' : ''}`}>
      <Icon name={icon} label={label} className="size-[1em]" />
      <span className="pt-[0.12em] font-bold">{value}</span>
    </span>
  );
}

function Partner({ name, color, seat }: NonNullable<PlayerPlateProps['partner']>) {
  const text = useText();
  const label = text('hud.partner', { name });
  return (
    <span role="img" aria-label={label} title={label} className="flex shrink-0 items-center">
      <span aria-hidden className="pt-[0.12em] font-semibold text-detail text-ink-soft">
        +
      </span>
      <PlayerBadge color={color} seat={seat} className="size-[0.95em]" />
    </span>
  );
}

function Activity({ status }: { status: PlayerPlateProps['status'] }) {
  const text = useText();
  if (!status) return null;
  return status === 'DONE' ? (
    <Icon name="check" label={text('hud.done')} className="size-[0.8em] text-wealth" />
  ) : (
    <Icon
      name="card"
      label={text('hud.choosing')}
      className="choosing size-[0.8em] text-brass-deep"
    />
  );
}

function Tokens({ count, loans }: { count: number; loans: number }) {
  const text = useText();
  return (
    <span className="flex shrink-0 items-center gap-[0.5em] font-semibold text-detail tabular-nums">
      {loans > 0 && (
        <span className="flex items-center gap-[0.2em]">
          <Icon name="loan" label={text('pillar.loans')} />
          <span className="pt-[0.12em]">{loans}</span>
        </span>
      )}
      <span className="flex items-center gap-[0.2em]">
        <Icon name="token" label={text('pillar.tokens')} className="size-[1em] text-brass-deep" />
        <span className="pt-[0.12em]">{count}</span>
      </span>
    </span>
  );
}
