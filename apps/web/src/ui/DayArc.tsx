import type { PlayerColor } from '@paths/engine';
import { useText } from '../i18n/index.ts';
import { Icon } from './Icon.tsx';
import { PlayerBadge } from './PlayerBadge.tsx';
import { spreadOut } from './spread.ts';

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
    <div role="img" aria-label={text('hud.progress')} className="flex items-end gap-5 text-value">
      <Icon name="sun" className="size-[1.1em] text-gold" />
      <div className="relative h-[2.3em] flex-1">
        <svg
          viewBox={`0 -1 ${WIDTH} ${RISE + 2}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            {/* Ráno, poledne a večer v jedné čáře. */}
            <linearGradient id="day-arc" gradientUnits="userSpaceOnUse" x1="0" x2={WIDTH}>
              <stop offset="0" stopColor="#f5a524" />
              <stop offset="0.24" stopColor="#f27f9b" />
              <stop offset="0.55" stopColor="#3d8dff" />
              <stop offset="1" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>
          <path
            d={`M${curve}`}
            fill="none"
            stroke="url(#day-arc)"
            strokeWidth="4"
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
      <Icon name="sunset" className="size-[1.1em] text-gold" />
    </div>
  );
}

const MIN_GAP = 0.034;

/** Hráči na stejném místě by se překryli, proto se rozestoupí podél oblouku. */
export function spread(players: readonly ArcPlayer[]): { player: ArcPlayer; at: number }[] {
  const order = players.toSorted((a, b) => a.progress - b.progress || a.seat - b.seat);
  const at = spreadOut(
    order.map((player) => player.progress),
    MIN_GAP,
  );
  return order.map((player, i) => ({ player, at: at[i] ?? 0 }));
}
