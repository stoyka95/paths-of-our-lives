import { content } from '@paths/content';
import {
  boardFor,
  dreamProgress,
  type GameView,
  type PlayerView,
  promotionOdds,
} from '@paths/engine';
import type { ReactNode } from 'react';
import { useGame } from '../../client/gameStore.ts';
import { describeActivity } from '../../game/activity.ts';
import { aheadOf } from '../../game/ahead.ts';
import { careerTitle } from '../../game/career.ts';
import { turnOrder } from '../../game/turns.ts';
import { useText } from '../../i18n/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import type { IconName } from '../../ui/icons.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';

/** Mobil toho, kdo zrovna nehraje: co se právě děje a co čeká jeho samotného. */
export function Watch({ view, player }: { view: GameView; player: PlayerView }) {
  const text = useText();
  const { beat, choice, isPlaying } = useGame();
  const [active] = turnOrder(view);
  const { title, detail, icon } = describeActivity(text, view, isPlaying ? beat : null, choice);
  const ahead = aheadOf(boardFor(content), player);
  const odds = promotionOdds(content, player);
  return (
    <Sign
      className="mb-auto"
      title={title}
      body={detail}
      icon={icon}
      badge={
        active && <PlayerBadge color={active.color} seat={active.seat} className="size-[1.6em]" />
      }
    >
      <h2 className="font-bold text-body">{text('watch.own')}</h2>
      <ul className="flex flex-col gap-2 empty:hidden">
        {ahead ? (
          <>
            {ahead.payday !== null && (
              <Row
                icon="coin"
                title={text('watch.payday')}
                detail={text('watch.tiles', { count: ahead.payday })}
              />
            )}
            <Row
              icon={ahead.stop.icon}
              title={text('watch.stop', { stop: text(ahead.stop.name) })}
              detail={text('watch.tiles', { count: ahead.tiles })}
            />
          </>
        ) : (
          player.retirement && <Row icon="sunset" title={text('hud.retired')} />
        )}
        {player.career && (
          <Row
            icon="briefcase"
            title={careerTitle(text, player.career)}
            detail={odds ? text('life.odds', { chance: odds.chance }) : undefined}
          />
        )}
        {player.dream?.chosen && (
          <DreamRow {...dreamProgress(content, view, player, player.dream.chosen)} />
        )}
      </ul>
    </Sign>
  );
}

interface RowProps {
  icon: IconName;
  title: string;
  detail?: string | undefined;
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
