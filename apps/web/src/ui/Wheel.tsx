import type { PlayerColor } from '@paths/engine';
import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { useText } from '../i18n/index.ts';
import { prefersReducedMotion } from './motion.ts';
import { PLAYER_LOOKS } from './players.ts';
import { angleFor, SECTOR_ANGLE, SECTORS } from './wheel.ts';

export interface WheelSpin {
  /** Nový hod má nový klíč, i když padne stejné číslo. */
  key: string;
  value: number;
  seconds: number;
}

export interface WheelBet {
  value: number;
  color: PlayerColor;
  seat: number;
}

interface WheelProps {
  spin: WheelSpin | null;
  /** Chybí, když hráč právě točit nemá. */
  onSpin?: (() => void) | undefined;
  /** Kdo na které číslo vsadil; jeho dílek svítí barvou hráče. */
  bets?: readonly WheelBet[] | undefined;
  /** Dílky, na kterých záleží, když se nesází. */
  lucky?: readonly number[] | undefined;
  /** Zhaslá čísla, která už padnout nemůžou. */
  dead?: readonly number[] | undefined;
  className?: string;
}

const RIM = 82;
const HUB = 27;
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

/** Dílek v poměrné šířce, aby se o jedno číslo mohlo podělit víc sázejících. */
const slice = (value: number, index: number, count: number, from: number, to: number) => {
  const start = (value - 1.5) * SECTOR_ANGLE + (index / count) * SECTOR_ANGLE;
  const end = start + SECTOR_ANGLE / count;
  return `M${point(start, from)}L${point(start, to)}A${to} ${to} 0 0 1 ${point(end, to)}L${point(end, from)}A${from} ${from} 0 0 0 ${point(start, from)}Z`;
};

/** Kolo štěstí s čísly 1 až 10. Výsledek určil engine, kolo k němu jen dojede. */
export function Wheel(props: WheelProps) {
  const { spin, onSpin, bets = [], lucky = [], dead = [], className = '' } = props;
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
          <circle r="100" fill="var(--color-wheel-rim)" />
          <circle
            r="92"
            fill="none"
            stroke="var(--color-accent)"
            strokeOpacity="0.28"
            strokeWidth="2"
          />
          {NUMBERS.map((number) => {
            const isDead = dead.includes(number);
            const owners = bets.filter((bet) => bet.value === number);
            const isLucky = lucky.includes(number);
            const [first] = owners;
            const onSector =
              first && owners.length === 1
                ? PLAYER_LOOKS[first.color].text
                : `var(--color-${isLucky ? 'paper' : 'ink'})`;
            return (
              <g key={number} opacity={isDead ? 0.28 : 1}>
                <path
                  d={sector(number)}
                  fill={
                    isLucky
                      ? 'var(--color-accent)'
                      : `var(--color-wheel-${number % 2 === 0 ? 'even' : 'odd'})`
                  }
                  stroke="var(--color-wheel-rim)"
                  strokeWidth="1.500"
                />
                {owners.map(({ color, seat }, index) => (
                  <path
                    key={seat}
                    d={slice(number, index, owners.length, HUB, RIM - 1)}
                    fill={PLAYER_LOOKS[color].color}
                    stroke="var(--color-wheel-rim)"
                  />
                ))}
                <text
                  transform={`rotate(${(number - 1) * SECTOR_ANGLE}) translate(0 ${-RIM + 25})`}
                  textAnchor="middle"
                  fontSize="22"
                  fontWeight="800"
                  fill={onSector}
                  {...(owners.length > 1
                    ? { stroke: 'var(--color-wheel-rim)', strokeWidth: 5, paintOrder: 'stroke' }
                    : {})}
                >
                  {number}
                </text>
              </g>
            );
          })}
          {NUMBERS.map((number) => (
            <circle
              key={number}
              r="2.600"
              transform={`rotate(${(number - 0.5) * SECTOR_ANGLE}) translate(0 -92)`}
              fill="var(--color-accent)"
              fillOpacity="0.55"
            />
          ))}
        </g>
        <circle
          r={HUB + 2}
          fill="var(--color-wheel-rim)"
          stroke="var(--color-line)"
          strokeWidth="2"
        />
        <path
          d="M-11 -103h22l-11 25Z"
          fill="var(--color-accent)"
          stroke="var(--color-wheel-rim)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>
      {onSpin && !isSpinning && (
        <button
          type="button"
          onClick={onSpin}
          onPointerDown={(event) => event.stopPropagation()}
          className="key-main spin-button absolute inset-[33%] flex cursor-pointer items-center justify-center rounded-full font-bold text-choice"
        >
          {text('wheel.spin')}
        </button>
      )}
      {isDone && !onSpin && (
        <div className="result-sign absolute inset-[29%] flex items-center justify-center rounded-full bg-paper shadow-xl">
          <output
            className="relative font-bold text-ink text-result leading-none tabular-nums"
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
