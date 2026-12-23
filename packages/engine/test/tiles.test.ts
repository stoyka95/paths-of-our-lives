import { content } from '@paths/content';
import { describe, expect, test } from 'vitest';
import { setCareer } from '../src/careers.ts';
import type { Context } from '../src/context.ts';
import { askHouse, marketPrice, startHouseTile } from '../src/houses.ts';
import { careerDef, type Player } from '../src/index.ts';
import { advance } from '../src/machine.ts';
import { createRng } from '../src/rng.ts';
import { enterTile, optionEffect } from '../src/tiles.ts';
import { answer, newGame, optionIds, pendingOf, rigSpin, sandbox, seat } from './helpers.ts';

function land(ctx: Context, player: Player, node: string): void {
  player.position = node;
  ctx.state.arrivedIds = [player.id];
  enterTile(ctx, player);
}

/** Uzavře dávku tak, aby se nespustilo další kolo a test viděl čistý stav. */
function closeBatch(ctx: Context): void {
  for (const player of ctx.state.players) player.lastMeetingRound = ctx.state.round;
  ctx.state.batchQueue = [[]];
  advance(ctx);
}

const TILE = {
  payday: 'JOB:01',
  action: 'JOB:02',
  expense: 'JOB:03',
  career: 'JOB:05',
  house: 'JOB:08',
  lottery: 'JOB:10',
  clinic: 'CITY1:11',
  shelter: 'CITY2:06',
  wedding: 'CITY1:20',
  route: 'CITY2:11',
  learning: 'MID:09',
} as const;

function stackDeck(ctx: Context, cardId: string): void {
  ctx.state.actionDeck.draw.unshift(cardId);
}

describe('8.2 akce', () => {
  test('volba stojí peníze, výchozí je bezplatná', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    stackDeck(ctx, 'language');
    land(ctx, player, TILE.action);
    expect(pendingOf(ctx, player).defaultOptionId).toBe('b');
    answer(ctx, player, 'a');
    expect([player.cash, player.knowledge, player.stylePoints.WORK]).toEqual([30, 3, 1]);
  });

  test('na dražší volbu bez peněz nelze sáhnout, nejlevnější smí i na dluh', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    player.cash = 4;
    stackDeck(ctx, 'oldcar');
    land(ctx, player, TILE.action);
    expect(optionIds(ctx, player)).toEqual(['a']);
    answer(ctx, player, 'a');
    expect([player.cash, player.loans.length]).toEqual([49, 1]);
  });

  test('Rok pohody a Inflační vlna mění cenu', () => {
    const ctx = sandbox();
    const card = content.cards.find((candidate) => candidate.id === 'backpack');
    if (card?.kind !== 'CHOICE') throw new Error('Chybí karta.');
    ctx.state.trend = { id: 'WELLNESS_YEAR', endsAfterRound: 9 };
    expect(optionEffect(ctx.state, card.options[0]).cash).toBe(-18);
    ctx.state.trend = { id: 'INFLATION', endsAfterRound: 9 };
    expect(optionEffect(ctx.state, card.options[0]).cash).toBe(-44);
    expect(optionEffect(ctx.state, card.options[1]).cash).toBe(35);
  });

  test('políčko A2 přidá 2 K a prázdný balíček se zamíchá', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    ctx.state.actionDeck = { draw: [], discard: ['overtime', 'language'] };
    land(ctx, player, 'UNI:02');
    expect(player.knowledge).toBe(2);
    expect(ctx.state.actionDeck.draw).toHaveLength(1);
    expect(ctx.state.actionDeck.discard).toHaveLength(1);
  });

  test('projekt: přijetí zaplatí a odmění oba, odmítnutí dá vlastníkovi 10K', () => {
    for (const reply of ['yes', 'no']) {
      const ctx = sandbox();
      const [owner, guest] = [seat(ctx, 0), seat(ctx, 1)];
      stackDeck(ctx, 'commgarden');
      land(ctx, owner, TILE.action);
      answer(ctx, owner, guest.id);
      advance(ctx);
      answer(ctx, guest, reply);
      closeBatch(ctx);
      const accepted = reply === 'yes';
      expect(owner.cash).toBe(accepted ? 30 : 60);
      expect(guest.cash).toBe(accepted ? 30 : 50);
      expect(guest.knowledge).toBe(accepted ? 2 : 0);
      expect(owner.projectsDone).toBe(accepted ? 1 : 0);
      expect(owner.stylePoints.SOCIAL).toBe(accepted ? 1 : 0);
    }
  });

  test('Srdcař dostane z projektu 150 % každé složky', () => {
    const ctx = sandbox();
    const [owner, guest] = [seat(ctx, 0), seat(ctx, 1)];
    owner.perk = 'SOCIAL';
    stackDeck(ctx, 'cafe');
    land(ctx, owner, TILE.action);
    answer(ctx, owner, guest.id);
    advance(ctx);
    answer(ctx, guest, 'yes');
    closeBatch(ctx);
    expect([owner.cash, owner.love]).toEqual([50 - 20 + 90, 2]);
    expect([guest.cash, guest.love]).toEqual([50 - 20 + 60, 1]);
  });

  test('hosta bez 20K nejde pozvat', () => {
    const ctx = sandbox();
    seat(ctx, 1).cash = 19;
    stackDeck(ctx, 'band');
    land(ctx, seat(ctx), TILE.action);
    expect(optionIds(ctx, seat(ctx))).toEqual(['alone']);
  });

  test('koníček: první je povinný, s koníčkem jde vzít 20K', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    stackDeck(ctx, 'hobby1');
    land(ctx, player, TILE.action);
    expect(optionIds(ctx, player)).not.toContain('keep');
    answer(ctx, player, optionIds(ctx, player)[0] as string);
    const hobby = player.hobbyId;
    stackDeck(ctx, 'hobby2');
    land(ctx, player, TILE.action);
    expect(optionIds(ctx, player)).not.toContain(hobby);
    answer(ctx, player, 'keep');
    expect([player.hobbyId, player.cash]).toEqual([hobby, 70]);
  });
});

