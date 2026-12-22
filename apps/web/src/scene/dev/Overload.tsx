import { useMemo } from 'react';
import { MeshBasicMaterial, SphereGeometry } from 'three';

/** Schválně přetížená scéna: ověřuje, že `pnpm perf` překročení limitu pozná. */
export function Overload() {
  const geometry = useMemo(() => new SphereGeometry(1, 64, 48), []);
  const material = useMemo(() => new MeshBasicMaterial({ color: '#c81e2b' }), []);
  return Array.from({ length: 200 }, (_, i) => (
    <mesh
      // biome-ignore lint/suspicious/noArrayIndexKey: pevný seznam
      key={i}
      geometry={geometry}
      material={material}
      position={[80 + (i % 20) * 3, 4, 80 + Math.floor(i / 20) * 3]}
    />
  ));
}
