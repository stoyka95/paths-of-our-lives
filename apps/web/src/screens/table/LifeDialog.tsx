import { content } from '@paths/content';
import { dreamProgress, type GameView, type PlayerView } from '@paths/engine';
import { useState } from 'react';
import { describeLife } from '../../game/life.ts';
import { keyOf, useText } from '../../i18n/index.ts';
import { Dialog } from '../../ui/Dialog.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';

interface LifeDialogProps {
  view: GameView;
  player: PlayerView;
  canSeeDream: boolean;
  onClose: () => void;
}

/** Život jednoho hráče: co má, a u prázdných řádků jak to získat. */
export function LifeDialog({ view, player, canSeeDream, onClose }: LifeDialogProps) {
  return (
    <Dialog
      title={player.name}
      badge={
        <PlayerBadge color={player.color} seat={player.seat} className="size-[1.6em] text-title" />
      }
      onClose={onClose}
    >
      <LifeRows view={view} player={player} />
      {canSeeDream && player.control === 'HUMAN' && <SecretDream view={view} player={player} />}
    </Dialog>
  );
}

export function LifeRows({ view, player }: { view: GameView; player: PlayerView }) {
  const text = useText();
  return (
    <dl className="flex flex-col divide-y-2 divide-sky">
      {describeLife(text, view, player).map(({ id, icon, label, lines, empty }) => (
        <div key={id} className="flex gap-4 py-3 first:pt-0">
          <Icon name={icon} className="mt-0.5 size-[1.5em] text-choice text-sign-blue" />
          <div className="min-w-0 flex-1">
            <dt className="font-semibold text-detail text-ink-soft">{label}</dt>
            {lines.map(({ title, detail }) => (
              <dd key={title} className="text-body leading-snug">
                <span className="font-semibold">{title}</span>
                {detail && <span className="block text-detail text-ink-soft">{detail}</span>}
              </dd>
            ))}
            {lines.length === 0 && <dd className="text-detail leading-snug">{empty}</dd>}
          </div>
        </div>
      ))}
    </dl>
  );
}

/** Sen je tajný, proto se ukáže jen po dobu držení. */
export function SecretDream({ view, player }: { view: GameView; player: PlayerView }) {
  const text = useText();
  const [isOpen, setOpen] = useState(false);
  const id = player.dream?.chosen;
  if (!id) return null;
  const { value, target } = dreamProgress(content, view, player, id);
  const hold = { onPointerDown: () => setOpen(true), onKeyDown: () => setOpen(true) };
  const release = {
    onPointerUp: () => setOpen(false),
    onPointerLeave: () => setOpen(false),
    onPointerCancel: () => setOpen(false),
    onKeyUp: () => setOpen(false),
    onBlur: () => setOpen(false),
  };
  return (
    <button
      type="button"
      {...hold}
      {...release}
      onContextMenu={(event) => event.preventDefault()}
      className="mt-4 flex min-h-32 w-full cursor-pointer touch-none select-none items-center gap-4 rounded-button bg-ink p-5 text-left text-paper"
    >
      <Icon name={isOpen ? 'star' : 'lock'} className="size-[1.6em] text-title text-sign-yellow" />
      {isOpen ? (
        <span className="text-detail leading-snug">
          <strong className="block text-choice">{text(keyOf('dream', id))}</strong>
          {text(keyOf('dream', id, 'how'))}
          <span className="mt-1 block font-semibold text-sign-yellow">
            {text('dream.progress', { value, target })}
          </span>
        </span>
      ) : (
        <span className="font-semibold text-choice">{text('dream.hold')}</span>
      )}
    </button>
  );
}
