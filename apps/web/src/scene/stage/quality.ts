import type { WebGLRenderer } from 'three';

export type Quality = 'low' | 'medium' | 'high';

export interface QualitySettings {
  /** Rozsah hustoty bodů; víc než druhé číslo se nekreslí. */
  dpr: [number, number];
  shadowSize: number;
  /** Zastínění koutů stojí na integrované grafice kolem 30 ms, proto ho má jen nejvyšší úroveň. */
  hasEffects: boolean;
  /** Chodci, ptáci, tráva a drobnosti u chodníků. */
  hasDetail: boolean;
}

export const QUALITY: Readonly<Record<Quality, QualitySettings>> = {
  low: { dpr: [0.75, 0.75], shadowSize: 1024, hasEffects: false, hasDetail: false },
  medium: { dpr: [1, 1.25], shadowSize: 1536, hasEffects: false, hasDetail: true },
  high: { dpr: [1, 2], shadowSize: 4096, hasEffects: true, hasDetail: true },
};

const ORDER: readonly Quality[] = ['low', 'medium', 'high'];

/** O stupeň nižší kvalita, nebo `null`, když už to níž nejde. */
export function lower(quality: Quality): Quality | null {
  return ORDER[ORDER.indexOf(quality) - 1] ?? null;
}

const DEDICATED = /nvidia|geforce|rtx|gtx|radeon (rx|pro)|apple m\d/i;

/** První odhad podle názvu karty; skutečnou rychlost pak ověří `QualityGuard`. */
export function guessQuality(gl: WebGLRenderer): Quality {
  const context = gl.getContext();
  const info = context.getExtension('WEBGL_debug_renderer_info');
  const name: unknown = info ? context.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  return typeof name === 'string' && DEDICATED.test(name) ? 'high' : 'medium';
}

export const MEASURE_SECONDS = 5;
const SLOW_FPS = 45;
/** Displej s 60 Hz ukáže při plné rychlosti 59 až 60 snímků. */
const SMOOTH_FPS = 56;

/** Podíl rozlišení 3D scény. Texty a tlačítka kreslí prohlížeč, ty zůstávají ostré vždy. */
const SHARPNESS = [1, 0.85, 0.75] as const;
export type Sharpness = (typeof SHARPNESS)[number];

export interface Rendering {
  quality: Quality;
  sharpness: Sharpness;
}

/** Zrychlení, od kterého nižší rozlišení za něco stálo. */
const GAIN_FPS = 3;

export interface Verdict extends Rendering {
  /** Dál už se neměří. */
  isSettled: boolean;
}

/**
 * Rozhodne po měření. Malé zpoždění dožene o něco nižší rozlišení, to skoro není vidět.
 * Teprve velmi pomalá scéna přijde o detaily, a pak zkusí zase plné rozlišení.
 *
 * `before` je rychlost před posledním snížením rozlišení. Když snížení nepomohlo, brzdí displej
 * (televize s 50 Hz, úsporný režim), ne karta, a obraz se vrátí k plné ostrosti.
 */
export function judge({ quality, sharpness }: Rendering, fps: number, before?: number): Verdict {
  if (before !== undefined && fps < before + GAIN_FPS) {
    return { quality, sharpness: 1, isSettled: true };
  }
  const worse = lower(quality);
  if (fps < SLOW_FPS && worse) return { quality: worse, sharpness: 1, isSettled: false };
  const softer = SHARPNESS[SHARPNESS.indexOf(sharpness) + 1];
  if (fps >= SMOOTH_FPS || !softer) return { quality, sharpness, isSettled: true };
  return { quality, sharpness: softer, isSettled: false };
}

/** Hustota bodů scény pro displej, který má `ratio` bodů na jeden bod stránky. */
export function densityOf({ quality, sharpness }: Rendering, ratio: number): number {
  const [least, most] = QUALITY[quality].dpr;
  return Math.min(most, Math.max(least, ratio)) * sharpness;
}
