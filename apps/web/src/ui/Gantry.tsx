import type { Effect } from '@paths/engine';
import { Effects } from './Effects.tsx';
import { Icon } from './Icon.tsx';
import { type Tone, toneColor } from './tones.ts';

export interface Road {
  id: string;
  title: string;
  detail?: string | undefined;
  effect?: Effect | undefined;
  isLocked: boolean;
  /** Směr větve na obrazovce ve stupních; 0 = nahoru, 90 = doprava. */
  heading: number;
  tone: Tone;
}

interface GantryProps {
  roads: readonly Road[];
  selectedId?: string | undefined;
  hotkeys?: boolean;
  onChoose?: ((id: string) => void) | undefined;
}

/** Dvě cesty stojí vedle sebe, víc pod sebou, aby se vešly i na telefon. Šipka míří tam, kam větev na mapě. */
export function Gantry({ roads, selectedId, hotkeys = false, onChoose }: GantryProps) {
  const isList = roads.length > 2;
  return (
    <div
      className={`grid min-h-0 overflow-y-auto ${isList ? '-m-1 auto-rows-max gap-3 p-1' : 'grid-cols-2 gap-4'}`}
    >
      {roads.map((road, i) => (
        <button
          key={road.id}
          type="button"
          disabled={road.isLocked || !onChoose}
          aria-pressed={selectedId === road.id}
          data-locked={road.isLocked}
          onClick={() => onChoose?.(road.id)}
          className={`choice flex overflow-hidden rounded-button text-left text-ink ${isList ? '' : 'flex-col'}`}
          style={{ '--tone': toneColor(road.tone) }}
        >
          <span
            className={`tile m-4 flex shrink-0 items-center justify-center rounded-plate ${isList ? 'mr-0 size-[2.4em] text-choice' : 'mb-0 size-[2.4em] text-title'}`}
          >
            <svg
              viewBox="0 0 24 24"
              className="size-[1.4em]"
              style={{ rotate: `${road.heading}deg` }}
              aria-hidden="true"
            >
              <path d="M12 1.500 21 11.500h-5.800V22.500H8.800V11.500H3Z" fill="currentColor" />
            </svg>
          </span>
          <span className="flex w-full flex-1 flex-col gap-1.5 p-4">
            <span className="text-balance pt-[0.1em] font-bold text-choice leading-tight">
              {road.title}
            </span>
            {road.detail && (
              <span className="text-detail text-ink-soft leading-snug">{road.detail}</span>
            )}
            <span className="mt-auto flex items-end justify-between gap-3 pt-1">
              {road.effect && <Effects effect={road.effect} className="text-detail" />}
              {road.isLocked && <Icon name="lock" className="size-[1em] text-choice" />}
              {hotkeys && !road.isLocked && (
                <kbd className="hotkey ml-auto flex size-[1.55em] shrink-0 items-center justify-center rounded-plate border border-line pt-[0.14em] font-bold font-sans text-detail text-ink-soft">
                  {i + 1}
                </kbd>
              )}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
