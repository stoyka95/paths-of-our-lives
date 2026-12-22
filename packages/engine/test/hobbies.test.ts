import { content } from '@paths/content';
import { describe, expect, test } from 'vitest';
import type { Context } from '../src/context.ts';
import type { Effect } from '../src/index.ts';
import { advance } from '../src/machine.ts';
import { payday } from '../src/payday.ts';
import { createRng } from '../src/rng.ts';
import { enterTile } from '../src/tiles.ts';
import { answer, optionIds, sandbox, seat } from './helpers.ts';

/** Zisk navíc oproti stipendiu za první a druhou výplatu (RULES.md kap. 11). */
const HOBBIES: [string, Effect, Effect][] = [
  ['podcast', { cash: 10 }, { cash: 10 }],
  ['garden', {}, { happiness: 1 }],
  ['indie', {}, { knowledge: 1 }],
  ['ceramics', {}, { happiness: 1 }],
  ['tutoring', {}, { knowledge: 1 }],
  ['investblog', { cash: 10 }, { cash: 10 }],
];

function meeting(first: string, second: string): Context {
  for (let i = 0; i < 500; i++) {
    const ctx = sandbox();
    ctx.state.rng = createRng(`koníček${i}`, 2);
    seat(ctx, 0).hobbyId = first;
    seat(ctx, 1).hobbyId = second;
    for (const player of ctx.state.players) player.position = 'MID:02';
    ctx.state.arrivedIds = [seat(ctx).id];
    ctx.state.batchQueue = [[]];
    advance(ctx);
    if (ctx.state.pending[0]?.kind === 'HOBBY_SWAP') return ctx;
  }
  throw new Error('Výměna nenastala.');
}

function close(ctx: Context): void {
  for (const player of ctx.state.players) player.lastMeetingRound = ctx.state.round;
  ctx.state.batchQueue = [[]];
  advance(ctx);
}

describe('11 koníčky', () => {
  test('tabulka testu pokrývá všechny koníčky', () => {
    expect(HOBBIES.map(([id]) => id)).toEqual(content.hobbies.map((hobby) => hobby.id));
  });

  test.each(HOBBIES)('%s: účinek při první a druhé výplatě', (id, first, second) => {
    const ctx = sandbox();
    const player = seat(ctx);
    player.hobbyId = id;
    for (const expected of [first, second]) {
      const before = [player.cash, player.happiness, player.knowledge];
      payday(ctx, player, 'JOB:01');
      expect([player.cash, player.happiness, player.knowledge]).toEqual([
        (before[0] ?? 0) + 20 + (expected.cash ?? 0),
        (before[1] ?? 0) + (expected.happiness ?? 0),
        (before[2] ?? 0) + (expected.knowledge ?? 0),
      ]);
    }
  });

  test.each(HOBBIES)('%s: lze získat z karty a odmítnutá výměna ho ponechá', (id) => {
    let offered = false;
    for (let i = 0; i < 200 && !offered; i++) {
      const ctx = sandbox();
      ctx.state.rng = createRng(`nabídka${i}`, 2);
      const player = seat(ctx);
      ctx.state.actionDeck.draw.unshift('hobby1');
      player.position = 'JOB:02';
      enterTile(ctx, player);
      if (!optionIds(ctx, player).includes(id)) continue;
      answer(ctx, player, id);
      expect(player.hobbyId).toBe(id);
      offered = true;
    }
    expect(offered).toBe(true);

    const other = id === 'podcast' ? 'indie' : 'podcast';
    for (const replies of [
      ['no', 'yes'],
      ['yes', 'no'],
      ['no', 'no'],
    ]) {
      const ctx = meeting(id, other);
      answer(ctx, seat(ctx, 0), replies[0] as string);
      answer(ctx, seat(ctx, 1), replies[1] as string);
      close(ctx);
      expect([seat(ctx, 0).hobbyId, seat(ctx, 1).hobbyId]).toEqual([id, other]);
    }
  });
});
