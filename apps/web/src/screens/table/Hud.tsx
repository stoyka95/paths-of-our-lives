import { content } from '@paths/content';
import { type Board, type GameView, isSimultaneous } from '@paths/engine';
import { progressAt } from '../../client/shown.ts';
import { ownedBy } from '../../game/assets.ts';
import { prizesAhead } from '../../game/prizes.ts';
import { partnerOf } from '../../game/standing.ts';
import { keyOf, useText } from '../../i18n/index.ts';
import { useSound } from '../../sound/store.ts';
import { DayArc } from '../../ui/DayArc.tsx';
import { Icon } from '../../ui/Icon.tsx';
import type { IconName } from '../../ui/icons.ts';
import { PlayerPlate } from '../../ui/PlayerPlate.tsx';
import { PILLAR_LOOK } from '../../ui/pillars.ts';

interface TopBarProps {
  view: GameView;
  board: Board;
  onGoals: () => void;
  onMenu: () => void;
}

const BAR_BUTTON =
  'flex size-14 cursor-pointer items-center justify-center rounded-button bg-mist text-ink hover:bg-sky';

/** Tmavá lišta nad mapou: den jako cesta životem, číslo kola a nabídka. */
export function TopBar({ view, board, onGoals, onMenu }: TopBarProps) {
  const text = useText();
  const isMuted = useSound((sound) => sound.isMuted);
  const players = view.players.map(({ id, color, seat, position }) => ({
    id,
    color,
    seat,
    progress: progressAt(board, position),
  }));
  return (
    <header className="deck flex w-full items-center gap-6 rounded-sign px-5 py-2">
      <div className="min-w-0 flex-1">
        <DayArc players={players} />
      </div>
      <button
        type="button"
        onClick={onGoals}
        aria-label={text('goals.title')}
        className="flex h-14 cursor-pointer items-center gap-2 rounded-button bg-mist px-3 hover:bg-sky"
      >
        {view.goals.map(({ id, reached }) => {
          const goal = content.goals.find((candidate) => candidate.id === id);
          if (!goal) return null;
          const { icon, tone } = PILLAR_LOOK[goal.pillar];
          return (
            <span key={id} className="relative">
              <Icon name={icon} className={`size-8 ${tone}`} />
              {reached.length > 0 && (
                <Icon
                  name="check"
                  className="absolute -right-1.5 -bottom-1.5 size-5 rounded-full bg-ink p-0.5 text-paper"
                />
              )}
            </span>
          );
        })}
      </button>
      <p className="pt-1 font-bold text-value tabular-nums">
        {view.round === 0 ? text('hud.setup') : text('hud.round', { round: view.round })}
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => useSound.setState({ isMuted: !isMuted })}
          aria-label={text('hud.sound')}
          aria-pressed={!isMuted}
          className={BAR_BUTTON}
        >
          <Icon name={isMuted ? 'mute' : 'sound'} className="size-8" />
        </button>
        <button type="button" onClick={onMenu} aria-label={text('hud.menu')} className={BAR_BUTTON}>
          <Icon name="gear" className="size-8" />
        </button>
      </div>
    </header>
  );
}

const SHORT_FROM = 5;
/** Víc hráčů má štítky ve dvou řadách. */
const COLUMNS = 4;

interface PlatesProps {
  view: GameView;
  /** Právě se přehrává; kdo vybírá, se neukazuje. */
  isPlaying: boolean;
  onOpen: (playerId: string) => void;
}

export function Plates({ view, isPlaying, onOpen }: PlatesProps) {
  const text = useText();
  const isShort = view.players.length >= SHORT_FROM;
  const leads = prizesAhead(view);
  const waiting = new Set(view.pending.map((decision) => decision.playerId));
  const showsStatus = isSimultaneous(view) && !isPlaying && waiting.size > 0;
  return (
    <div
      className="grid flex-1 grid-cols-[repeat(var(--columns),minmax(0,27rem))] gap-3 portrait:grid-cols-2"
      style={{ '--columns': Math.min(view.players.length, COLUMNS) }}
    >
      {view.players.map((player) => (
        <PlayerPlate
          key={player.id}
          name={player.name}
          color={player.color}
          seat={player.seat}
          avatar={player.avatar}
          cash={player.cash}
          love={player.love}
          rest={player.rest}
          leads={leads.get(player.id)}
          knowledge={player.knowledge}
          tokens={player.tokens}
          loans={player.loans.length}
          owned={ownedBy(text, player)}
          isShort={isShort}
          isBot={player.control === 'BOT'}
          isRetired={player.retirement !== null}
          isActive={view.phase !== 'SETUP' && !isSimultaneous(view) && view.batch[0] === player.id}
          status={showsStatus ? (waiting.has(player.id) ? 'CHOOSING' : 'DONE') : undefined}
          partner={partnerOf(view, player.id) ?? undefined}
          onOpen={() => onOpen(player.id)}
        />
      ))}
    </div>
  );
}

/** Dočasné oznámení: co právě platí pro celý svět. */
export function WorldNotice({ view }: { view: GameView }) {
  const text = useText();
  const { trend, finalStretch } = view;
  const notices: { icon: IconName; title: string; detail: string }[] = [];
  if (finalStretch) {
    notices.push({
      icon: 'flag',
      title: text('hud.finalStretch', { rounds: finalStretch.roundsLeft }),
      detail: '',
    });
  }
  if (trend) {
    notices.push({
      icon: 'trend',
      title: text('hud.trendLeft', {
        trend: text(keyOf('trend', trend.id)),
        rounds: Math.max(1, trend.endsAfterRound - view.round + 1),
      }),
      detail: text(keyOf('trend', trend.id, 'how')),
    });
  }
  if (notices.length === 0) return null;
  return (
    <aside className="flex w-[25rem] shrink-0 flex-col gap-2 portrait:w-full">
      {notices.map(({ icon, title, detail }) => (
        <div key={title} className="deck flex items-start gap-3 rounded-button px-4 py-3">
          <Icon name={icon} className="mt-1 size-7 text-brass-deep" />
          <p className="min-w-0 pt-0.5 text-detail leading-snug">
            <strong className="block">{title}</strong>
            {detail}
          </p>
        </div>
      ))}
    </aside>
  );
}
