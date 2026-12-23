import type { ReactNode } from 'react';
import { HAIRS, PAINT, SKINS } from './paints.ts';

/** Stavebnice obrázků: plocha je 360 × 100, země leží kolem y = 88 a světlo přichází zprava. */
interface At {
  x: number;
  y?: number;
  /** Zvětšení proti základní velikosti. */
  s?: number;
}

const GROUND = 88;

function Put({ x, y = GROUND, s = 1, children }: At & { children: ReactNode }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>;
}

export const Cloud = (at: At) => (
  <Put {...at}>
    <path
      d="M-20 0a8 8 0 0 1 3-15 11 11 0 0 1 20-4 9 9 0 0 1 14 8 6 6 0 0 1 1 11Z"
      fill={PAINT.cloud}
      opacity="0.85"
    />
  </Put>
);

interface LandProps {
  sky?: string;
  far?: string;
  near?: string;
  sun?: readonly [x: number, y: number];
  children?: ReactNode;
}

/** Obloha, slunce, vzdálené kopce a louka vpředu. */
export function Land({ sky = PAINT.day, far, near, sun, children }: LandProps) {
  return (
    <>
      <path d="M0 0h360v100H0Z" fill={sky} />
      {sun && (
        <>
          <circle cx={sun[0]} cy={sun[1]} r="19" fill={PAINT.white} opacity="0.3" />
          <circle cx={sun[0]} cy={sun[1]} r="12" fill={PAINT.sun} />
        </>
      )}
      <path d="M0 100V66q46-24 100-8t104-10 84 6 72-10v56Z" fill={far ?? PAINT.hillFar} />
      <path d="M0 100V84q90-12 180-5t180-3v24Z" fill={near ?? PAINT.hill} />
      {children}
    </>
  );
}

export const Tree = ({
  tone = PAINT.leaf,
  light = PAINT.leafLight,
  ...at
}: At & {
  tone?: string;
  light?: string;
}) => (
  <Put {...at}>
    <path d="M-2.200 0 -1.500-14h3L2.200 0Z" fill={PAINT.trunk} />
    <circle cx="-6" cy="-18" r="8" fill={tone} />
    <circle cx="6" cy="-18" r="8" fill={tone} />
    <circle cx="0" cy="-26" r="9.500" fill={tone} />
    <circle cx="3" cy="-28" r="6" fill={light} />
    <circle cx="8" cy="-20" r="4.500" fill={light} />
  </Put>
);

export const Pine = (at: At) => (
  <Put {...at}>
    <path d="M-1.500 0v-6h3v6Z" fill={PAINT.trunk} />
    <path d="M-9-5h18L0-20ZM-7.500-14h15L0-28ZM-5.500-23h11L0-36Z" fill={PAINT.pine} />
    <path d="M0-5h9L0-20ZM0-14h7.500L0-28ZM0-23h5.500L0-36Z" fill={PAINT.white} opacity="0.14" />
  </Put>
);

/** Okna v mřížce; každé čtvrté svítí. */
function Windows({
  x,
  y,
  columns,
  rows,
  dx = 8,
  dy = 10,
  isLit = false,
}: {
  x: number;
  y: number;
  columns: number;
  rows: number;
  dx?: number;
  dy?: number;
  isLit?: boolean;
}) {
  const cells = Array.from({ length: columns * rows }, (_, i) => i);
  const path = (chosen: readonly number[]) =>
    chosen
      .map((i) => `M${x + (i % columns) * dx} ${y + Math.floor(i / columns) * dy}h4.500v6h-4.500Z`)
      .join('');
  const isOn = (i: number) => (i * 7 + columns) % 4 === 0 || (isLit && i % 3 !== 1);
  return (
    <>
      <path d={path(cells.filter((i) => !isOn(i)))} fill={PAINT.glass} />
      <path d={path(cells.filter(isOn))} fill={isLit ? PAINT.lit : PAINT.glassLight} />
    </>
  );
}