describe('8.3 nemovitosti', () => {
  test('nákup na půjčku jen do 6 půjček', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    player.cash = 0;
    askHouse(ctx, player, { offers: ['family', 'penthouse', 'villa'] });
    // 220K = 5 půjček, 300K = 6 půjček, 360K = 8 půjček
    expect(optionIds(ctx, player)).toEqual(['buy:family', 'buy:penthouse', 'done']);
    answer(ctx, player, 'buy:penthouse');
    expect([player.loans.length, player.rest, player.knowledge]).toEqual([6, 4, 1]);
  });

  test('slevy, renovace a jeden nákup za zastavení', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    setCareer(ctx, player, 'realtor', 1);
    player.cash = 1000;
    ctx.state.trend = { id: 'HOUSING_BOOM', endsAfterRound: 9 };
    askHouse(ctx, player, { offers: ['loft', 'studio'] });
    answer(ctx, player, 'buy:loft');
    expect(player.houses[0]?.paidPrice).toBe(180); // 160 * 0,9 = 144, * 1,25 = 180
    expect(optionIds(ctx, player).some((id) => id.startsWith('buy'))).toBe(false);
    answer(ctx, player, 'renovate:loft:GARDEN');
    expect([player.cash, player.rest]).toEqual([1000 - 180 - 32, 2 + 4]);
    expect(ctx.state.pending).toHaveLength(0);
  });

  test('ENG má solární panely za polovinu, CRAFT každé vylepšení', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    setCareer(ctx, player, 'power', 1);
    player.houses = [{ houseId: 'loft', paidPrice: 160, boughtAtRound: 1, renovation: null }];
    askHouse(ctx, player, { offers: [] });
    answer(ctx, player, 'renovate:loft:SOLAR');
    expect(player.cash).toBe(50 - 16);
    const mason = seat(ctx, 1);
    setCareer(ctx, mason, 'mason', 1);
    mason.houses = [{ houseId: 'loft', paidPrice: 160, boughtAtRound: 1, renovation: null }];
    askHouse(ctx, mason, { offers: [] });
    answer(ctx, mason, 'renovate:loft:GARDEN');
    expect(mason.cash).toBe(50 - 16);
  });

  test('tržní cena roste 2 % za kolo, nejvýš o 25 %', () => {
    const ctx = sandbox();
    const house = { houseId: 'loft', paidPrice: 160, boughtAtRound: 1, renovation: null };
    ctx.state.round = 11;
    expect(marketPrice(content, ctx.state, house)).toBe(192);
    ctx.state.round = 40;
    expect(marketPrice(content, ctx.state, house)).toBe(200);
    expect(marketPrice(content, ctx.state, { ...house, renovation: 'SOLAR' })).toBe(264);
    ctx.state.trend = { id: 'HOUSING_BOOM', endsAfterRound: 99 };
    expect(marketPrice(content, ctx.state, house)).toBe(250);
  });

  function sale(bids: Record<number, string>, prepare?: (ctx: Context) => void) {
    const ctx = sandbox(4);
    const seller = seat(ctx);
    seller.houses = [{ houseId: 'studio', paidPrice: 80, boughtAtRound: 1, renovation: 'LIBRARY' }];
    for (let i = 1; i < 4; i++) seat(ctx, i).cash = 200;
    prepare?.(ctx);
    askHouse(ctx, seller, { offers: [] });
    answer(ctx, seller, 'sell:studio');
    advance(ctx);
    for (const [index, reply] of Object.entries(bids)) {
      answer(ctx, seat(ctx, Number(index)), reply);
    }
    closeBatch(ctx);
    return ctx;
  }

  test('kupuje zájemce s nejnižším jměním, ne ten rychlejší', () => {
    const ctx = sale({ 3: 'yes', 1: 'yes', 2: 'no' }, (c) => {
      seat(c, 1).cash = 150;
    });
    expect(seat(ctx, 1).houses[0]).toMatchObject({ houseId: 'studio', renovation: 'LIBRARY' });
    expect([seat(ctx, 1).cash, seat(ctx, 1).rest]).toEqual([70, 1]);
    expect(seat(ctx, 0).cash).toBe(130);
    expect(seat(ctx, 3).houses).toHaveLength(0);
  });

  test('při shodě rozhodne pořadí, bez zájemce kupuje banka a ECON dostane 110 %', () => {
    const tie = sale({ 3: 'yes', 2: 'yes', 1: 'no' });
    expect(seat(tie, 2).houses).toHaveLength(1);
    const bank = sale({ 1: 'no', 2: 'no', 3: 'no' }, (c) => setCareer(c, seat(c), 'banker', 1));
    expect(seat(bank, 0).cash).toBe(50 + 88);
  });

  test('v komorním režimu se nenabízí dům, který už někdo vlastní', () => {
    const ctx = sandbox();
    const all = content.houses.map((house) => house.id);
    seat(ctx, 1).houses = all.slice(1).map((houseId) => ({
      houseId,
      paidPrice: 1,
      boughtAtRound: 1,
      renovation: null,
    }));
    startHouseTile(ctx, seat(ctx));
    expect(pendingOf(ctx, seat(ctx)).data.offers).toEqual([all[0]]);
  });
});

