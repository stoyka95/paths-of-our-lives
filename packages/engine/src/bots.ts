import { boardFor, distanceToEnd, nodeOf, walk } from './board.ts';
import { careerOf, payAt, salaryOf } from './careers.ts';
import { CASH_PER_POINT, DUEL, FIRM_YEARS } from './constants.ts';
import { careerDef } from './context.ts';
import { createRng, nextInt } from './rng.ts';
import type {
  BotLevel,
  CareerBonus,
  Content,
  Decision,
  DecisionOption,
  DreamId,
  Effect,
  FirmRisk,
  GameView,
  NodeType,
  PlayerView,
  RngState,
  ThrowForce,
} from './types.ts';

/** Kolik bodů zhruba přinese zastavení na políčku. */
const TILE_VALUE: Readonly<Record<NodeType, number>> = {
  START: 0,
  PAYDAY: 4.5,
  CLINIC: 2.8,
  SHELTER: 2.6,
  DUEL: 1.8,
  CAREER: 3,
  STOP: 3,
  ACTION: 2.2,
  HOUSE: 2,
  LOTTERY: 1.2,
  EXPENSE: -1.6,
};
const BONUS_VALUE: Readonly<Record<CareerBonus, number>> = {
  NONE: 0,
  PAYDAY_REST: 0.5,
  PAYDAY_K: 0.5,
  PROMO_LOVE: 0.4,
  PROMO_K: 0.4,
  TOKEN_3: 0.2,
  VOLATILE: 0.8,
  EXPENSE_HALF: 0.25,
  HOUSE_10: 0.2,
};
/** Odhad šance na splnění snu při cílené hře. */
const DREAM_CHANCE: Readonly<Record<DreamId, number>> = {
  magnate: 0.25,
  threejobs: 0.5,
  bigfamily: 0.45,
  twodegrees: 0.9,
  debtfree: 0.15,
  top: 0.6,
  flexlife: 0.7,
  zoo: 0.3,
  networker: 0.2,
  million: 0.8,
  polymath: 0.35,
  fullhouse: 0.6,
  early: 0.3,
  collector: 0.5,
};
const NOISE: Readonly<Record<BotLevel, number>> = { EASY: 9, NORMAL: 1.6, HARD: 0.15 };
const NODES_PER_PAYDAY = 6.5;
const TOKEN_VALUE = 0.7;
/** Do kterého kola se koupě čísla nejspíš stihne vrátit. */
const NUMBER_ROUNDS = 10;

interface Mind {
  content: Content;
  view: GameView;
  me: PlayerView;
  decision: Decision;
  /** Zbývající výplaty do důchodu. */
  paydaysLeft: number;
  dream: DreamId | null;
  random: () => number;
}

function effectValue(effect: Effect | undefined): number {
  if (!effect) return 0;
  return (
    (effect.cash ?? 0) / CASH_PER_POINT +
    (effect.love ?? 0) +
    (effect.rest ?? 0) +
    (effect.knowledge ?? 0) +
    (effect.tokens ?? 0) * TOKEN_VALUE
  );
}

/** Rozhodne jen z pohledu, který vidí i skutečný hráč; se stejným seedem vždy stejně. */
export function chooseForBot(
  content: Content,
  view: GameView,
  decision: Decision,
  level: BotLevel,
  seed: string,
): string {
  const options = decision.options.filter((option) => !option.locked);
  const me = view.players.find((player) => player.id === decision.playerId);
  if (!me || options.length === 0) return decision.defaultOptionId;

  const rng: RngState = createRng(`${seed}/${decision.id}`, 0);
  const random = () => nextInt(rng, 'world', 10_000) / 10_000;
  const board = boardFor(content);
  const mind: Mind = {
    content,
    view,
    me,
    decision,
    paydaysLeft: me.retirement ? 0 : distanceToEnd(board, me.position) / NODES_PER_PAYDAY,
    dream: level === 'EASY' ? null : (me.dream?.chosen ?? null),
    random,
  };

  let best = options[0] as DecisionOption;
  let bestValue = Number.NEGATIVE_INFINITY;
  for (const option of options) {
    const value = optionValue(mind, option) + random() * NOISE[level];
    if (value > bestValue) {
      best = option;
      bestValue = value;
    }
  }
  return best.id;
}