export const Home = ({
  wall = PAINT.cream,
  roof = PAINT.roof,
  isLit = false,
  ...at
}: At & {
  wall?: string;
  roof?: string;
  isLit?: boolean;
}) => (
  <Put {...at}>
    <path d="M9-40h6v14H9Z" fill={PAINT.brick} />
    <path d="M-20 0v-25L0-41 20-25V0Z" fill={wall} />
    <path d="M-20 0v-25L0-41V0Z" fill={PAINT.ink} opacity="0.07" />
    <path d="M-25-23 0-44 25-23l-3 3.500L0-38l-22 18.500Z" fill={roof} />
    <path d="M-4 0v-13a4 4 0 0 1 8 0V0Z" fill={PAINT.door} />
    <path
      d="M-15.500-17h8v8.500h-8ZM7.500-17h8v8.500h-8ZM-3.500-30h7v7h-7Z"
      fill={isLit ? PAINT.lit : PAINT.glassLight}
      stroke={PAINT.white}
      strokeWidth="1.400"
    />
    <path d="M-17-7h11v2.500h-11ZM6-7h11v2.500H6Z" fill={PAINT.wood} />
    <path d="M-16-7.500h9v-1.500h-9ZM7-7.500h9v-1.500H7Z" fill={PAINT.red} />
  </Put>
);

export const Tower = ({
  w,
  h,
  wall,
  isLit,
  ...at
}: At & {
  w: number;
  h: number;
  wall: string;
  isLit?: boolean;
}) => {
  const columns = Math.floor((w - 4) / 8);
  const rows = Math.floor((h - 8) / 10);
  return (
    <Put {...at}>
      <path d={`M0 0v${-h}h${w}V0Z`} fill={wall} />
      <path d={`M0 0v${-h}h${w * 0.36}V0Z`} fill={PAINT.ink} opacity="0.09" />
      <path d={`M-1.500 ${-h}h${w + 3}v-3h${-w - 3}Z`} fill={PAINT.white} opacity="0.75" />
      <Windows
        x={(w - columns * 8 + 3.5) / 2}
        y={-h + 6}
        columns={columns}
        rows={rows}
        {...(isLit === undefined ? {} : { isLit })}
      />
    </Put>
  );
};

interface PersonProps extends At {
  top: string;
  look?: 0 | 1 | 2;
  /** Zvednuté ruce. */
  isCheering?: boolean;
  hat?: string;
}

export const Person = ({ top, look = 0, isCheering, hat, ...at }: PersonProps) => (
  <Put {...at}>
    <path d="M-4.500 0v-9h3.800V0ZM.7 0v-9h3.800V0Z" fill={PAINT.ink} />
    <path
      d={isCheering ? 'M-5-17-10-26M5-17 10-26' : 'M-5-17-8-9M5-17 8-9'}
      stroke={top}
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path d="M-5.500-7v-8.500a5.500 5.500 0 0 1 11 0V-7Z" fill={top} />
    <circle cx="0" cy="-26" r="5.600" fill={SKINS[look]} />
    <path
      d="M-5.900-25.500a5.900 5.900 0 0 1 11.800 0q-4-4-6.500-3.200-3 .7-5.300 3.200Z"
      fill={HAIRS[look]}
    />
    <path d="M-2.700-25.600h1.300v1.800h-1.300ZM1.600-25.600h1.300v1.800H1.600Z" fill={PAINT.ink} />
    {hat && <path d="M-7-29.500 0-33.500l7 4-7 3.500ZM6-29v5.500" fill={hat} stroke={hat} />}
  </Put>
);

export const Dog = ({ tone = PAINT.wood, ...at }: At & { tone?: string }) => (
  <Put {...at}>
    <path
      d="M-9 0v-9q-4-1-4-6 2 3 5 2.500h11l3-6 2 1.500 5 1v4l-4 1.500V0H6v-5h-11.500V0Z"
      fill={tone}
    />
    <circle cx="8" cy="-14.500" r="0.900" fill={PAINT.ink} />
  </Put>
);