describe('8.4 kariéra', () => {
  function onCareer(careerId: string, level: number, cash = 100) {
    const ctx = sandbox();
    const player = seat(ctx);
    setCareer(ctx, player, careerId, level);
    player.cash = cash;
    land(ctx, player, TILE.career);
    return { ctx, player };
  }

  test('žádost o povýšení rozhodne kolo podle šance, kterou karta ukázala', () => {
    const good = onCareer('sales', 1);
    const option = pendingOf(good.ctx, good.player).options.find(({ id }) => id === 'promote');
    expect(option?.params).toMatchObject({ chance: 60, need: 5 });
    rigSpin(good.ctx, good.player, 5);
    answer(good.ctx, good.player, 'promote');
    expect([good.player.career?.level, good.player.stylePoints.WORK]).toEqual([2, 1]);
    const bad = onCareer('sales', 1);
    rigSpin(bad.ctx, bad.player, 4);
    answer(bad.ctx, bad.player, 'promote');
    expect([bad.player.career?.level, bad.player.knowledge]).toEqual([1, 2]);
  });

  test('změna profese: ve svém oboru úroveň zůstane, jinde klesne; obsazená se nenabídne', () => {
    const { ctx, player } = onCareer('surgeon', 3);
    player.degrees = ['MED'];
    setCareer(ctx, seat(ctx, 1), 'barista', 1);
    answer(ctx, player, 'change');
    const { options, data } = pendingOf(ctx, player);
    const offers = data.offers ?? [];
    expect(offers).toHaveLength(2);
    expect(offers).not.toContain('barista');
    expect(offers).not.toContain('surgeon');
    for (const { id, params } of options.filter(({ id }) => id !== 'keep')) {
      expect(params?.level, id).toBe(careerDef(content, id).field === 'MED' ? 3 : 2);
    }
    const [first = ''] = offers;
    answer(ctx, player, first);
    expect(player.career).toMatchObject({ careerId: first, practice: 0 });
    expect(player.careersHeld).toHaveLength(2);
    expect(player.stylePoints.ADVENTURE).toBe(1);
  });

  test('firma: nabídne svůj obor i firmy bez školy, drahé zamkne a vezme založení', () => {
    const poor = onCareer('surgeon', 3, 79);
    expect(optionIds(poor.ctx, poor.player)).toEqual(['promote', 'change', 'course']);
    const { ctx, player } = onCareer('surgeon', 3, 100);
    answer(ctx, player, 'firm');
    const { options, defaultOptionId } = pendingOf(ctx, player);
    expect(defaultOptionId).toBe('keep');
    expect(options).toHaveLength(4);
    expect(options[0]).toMatchObject({ id: 'practice', locked: true, params: { level: 2 } });
    const open = options.find(({ id, locked }) => !locked && id !== 'keep');
    const price = careerDef(content, open?.id ?? '').firm?.price ?? 0;
    answer(ctx, player, open?.id ?? '');
    expect(player.career).toEqual({ careerId: open?.id, level: 2, practice: 0 });
    expect(player.cash).toBe(100 - price);
    land(ctx, player, TILE.career);
    expect(optionIds(ctx, player)).not.toContain('firm');
  });

  test('na úrovni 6 je výchozí kurz, bez peněz +1 K; student dostane +3 K', () => {
    expect(pendingDefault(onCareer('sales', 6))).toBe('course');
    const broke = onCareer('sales', 6, 0);
    expect(pendingDefault(broke)).toBe('rest');
    answer(broke.ctx, broke.player, 'rest');
    expect(broke.player.knowledge).toBe(2);
    const ctx = sandbox();
    land(ctx, seat(ctx), TILE.career);
    expect(seat(ctx).knowledge).toBe(3);
  });

  const pendingDefault = ({ ctx, player }: { ctx: Context; player: Player }) =>
    pendingOf(ctx, player).defaultOptionId;
});

