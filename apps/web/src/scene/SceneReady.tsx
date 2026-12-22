import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';

declare global {
  interface Window {
    __sceneReady?: boolean;
  }
}

// První snímky ještě dopočítávají mapu stínů a kameru.
const FRAMES_TO_SETTLE = 5;

/** Oznámí obrazovce i skriptu na snímky, že je scéna vykreslená. */
export function SceneReady({ onReady }: { onReady?: () => void }) {
  const seen = useRef({ frames: 0, rendered: 0 });
  useFrame(({ gl }) => {
    // Dokud se překládají shadery, nic se nekreslí a snímky se nepočítají.
    const { frame } = gl.info.render;
    if (frame === seen.current.rendered) return;
    seen.current.rendered = frame;
    seen.current.frames += 1;
    if (seen.current.frames !== FRAMES_TO_SETTLE) return;
    window.__sceneReady = true;
    onReady?.();
  });
  return null;
}
