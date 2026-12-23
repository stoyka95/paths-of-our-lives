import { expect, test } from 'vitest';
import { densityOf, judge } from '../../src/scene/stage/quality.ts';

const FULL = { quality: 'medium', sharpness: 1 } as const;

test('plynulá scéna zůstane, jak je', () => {
  expect(judge(FULL, 60)).toEqual({ ...FULL, isSettled: true });
});

test('malé zpoždění sníží jen rozlišení, a to nejvýš na tři čtvrtiny', () => {
  expect(judge(FULL, 47)).toEqual({ quality: 'medium', sharpness: 0.85, isSettled: false });
  const soft = { quality: 'medium', sharpness: 0.85 } as const;
  expect(judge(soft, 52, 47)).toEqual({ quality: 'medium', sharpness: 0.75, isSettled: false });
  const softest = { quality: 'medium', sharpness: 0.75 } as const;
  expect(judge(softest, 55, 52)).toEqual({ ...softest, isSettled: true });
});

test('když nižší rozlišení nepomůže, brzdí displej a obraz se vrátí k plné ostrosti', () => {
  const soft = { quality: 'medium', sharpness: 0.85 } as const;
  expect(judge(soft, 50, 50)).toEqual({ ...FULL, isSettled: true });
});

test('velmi pomalá scéna přijde o detaily a vrátí se k plnému rozlišení', () => {
  expect(judge(FULL, 30)).toEqual({ quality: 'low', sharpness: 1, isSettled: false });
});

test('nejnižší kvalita ještě může ubrat rozlišení', () => {
  expect(judge({ quality: 'low', sharpness: 1 }, 20)).toEqual({
    quality: 'low',
    sharpness: 0.85,
    isSettled: false,
  });
});

test('hustota bodů respektuje displej i meze kvality', () => {
  expect(densityOf(FULL, 1)).toBe(1);
  expect(densityOf(FULL, 3)).toBe(1.25);
  expect(densityOf({ quality: 'medium', sharpness: 0.85 }, 1)).toBeCloseTo(0.85);
});
