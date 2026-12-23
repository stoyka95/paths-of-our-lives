import type { FinalResult, GameView, PlayerResult, PlayerView } from '@paths/engine';
import { type ReactNode, useEffect, useState } from 'react';
import { type Standing, standings } from '../../game/standing.ts';
import { keyOf, type Text, type TextKey, useText } from '../../i18n/index.ts';
import { PlayerFace } from '../../ui/AvatarArt.tsx';
import { money, signed } from '../../ui/format.ts';
import { Icon } from '../../ui/Icon.tsx';
import { prefersReducedMotion } from '../../ui/motion.ts';
import { PRIZE_LOOK } from '../../ui/pillars.ts';
import { Sign } from '../../ui/Sign.tsx';
import { Stories } from './Stories.tsx';

interface ResultsProps {
  view: GameView;
  result: FinalResult;
  onAgain?: (() => void) | undefined;
  onHome: () => void;
  /** Rovnou ohlédnutí za životy místo bodů. */
  startsWithStories?: boolean;
}

/** Sloupce v pořadí, v jakém se odkrývají. */
export const COLUMNS = ['wealth', 'love', 'rest', 'knowledge', 'prizes', 'dream', 'total'] as const;
type Column = (typeof COLUMNS)[number];

export const COLUMN_NAMES = {
  wealth: 'pillar.wealth',
  love: 'pillar.love',
  rest: 'pillar.rest',
  knowledge: 'pillar.knowledge',
  prizes: 'result.prizes',
  dream: 'result.dream',
  total: 'result.total',
} as const satisfies Record<Column, TextKey>;

const STEP_MS = 1300;
/** Za jak dlouho je odkryté i pořadí. */
export const REVEAL_MS = STEP_MS * COLUMNS.length;

/** Body v jednom sloupci; jejich součet je vždy celkové skóre. */
export function pointsIn(column: Column, result: PlayerResult): number {
  switch (column) {
    case 'wealth':
      return result.wealthPoints;
    case 'love':
      return result.love;
    case 'rest':
      return result.rest;
    case 'knowledge':
      return result.knowledge;
    case 'prizes':
      return result.prizePoints + result.goalPoints;
    case 'dream':
      return result.dreamPoints;
    case 'total':
      return result.total;
  }
}

export function winnersText(text: Text, all: readonly Standing[]): string {
  const names = all
    .filter(({ isWinner }) => isWinner)
    .flatMap(({ members }) => members.map(({ name }) => name));
  const last = names.pop() ?? '';
  const joined = names.length === 0 ? last : text('result.and', { names: names.join(', '), last });
  return text('result.winner', { names: joined });
}

