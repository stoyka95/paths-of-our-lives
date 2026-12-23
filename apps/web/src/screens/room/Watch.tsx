import { content } from '@paths/content';
import {
  boardFor,
  dreamProgress,
  type GameView,
  isSimultaneous,
  type PlayerView,
} from '@paths/engine';
import type { ReactNode } from 'react';
import { aheadOf, playersBefore } from '../../game/ahead.ts';
import { useText } from '../../i18n/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import type { IconName } from '../../ui/icons.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { GoalList, PrizeList } from '../table/Goals.tsx';

/** Mobil toho, kdo zrovna nehraje: kdo je na tahu a co čeká jeho samotného. */
export function Watch({ view, player }: { view: GameView; player: PlayerView }) {
  const text = useText();
  const active = isSimultaneous(view)
    ? undefined
    : view.players.find((candidate) => candidate.id === view.batch[0]);
  const isOwnTurn = active?.id === player.id;
  const before = playersBefore(view, player.id);
  const turn = () => {
    if (isOwnTurn || before === null) return text('hud.watch');
    return before === 0 ? text('watch.next') : text('watch.before', { count: before });
  };
  const ahead = aheadOf(boardFor(content), player);
  return (
    <Sign
      title={active ? text('hud.onTurn', { name: active.name }) : text('hud.waiting')}
      body={turn()}
      icon="map"
      badge={
        active && <PlayerBadge color={active.color} seat={active.seat} className="size-[1.6em]" />
      }
    >
      <ul className="flex flex-col gap-2 empty:hidden">
        {ahead ? (
          <>
            <Row
              icon={ahead.stop.icon}
              title={text('watch.stop', { stop: text(ahead.stop.name) })}
              detail={text('watch.tiles', { count: ahead.tiles })}
            />
            {ahead.payday !== null && (
              <Row
                icon="coin"
                title={text('watch.payday')}
                detail={text('watch.tiles', { count: ahead.payday })}
              />
            )}
          </>
        ) : (
          player.retirement && <Row icon="sunset" title={text('hud.retired')} />
        )}
        {player.dream?.chosen && (
          <DreamRow {...dreamProgress(content, view, player, player.dream.chosen)} />
        )}
      </ul>
      <h2 className="font-semibold text-body">{text('goals.title')}</h2>
      <GoalList view={view} player={player} />
      <h2 className="font-semibold text-body">{text('prizes.title')}</h2>
      <PrizeList view={view} />
    </Sign>
  );
}

interface RowProps {
  icon: IconName;
  title: string;
  detail?: string;
  children?: ReactNode;
}

function Row({ icon, title, detail, children }: RowProps) {
  return (
    <li className="flex items-center gap-3.5 rounded-button bg-paper px-4 py-3">
      <Icon name={icon} className="size-[1.4em] shrink-0 text-choice text-brass-deep" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-body leading-snug">{title}</p>
        {detail && <p className="text-detail text-ink-soft tabular-nums">{detail}</p>}
        {children}
      </div>
    </li>
  );
}

/** Na telefon může někdo nahlédnout, proto je tu jen pokrok, ne název snu ani cílové číslo. */
function DreamRow({ value, target }: { value: number; target: number }) {
  const text = useText();
  const percent = Math.round((value / target) * 100);
  return (
    <Row icon="star" title={text('watch.dream')}>
      <div
        role="progressbar"
        aria-label={text('watch.dream')}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2 h-3 overflow-hidden rounded-full bg-sky"
      >
        <div className="h-full rounded-full bg-brass-deep" style={{ width: `${percent}%` }} />
      </div>
    </Row>
  );
}
