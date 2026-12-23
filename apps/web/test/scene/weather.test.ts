import { describe, expect, test } from 'vitest';
import { dampen, lightAt, rainAt } from '../../src/scene/stage/daylight.ts';

describe('letní přeháňka', () => {
  test('neprší v přehledu mapy, na začátku ani v závěru', () => {
    for (const t of [0, 0.3, 0.5, 0.75, 1]) expect(rainAt(t), `${t}`).toBe(0);
    expect(rainAt(0.65)).toBe(1);
  });

  test('za deště je méně slunce, obloha ale scénu přisvítí', () => {
    const [dry, wet] = [lightAt(0.65), lightAt(0.65)];
    dampen(wet, 1);
    expect(wet.sunPower).toBeLessThan(dry.sunPower);
    expect(wet.skyPower).toBeGreaterThan(dry.skyPower);
  });
});