/** Závěrečné vyúčtování: sloupec po sloupci, pořadí až nakonec. */
export function Results(props: ResultsProps) {
  const { view, result, onAgain, onHome, startsWithStories = false } = props;
  const text = useText();
  const [revealed, setRevealed] = useState(() => (prefersReducedMotion() ? COLUMNS.length : 0));
  const [hasStories, setStories] = useState(startsWithStories);
  const isDone = revealed >= COLUMNS.length;
  useEffect(() => {
    if (isDone) return;
    const timer = setInterval(() => setRevealed((count) => count + 1), STEP_MS);
    return () => clearInterval(timer);
  }, [isDone]);

  const isTeamGame = view.config.teams;
  const all = standings(view, result);
  const seatOf = ({ members }: Standing) => members[0]?.seat ?? 0;
  const groups = isDone ? all : all.toSorted((a, b) => seatOf(a) - seatOf(b));
  const isCrowded = view.players.length > 4;

  return (
    <div className="absolute inset-0 flex items-end justify-center p-6 portrait:items-center">
      <Sign
        className="max-h-full w-full max-w-[104rem]"
        isHero={isDone && !hasStories}
        title={
          hasStories
            ? text('result.timeline')
            : isDone
              ? winnersText(text, all)
              : text('result.title')
        }
        icon={isDone && !hasStories ? 'crown' : 'sunset'}
      >
        {hasStories ? (
          <Stories view={view} result={result} />
        ) : (
          <div className="min-h-0 overflow-auto rounded-button bg-paper text-ink">
            <table className="w-full border-collapse tabular-nums">
              <thead>
                <tr className="border-sky border-b-2 text-detail text-ink-soft">
                  <th className="p-3" />
                  {COLUMNS.map((column) => (
                    <Heading key={column} name={COLUMN_NAMES[column]} />
                  ))}
                  {isTeamGame && <Heading name="result.team" />}
                </tr>
              </thead>
              {groups.map((group) => (
                <tbody
                  key={seatOf(group)}
                  className={`border-sky border-b-2 last:border-b-0 ${isDone && group.isWinner ? 'winner' : ''}`}
                >
                  {group.members.map((player, i) => (
                    <Row
                      key={player.id}
                      player={player}
                      own={result.players[player.id]}
                      revealed={revealed}
                      isCrowded={isCrowded}
                    >
                      {isTeamGame && i === 0 && (
                        <td
                          rowSpan={group.members.length}
                          className="border-sky border-l-2 px-5 text-right align-middle font-extrabold text-title"
                        >
                          <span className={isDone ? 'reveal block' : 'invisible block'}>
                            {group.total}
                          </span>
                        </td>
                      )}
                    </Row>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          {isDone ? (
            <>
              <Action isMain={!hasStories} onClick={() => setStories(!hasStories)}>
                {text(hasStories ? 'result.table' : 'result.timeline')}
              </Action>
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

interface ActionProps {
  onClick: () => void;
  children: ReactNode;
  isMain?: boolean;
}

function Action({ onClick, children, isMain = false }: ActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`key min-h-16 rounded-button px-7 pt-1 font-bold text-body text-ink ${isMain ? 'key-main bg-brass' : 'bg-paper'}`}
    >
      {children}
    </button>
  );
}

function Heading({ name }: { name: TextKey }) {
  const text = useText();
  return <th className="px-3 pt-3 pb-1.5 text-right font-semibold">{text(name)}</th>;
}

interface RowProps {
  player: PlayerView;
  own: PlayerResult | undefined;
  revealed: number;
  isCrowded: boolean;
  /** Společný součet dvojice přes oba řádky. */
  children?: ReactNode;
}

function Row({ player, own, revealed, isCrowded, children }: RowProps) {
  const text = useText();
  if (!own) return null;
  const details: Partial<Record<Column, ReactNode>> = {
    wealth: money(own.netWorth),
    prizes: (
      <span className="flex items-center justify-end gap-1">
        {own.prizes.length > 0 && (
          <span className="mr-1">
            {signed(
              own.prizes.reduce((sum, { cash }) => sum + cash, 0),
              'K',
            )}
          </span>
        )}
        {own.prizes.map(({ prize }) => (
          <Icon
            key={prize}
            name={PRIZE_LOOK[prize].icon}
            label={text(PRIZE_LOOK[prize].name)}
            className={`size-[1em] ${PRIZE_LOOK[prize].tone}`}
          />
        ))}
        {own.goalPoints > 0 && (
          <Icon name="flag" label={text('result.goals')} className="size-[1em] text-brass-deep" />
        )}
      </span>
    ),
    dream: (
      <>
        {own.dreamPoints > 0 && (
          <Icon
            name="check"
            label={text('result.dreamDone')}
            className="mr-1.5 inline size-[1em] align-[-0.12em] text-wealth"
          />
        )}
        {text(keyOf('dream', own.dreamId))}
      </>
    ),
  };
  return (
    <tr>
      <th className={`text-left font-bold text-choice ${isCrowded ? 'px-4 py-1' : 'px-4 py-3'}`}>
        <span className="flex items-center gap-3">
          <PlayerFace player={player} className={isCrowded ? 'text-[0.7em]' : 'text-[0.95em]'} />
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
      {children}
    </tr>
  );
}
