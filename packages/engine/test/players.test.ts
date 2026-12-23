import { describe, expect, test } from 'vitest';
import { promote, setCareer } from '../src/careers.ts';
import { addStyle, change, loansTotal, success } from '../src/context.ts';
import { payday } from '../src/payday.ts';
import { answer, NO_RULES, pendingOf, rigSpin, sandbox, seat } from './helpers.ts';

function worker(careerId: string, level = 1) {
  const ctx = sandbox();
  const player = seat(ctx);
  setCareer(ctx, player, careerId, level);
  return { ctx, player };
}

describe('6 výplata', () => {
  test('plat roste s úrovní', () => {
    const { ctx, player } = worker('sales', 3);
    payday(ctx, player, 'JOB:01');
    expect(player.cash).toBe(50 + 55);
    expect(player.paydays).toBe(1);
  });

  test('student bere stipendium bez ohledu na tempo', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    player.workMode = 'FLEX_REST';
    payday(ctx, player, 'UNI:05');
    expect(player.cash).toBe(70);
    expect(player.flexPaydays).toBe(0);
  });

  test('flexibilní tempo dá 80 %, u TECH 90 % a odměnu', () => {
    const plain = worker('sales', 2);
    plain.player.workMode = 'FLEX_REST';
    payday(plain.ctx, plain.player, 'JOB:01');
    expect(plain.player.cash).toBe(50 + 36);
    expect(plain.player.rest).toBe(1);

    const tech = worker('swarch', 1);
    tech.player.workMode = 'FLEX_TOKEN';
    for (let i = 0; i < 3; i++) payday(tech.ctx, tech.player, 'JOB:01');
    expect(tech.player.cash).toBe(50 + 3 * 50); // 49,5 se zaokrouhlí na 50
    expect(tech.player.tokens).toBe(4);
  });

  test('inflace, děti a firma v předepsaném pořadí', () => {
    const { ctx, player } = worker('electrician', 1);
    ctx.state.trend = { id: 'INFLATION', endsAfterRound: 9 };
    player.children = 2;
    player.hasBusiness = true;
    payday(ctx, player, 'JOB:01');
    expect(player.cash).toBe(50 + 48 - 10 + 15);
  });

  test('koníčky', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    player.hobbyId = 'podcast';
    payday(ctx, player, 'JOB:01');
    expect(player.cash).toBe(50 + 20 + 10);
    player.hobbyId = 'garden';
    payday(ctx, player, 'JOB:01');
    expect(player.rest).toBe(1);
    payday(ctx, player, 'JOB:01');
    expect(player.rest).toBe(1);
  });
});

describe('9 bonusy oborů', () => {
  test('MED každou třetí výplatu +1 lásku a +1 K', () => {
    const { ctx, player } = worker('surgeon');
    for (let i = 0; i < 3; i++) payday(ctx, player, 'JOB:01');
    expect([player.love, player.knowledge]).toEqual([1, 1]);
  });

  test('SCI +1 K, když výplata není dělitelná třemi', () => {
    const { ctx, player } = worker('climate');
    for (let i = 0; i < 6; i++) payday(ctx, player, 'JOB:01');
    expect(player.knowledge).toBe(4);
  });

  test('ART při hodu 9 dostane +50K a +1 lásku, při 8 nic', () => {
    const { ctx, player } = worker('architect');
    rigSpin(ctx, player, 9);
    payday(ctx, player, 'JOB:01');
    expect([player.cash, player.love]).toEqual([50 + 40 + 50, 1]);
    rigSpin(ctx, player, 8);
    payday(ctx, player, 'JOB:01');
    expect(player.cash).toBe(140 + 40);
  });
});

describe('10 bonusy profesí', () => {
  test('PAYDAY_REST a PAYDAY_K v sudé výplatě', () => {
    const barista = worker('barista');
    const aero = worker('aero');
    for (const { ctx, player } of [barista, aero]) {
      for (let i = 0; i < 4; i++) payday(ctx, player, 'JOB:01');
    }
    expect(barista.player.rest).toBe(2);
    expect(aero.player.knowledge).toBe(2);
  });

  test('TOKEN_3 každou třetí výplatu', () => {
    const { ctx, player } = worker('courier');
    for (let i = 0; i < 3; i++) payday(ctx, player, 'JOB:01');
    expect(player.tokens).toBe(4);
  });

  test('VOLATILE při hodu 10 +80K', () => {
    const { ctx, player } = worker('influencer');
    rigSpin(ctx, player, 10);
    payday(ctx, player, 'JOB:01');
    expect(player.cash).toBe(50 + 25 + 80);
  });

  test('PROMO_LOVE, PROMO_K a povýšení v ART', () => {
    const vet = worker('vet');
    promote(vet.ctx, vet.player);
    expect([vet.player.love, vet.player.knowledge]).toEqual([2, 2]);
    const judge = worker('judge');
    promote(judge.ctx, judge.player);
    expect([judge.player.love, judge.player.knowledge]).toEqual([0, 4]);
    const producer = worker('producer');
    promote(producer.ctx, producer.player);
    expect([producer.player.love, producer.player.rest, producer.player.knowledge]).toEqual([
      2, 1, 2,
    ]);
  });
});

