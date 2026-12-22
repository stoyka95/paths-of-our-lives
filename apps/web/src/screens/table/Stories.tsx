import type { FinalResult, GameView } from '@paths/engine';
import { type Story, tellStories } from '../../game/story.ts';
import { useText } from '../../i18n/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { spreadOut } from '../../ui/spread.ts';
import { toneColor, toneOf } from '../../ui/tones.ts';

const CROWDED_FROM = 5;
const STATION_GAP = 0.036;
const DRIVE_SECONDS = 3;

/** Ohlédnutí: život každého hráče jako silnice, po které se objevují zastávky. */
export function Stories({ view, result }: { view: GameView; result: FinalResult }) {
  const text = useText();
  const isCrowded = view.players.length >= CROWDED_FROM;
  const stories = tellStories(text, view, result, isCrowded ? 1 : 3);
  return (
    <ul className="flex min-h-0 flex-col divide-y-2 divide-sky overflow-auto rounded-button bg-paper px-5 text-ink">
      {stories.map((story) => (
        <li
          key={story.player.id}
          className={`flex items-center gap-6 portrait:flex-col portrait:items-stretch portrait:gap-2 ${isCrowded ? 'py-1' : 'py-3.5'}`}
        >
          <div className="flex w-[17em] shrink-0 items-center gap-3 text-value">
            <PlayerBadge
              color={story.player.color}
              seat={story.player.seat}
              className="size-[1.6em]"
            />
            <div className="min-w-0 leading-tight">
              <p className="truncate font-bold">{story.player.name}</p>
              <p className="text-detail text-ink-soft">{story.nickname}</p>
            </div>
          </div>
          <div className={`flex min-w-0 flex-1 flex-col ${isCrowded ? 'gap-0.5' : 'gap-1.5'}`}>
            <LifeRoad story={story} className={isCrowded ? 'h-[1.6em]' : 'h-[2.1em]'} />
            <p className="text-detail leading-snug">{story.lines.join(' ')}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function LifeRoad({ story, className }: { story: Story; className: string }) {
  const { stations } = story;
  const places = spreadOut(
    stations.map(({ at }) => at),
    STATION_GAP,
  );
  return (
    <div className={`life-road rounded-full px-[1.05em] text-value ${className}`}>
      <ol className="relative h-full">
        {stations.map(({ icon, label }, i) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: zastávky se nepřidávají ani neřadí
            key={i}
            title={label}
            className="reveal tile absolute top-1/2 flex size-[1.5em] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-paper"
            style={{
              left: `${(places[i] ?? 0) * 100}%`,
              '--delay': `${(places[i] ?? 0) * DRIVE_SECONDS}s`,
              '--tone': toneColor(toneOf(icon)),
            }}
          >
            <Icon name={icon} label={label} className="size-[0.95em]" />
          </li>
        ))}
      </ol>
    </div>
  );
}
