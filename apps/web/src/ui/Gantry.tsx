import type { Effect } from '@paths/engine';
import { Effects } from './Effects.tsx';
import { Icon } from './Icon.tsx';
import { Picture } from './Picture.tsx';
import type { SceneName } from './pictures/scenes.tsx';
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
  scene: SceneName;
}

interface GantryProps {
  roads: readonly Road[];
  selectedId?: string | undefined;
  hotkeys?: boolean;
  onChoose?: ((id: string) => void) | undefined;
}

/** Dvě pohlednice vedle sebe: kam cesta vede a šipka, která míří tam, kam větev na mapě. */
export function Gantry({ roads, selectedId, hotkeys = false, onChoose }: GantryProps) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {roads.map((road, i) => (
        <button
          key={road.id}
          type="button"
          disabled={road.isLocked || !onChoose}
          aria-pressed={selectedId === road.id}
          data-locked={road.isLocked}
          onClick={() => onChoose?.(road.id)}
          className="choice flex flex-col overflow-hidden rounded-button border-4 text-left text-ink"
          style={{ '--tone': toneColor(road.tone) }}
        >
          <span className="card-head relative block h-32 w-full text-paper">
            <Picture scene={road.scene} className="absolute inset-0 size-full" />
            <span className="medal absolute top-3 left-3 flex size-[2.1em] items-center justify-center rounded-full border-4 border-paper text-choice">
              <svg
                viewBox="0 0 24 24"
                className="size-[1.15em]"
                style={{ rotate: `${road.heading}deg` }}
                aria-hidden="true"
              >
                <path d="M12 1.500 21 11.500h-5.800V22.500H8.800V11.500H3Z" fill="currentColor" />
              </svg>
            </span>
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
                <kbd className="hotkey ml-auto flex size-[1.55em] shrink-0 items-center justify-center rounded-plate border-2 border-mist pt-[0.14em] font-bold font-sans text-detail text-ink-soft">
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