function optionValue(mind: Mind, option: DecisionOption): number {
  const { me, dream, paydaysLeft } = mind;
  const base = effectValue(option.preview);
  switch (mind.decision.kind) {
    case 'DREAM':
      return dreamValue(mind, option.id as DreamId);
    case 'START_PATH':
      return (
        mind.random() * 3 +
        (dream === 'twodegrees' && (option.id === 'COURSE' || option.id === 'UNI') ? 6 : 0)
      );
    case 'FIELD':
    case 'ROUTE':
    case 'SECOND_ROUTE':
      return mind.random() * 3;
    case 'CAREER_OFFER':
      return careerValue(mind, option);
    case 'PREP':
      return prepValue(mind, option);
    case 'RENOVATE':
      // Otevřel si ho, jen když na vylepšení má; návrat bez něj by se opakoval donekonečna.
      return option.id === 'back' ? -99 : houseValue(mind, option);
    case 'NUMBER':
      return option.id === 'back' ? -1 : mind.random();
    case 'ADJUST':
      return adjustValue(mind, option);
    case 'PROJECT_INVITE':
      return option.id === 'alone' ? base : 2.4 + (dream === 'networker' ? 6 : 0);
    case 'PROJECT_REPLY':
      return base + (dream === 'networker' && option.id === 'yes' ? 6 : 0);
    case 'HOBBY_OFFER':
      return option.id === 'keep' ? base : me.hobbyId ? 0 : paydaysLeft * 0.5;
    case 'HOBBY_SWAP':
      return mind.random();
    case 'HOUSE':
      return houseValue(mind, option);
    case 'HOUSE_BID':
      return option.id === 'yes' ? 1.5 : 0;
    case 'CAREER_TILE':
      return careerTileValue(mind, option, base);
    case 'CLINIC':
    case 'SHELTER':
      return familyValue(mind, option, base);
    case 'DUEL':
      return duelValue(mind, option, base);
    case 'DUEL_THROW':
      return beating(option.params?.force as ThrowForce, mind.decision.data.rolled);
    case 'LOTTERY':
      return option.id === 'skip' ? 0 : 0.8;
    case 'WEDDING':
      return (
        base +
        (option.id === 'yes' ? Number(option.params?.gift ?? 0) / CASH_PER_POINT + 1 : 0) +
        (option.id === 'yes' && dream === 'fullhouse' ? 8 : 0)
      );
    case 'LEARNING':
      if (option.id === 'work') return base;
      if (option.id === 'firm') return mind.random() * 8;
      return mind.random() * 8 + (dream === 'twodegrees' && studiesOf(me) < 2 ? 8 : 0);
    case 'MENTEE':
      return option.id === 'repay' ? -1 : mind.random();
    case 'TEASE_TARGET':
      return wealthOf(mind, option.id) / 100;
    default:
      return base;
  }
}

function dreamValue(mind: Mind, id: DreamId): number {
  const points = mind.content.dreams.find((dream) => dream.id === id)?.points ?? 0;
  return points * DREAM_CHANCE[id];
}

function careerValue(mind: Mind, option: DecisionOption): number {
  const { content, me, dream, paydaysLeft } = mind;
  if (option.id === 'keep') {
    const current = careerOf(content, me);
    const income = salaryOf(content, me) / CASH_PER_POINT + BONUS_VALUE[current?.bonus ?? 'NONE'];
    return effectValue(option.preview) + income * paydaysLeft;
  }
  const career = careerDef(content, option.id);
  const usual = career.firm ? USUAL_YEAR[career.firm.risk] : 1;
  const income =
    (Number(option.params?.salary ?? 0) * usual) / CASH_PER_POINT + BONUS_VALUE[career.bonus];
  const isNewJob = !me.careersHeld.includes(option.id);
  return (
    effectValue(option.preview) + income * paydaysLeft + (dream === 'threejobs' && isNewJob ? 9 : 0)
  );
}