describe('8.5 rodina', () => {
  test('dvojčata při 10, dar jen jednou za událost', () => {
    const ctx = sandbox(3);
    const player = seat(ctx);
    land(ctx, player, TILE.clinic);
    rigSpin(ctx, player, 10);
    answer(ctx, player, 'child');
    closeBatch(ctx);
    expect([player.children, player.love, player.cash]).toEqual([2, 8, 60]);
    expect(seat(ctx, 1).cash).toBe(45);
  });

  test('v párty režimu je dar 2K', () => {
    const ctx = sandbox(5);
    const player = seat(ctx);
    land(ctx, player, TILE.clinic);
    rigSpin(ctx, player, 3);
    answer(ctx, player, 'child');
    closeBatch(ctx);
    expect([player.cash, seat(ctx, 4).cash]).toEqual([58, 48]);
  });

  test('s jedním volným místem dvojčata nejsou, plné auto dá +2 lásky', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    player.pets = ['dog', 'cat', 'dog', 'cat', 'turtle'];
    land(ctx, player, TILE.clinic);
    rigSpin(ctx, player, 10);
    answer(ctx, player, 'child');
    expect([player.children, player.love]).toEqual([1, 4]);
    land(ctx, player, TILE.clinic);
    expect(ctx.state.pending).toHaveLength(0);
    expect(player.love).toBe(6);
    land(ctx, player, TILE.shelter);
    expect(ctx.state.pending).toHaveLength(0);
    expect(player.love).toBe(8);
  });

  test('útulek nabídne dva různé mazlíčky a každý přinese to, co má v povaze', () => {
    const met = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const ctx = sandbox(2);
      const player = seat(ctx);
      ctx.state.rng = newGame(2, `utulek${i}`).state.rng;
      land(ctx, player, TILE.shelter);
      const [first = '', second = '', last] = optionIds(ctx, player);
      expect(first).not.toBe(second);
      expect(last).toBe('help');
      const { effect } = content.pets.find(({ id }) => id === first) ?? {};
      answer(ctx, player, first);
      expect(player.pets).toEqual([first]);
      expect(player.cash - 50).toBe(effect?.cash);
      expect(player.love).toBe(effect?.love);
      expect([player.knowledge, player.tokens - 3]).toEqual([
        effect?.knowledge ?? 0,
        effect?.tokens ?? 0,
      ]);
      met.add(first).add(second);
    }
    expect(met.size).toBe(content.pets.length);
  });

  test('kdo rodinu nerozšíří, může pomoct: v porodnici za peníze, v útulku za žeton', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    land(ctx, player, TILE.clinic);
    expect(pendingOf(ctx, player).defaultOptionId).toBe('help');
    answer(ctx, player, 'help');
    land(ctx, player, TILE.shelter);
    answer(ctx, player, 'help');
    expect([player.cash, player.tokens, player.children, player.pets.length]).toEqual([
      65, 4, 0, 0,
    ]);
  });
});

