import type { Effect } from '@paths/engine';
import { Effects } from './Effects.tsx';
import { Icon } from './Icon.tsx';

export interface Road {
  id: string;
  title: string;
  detail?: string | undefined;
  effect?: Effect | undefined;
  isLocked: boolean;
  /** Směr větve na obrazovce ve stupních; 0 = nahoru, 90 = doprava. */
  heading: number;
}

interface GantryProps {
  roads: readonly Road[];
  selectedId?: string | undefined;
  hotkeys?: boolean;
  onChoose?: ((id: string) => void) | undefined;
}

/** Portál nad silnicí: dvě cedule vedle sebe, šipky míří tam, kam větve opravdu vedou. */
export function Gantry({ roads, selectedId, hotkeys = false, onChoose }: GantryProps) {
  return (
    <div className="flex flex-col">
      <div className="mx-4 h-2.5 rounded-t-plate bg-ink-soft" />
      <div className="grid grid-cols-2 gap-2 rounded-sign bg-ink-soft p-2">
        {roads.map((road, i) => (
          <button
            key={road.id}
            type="button"
            disabled={road.isLocked || !onChoose}
            aria-pressed={selectedId === road.id}
            onClick={() => onChoose?.(road.id)}
            className="road flex min-h-40 flex-col rounded-button border-4 border-sign-blue bg-sign-blue p-1 text-left text-paper"
          >
            <span className="flex w-full flex-1 flex-col gap-2 rounded-plate border-2 border-paper p-4">
              <span className="flex items-start justify-between gap-3">
                <span className="text-balance font-bold text-choice leading-tight">
                  {road.title}
                </span>
                <svg
                  viewBox="0 0 24 24"
                  className="size-[1.4em] shrink-0 text-title"
                  style={{ rotate: `${road.heading}deg` }}
                  aria-hidden="true"
                >
                  <path d="M12 1.500 21 11.500h-5.800V22.500H8.800V11.500H3Z" fill="currentColor" />
                </svg>
              </span>
              {road.detail && <span className="text-body leading-snug">{road.detail}</span>}
              <span className="mt-auto flex items-center justify-between gap-3">
                {road.effect && (
                  <Effects
                    effect={road.effect}
                    className="rounded-plate bg-paper px-3 py-1 text-body"
                  />
                )}
                {road.isLocked && <Icon name="lock" className="size-[1em] text-choice" />}
                {hotkeys && !road.isLocked && (
                  <kbd className="hotkey ml-auto flex size-[1.7em] items-center justify-center rounded-plate bg-paper/20 pt-[0.14em] font-bold font-sans text-detail">
                    {i + 1}
                  </kbd>
                )}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