const studiesOf = ({ degrees, doctorates }: PlayerView): number =>
  degrees.length + doctorates.length;

/** Průměrný rok firmy jako násobek běžných tržeb. */
const usualYear = (risk: FirmRisk): number => {
  let share = 0;
  let above = 11;
  for (const { from, percent } of FIRM_YEARS[risk]) {
    share += ((above - from) * percent) / 1000;
    above = from;
  }
  return share;
};
const USUAL_YEAR: Readonly<Record<FirmRisk, number>> = {
  STEADY: usualYear('STEADY'),
  NORMAL: usualYear('NORMAL'),
  WILD: usualYear('WILD'),
};

function prepValue(mind: Mind, option: DecisionOption): number {
  const { me, dream, view } = mind;
  const force = option.params?.force;
  if (force) return 1.7 + aim(mind, force as ThrowForce) - aim(mind, 'NORMAL');
  if (option.id === 'repay') {
    const spare = me.cash - Number(option.params?.price ?? 0);
    const wants = view.config.houseRules.hardEconomy || dream === 'million';
    return wants && spare > 60 ? 4 : -9;
  }
  if (option.id === 'number') return view.round <= NUMBER_ROUNDS ? 6 : -9;
  // Vylepšit se vyplatí skoro vždy, ale s rezervou na políčka před sebou.
  if (option.id === 'renovate') return me.cash >= Number(option.params?.from ?? 0) + 60 ? 5 : -9;
  if (option.id === 'token') return me.tokens === 0 && me.cash >= 100 ? 4 : -9;
  const wantsFlex = dream === 'flexlife' && me.flexPaydays < 16;
  if (wantsFlex) return option.id === 'mode:FLEX_REST' && me.workMode === 'FULL' ? 5 : -9;
  return option.id === 'mode:FULL' ? 5 : -9;
}

const FORCES: readonly ThrowForce[] = ['SOFT', 'NORMAL', 'HARD'];
const SUMS = Array.from({ length: 36 }, (_, i) => Math.floor(i / 6) + (i % 6) + 2);

/** Šance každého součtu při dané síle hodu. */
const CHANCES: Readonly<Record<ThrowForce, ReadonlyMap<number, number>>> = {
  SOFT: chancesOf((a, b) => (Math.abs(b - 7) < Math.abs(a - 7) ? b : a)),
  NORMAL: chancesOf((a) => a),
  HARD: chancesOf((a, b) => (Math.abs(b - 7) > Math.abs(a - 7) ? b : a)),
};

function chancesOf(pick: (first: number, second: number) => number): Map<number, number> {
  const chances = new Map<number, number>();
  for (const first of SUMS) {
    for (const second of SUMS) {
      const sum = pick(first, second);
      chances.set(sum, (chances.get(sum) ?? 0) + 1 / SUMS.length ** 2);
    }
  }
  return chances;
}

/** Co se dá čekat od políček, na která hod touto silou nejspíš dojede. */
function aim(mind: Mind, force: ThrowForce): number {
  const { content, view, me } = mind;
  const board = boardFor(content);
  let expected = 0;
  for (const [sum, chance] of CHANCES[force]) {
    const end = walk(board, me.position, me.nextNode, sum * (view.finalStretch ? 2 : 1)).at(-1);
    expected += chance * TILE_VALUE[nodeOf(board, end ?? me.position).type];
  }
  return expected;
}

/** Naděje, že hod touto silou přehodí soupeře; `target` chybí tomu, kdo hází první. */
function beating(force: ThrowForce, target: number | undefined): number {
  let chance = 0;
  for (const [sum, share] of CHANCES[force]) {
    if (target === undefined) chance += share * (1 - answerTo(sum));
    else if (sum > target) chance += share;
  }
  return chance;
}

/** Druhý si sílu vybírá podle toho, co má před sebou. */
function answerTo(sum: number): number {
  return Math.max(...FORCES.map((force) => beating(force, sum)));
}

