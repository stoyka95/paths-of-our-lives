import { content } from '@paths/content';
import { describe, expect, test } from 'vitest';
import { setCareer } from '../src/careers.ts';
import type { Context } from '../src/context.ts';
import { askHouse, marketPrice } from '../src/houses.ts';
import type { TrendId } from '../src/index.ts';
import { advance } from '../src/machine.ts';
import { payday } from '../src/payday.ts';
import { scoreGame } from '../src/scoring.ts';
import { enterTile } from '../src/tiles.ts';
import { answer, NO_RULES, newGame, pendingOf, playOut, sandbox, seat } from './helpers.ts';

const trend = (ctx: Context, id: TrendId) => {
  ctx.state.trend = { id, endsAfterRound: 99 };
};

/** Kola, ve kterých v celé partii začaly a skončily trendy. */
function trendLog(seed: string, chaos: boolean) {
  const starts: { round: number; trend: TrendId }[] = [];
  const ends: number[] = [];
  let round = 0;
  const { events } = playOut(newGame(2, seed, { houseRules: { ...NO_RULES, chaos } }), seed);
  for (const event of events) {
    if (event.type === 'ROUND_STARTED') round = event.round;
    if (event.type === 'TREND_STARTED') starts.push({ round, trend: event.trend });
    if (event.type === 'TREND_ENDED') ends.push(round);
  }
  return { starts, ends };
}

describe('11 globální trendy', () => {
  test('Realitní boom: nákup i prodej za 125 %', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    player.cash = 1000;
    trend(ctx, 'HOUSING_BOOM');
    askHouse(ctx, player, { offers: ['loft'] });
    answer(ctx, player, 'buy:loft');
    const house = player.houses[0];
    if (!house) throw new Error('Dům chybí.');
    expect(house.paidPrice).toBe(200);
    expect(marketPrice(content, ctx.state, house)).toBe(250);
  });

  test('Technologický skok: K dvojnásobně a profese TECH jednou +30K', () => {
    let checked = 0;
    for (let i = 0; i < 200 && checked < 3; i++) {
      const seed = `skok${i}`;
      const { events } = playOut(newGame(4, seed), seed);
      const careers = new Map<string, string>();
      const retired = new Set<string>();
      let expected: string[] | null = null;
      const paid: string[] = [];
      for (const event of events) {
        if (event.type === 'CAREER_SET') careers.set(event.playerId, event.careerId);
        if (event.type === 'RETIRED') retired.add(event.playerId);
        if (event.type === 'TREND_STARTED' && event.trend === 'TECH_LEAP') {
          expected = [...careers]
            .filter(([id, job]) => !retired.has(id) && isTech(job))
            .map(([id]) => id)
            .sort();
          break;
        }
      }
      if (!expected?.length) continue;
      const from = events.findIndex(
        (event) => event.type === 'TREND_STARTED' && event.trend === 'TECH_LEAP',
      );
      for (const event of events.slice(from + 1)) {
        if (event.type !== 'CHANGED' || event.reason !== 'techLeap') break;
        expect(event.effect).toEqual({ cash: 30 });
        paid.push(event.playerId);
      }
      expect(paid.sort()).toEqual(expected);
      checked += 1;
    }
    expect(checked).toBe(3);

    const ctx = sandbox();
    trend(ctx, 'TECH_LEAP');
    seat(ctx).position = 'UNI:02';
    enterTile(ctx, seat(ctx));
    expect(seat(ctx).knowledge).toBe(4);
  });

  test('Rok pohody: volný čas za polovinu, ostatní volby beze změny', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    trend(ctx, 'WELLNESS_YEAR');
    ctx.state.actionDeck.draw.unshift('festival');
    player.position = 'JOB:02';
    enterTile(ctx, player);
    expect(pendingOf(ctx, player).options.map((option) => option.preview?.cash)).toEqual([-10, 35]);
  });

  test('Daňové prázdniny: políčko výdajů nic nestojí', () => {
    const ctx = sandbox();
    trend(ctx, 'TAX_HOLIDAY');
    seat(ctx).position = 'JOB:03';
    enterTile(ctx, seat(ctx));
    expect(seat(ctx).cash).toBe(50);
    expect(ctx.events).toContainEqual({ type: 'EXPENSE_WAIVED', playerId: seat(ctx).id });
  });

  test('Inflační vlna: výplata 120 % a ceny karet 125 %', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    setCareer(ctx, player, 'sales', 1);
    trend(ctx, 'INFLATION');
    payday(ctx, player, 'JOB:01');
    expect(player.cash).toBe(50 + 42);
    ctx.state.actionDeck.draw.unshift('language');
    player.position = 'JOB:02';
    enterTile(ctx, player);
    expect(pendingOf(ctx, player).options[0]?.preview?.cash).toBe(-25);
  });

  test('první začne v kole 6 až 8, trvá 3 kola a další za 6 až 8 kol, nikdy stejný po sobě', () => {
    const firsts = new Set<number>();
    const gaps = new Set<number>();
    for (let i = 0; i < 150; i++) {
      const { starts, ends } = trendLog(`trend${i}`, false);
      starts.forEach(({ round, trend: id }, n) => {
        const previous = starts[n - 1];
        if (previous) {
          gaps.add(round - previous.round);
          expect(id).not.toBe(previous.trend);
        } else firsts.add(round);
        const end = ends[n];
        if (end !== undefined) expect(end - round).toBe(3);
      });
    }
    expect([...firsts].sort()).toEqual([6, 7, 8]);
    expect([...gaps].sort()).toEqual([6, 7, 8]);
  });

  test('chaos mód: první v kole 3 a další hned po skončení', () => {
    for (let i = 0; i < 30; i++) {
      const { starts } = trendLog(`chaos${i}`, true);
      starts.forEach(({ round, trend: id }, n) => {
        expect(round).toBe(3 + 3 * n);
        expect(id).not.toBe(starts[n - 1]?.trend);
      });
    }
  });

  test('závěrečné vyúčtování trend ignoruje', () => {
    const score = (id: TrendId | null) => {
      const ctx = sandbox();
      seat(ctx).houses = [{ houseId: 'loft', paidPrice: 160, boughtAtRound: 1, renovation: null }];
      if (id) trend(ctx, id);
      ctx.state.batchQueue = [];
      advance(ctx);
      return scoreGame(content, ctx.state).players;
    };
    const plain = score(null);
    for (const id of ['HOUSING_BOOM', 'INFLATION', 'TECH_LEAP'] as const) {
      expect(score(id)).toEqual(plain);
    }
  });
});

function isTech(careerId: string): boolean {
  return content.careers.find((career) => career.id === careerId)?.field === 'TECH';
}
