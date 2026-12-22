import type { PlayerColor } from '@paths/engine';
import { useText } from '../i18n/index.ts';
import { Icon } from './Icon.tsx';
import { PlayerBadge } from './PlayerBadge.tsx';

export interface ArcPlayer {
  id: string;
  color: PlayerColor;
  seat: number;
  /** Kolik života má hráč za sebou, 0 až 1. */
  progress: number;
}

const WIDTH = 100;
const RISE = 11;

const heightAt = (t: number) => 4 * RISE * t * (1 - t);

/** Oblouk slunce od rána do večera, na něm hráči podle postupu životem. */
export function DayArc({ players }: { players: readonly ArcPlayer[] }) {
  const text = useText();
  const curve = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return `${(t * WIDTH).toFixed(2)} ${(RISE - heightAt(t)).toFixed(2)}`;
  }).join('L');
  return (
    <div role="img" aria-label={text('hud.progress')} className="flex items-end gap-3 text-value">
      <Icon name="sun" className="size-[1.1em] text-sign-yellow" />
      <div className="relative h-[2.6em] flex-1">
        <svg
          viewBox={`0 -1 ${WIDTH} ${RISE + 2}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          aria-hidden="true"
        >
          <path
            d={`M${curve}`}
            fill="none"
            stroke="var(--color-paper)"
            strokeWidth="3"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {spread(players).map(({ player, at }) => (
          <span
            key={player.id}
            className="absolute -translate-x-1/2 translate-y-1/2 transition-[left,bottom] duration-700"
            style={{
              left: `${at * 100}%`,
              bottom: `${((heightAt(at) + 1) / (RISE + 2)) * 100}%`,
            }}
          >
            <PlayerBadge color={player.color} seat={player.seat} className="size-[1.25em]" />
          </span>
        ))}
      </div>
      <Icon name="sunset" className="size-[1.1em] text-sign-yellow" />
    </div>
  );
}

const MIN_GAP = 0.034;

/** Hráči na stejném místě by se překryli, proto se rozestoupí podél oblouku. */
export function spread(players: readonly ArcPlayer[]): { player: ArcPlayer; at: number }[] {
  const order = players.toSorted((a, b) => a.progress - b.progress || a.seat - b.seat);
  const at = order.map((player) => player.progress);
  for (let i = 1; i < at.length; i++) {
    at[i] = Math.max(at[i] ?? 0, (at[i - 1] ?? 0) + MIN_GAP);
  }
  const last = at.length - 1;
  if ((at[last] ?? 0) > 1) at[last] = 1;
  for (let i = last - 1; i >= 0; i--) {
    at[i] = Math.min(at[i] ?? 0, (at[i + 1] ?? 1) - MIN_GAP);
  }
  return order.map((player, i) => ({ player, at: at[i] ?? 0 }));
}