describe('6 povýšení', () => {
  test('50K v plném nasazení, 10K ve flexibilním, Workoholik +50 %', () => {
    const full = worker('sales');
    promote(full.ctx, full.player);
    expect([full.player.career?.level, full.player.cash]).toEqual([2, 100]);

    const flex = worker('sales');
    flex.player.workMode = 'FLEX_TOKEN';
    promote(flex.ctx, flex.player);
    expect(flex.player.cash).toBe(60);

    const keen = worker('sales');
    keen.player.perk = 'WORK';
    promote(keen.ctx, keen.player);
    expect(keen.player.cash).toBe(125);
  });

  test('úroveň 6 dá jen 20K, student také', () => {
    const { ctx, player } = worker('sales', 6);
    promote(ctx, player);
    expect([player.career?.level, player.cash, player.knowledge]).toEqual([6, 70, 0]);
    const student = seat(ctx, 1);
    promote(ctx, student);
    expect(student.cash).toBe(70);
  });
});

describe('7 půjčky', () => {
  test('schodek 50 = 1 půjčka, 51 = 2', () => {
    const ctx = sandbox();
    change(ctx, seat(ctx, 0), { cash: -100 }, 'expense');
    change(ctx, seat(ctx, 1), { cash: -101 }, 'expense');
    expect([seat(ctx, 0).loans.length, seat(ctx, 0).cash]).toEqual([1, 0]);
    expect([seat(ctx, 1).loans.length, seat(ctx, 1).cash]).toEqual([2, 49]);
    expect(seat(ctx, 0).everLoan).toBe(true);
  });

  test('běžná splátka 60K, v náročnější ekonomice po 5 kolech 70K a po odchodu už neroste', () => {
    const normal = sandbox();
    change(normal, seat(normal), { cash: -60 }, 'expense');
    normal.state.round = 20;
    expect(loansTotal(normal.state, seat(normal))).toBe(60);

    const hard = sandbox(2, { houseRules: { ...NO_RULES, hardEconomy: true } });
    const player = seat(hard);
    change(hard, player, { cash: -60 }, 'expense');
    hard.state.round = 5;
    expect(loansTotal(hard.state, player)).toBe(60);
    hard.state.round = 6;
    expect(loansTotal(hard.state, player)).toBe(70);
    player.retirement = {
      round: 6,
      rank: 1,
      style: 'RESORT',
      menteeId: null,
      menteeRewarded: false,
    };
    hard.state.round = 30;
    expect(loansTotal(hard.state, player)).toBe(70);
  });
});

describe('5 a 11 žetony, styl a trendy', () => {
  test('nejvýš 6 žetonů a nikdy pod nulu', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    change(ctx, player, { tokens: 9 }, 'card');
    expect(player.tokens).toBe(6);
    change(ctx, player, { tokens: -20 }, 'tease');
    expect(player.tokens).toBe(0);
  });

  test('Technologický skok zdvojnásobí Znalosti, Lásku a Odpočinek ne', () => {
    const ctx = sandbox();
    ctx.state.trend = { id: 'TECH_LEAP', endsAfterRound: 9 };
    change(ctx, seat(ctx), { knowledge: 3, love: 3, rest: 2 }, 'card');
    expect([seat(ctx).knowledge, seat(ctx).love, seat(ctx).rest]).toEqual([6, 3, 2]);
  });

  test('třetí bod stylu odemkne perk a další už ne', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    for (let i = 0; i < 2; i++) addStyle(ctx, player, 'SAVER');
    expect(player.perk).toBeNull();
    addStyle(ctx, player, 'SAVER');
    for (let i = 0; i < 3; i++) addStyle(ctx, player, 'WORK');
    expect(player.perk).toBe('SAVER');
  });
});

describe('13 mentor', () => {
  test('úspěch svěřence dá mentorovi nejvýš 1 lásku za kolo', () => {
    const ctx = sandbox();
    const [mentor, pupil] = [seat(ctx, 0), seat(ctx, 1)];
    mentor.retirement = {
      round: 1,
      rank: 1,
      style: 'RESORT',
      menteeId: pupil.id,
      menteeRewarded: false,
    };
    success(ctx, pupil);
    success(ctx, pupil);
    expect(mentor.love).toBe(1);
  });
});

test('4 opakovaná odpověď na stejnou otázku neexistuje', () => {
  const ctx = sandbox();
  expect(() => pendingOf(ctx, seat(ctx))).toThrow();
  expect(() => answer(ctx, seat(ctx), 'spin')).toThrow();
});
