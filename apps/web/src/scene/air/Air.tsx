import { Butterflies } from './Butterflies.tsx';
import { Drift } from './Drift.tsx';
import { Fireflies } from './Fireflies.tsx';
import { Rain } from './Rain.tsx';

/** Co poletuje kolem kamery: podle roční i denní doby vždy jen něco z toho. */
export function Air() {
  return (
    <>
      <Drift />
      <Butterflies />
      <Rain />
      <Fireflies />
    </>
  );
}