describe('8.6 loterie', () => {
  test('točí se, dokud nepadne vsazené číslo; bank roste a shoda ho dělí', () => {
    const ctx = sandbox(3);
    land(ctx, seat(ctx), TILE.lottery);
    advance(ctx);
    answer(ctx, seat(ctx), '1');
    answer(ctx, seat(ctx), '6');
    answer(ctx, seat(ctx, 1), '1');
    answer(ctx, seat(ctx, 2), 'skip');
    advance(ctx);
    let spins = 0;
    // Točí jen majitel políčka a točí tak dlouho, dokud nepadne vsazené číslo.
    while (ctx.state.pending.some((decision) => decision.kind === 'LOTTERY_SPIN')) {
      expect(pendingOf(ctx, seat(ctx)).data.lottery).toMatchObject({
        bank: 60 + 10 * spins,
        bets: { [seat(ctx).id]: [1, 6], [seat(ctx, 1).id]: [1] },
      });
      answer(ctx, seat(ctx), 'spin');
      advance(ctx);
      spins += 1;
    }
    const drawn = ctx.events.find((event) => event.type === 'LOTTERY_DRAWN');
    if (drawn?.type !== 'LOTTERY_DRAWN') throw new Error('Loterie neproběhla.');
    expect([1, 6]).toContain(drawn.numbers[0]);
    expect(spins).toBeLessThanOrEqual(9);
    const bank = 60 + 10 * (spins - 1);
    const paid = drawn.winners.reduce((sum, winner) => sum + winner.amount, 0);
    expect(paid).toBe(bank);
    expect(drawn.winners).toHaveLength(drawn.numbers[0] === 1 ? 2 : 1);
    expect(seat(ctx, 2).cash).toBe(50);
    expect(seat(ctx).cash + seat(ctx, 1).cash).toBe(100 - 20 + bank);
  });

  test('bez sázek loterie odpadá', () => {
    const ctx = sandbox();
    land(ctx, seat(ctx), TILE.lottery);
    advance(ctx);
    for (const player of ctx.state.players) answer(ctx, player, 'skip');
    closeBatch(ctx);
    expect(ctx.events.some((event) => event.type === 'LOTTERY_DRAWN')).toBe(false);
  });
});

