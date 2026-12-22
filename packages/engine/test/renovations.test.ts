import { content } from '@paths/content';
import { describe, expect, test } from 'vitest';
import type { Context } from '../src/context.ts';
import { askHouse, marketPrice } from '../src/houses.ts';
import type { Renovation } from '../src/index.ts';
import { advance } from '../src/machine.ts';
import { answer, optionIds, sandbox, seat } from './helpers.ts';

/** Dům loft: cena 160K, renovace 32K, panely přidají 64K. */
const KINDS: [Renovation, number, number, number][] = [
  // typ, H z renovace, K z renovace, přírůstek prodejní ceny
  ['SOLAR', 0, 0, 64],
  ['GARDEN', 4, 0, 0],
  ['LIBRARY', 0, 4, 0],
];

function owner(): Context {
  const ctx = sandbox();
  seat(ctx).cash = 100;
  seat(ctx).houses = [{ houseId: 'loft', paidPrice: 160, boughtAtRound: 1, renovation: null }];
  return ctx;
}

describe('8.3 renovace', () => {
  test.each(KINDS)('%s: cena 20 %, účinek a jen jednou', (kind, happiness, knowledge, extra) => {
    const ctx = owner();
    const player = seat(ctx);
    askHouse(ctx, player, { offers: [] });
    answer(ctx, player, `renovate:loft:${kind}`);
    expect([player.cash, player.happiness, player.knowledge]).toEqual([68, happiness, knowledge]);
    expect(player.houses[0]?.renovation).toBe(kind);
    expect(optionIds(ctx, player).filter((id) => id.startsWith('renovate'))).toEqual([]);
    const house = player.houses[0];
    if (!house) throw new Error('Dům chybí.');
    expect(marketPrice(content, ctx.state, house)).toBe(160 + extra);
  });

  test.each(KINDS)('%s: prodej renovovaného domu jinému hráči', (kind, _h, _k, extra) => {
    const ctx = owner();
    const [seller, buyer] = [seat(ctx, 0), seat(ctx, 1)];
    buyer.cash = 300;
    askHouse(ctx, seller, { offers: [] });
    answer(ctx, seller, `renovate:loft:${kind}`);
    const points = [seller.happiness, seller.knowledge];
    answer(ctx, seller, 'sell:loft');
    advance(ctx);
    answer(ctx, buyer, 'yes');
    for (const player of ctx.state.players) player.lastMeetingRound = ctx.state.round;
    ctx.state.batchQueue = [[]];
    advance(ctx);

    const price = 160 + extra;
    expect(seller.houses).toEqual([]);
    expect(seller.cash).toBe(68 + price);
    expect([seller.happiness, seller.knowledge]).toEqual(points);
    expect(buyer.cash).toBe(300 - price);
    expect(buyer.houses).toEqual([
      { houseId: 'loft', paidPrice: price, boughtAtRound: 1, renovation: kind },
    ]);
    // Kupující má body domu (2 H, 1 K), body za renovaci už ne.
    expect([buyer.happiness, buyer.knowledge]).toEqual([2, 1]);
  });
});
