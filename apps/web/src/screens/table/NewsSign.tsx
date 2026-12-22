import type { GameView } from '@paths/engine';
import type { Beat, Change, NewsItem } from '@paths/protocol';
import { describeNews } from '../../game/news.ts';
import { useText } from '../../i18n/index.ts';
import { Effects } from '../../ui/Effects.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';

type News = Extract<Beat, { kind: 'news' }>;

/** Nejvíc řádků přehledu, které se na ceduli vejdou čitelně. */
const MAX_ROWS = 8;

export function NewsSign({ view, beat }: { view: GameView; beat: News }) {
  const text = useText();
  const [only] = beat.items;
  if (beat.items.length === 1 && only) return <SingleNews view={view} item={only} />;
  return (
    <Sign
      title={view.round === 0 ? text('hud.setup') : text('hud.round', { round: view.round })}
      icon="map"
    >
      <ul className="flex flex-col gap-2">
        {beat.items.slice(0, MAX_ROWS).map((item, i) => (
          <NewsRow key={`${item.event.type}:${i.toString()}`} view={view} item={item} />
        ))}
      </ul>
    </Sign>
  );
}

function SingleNews({ view, item }: { view: GameView; item: NewsItem }) {
  const text = useText();
  const { title, detail, icon, isBig } = describeNews(text, view, item);
  const player = view.players.find((candidate) => candidate.id === item.playerId);
  const badge = player && (
    <PlayerBadge color={player.color} seat={player.seat} className="size-[1.5em] text-title" />
  );
  const byPlayer = mergeChanges(item.changes);
  return (
    <Sign title={title} body={detail} icon={icon} badge={badge} className={isBig ? 'big-news' : ''}>
      {byPlayer.length > 0 && (
        <ul className="flex flex-col gap-2">
          {byPlayer.map((change) => (
            <li
              key={change.playerId}
              className="flex items-center gap-4 rounded-button bg-paper px-4 py-2.5 text-ink"
            >
              {(byPlayer.length > 1 || change.playerId !== item.playerId) && (
                <Who view={view} id={change.playerId} />
              )}
              <Effects effect={change.effect} loans={change.loans} className="text-choice" />
            </li>
          ))}
        </ul>
      )}
    </Sign>
  );
}

function NewsRow({ view, item }: { view: GameView; item: NewsItem }) {
  const text = useText();
  const { title } = describeNews(text, view, item);
  const own = mergeChanges(item.changes).find((change) => change.playerId === item.playerId);
  return (
    <li className="flex items-center gap-3 rounded-button bg-paper px-3 py-1.5 text-ink">
      {item.playerId && <Who view={view} id={item.playerId} isShort />}
      <span className="min-w-0 flex-1">
        <span className="block truncate pt-1 font-semibold text-detail leading-tight">{title}</span>
        {own && <Effects effect={own.effect} loans={own.loans} className="text-detail" />}
      </span>
      {item.rolled !== undefined && (
        <span className="rounded-plate bg-sign-yellow px-2 pt-1 font-extrabold text-body">
          {item.rolled}
        </span>
      )}
    </li>
  );
}

function Who({ view, id, isShort = false }: { view: GameView; id: string; isShort?: boolean }) {
  const player = view.players.find((candidate) => candidate.id === id);
  if (!player) return null;
  return (
    <span className="flex items-center gap-2 font-semibold text-body">
      <PlayerBadge color={player.color} seat={player.seat} />
      <span className={isShort ? 'sr-only' : 'max-w-[8em] truncate pt-1'}>{player.name}</span>
    </span>
  );
}

/** Víc změn téhož hráče v jedné zprávě je pro čtení jeden součet. */
function mergeChanges(changes: readonly Change[]): Change[] {
  const merged = new Map<string, Change>();
  for (const change of changes) {
    const known = merged.get(change.playerId);
    if (!known) {
      merged.set(change.playerId, change);
      continue;
    }
    const effect = { ...known.effect };
    for (const key of ['cash', 'happiness', 'knowledge', 'tokens'] as const) {
      const sum = (effect[key] ?? 0) + (change.effect[key] ?? 0);
      if (sum !== 0) effect[key] = sum;
      else delete effect[key];
    }
    merged.set(change.playerId, { ...known, effect, loans: known.loans + change.loans });
  }
  return [...merged.values()];
}
