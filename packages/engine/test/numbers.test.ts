import { describe, expect, test } from 'vitest';
import { rollDice } from '../src/context.ts';
import { numberPay } from '../src/index.ts';
import { advance } from '../src/machine.ts';
import { answer, pendingOf, sandbox, seat } from './helpers.ts';

/** Hra na začátku tahu prvního hráče, s hotovostí na nákupy. */
function turn(players: number, cash = 200) {
  const ctx = sandbox(players);
  for (const player of ctx.state.players) player.cash = cash;
  ctx.state.batch = [];
  ctx.state.phase = 'PREP';
  ctx.state.batchQueue = [ctx.state.players.map(({ id }) => id)];
  ctx.state.interactions = [];
  ctx.state.meetingsQueued = true;
  ctx.state.phase = 'INTERACT';
  advance(ctx);
  return ctx;
}
const optionOf = (ctx: ReturnType<typeof turn>, index: number, id: string) =>
  pendingOf(ctx, seat(ctx, index)).options.find((option) => option.id === id);

describe('4.1 vlastní číslo', () => {
  test('vzácnější číslo vynáší víc, za kolo ale všechna v průměru totéž', () => {
    expect([2, 4, 7, 9, 12].map((sum) => numberPay(2, sum))).toEqual([90, 30, 15, 23, 90]);
    expect([2, 4, 7, 9, 12].map((sum) => numberPay(8, sum))).toEqual([23, 8, 4, 6, 23]);
    for (const players of [2, 4, 8]) {
      for (let sum = 2; sum <= 12; sum++) {
        const chance = (6 - Math.abs(7 - sum)) / 36;
        expect(Math.abs(players * chance * numberPay(players, sum) - 5)).toBeLessThan(0.7);
      }
    }
  });

  test('stojí 60K, platí na celý život a podruhé se už nenabídne', () => {
    const ctx = turn(2);
    answer(ctx, seat(ctx), 'number');
    expect(pendingOf(ctx, seat(ctx)).kind).toBe('NUMBER');
    answer(ctx, seat(ctx), '8');
    expect([seat(ctx).number, seat(ctx).cash]).toEqual([8, 140]);
    expect(pendingOf(ctx, seat(ctx)).kind).toBe('PREP');
    expect(optionOf(ctx, 0, 'number')).toBeUndefined();
  });

  test('komorně má číslo jen jednoho majitele, v párty režimu ho může mít každý', () => {
    for (const [players, locked] of [
      [2, true],
      [6, undefined],
    ] as const) {
      const ctx = turn(players);
      seat(ctx, 1).number = 7;
      answer(ctx, seat(ctx), 'number');
      expect(optionOf(ctx, 0, '7')?.locked).toBe(locked);
      expect(optionOf(ctx, 0, '6')?.locked).toBeUndefined();
      answer(ctx, seat(ctx), 'back');
      expect([seat(ctx).number, seat(ctx).cash]).toEqual([null, 200]);
    }
  });

  test('bez peněz se číslo ani žeton nekoupí a kvůli nim se nepůjčuje', () => {
    const ctx = turn(2, 29);
    expect(optionOf(ctx, 0, 'number')?.locked).toBe(true);
    expect(optionOf(ctx, 0, 'token')?.locked).toBe(true);
  });

  test('padne-li číslo komukoli, majitel dostane výnos před jízdou', () => {
    const ctx = turn(2);
    for (const player of ctx.state.players) player.tokens = 0;
    const value = rollDice(
      { ...ctx, state: structuredClone(ctx.state), events: [] },
      seat(ctx),
      'NORMAL',
    );
    seat(ctx, 1).number = value;
    answer(ctx, seat(ctx), 'spin');
    answer(ctx, seat(ctx, 1), 'spin');
    advance(ctx);
    const kinds = ctx.events.map((event) => (event.type === 'CHANGED' ? event.reason : event.type));
    expect(ctx.events).toContainEqual({
      type: 'CHANGED',
      playerId: seat(ctx, 1).id,
      effect: { cash: numberPay(2, value) },
      reason: 'number',
    });
    expect(kinds.indexOf('number')).toBeLessThan(kinds.indexOf('MOVED'));
  });
});

describe('4.1 žeton za peníze', () => {
  test('stojí 30K a nad šest žetonů se nenabízí', () => {
    const ctx = turn(2);
    for (let i = 0; i < 3; i++) answer(ctx, seat(ctx), 'token');
    expect([seat(ctx).tokens, seat(ctx).cash]).toEqual([6, 110]);
    expect(optionOf(ctx, 0, 'token')).toBeUndefined();
  });
});

describe('4.1 vylepšení domu před hodem', () => {
  test('nabídne se jen majiteli nevylepšeného domu a po něm se jde zpátky k hodu', () => {
    const ctx = turn(2);
    expect(optionOf(ctx, 0, 'renovate')).toBeUndefined();

    const house = ctx.content.houses[0];
    if (!house) throw new Error('Chybí dům');
    const owner = turn(2);
    const player = seat(owner);
    player.houses = [
      { houseId: house.id, paidPrice: house.price, boughtAtRound: 1, renovation: null },
    ];
    answer(owner, player, 'token');
    answer(owner, player, 'renovate');
    expect(pendingOf(owner, player).options.map(({ id }) => id)).toEqual([
      `renovate:${house.id}:SOLAR`,
      `renovate:${house.id}:GARDEN`,
      `renovate:${house.id}:LIBRARY`,
      'back',
    ]);
    const { cash, rest } = player;
    answer(owner, player, `renovate:${house.id}:GARDEN`);
    expect([cash - player.cash, player.rest - rest]).toEqual([Math.round(house.price * 0.2), 4]);
    expect(pendingOf(owner, player).kind).toBe('PREP');
    expect(optionOf(owner, 0, 'renovate')).toBeUndefined();
  });
});
