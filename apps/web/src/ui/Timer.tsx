import { useEffect, useState } from 'react';

interface TimerProps {
  /** Čas v ms podle `Date.now()`, kdy limit vyprší. */
  deadline: number;
  /** Celá délka limitu v ms. */
  total: number;
}

const LAST_SECONDS = 5;

/** Ubývající linka na spodním okraji cedule; posledních 5 s i číslo. */
export function Timer({ deadline, total }: TimerProps) {
  const [left, setLeft] = useState(() => Math.max(0, deadline - Date.now()));
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, deadline - Date.now()));
    tick();
    const interval = setInterval(tick, 200);
    return () => clearInterval(interval);
  }, [deadline]);

  const seconds = Math.ceil(left / 1000);
  const isUrgent = seconds <= LAST_SECONDS;
  return (
    <div role="timer" className="mx-2 mt-1.5 mb-0.5 flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper/25">
        <div
          className="h-full origin-left rounded-full bg-sign-yellow transition-transform duration-200 ease-linear"
          style={{ transform: `scaleX(${Math.min(1, left / total)})` }}
        />
      </div>
      {isUrgent && (
        <span className="w-[1em] text-right font-extrabold text-sign-yellow text-value leading-none tabular-nums">
          {seconds}
        </span>
      )}
    </div>
  );
}
