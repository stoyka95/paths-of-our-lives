import { expect, test } from 'vitest';
import { matchRoute } from '../src/routes.ts';

test('známé adresy vedou na svou obrazovku', () => {
  expect(matchRoute('/', false)).toEqual({ screen: 'home' });
  expect(matchRoute('/local/', false)).toEqual({ screen: 'local' });
  expect(matchRoute('/table/abc23', false)).toEqual({ screen: 'table', code: 'ABC23' });
  expect(matchRoute('/play/ABC23', false)).toEqual({ screen: 'controller', code: 'ABC23' });
});

test('neplatný kód a neznámá adresa', () => {
  expect(matchRoute('/play/ABC', false)).toEqual({ screen: 'notFound' });
  expect(matchRoute('/play/ABC23/x', false)).toEqual({ screen: 'notFound' });
});

test('vývojová scéna není v produkci dostupná', () => {
  expect(matchRoute('/dev/scene', true)).toEqual({ screen: 'devScene' });
  expect(matchRoute('/dev/scene', false)).toEqual({ screen: 'notFound' });
});
