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
  medium: { dpr: [1, 1.25], shadowSize: 2048, hasEffects: false, hasDetail: true },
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

/** Rozhodne po měření: pomalou scénu zjednoduší o stupeň. */
export function judge(quality: Quality, frames: number, seconds: number): Quality {
  return frames / seconds < SLOW_FPS ? (lower(quality) ?? quality) : quality;
}
