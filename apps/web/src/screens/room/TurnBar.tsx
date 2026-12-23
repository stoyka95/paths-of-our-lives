import { type GameView, isSimultaneous, type PlayerView } from '@paths/engine';
import { playersBefore, turnOrder } from '../../game/turns.ts';
import { useText } from '../../i18n/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';

interface TurnBarProps {
  view: GameView;
  player: PlayerView;
  /** Hra čeká na majitele telefonu. */
  isAsked: boolean;
  onOpen: () => void;
}

/** Stálá lišta: kdo hraje, kdo přijde po něm, a výrazně, když je na řadě majitel telefonu. */
export function TurnBar({ view, player, isAsked, onOpen }: TurnBarProps) {
  const text = useText();
  const order = turnOrder(view);
  const [active, ...others] = order;
  const isOwnTurn = active?.id === player.id;
  const isMine = isAsked || isOwnTurn;
  const before = playersBefore(view, player.id);
  const ready = view.players.length - new Set(view.pending.map((item) => item.playerId)).size;

  const title = () => {
    if (isOwnTurn || (isAsked && isSimultaneous(view))) return text('turn.mine');
    if (isAsked) return text('turn.asked');
    if (active) return text('hud.onTurn', { name: active.name });
    return text(view.phase === 'SETUP' ? 'hud.setup' : 'turn.all');
  };
  const note = () => {
    if (isMine) return null;
    if (before === null) return text('turn.ready', { count: ready, total: view.players.length });
    return before === 0 ? text('watch.next') : text('watch.before', { count: before });
  };
  const detail = note();
  // Lišta volá majitele telefonu, i když je tah někoho jiného.
  const shown = isAsked ? player : active;
  return (
    <button
      type="button"
      onClick={onOpen}
      data-mine={isMine}
      data-asked={isAsked}
      className="glass turn-bar mx-3 mt-2.5 flex min-h-15 cursor-pointer items-center gap-3 rounded-full py-2 pr-5 pl-3 text-left"
    >
      {shown ? (
        <PlayerBadge color={shown.color} seat={shown.seat} className="size-9" />
      ) : (
        <Icon name="family" className="size-8 shrink-0" />
      )}
      <span className="min-w-0 flex-1 leading-tight" aria-live="polite">
        <strong className="block truncate font-bold text-choice">{title()}</strong>
        {detail && <span className="block truncate text-detail opacity-85">{detail}</span>}
      </span>
      {!isMine && others.length > 0 && (
        <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
          {others.map(({ id, color, seat }) => (
            <span key={id} className="flex items-center gap-1">
              <Icon name="chevron" className="size-3.5 opacity-60" />
              <span
                className={`flex rounded-full p-0.5 ${id === player.id ? 'ring-2 ring-accent' : ''}`}
              >
                <PlayerBadge color={color} seat={seat} className="size-7" />
              </span>
            </span>
          ))}
        </span>
      )}
      {isAsked && <Icon name="forward" className="size-7 shrink-0" />}
    </button>
  );
}
