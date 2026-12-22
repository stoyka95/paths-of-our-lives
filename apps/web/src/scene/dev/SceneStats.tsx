import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';

export interface Stats {
  calls: number;
  triangles: number;
  /** Kolik z toho připadá na mapu stínů. */
  shadowCalls: number;
  shadowTriangles: number;
  frames: number;
}

declare global {
  interface Window {
    __sceneStats?: Stats;
  }
}

/** Měří celý snímek včetně stínů a efektů; čte ho `pnpm perf`. */
export function SceneStats() {
  const { gl } = useThree();
  const shadow = useRef({ calls: 0, triangles: 0 });

  useEffect(() => {
    gl.info.autoReset = false;
    const original = gl.shadowMap.render;
    gl.shadowMap.render = (...args) => {
      const { calls, triangles } = gl.info.render;
      original.apply(gl.shadowMap, args);
      shadow.current.calls += gl.info.render.calls - calls;
      shadow.current.triangles += gl.info.render.triangles - triangles;
    };
    return () => {
      gl.shadowMap.render = original;
      gl.info.autoReset = true;
    };
  }, [gl]);

  // Na začátku snímku přečte ten předchozí. Kladná priorita by vypnula vykreslování scény.
  useFrame(() => {
    const { calls, triangles } = gl.info.render;
    window.__sceneStats = {
      calls,
      triangles,
      shadowCalls: shadow.current.calls,
      shadowTriangles: shadow.current.triangles,
      frames: (window.__sceneStats?.frames ?? 0) + 1,
    };
    shadow.current = { calls: 0, triangles: 0 };
    gl.info.reset();
  }, -2);
  return null;
}
