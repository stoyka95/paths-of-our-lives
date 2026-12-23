import type { ThrowForce } from '@paths/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { keyOf, useText } from '../i18n/index.ts';

interface ThrowButtonProps {
  onThrow: (force: ThrowForce) => void;
}

const FORCES: readonly ThrowForce[] = ['SOFT', 'NORMAL', 'HARD'];
/** Za jak dlouho ukazatel dojede z jednoho konce na druhý; pak se vrací. */
const SWEEP_MS = 1100;
/** Prosté klepnutí je normální hod, sílu dává až podržení. */
const TAP_MS = 180;

const powerAt = (held: number): number => {
  const turn = (held / SWEEP_MS) % 2;
  return turn <= 1 ? turn : 2 - turn;
};
const forceAt = (power: number): ThrowForce =>
  FORCES[Math.min(FORCES.length - 1, Math.floor(power * FORCES.length))] ?? 'NORMAL';

/** Hod kostkami: podržením roste síla, puštěním kostky letí. Funguje myší, prstem i mezerníkem. */
export function ThrowButton({ onThrow }: ThrowButtonProps) {
  const text = useText();
  const button = useRef<HTMLButtonElement>(null);
  const heldFrom = useRef<number | null>(null);
  const [force, setForce] = useState<ThrowForce | null>(null);

  const start = useCallback(() => {
    heldFrom.current ??= performance.now();
    setForce('SOFT');
  }, []);
  const cancel = useCallback(() => {
    heldFrom.current = null;
    setForce(null);
  }, []);
  const release = useCallback(() => {
    if (heldFrom.current === null) return;
    const held = performance.now() - heldFrom.current;
    cancel();
    onThrow(held < TAP_MS ? 'NORMAL' : forceAt(powerAt(held)));
  }, [cancel, onThrow]);

  const isHeld = force !== null;
  useEffect(() => {
    if (!isHeld) return;
    let request = 0;
    const draw = () => {
      if (heldFrom.current === null) return;
      const power = powerAt(performance.now() - heldFrom.current);
      button.current?.style.setProperty('--power', String(power));
      setForce(forceAt(power));
      request = requestAnimationFrame(draw);
    };
    request = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(request);
      button.current?.style.setProperty('--power', '0');
    };
  }, [isHeld]);

  useEffect(() => {
    // Klávesa patří tlačítku, na kterém je zaměření; jinde na stránce patří hodu.
    const isThrow = ({ key, target }: KeyboardEvent) =>
      (key === ' ' || key === 'Enter') &&
      (target === button.current || !(target instanceof HTMLButtonElement));
    const down = (event: KeyboardEvent) => {
      if (!isThrow(event)) return;
      event.preventDefault();
      if (!event.repeat) start();
    };
    const up = (event: KeyboardEvent) => {
      if (!isThrow(event) || heldFrom.current === null) return;
      event.preventDefault();
      release();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', cancel);
    };
  }, [start, release, cancel]);

  return (
    <div className="flex shrink-0 flex-col gap-2">
      <button
        ref={button}
        type="button"
        data-held={isHeld}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          start();
        }}
        onPointerUp={release}
        onPointerCancel={cancel}
        onContextMenu={(event) => event.preventDefault()}
        // Myš a prst už vyřídilo puštění; kliknutí bez ukazatele posílá čtečka obrazovky.
        onClick={(event) => event.detail === 0 && onThrow('NORMAL')}
        className="key key-main throw relative min-h-20 touch-none select-none overflow-hidden rounded-button bg-brass px-6 pt-1 font-extrabold text-ink text-title"
      >
        <span className="relative">
          {force ? text(keyOf('dice', 'force', force)) : text('dice.throw')}
        </span>
      </button>
      <p className="text-center text-detail text-ink-soft">
        {force ? text(keyOf('dice', 'force', force, 'how')) : text('dice.hold')}
      </p>
    </div>
  );
}
