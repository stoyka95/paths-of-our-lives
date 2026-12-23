import type { CSSProperties } from 'react';

interface LayeredProps {
  /** Obrázek z `pnpm portraits`: vrstvy pod sebou, poslední se nepřebarvuje. */
  src: string;
  tints: readonly string[];
  className?: string;
}

/**
 * Vykreslený model, který jde přebarvit bez Three.js a bez nového obrázku: bílé díly
 * vynásobí barva a přes ně se položí zbytek i s odlesky.
 */
export function Layered({ src, tints, className = '' }: LayeredProps) {
  const rows = tints.length + 1;
  return (
    <span className={`relative block ${className}`} aria-hidden="true">
      {[...tints, null].map((tint, row) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: vrstvy mají pevné pořadí
          key={row}
          className="absolute inset-0"
          style={layer(src, tint, `0 ${(row / (rows - 1)) * 100}%`, `100% ${rows * 100}%`)}
        />
      ))}
    </span>
  );
}

function layer(src: string, tint: string | null, position: string, size: string): CSSProperties {
  const image = `url(${src})`;
  const shown = { backgroundImage: image, backgroundPosition: position, backgroundSize: size };
  if (!tint) return shown;
  return {
    ...shown,
    backgroundColor: tint,
    backgroundBlendMode: 'multiply',
    maskImage: image,
    maskPosition: position,
    maskSize: size,
    // Telefony se starším prohlížečem znají masku jen s předponou.
    WebkitMaskImage: image,
    WebkitMaskPosition: position,
    WebkitMaskSize: size,
  };
}