describe('8.7 výdaje', () => {
  function expense(prepare: (ctx: Context, player: Player) => void) {
    const ctx = sandbox();
    const player = seat(ctx);
    prepare(ctx, player);
    land(ctx, player, TILE.expense);
    const drawn = ctx.events.find((event) => event.type === 'EXPENSE_DRAWN');
    return { player, drawn };
  }

  test('částka z karty, slevy se násobí po sobě', () => {
    const { player, drawn } = expense((ctx, p) => {
      setCareer(ctx, p, 'mechanic', 6); // plat 90, EXPENSE_HALF
      p.perk = 'SAVER';
      p.children = 1;
      p.cash = 500;
    });
    if (drawn?.type !== 'EXPENSE_DRAWN') throw new Error('Karta chybí.');
    const card = content.expenses.find((item) => item.id === drawn.expenseId);
    const raw =
      (card?.fixed ?? 0) +
      Math.floor((90 * (card?.salaryPercent ?? 0) + 50) / 100) +
      (card?.perChild ?? 0);
    const saver = Math.floor((raw * 75 + 50) / 100);
    expect(drawn.amount).toBe(Math.floor((saver * 50 + 50) / 100));
    expect(player.cash).toBe(500 - drawn.amount);
  });

  test('Daňové prázdniny neplatí nic', () => {
    const { player, drawn } = expense((ctx) => {
      ctx.state.trend = { id: 'TAX_HOLIDAY', endsAfterRound: 9 };
    });
    expect(player.cash).toBe(50);
    expect(drawn).toBeUndefined();
  });
});

describe('8.8 zastávky', () => {
  test('svatba: ano a ne', () => {
    const ctx = sandbox(3);
    const player = seat(ctx);
    land(ctx, player, TILE.wedding);
    answer(ctx, player, 'yes');
    closeBatch(ctx);
    expect([player.partner, player.cash, player.love]).toEqual([true, 30, 5]);
    const single = seat(ctx, 1);
    ctx.state.phase = 'RESOLVE';
    land(ctx, single, TILE.wedding);
    answer(ctx, single, 'no');
    expect([single.cash, single.knowledge, single.tokens]).toEqual([80, 2, 4]);
  });

  test('okruh a vzdělávání určí další úsek', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    land(ctx, player, TILE.route);
    answer(ctx, player, 'FAMILY');
    expect(player.nextNode).toBe('FAMILY:01');
    land(ctx, player, TILE.learning);
    answer(ctx, player, 'work');
    expect([player.nextNode, player.cash, player.knowledge]).toEqual(['WORK:01', 130, 2]);
  });

  test('druhá cesta vede k jezeru, nebo k větrníkům', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    for (const road of ['LAKE', 'WIND']) {
      land(ctx, player, 'CROSS:03');
      expect(pendingOf(ctx, player).defaultOptionId).toBe('WIND');
      answer(ctx, player, road);
      expect(player.nextNode).toBe(`${road}:01`);
    }
  });

  test('oslava: s rodinou, na kurzu, nebo ušetřit', () => {
    const celebrate = (node: string, optionId: string) => {
      const ctx = sandbox();
      const player = seat(ctx);
      player.children = 2;
      land(ctx, player, node);
      answer(ctx, player, optionId);
      return [player.cash, player.love, player.knowledge];
    };
    expect(celebrate('LAKE:24', 'family')).toEqual([30, 6, 0]);
    expect(celebrate('WIND:24', 'studies')).toEqual([30, 0, 5]);
    expect(celebrate('LAKE:24', 'save')).toEqual([120, 0, 0]);
  });

  test('pozdní studium: školné, nový obor, titul a nabídka se zachováním profese', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    setCareer(ctx, player, 'climate', 4);
    player.degrees = ['SCI'];
    land(ctx, player, TILE.learning);
    answer(ctx, player, 'study');
    expect([player.cash, player.loans.length]).toEqual([20, 3]);
    answer(ctx, player, 'MED');
    expect(player.nextNode).toBe('STUDY:01');
    land(ctx, player, 'STUDY:08');
    expect(player.degrees).toEqual(['SCI', 'MED']);
    expect(player.knowledge).toBe(6);
    expect(pendingOf(ctx, player).defaultOptionId).toBe('keep');
    answer(ctx, player, optionIds(ctx, player)[0] as string);
    expect(player.career?.level).toBe(3);
  });

  test('doktorát ve svém oboru: víc znalostí, profese zůstane a podruhé už nejde', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    setCareer(ctx, player, 'climate', 4);
    player.degrees = ['SCI'];
    player.cash = 400;
    land(ctx, player, TILE.learning);
    answer(ctx, player, 'study');
    answer(ctx, player, 'SCI');
    land(ctx, player, 'STUDY:08');
    expect([player.degrees, player.doctorates]).toEqual([['SCI'], ['SCI']]);
    expect([player.knowledge, player.career?.careerId]).toEqual([9, 'climate']);
    expect(ctx.state.pending).toHaveLength(0);
    land(ctx, player, TILE.learning);
    answer(ctx, player, 'study');
    expect(optionIds(ctx, player)).not.toContain('SCI');
  });

  test('místo studia jde začít podnikat, kdo firmu má, tu volbu nevidí', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    setCareer(ctx, player, 'sales', 3);
    player.cash = 100;
    land(ctx, player, TILE.learning);
    answer(ctx, player, 'firm');
    expect([player.nextNode, player.knowledge]).toEqual(['WORK:01', 2]);
    answer(ctx, player, pendingOf(ctx, player).defaultOptionId);
    expect(careerDef(content, player.career?.careerId ?? '').firm).not.toBeNull();
    land(ctx, player, TILE.learning);
    expect(optionIds(ctx, player)).toEqual(['study', 'work']);
  });

  test('promoce po kurzu a univerzitě', () => {
    const ctx = sandbox();
    const [course, uni] = [seat(ctx, 0), seat(ctx, 1)];
    const levels = (player: Player) =>
      pendingOf(ctx, player).options.map(({ params }) => params?.level);
    course.studying = 'GASTRO';
    land(ctx, course, 'COURSE:10');
    expect([course.knowledge, course.degrees, levels(course)]).toEqual([4, ['GASTRO'], [2, 2]]);
    uni.studying = 'ART';
    land(ctx, uni, 'UNI:14');
    expect([uni.knowledge, levels(uni)]).toEqual([5, [1, 1]]);
  });
});

