import type { Camera } from 'three';

/**
 * Plocha je „severní", když se její normála odchyluje od severu nejvýš o 26°
 * (kosinus úhlu). Kamera stojí na jihu, takže na ni skoro nikdy nevidí.
 */
export const NORTH = 0.9;
/** Paprsek pohledu na severní plochu nevidí, dokud od severu uhne míň než 64°. */
const SAFE = Math.sqrt(1 - NORTH ** 2);

/** Míří celý obraz natolik k severu, že v něm nemůže být vidět žádná severní stěna? */
export function hidesNorth(camera: Camera): boolean {
  const m = camera.matrixWorld.elements;
  const p = camera.projectionMatrix.elements;
  const [tanX, tanY] = [1 / p[0], 1 / p[5]];
  for (const sx of [-tanX, tanX]) {
    for (const sy of [-tanY, tanY]) {
      const x = m[0] * sx + m[4] * sy - m[8];
      const z = m[2] * sx + m[6] * sy - m[10];
      if (-z <= SAFE * Math.hypot(x, z)) return false;
    }
  }
  return true;
}