function duelValue(mind: Mind, option: DecisionOption, base: number): number {
  if (option.id === 'watch') return base;
  const gain = Number(option.params?.gain ?? 0);
  const loss = Math.min(DUEL.STAKE, mind.me.cash);
  // Kdo je zrovna jak bohatý, záleží v párty režimu na pořadí kliknutí, proto stačí údaje z nabídky.
  return (gain - loss) / 2 / CASH_PER_POINT + mind.random() * 0.5;
}

function adjustValue(mind: Mind, option: DecisionOption): number {
  const { content, view, me } = mind;
  if (option.id === 'reroll') return 2.6 - TOKEN_VALUE;
  const board = boardFor(content);
  const steps = Number(option.params?.value ?? 0) * (view.finalStretch ? 2 : 1);
  const path = walk(board, me.position, me.nextNode, steps).slice(1);
  const passed = path.filter((id) => nodeOf(board, id).type === 'PAYDAY').length;
  const landed = nodeOf(board, path.at(-1) ?? me.position);
  const income = salaryOf(content, me) / CASH_PER_POINT;
  const spent = option.id === 'keep' ? 0 : TOKEN_VALUE;
  return TILE_VALUE[landed.type] + passed * income - spent;
}

function houseValue(mind: Mind, option: DecisionOption): number {
  const { me, dream, paydaysLeft } = mind;
  if (option.id === 'done') return 0.3;
  const price = Number(option.params?.price ?? 0);
  if (option.id.startsWith('sell')) return dream === 'magnate' || dream === 'collector' ? -9 : -1;
  if (option.id.startsWith('renovate')) {
    const resale = option.id.endsWith('SOLAR') ? Number(option.params?.value ?? 0) : 0;
    const gain = effectValue(option.preview) + resale / CASH_PER_POINT;
    return gain + (dream === 'magnate' ? 6 : 0);
  }
  const growth = Math.min(0.25, paydaysLeft * 0.03);
  const newLoans = Math.max(0, Math.ceil((price - me.cash) / 50));
  const points = (option.preview?.rest ?? 0) + (option.preview?.knowledge ?? 0);
  return (
    points +
    (price * growth) / CASH_PER_POINT -
    newLoans * 0.5 +
    (dream === 'magnate' || dream === 'collector' ? 5 : 0) -
    (dream === 'debtfree' && newLoans > 0 ? 9 : 0)
  );
}

function careerTileValue(mind: Mind, option: DecisionOption, base: number): number {
  const { content, me, dream, paydaysLeft } = mind;
  switch (option.id) {
    case 'promote': {
      const career = careerOf(content, me);
      const level = me.career?.level ?? 1;
      const raise = career ? payAt(career, level + 1) - payAt(career, level) : 0;
      const chance = Number(option.params?.chance ?? 0) / 100;
      return (
        chance * (4 + (paydaysLeft * raise) / CASH_PER_POINT + (dream === 'top' ? 6 : 0)) +
        (1 - chance)
      );
    }
    case 'change':
      return dream === 'threejobs' && me.careersHeld.length < 3 ? 12 : 0.5;
    case 'firm':
      return dream === 'threejobs' && me.careersHeld.length < 3 ? 11 : mind.random() * 2.5;
    default:
      return base;
  }
}

function familyValue(mind: Mind, option: DecisionOption, base: number): number {
  const { me, dream, paydaysLeft, view } = mind;
  if (option.id === 'help') return base;
  if (option.id !== 'child') {
    const wanted = dream === 'zoo' || (dream === 'fullhouse' && me.pets.length < 1);
    return base + 1 + (wanted ? 5 : 0);
  }
  const wanted =
    (dream === 'bigfamily' && me.children < 3) || (dream === 'fullhouse' && me.children < 2);
  const gifts =
    ((view.players.length - 1) * (view.config.mode === 'PARTY' ? 2 : 5)) / CASH_PER_POINT;
  return base + 1 + gifts - (paydaysLeft * 5) / CASH_PER_POINT + (wanted ? 6 : 0);
}

function wealthOf(mind: Mind, playerId: string): number {
  return mind.view.players.find((player) => player.id === playerId)?.cash ?? 0;
}
