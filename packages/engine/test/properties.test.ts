import { content } from '@paths/content';
import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { careerDef, type Decision } from '../src/index.ts';
import { newGame, playOut } from './helpers.ts';

test('hotovost nikdy záporná, H a K neklesají, profese v komorní hře unikátní', () => {
  fc.assert(
    fc.property(fc.string({ maxLength: 12 }), fc.integer({ min: 2, max: 8 }), (seed, n) => {
      const start = newGame(n, seed);
      let previous = start.state.players;
      playOut(start, seed, (state) => {
        state.players.forEach((player, i) => {
          expect(player.cash).toBeGreaterThanOrEqual(0);
          expect(player.love).toBeGreaterThanOrEqual(previous[i]?.love ?? 0);
          expect(player.rest).toBeGreaterThanOrEqual(previous[i]?.rest ?? 0);
          expect(player.knowledge).toBeGreaterThanOrEqual(previous[i]?.knowledge ?? 0);
          expect(player.tokens).toBeLessThanOrEqual(6);
          expect(player.children + player.pets.length).toBeLessThanOrEqual(6);
        });
        if (n <= 4) {
          // Stejnou firmu smí mít víc hráčů (RULES.md kap. 10), profesi jen jeden.
          const jobs = state.players
            .flatMap((p) => (p.career ? [p.career.careerId] : []))
            .filter((id) => !careerDef(content, id).firm);
          expect(new Set(jobs).size).toBe(jobs.length);
        }
        previous = state.players;
      });
    }),
    { numRuns: 25 },
  );
}, 60_000);

test('pořadí doručení souběžných akcí nemění výsledek', () => {
  for (let i = 0; i < 12; i++) {
    const seed = `pořadí${i}`;
    const plain = playOut(newGame(6, seed), seed).state;
    const reversed = playOut(
      newGame(6, seed),
      seed,
      undefined,
      (state) => state.pending.at(-1) as Decision,
    ).state;
    expect(reversed).toEqual(plain);
  }
});
