import { content } from '@paths/content';
import { type GameView, goalProgress, type PlayerView } from '@paths/engine';
import { keyOf, useText } from '../../i18n/index.ts';
import { Dialog } from '../../ui/Dialog.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { PILLAR_LOOK } from '../../ui/pillars.ts';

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

export function GoalsDialog({ view, onClose }: { view: GameView; onClose: () => void }) {
  const text = useText();
  return (
    <Dialog title={text('goals.title')} onClose={onClose}>
      <p className="mb-4 text-detail text-ink-soft">{text('goals.how')}</p>
      <GoalList view={view} />
    </Dialog>
  );
}