describe('8.9 setkání', () => {
  test('tři hráči se potkají jednou a všichni dostanou totéž', () => {
    const ctx = sandbox(3);
    for (const player of ctx.state.players) player.position = 'MID:02';
    ctx.state.arrivedIds = [seat(ctx).id];
    ctx.state.batchQueue = [[]];
    advance(ctx);
    const met = ctx.events.filter((event) => event.type === 'MET');
    expect(met).toHaveLength(1);
    const gains = ctx.state.players.map((player) => player.cash - 50 + player.love * 100);
    expect(new Set(gains).size).toBe(1);
    expect([10, 100]).toContain(gains[0]);
  });

  test('na zastávce setkání není', () => {
    const ctx = sandbox();
    for (const player of ctx.state.players) player.position = TILE.route;
    ctx.state.arrivedIds = [seat(ctx).id];
    ctx.state.batchQueue = [[]];
    advance(ctx);
    expect(ctx.events.some((event) => event.type === 'MET')).toBe(false);
  });

  test('výměna koníčků potřebuje souhlas obou', () => {
    for (const replies of [
      ['yes', 'yes'],
      ['yes', 'no'],
    ]) {
      const ctx = swapMeeting();
      answer(ctx, seat(ctx, 0), replies[0] as string);
      answer(ctx, seat(ctx, 1), replies[1] as string);
      closeBatch(ctx);
      const swapped = replies[1] === 'yes';
      expect(seat(ctx, 0).hobbyId).toBe(swapped ? 'indie' : 'podcast');
    }
  });

  /** Zkouší seedy, dokud setkání nenabídne výměnu inspirace. */
  function swapMeeting(): Context {
    for (let i = 0; i < 500; i++) {
      const ctx = sandbox();
      ctx.state.rng = createRng(`výměna${i}`, 2);
      seat(ctx, 0).hobbyId = 'podcast';
      seat(ctx, 1).hobbyId = 'indie';
      for (const player of ctx.state.players) player.position = 'MID:02';
      ctx.state.arrivedIds = [seat(ctx).id];
      ctx.state.batchQueue = [[]];
      advance(ctx);
      if (ctx.state.pending[0]?.kind === 'HOBBY_SWAP') return ctx;
    }
    throw new Error('Výměna nenastala.');
  }
});
