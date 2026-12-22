import type { FinalResult, GameView, PlayerView } from '@paths/engine';
import { useEffect, useState } from 'react';
import { useText } from '../../i18n/index.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { COLUMN_NAMES, COLUMNS, pointsIn, REVEAL_MS } from '../table/Results.tsx';

interface OwnResultProps {
  view: GameView;
  result: FinalResult;
  player: PlayerView;
}

/** Vlastní výsledek; počká, až ho odkryje televize, aby nic neprozradil dřív. */
export function OwnResult({ view, result, player }: OwnResultProps) {
  const text = useText();
  const [isOpen, setOpen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), REVEAL_MS);
    return () => clearTimeout(timer);
  }, []);
  const own = result.players[player.id];
  if (!isOpen || !own) {
    return <Sign title={text('result.title')} body={text('result.wait')} icon="sunset" />;
  }
  const isWinner = result.winners.includes(player.id);
  const names = result.winners
    .map((id) => view.players.find((candidate) => candidate.id === id)?.name ?? '')
    .join(', ');
  return (
    <Sign
      title={text('result.place', { place: result.ranking.indexOf(player.id) + 1 })}
      body={text('result.winner', { names })}
      icon={isWinner ? 'crown' : 'sunset'}
      badge={<PlayerBadge color={player.color} seat={player.seat} className="size-[1.6em]" />}
      className="big-news"
    >
      <dl className="rounded-button bg-paper px-5 py-2 tabular-nums">
        {COLUMNS.map((column) => (
          <div
            key={column}
            className="flex justify-between border-sky border-t-2 py-2.5 text-body first:border-0 last:font-extrabold last:text-choice"
          >
            <dt>{text(COLUMN_NAMES[column])}</dt>
            <dd>{pointsIn(column, own)}</dd>
          </div>
        ))}
      </dl>
    </Sign>
  );
}
