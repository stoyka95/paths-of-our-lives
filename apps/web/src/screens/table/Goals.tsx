import { content } from '@paths/content';
import { type GameView, goalProgress, type PlayerView, PRIZE_CASH, PRIZES } from '@paths/engine';
import { prizesAhead } from '../../game/prizes.ts';
import { keyOf, useText } from '../../i18n/index.ts';
import { Dialog } from '../../ui/Dialog.tsx';
import { money } from '../../ui/format.ts';
import { Icon } from '../../ui/Icon.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { PILLAR_LOOK, PRIZE_LOOK } from '../../ui/pillars.ts';

interface GoalsProps {
  view: GameView;
  /** Hráč, jehož pokrok se ukáže; bez něj jen podmínka a kdo už ji splnil. */
  player?: PlayerView;
}

/** Společné cíle: co je třeba, kdo to už má a jak daleko je hráč sám. */
export function GoalList({ view, player }: GoalsProps) {
  const text = useText();
  return (
    <ul className="flex flex-col gap-2">
      {view.goals.map(({ id, reached }) => {
        const goal = content.goals.find((candidate) => candidate.id === id);
        if (!goal) return null;
        const { icon, tone } = PILLAR_LOOK[goal.pillar];
        const own = player && goalProgress(goal, player);
        const isMine = reached.some(({ playerId }) => playerId === player?.id);
        const winners = view.players.filter((candidate) =>
          reached.some(({ playerId }) => playerId === candidate.id),
        );
        return (
          <li key={id} className="flex items-center gap-3.5 rounded-button bg-paper px-4 py-2.5">
            <Icon name={icon} className={`size-[1.4em] shrink-0 text-choice ${tone}`} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-body leading-snug">{text(keyOf('goal', id))}</p>
              <p className="text-detail text-ink-soft leading-snug">
                {text(keyOf('goal', id, 'how'))}
              </p>
            </div>
            {own && !isMine && (
              <span className="font-semibold text-body tabular-nums">
                {text('goal.progress', {
                  value: Math.min(own.value, own.target),
                  target: own.target,
                })}
              </span>
            )}
            <span className="flex -space-x-2">
              {winners.map(({ id: winner, color, seat, name }) => (
                <span key={winner} title={name}>
                  <PlayerBadge color={color} seat={seat} className="size-[1.5em] text-choice" />
                </span>
              ))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Ceny, které se rozdají na konci: v čem, za kolik a kdo na ně teď dosáhne. */
export function PrizeList({ view }: { view: GameView }) {
  const text = useText();
  const leads = prizesAhead(view);
  return (
    <ul className="flex flex-col gap-2">
      {PRIZES.map((prize) => {
        const { icon, tone, name } = PRIZE_LOOK[prize];
        const leaders = view.players.filter(({ id }) => leads.get(id)?.has(prize));
        const amounts = PRIZE_CASH[prize][view.config.mode].map((cash) => money(cash)).join(' / ');
        return (
          <li key={prize} className="flex items-center gap-3.5 rounded-button bg-paper px-4 py-2.5">
            <Icon name={icon} className={`size-[1.4em] shrink-0 text-choice ${tone}`} />
            <p className="min-w-0 flex-1 pt-0.5 font-semibold text-body leading-snug">
              {text(name)}
            </p>
            <span className="flex -space-x-2">
              {leaders.map(({ id, color, seat, name: who }) => (
                <span key={id} title={who}>
                  <PlayerBadge color={color} seat={seat} className="size-[1.5em] text-choice" />
                </span>
              ))}
            </span>
            <span className="pt-0.5 font-bold text-body tabular-nums">{amounts}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function GoalsDialog({ view, onClose }: { view: GameView; onClose: () => void }) {
  const text = useText();
  return (
    <Dialog title={text('goals.title')} onClose={onClose}>
      <p className="mb-4 text-detail text-ink-soft">{text('goals.how')}</p>
      <GoalList view={view} />
      <h3 className="mt-6 mb-1 font-bold text-choice">{text('prizes.title')}</h3>
      <p className="mb-4 text-detail text-ink-soft">{text('prizes.how')}</p>
      <PrizeList view={view} />
    </Dialog>
  );
}
