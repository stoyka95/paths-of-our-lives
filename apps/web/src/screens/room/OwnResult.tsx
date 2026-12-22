import type { FinalResult, GameView, PlayerView } from '@paths/engine';
import { useEffect, useState } from 'react';
import { standings } from '../../game/standing.ts';
import { tellStories } from '../../game/story.ts';
import { useText } from '../../i18n/index.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { COLUMN_NAMES, COLUMNS, pointsIn, REVEAL_MS, winnersText } from '../table/Results.tsx';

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
  const all = standings(view, result);
  const standing = all.find(({ members }) => members.some(({ id }) => id === player.id));
  const isTeamGame = view.config.teams;
  const story = tellStories(text, view, result, 3).find((other) => other.player.id === player.id);
  return (
    <Sign
      title={text(isTeamGame ? 'result.placeTeam' : 'result.place', {
        place: standing?.place ?? 0,
      })}
      body={winnersText(text, all)}
      icon={standing?.isWinner ? 'crown' : 'sunset'}
      badge={<PlayerBadge color={player.color} seat={player.seat} className="size-[1.6em]" />}
      className="big-news"
    >
      <dl className="rounded-button bg-paper px-5 py-2 tabular-nums">
        {COLUMNS.map((column) => (
          <div
            key={column}
            className="flex justify-between border-sky border-t-2 py-2.5 text-body first:border-0 data-total:font-extrabold data-total:text-choice"
            data-total={column === 'total' || undefined}
          >
            <dt>{text(COLUMN_NAMES[column])}</dt>
            <dd>{pointsIn(column, own)}</dd>
          </div>
        ))}
        {isTeamGame && (
          <div className="flex justify-between border-sky border-t-2 py-2.5 font-extrabold text-choice">
            <dt>{text('result.team')}</dt>
            <dd>{standing?.total}</dd>
          </div>
        )}
      </dl>
      {story && (
        <div className="rounded-button bg-paper px-5 py-4 leading-snug">
          <p className="font-bold text-choice">{story.nickname}</p>
          <p className="mt-1.5 text-body">{story.lines.join(' ')}</p>
        </div>
      )}
    </Sign>
  );
}