export const Car = ({ tone = PAINT.red, ...at }: At & { tone?: string }) => (
  <Put {...at}>
    <path
      d="M-21-5v-6q0-3 4-3.500l7-.8 5-7.200q1-1.500 3-1.500H7q2.500 0 4 1.800l5.500 7q5.500.6 5.500 5V-5Z"
      fill={tone}
    />
    <path
      d="M-6.500-15l3.800-5.500h3.700v5.500ZM3.500-15v-5.500H7l4 5.500Z"
      fill={PAINT.glassLight}
    />
    <path d="M-21-9h3v2.500h-3ZM19-10h3v3h-3Z" fill={PAINT.lit} />
    {[-12, 12].map((x) => (
      <g key={x}>
        <circle cx={x} cy="-4.500" r="4.800" fill={PAINT.ink} />
        <circle cx={x} cy="-4.500" r="2" fill={PAINT.pavement} />
      </g>
    ))}
  </Put>
);

export const Balloon = ({ tone, ...at }: At & { tone: string }) => (
  <Put {...at}>
    <path d="M0 0q3 9-1 20" stroke={PAINT.ink} strokeWidth="0.700" fill="none" opacity="0.6" />
    <path d="M0 0c-6-3-8-8-8-12a8 8 0 0 1 16 0c0 4-2 9-8 12Z" fill={tone} />
    <path
      d="M2-17a5 5 0 0 1 3.500 5"
      stroke={PAINT.white}
      strokeWidth="1.500"
      fill="none"
      opacity="0.7"
    />
  </Put>
);

export const Coins = ({ count, ...at }: At & { count: number }) => (
  <Put {...at}>
    {Array.from({ length: count }, (_, i) => i).map((i) => (
      <g key={i} transform={`translate(${i % 2 === 0 ? 0 : 0.8} ${-i * 4})`}>
        <path d="M-9-3v3a9 3 0 0 0 18 0v-3Z" fill={PAINT.goldDark} />
        <ellipse cx="0" cy="-3" rx="9" ry="3" fill={PAINT.gold} />
      </g>
    ))}
  </Put>
);

/** Šňůra praporků mezi dvěma body. */
export function Bunting({ x0, x1, y }: { x0: number; x1: number; y: number }) {
  const tones = [PAINT.red, PAINT.gold, PAINT.teal, PAINT.purple];
  const count = Math.floor((x1 - x0) / 13);
  const hang = (t: number) => y + Math.sin(t * Math.PI) * 9;
  return (
    <>
      <path
        d={`M${x0} ${y}Q${(x0 + x1) / 2} ${y + 18} ${x1} ${y}`}
        stroke={PAINT.white}
        strokeWidth="1"
        fill="none"
      />
      {Array.from({ length: count }, (_, i) => i).map((i) => {
        const t = (i + 0.5) / count;
        return (
          <path
            key={i}
            d={`M${x0 + (x1 - x0) * t - 4.5} ${hang(t)}h9l-4.500 9Z`}
            fill={tones[i % tones.length]}
          />
        );
      })}
    </>
  );
}

export const Road = () => (
  <>
    <path d="M0 87h360v13H0Z" fill={PAINT.pavement} />
    <path d="M0 89.500h360V100H0Z" fill={PAINT.road} />
    <path d="M0 95h360" stroke={PAINT.line} strokeWidth="1.400" strokeDasharray="12 10" />
  </>
);

export const Heart = ({ tone = PAINT.red, ...at }: At & { tone?: string }) => (
  <Put {...at}>
    <path d="M0 5C-7 0-8-3-8-5.500a4 4 0 0 1 8-1 4 4 0 0 1 8 1C8-3 7 0 0 5Z" fill={tone} />
  </Put>
);
