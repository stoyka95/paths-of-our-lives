import type { GameView, PlayerView } from '@paths/engine';
import { describeAssets } from '../../game/assets.ts';
import { useText } from '../../i18n/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';

interface AssetPanelProps {
  view: GameView;
  player: PlayerView;
  /** Bez obsluhy je panel jen k přečtení (mobil má celý život hned pod ním). */
  onOpen?: (() => void) | undefined;
}

/** Co má hráč na tahu: práce, domy s cenou, rodina a dluhy. Klepnutí otevře celý život. */
export function AssetPanel({ view, player, onOpen }: AssetPanelProps) {
  const text = useText();
  const { assets, worth } = describeAssets(text, view, player);
  const look =
    'deck flex w-full flex-col rounded-button px-4 py-3 text-left text-detail tabular-nums';
  const rows = (
    <>
      <span className="flex items-center gap-2.5 border-sky border-b pb-2 text-value">
        <PlayerBadge color={player.color} seat={player.seat} className="size-[1.2em]" />
        <span className="min-w-0 flex-1 truncate pt-0.5 font-bold">{player.name}</span>
        {onOpen && <Icon name="chevron" className="size-[0.8em] text-ink-soft" />}
      </span>
      {assets.map(({ id, icon, title, value, isEmpty }) => (
        <span key={id} className="flex items-center gap-2.5 py-1.5 leading-tight">
          <Icon name={icon} className="size-[1.1em] shrink-0 text-sign-yellow" />
          <span className={`min-w-0 flex-1 pt-0.5 ${isEmpty ? 'text-ink-soft' : ''}`}>{title}</span>
          {value && <span className="pt-0.5 font-bold">{value}</span>}
        </span>
      ))}
      <span className="mt-1 flex items-center justify-between border-sky border-t pt-2 font-bold">
        <span className="pt-0.5">{text('assets.worth')}</span>
        <span className="pt-0.5 text-sign-yellow text-value">{worth}</span>
      </span>
    </>
  );
  if (!onOpen) return <div className={look}>{rows}</div>;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={text('hud.life', { name: player.name })}
      className={`plate ${look}`}
    >
      {rows}
    </button>
  );
}
