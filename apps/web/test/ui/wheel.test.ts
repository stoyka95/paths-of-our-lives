import { expect, test } from 'vitest';
import { angleFor, valueAt } from '../../src/ui/wheel.ts';

test('kolo z libovolného místa zastaví na každém z 10 čísel', () => {
  for (const from of [0, 17.3, 36, -250, 1999.5]) {
    for (let value = 1; value <= 10; value++) {
      const angle = angleFor(value, from, 4);
      expect(valueAt(angle), `z ${from} na ${value}`).toBe(value);
      expect(angle - from).toBeGreaterThanOrEqual(4 * 360);
      expect(angle - from).toBeLessThan(5 * 360);
    }
  }
});
