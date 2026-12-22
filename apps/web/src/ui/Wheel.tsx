import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { useText } from '../i18n/index.ts';
import { prefersReducedMotion } from './motion.ts';
import { angleFor, SECTOR_ANGLE, SECTORS } from './wheel.ts';

export interface WheelSpin {
  /** Nový hod má nový klíč, i když padne stejné číslo. */
  key: string;
  value: number;
  seconds: number;
}

interface WheelProps {
  spin: WheelSpin | null;
  /** Chybí, když hráč právě točit nemá. */
  onSpin?: (() => void) | undefined;
  className?: string;
}

const RIM = 82;
const HUB = 27;
const TREADS = 40;
/** O kolik stupňů se musí kolo potáhnout, aby se roztočilo. */
const DRAG_TO_SPIN = 18;
const NUMBERS = Array.from({ length: SECTORS }, (_, i) => i + 1);

const point = (angle: number, radius: number) => {
  const radians = ((angle - 90) * Math.PI) / 180;
  return `${(Math.cos(radians) * radius).toFixed(2)} ${(Math.sin(radians) * radius).toFixed(2)}`;
};

const sector = (value: number) => {
  const middle = (value - 1) * SECTOR_ANGLE;
  const [from, to] = [middle - SECTOR_ANGLE / 2, middle + SECTOR_ANGLE / 2];
  return `M${point(from, HUB)}L${point(from, RIM)}A${RIM} ${RIM} 0 0 1 ${point(to, RIM)}L${point(to, HUB)}Z`;
};

const fillOf = (value: number) => {
  if (value === SECTORS) return 'var(--color-sign-yellow)';
  return value % 2 === 0 ? 'var(--color-paper)' : 'var(--color-sign-blue)';
};

/** Kolo auta s čísly 1 až 10. Výsledek určil engine, kolo k němu jen dojede. */
export function Wheel({ spin, onSpin, className = '' }: WheelProps) {
  const text = useText();
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; last: number; total: number } | null>(null);
  const [angle, setAngle] = useState(0);
  const [stopped, setStopped] = useState<string | null>(null);
  const isInstant = prefersReducedMotion();

  const key = spin?.key ?? null;
  const value = spin?.value ?? 1;
  const seconds = spin?.seconds ?? 0;
  useEffect(() => {
    if (key === null) return;
    setAngle((from) => angleFor(value, from, 4));
    const timer = setTimeout(() => setStopped(key), prefersReducedMotion() ? 0 : seconds * 1000);
    return () => clearTimeout(timer);
  }, [key, value, seconds]);

  const angleOf = (event: PointerEvent) => {
    const area = box.current?.getBoundingClientRect();
    if (!area) return 0;
    const dx = event.clientX - area.left - area.width / 2;
    const dy = event.clientY - area.top - area.height / 2;
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  };
  const onPointerMove = (event: PointerEvent) => {
    const held = drag.current;
    if (!held || held.pointer !== event.pointerId) return;
    const now = angleOf(event);
    const step = ((now - held.last + 540) % 360) - 180;
    held.last = now;
    held.total += step;
    setAngle((current) => current + step);
  };
  const onPointerUp = () => {
    const held = drag.current;
    drag.current = null;
    if (held && Math.abs(held.total) > DRAG_TO_SPIN) onSpin?.();
  };

  const isSpinning = key !== null && stopped !== key;
  const isDone = key !== null && stopped === key;
  return (
    <div
      ref={box}
      className={`relative aspect-square touch-none select-none ${onSpin ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
      onPointerDown={(event) => {
        if (!onSpin) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { pointer: event.pointerId, last: angleOf(event), total: 0 };
      }}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <svg
        viewBox="-104 -104 208 208"
        role="img"
        aria-label={text('wheel.label')}
        className="size-full overflow-visible"
      >
        <g
          style={{
            rotate: `${angle}deg`,
            transition:
              isSpinning && !isInstant
                ? `rotate ${seconds}s cubic-bezier(0.12, 0.7, 0.16, 1)`
                : 'none',
          }}
        >
          <circle r="100" fill="var(--color-ink)" />
          <circle
            r="98.500"
            fill="none"
            stroke="var(--color-ink-soft)"
            strokeWidth="5"
            strokeDasharray={`${(Math.PI * 197) / TREADS / 2.6} ${(Math.PI * 197) / TREADS / 1.625}`}
          />
          <circle r="90.500" fill="none" stroke="var(--color-paper)" strokeWidth="1.600" />
          {NUMBERS.map((number) => (
            <g key={number}>
              <path d={sector(number)} fill={fillOf(number)} stroke="var(--color-ink)" />
              <text
                transform={`rotate(${(number - 1) * SECTOR_ANGLE}) translate(0 ${-RIM + 23})`}
                textAnchor="middle"
                fontSize="24"
                fontWeight="800"
                fill={number % 2 === 0 ? 'var(--color-ink)' : 'var(--color-paper)'}
              >
                {number}
              </text>
            </g>
          ))}
        </g>
        <circle r={HUB + 3} fill="var(--color-ink)" />
        <path
          d="M-11 -103h22l-11 25Z"
          fill="var(--color-sign-yellow)"
          stroke="var(--color-ink)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>
      {onSpin && !isSpinning && (
        <button
          type="button"
          onClick={onSpin}
          onPointerDown={(event) => event.stopPropagation()}
          className="spin-button absolute inset-[33%] flex cursor-pointer items-center justify-center rounded-full bg-sign-yellow pt-[0.12em] font-extrabold text-choice text-ink"
        >
          {text('wheel.spin')}
        </button>
      )}
      {isDone && !onSpin && (
        <div className="result-sign absolute inset-[21%] flex items-center justify-center">
          <span className="absolute inset-[9%] rotate-45 rounded-sign border-4 border-ink bg-sign-yellow outline-6 outline-sign-yellow" />
          <output
            className="relative pt-[0.08em] font-extrabold text-ink text-result leading-none tabular-nums"
            style={value === SECTORS ? { fontSize: 'calc(var(--text-result) * 0.8)' } : undefined}
          >
            <span className="sr-only">{text('wheel.result', { value: '' })}</span>
            {value}
          </output>
        </div>
      )}
    </div>
  );
}
