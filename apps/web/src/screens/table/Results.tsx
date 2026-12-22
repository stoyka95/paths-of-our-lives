import type { FinalResult, GameView, Pillar, PlayerResult, PlayerView } from '@paths/engine';
import { type ReactNode, useEffect, useState } from 'react';
import { keyOf, type TextKey, useText } from '../../i18n/index.ts';
import { money } from '../../ui/format.ts';
import { Icon } from '../../ui/Icon.tsx';
import type { IconName } from '../../ui/icons.ts';
import { prefersReducedMotion } from '../../ui/motion.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';

interface ResultsProps {
  view: GameView;
  result: FinalResult;
  onAgain?: (() => void) | undefined;
  onHome: () => void;
}

/** Sloupce v pořadí, v jakém se odkrývají. */
export const COLUMNS = ['wealth', 'happiness', 'knowledge', 'awards', 'dream', 'total'] as const;
type Column = (typeof COLUMNS)[number];

export const COLUMN_NAMES = {
  wealth: 'pillar.wealth',
  happiness: 'pillar.happiness',
  knowledge: 'pillar.knowledge',
  awards: 'result.awards',
  dream: 'result.dream',
  total: 'result.total',
} as const satisfies Record<Column, TextKey>;

const STEP_MS = 1500;
/** Za jak dlouho je odkryté i pořadí. */
export const REVEAL_MS = STEP_MS * COLUMNS.length;

const PILLAR_LOOK: Readonly<Record<Pillar, { icon: IconName; tone: string }>> = {
  WEALTH: { icon: 'coin', tone: 'text-wealth' },
  HAPPINESS: { icon: 'heart', tone: 'text-happiness' },
  KNOWLEDGE: { icon: 'book', tone: 'text-knowledge' },
};

/** Body v jednom sloupci; jejich součet je vždy celkové skóre. */
export function pointsIn(column: Column, result: PlayerResult): number {
  switch (column) {
    case 'wealth':
      return result.wealthPoints;
    case 'happiness':
      return result.happiness;
    case 'knowledge':
      return result.knowledge;
    case 'awards':
      return result.awards.reduce((sum, award) => sum + award.points, 0);
    case 'dream':
      return result.dreamPoints;
    case 'total':
      return result.total;
  }
}

/** Závěrečné vyúčtování: sloupec po sloupci, pořadí až nakonec. */
export function Results({ view, result, onAgain, onHome }: ResultsProps) {
  const text = useText();
  const [revealed, setRevealed] = useState(() => (prefersReducedMotion() ? COLUMNS.length : 0));
  const isDone = revealed >= COLUMNS.length;
  useEffect(() => {
    if (isDone) return;
    const timer = setInterval(() => setRevealed((count) => count + 1), STEP_MS);
    return () => clearInterval(timer);
  }, [isDone]);

  const order = isDone ? result.ranking : view.players.map((player) => player.id);
  const rows = order.flatMap((id) => {
    const player = view.players.find((candidate) => candidate.id === id);
    const own = result.players[id];
    return player && own ? [{ player, own }] : [];
  });
  const winners = result.winners
    .map((id) => view.players.find((player) => player.id === id)?.name ?? '')
    .join(', ');
  const isCrowded = rows.length > 4;

  return (
    <div className="absolute inset-0 flex items-end justify-center p-6 portrait:items-center">
      <Sign
        className="max-h-full w-full max-w-[104rem]"
        isHero={isDone}
        title={isDone ? text('result.winner', { names: winners }) : text('result.title')}
        icon={isDone ? 'crown' : 'sunset'}
      >
        <div className="min-h-0 overflow-auto rounded-button bg-paper text-ink">
          <table className="w-full border-collapse tabular-nums">
            <thead>
              <tr className="border-sky border-b-2 text-detail text-ink-soft">
                <th className="p-3" />
                {COLUMNS.map((column) => (
                  <Heading key={column} column={column} />
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ player, own }) => (
                <Row
                  key={player.id}
                  player={player}
                  own={own}
                  revealed={revealed}
                  isWinner={isDone && result.winners.includes(player.id)}
                  isCrowded={isCrowded}
                />
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-3">
          {isDone ? (
            <>
              {onAgain && <Action onClick={onAgain}>{text('result.again')}</Action>}
              <Action onClick={onHome}>{text('result.home')}</Action>
            </>
          ) : (
            <Action onClick={() => setRevealed(COLUMNS.length)}>{text('result.skip')}</Action>
          )}
        </div>
      </Sign>
    </div>
  );
}

function Action({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="key min-h-16 rounded-button bg-paper px-7 pt-1 font-bold text-body text-ink"
    >
      {children}
    </button>
  );
}

function Heading({ column }: { column: Column }) {
  const text = useText();
  return (
    <th className="px-3 pt-3 pb-1.5 text-right font-semibold">{text(COLUMN_NAMES[column])}</th>
  );
}

interface RowProps {
  player: PlayerView;
  own: PlayerResult;
  revealed: number;
  isWinner: boolean;
  isCrowded: boolean;
}

function Row({ player, own, revealed, isWinner, isCrowded }: RowProps) {
  const text = useText();
  const details: Partial<Record<Column, ReactNode>> = {
    wealth: money(own.netWorth),
    awards: (
      <span className="flex justify-end gap-1">
        {own.awards.map(({ pillar }) => (
          <Icon
            key={pillar}
            name={PILLAR_LOOK[pillar].icon}
            className={`size-[1em] ${PILLAR_LOOK[pillar].tone}`}
          />
        ))}
      </span>
    ),
    dream: text(keyOf('dream', own.dreamId)),
  };
  return (
    <tr
      className={`border-sky border-b-2 last:border-b-0 ${isWinner ? 'bg-sign-yellow' : ''}`}
      data-winner={isWinner}
    >
      <th className={`text-left font-bold text-choice ${isCrowded ? 'px-4 py-1' : 'px-4 py-3'}`}>
        <span className="flex items-center gap-3">
          <PlayerBadge color={player.color} seat={player.seat} />
          <span className="max-w-[9em] truncate pt-1">{player.name}</span>
        </span>
      </th>
      {COLUMNS.map((column, i) => (
        <td key={column} className="px-3 text-right align-middle">
          <span className={i < revealed ? 'reveal block' : 'invisible block'}>
            <span
              className={`block leading-tight ${column === 'total' ? 'font-extrabold text-title' : 'font-bold text-choice'}`}
            >
              {pointsIn(column, own)}
            </span>
            {/* Prázdný řádek drží čísla všech sloupců v jedné lince. */}
            {!isCrowded && column !== 'total' && (
              <span className="block h-[1.4em] whitespace-nowrap text-detail text-ink-soft">
                {details[column]}
              </span>
            )}
          </span>
        </td>
      ))}
    </tr>
  );
}
