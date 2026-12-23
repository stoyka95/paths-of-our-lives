import { describe, expect, test } from 'vitest';
import type { Context } from '../src/context.ts';
import { advance } from '../src/machine.ts';
import { enterTile } from '../src/tiles.ts';
import { answer, newGame, pendingOf, sandbox, seat } from './helpers.ts';

const DUEL_TILE = 'MID:05';

function land(ctx: Context): void {
  seat(ctx).position = DUEL_TILE;
  enterTile(ctx, seat(ctx));
}

/** Vyzyvatel zastaví na souboji a vyzve prvního soupeře. */
function challenged(ctx: Context): void {
  land(ctx);
  answer(ctx, seat(ctx), seat(ctx, 1).id);
  advance(ctx);
}

/** Rozehraje souboje s různou náhodou a vrátí oba součty i to, co po nich zůstalo. */
function duels(cash: [number, number], count = 60) {
  return Array.from({ length: count }, (_, i) => {
    const ctx = sandbox();
    ctx.state.rng = newGame(2, `souboj${i}`).state.rng;
    seat(ctx).cash = cash[0];
    seat(ctx, 1).cash = cash[1];
    challenged(ctx);
    answer(ctx, seat(ctx), 'spin');
    advance(ctx);
    answer(ctx, seat(ctx, 1), 'spin');
    advance(ctx);
    const [own = 0, other = 0] = ctx.events.flatMap((event) =>
      event.type === 'SPUN' && event.purpose === 'DUEL' ? [event.value] : [],
    );
    const won = ctx.events.find((event) => event.type === 'DUEL_WON');
    if (won?.type !== 'DUEL_WON') throw new Error('Souboj se nedohrál.');
    expect([won.high, won.low]).toEqual([Math.max(own, other), Math.min(own, other)]);
    return { ctx, own, other, isOwner: won.winnerId === seat(ctx).id };
  });
}

describe('8.10 souboj v aréně', () => {
  test('vyzyvatel hází první a vyzvaný ví, kolik musí přehodit', () => {
    const ctx = sandbox();
    challenged(ctx);
    expect(pendingOf(ctx, seat(ctx)).kind).toBe('DUEL_THROW');
    expect(pendingOf(ctx, seat(ctx)).data.rolled).toBeUndefined();
    answer(ctx, seat(ctx), 'spin:HARD');
    advance(ctx);
    const spun = ctx.events.findLast((event) => event.type === 'SPUN');
    expect(spun).toMatchObject({ purpose: 'DUEL', force: 'HARD', playerId: seat(ctx).id });
    expect(pendingOf(ctx, seat(ctx, 1)).data).toMatchObject({
      fromId: seat(ctx).id,
      rolled: spun?.type === 'SPUN' ? spun.value : 0,
    });
  });

  test('vyšší součet bere 40K, remízu vyhraje vyzyvatel a jen jemu přidá banka 60K', () => {
    const played = duels([100, 100]);
    for (const { ctx, own, other, isOwner } of played) {
      expect(isOwner).toBe(own >= other);
      expect([seat(ctx).cash, seat(ctx, 1).cash]).toEqual(isOwner ? [200, 60] : [60, 140]);
    }
    expect(new Set(played.map(({ isOwner }) => isOwner)).size).toBe(2);
    expect(played.some(({ own, other }) => own === other)).toBe(true);
  });

  test('poražený platí nejvýš svou hotovost, souboj nikoho nezadluží', () => {
    for (const { ctx, isOwner } of duels([15, 0])) {
      expect([seat(ctx).cash, seat(ctx, 1).cash]).toEqual(isOwner ? [75, 0] : [0, 15]);
      expect(ctx.state.players.flatMap((player) => player.loans)).toEqual([]);
    }
  });

  test('kdo nechce hrát, dívá se a má odpočinek; přijatá výzva je dobrodružství', () => {
    const ctx = sandbox();
    land(ctx);
    expect(pendingOf(ctx, seat(ctx)).defaultOptionId).toBe('watch');
    answer(ctx, seat(ctx), 'watch');
    expect([seat(ctx).rest, seat(ctx).stylePoints.ADVENTURE]).toEqual([1, 0]);
    challenged(ctx);
    expect(seat(ctx).stylePoints.ADVENTURE).toBe(1);
  });

  test('vyzvat nejde hráče v důchodu ani spoluhráče z týmu', () => {
    const ctx = sandbox(4, { teams: true });
    land(ctx);
    const ids = pendingOf(ctx, seat(ctx)).options.map((option) => option.id);
    expect(ids).toEqual(['p1', 'p3', 'watch']);
    for (const i of [1, 3]) {
      seat(ctx, i).retirement = {
        round: 1,
        style: 'RESORT',
        rank: 1,
        menteeId: null,
        menteeRewarded: false,
      };
    }
    ctx.state.pending = [];
    land(ctx);
    expect(ctx.state.pending).toEqual([]);
    expect(seat(ctx).rest).toBe(1);
  });
});
