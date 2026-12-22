import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';

declare global {
  interface Window {
    __sceneReady?: boolean;
  }
}

// První snímky ještě kompilují shadery a kreslí mapu stínů.
const FRAMES_TO_SETTLE = 5;

/** Oznámí obrazovce i skriptu na snímky, že je scéna vykreslená. */
export function SceneReady({ onReady }: { onReady?: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    if (frames.current !== FRAMES_TO_SETTLE) return;
    window.__sceneReady = true;
    onReady?.();
  });
  return null;
}
