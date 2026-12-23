import { content } from '@paths/content';
import {
  type BotLevel,
  chooseForBot,
  type Decision,
  type DecisionOption,
  type Effect,
  type GameView,
} from '@paths/engine';

export type Focus = 'WEALTH' | 'HAPPINESS' | 'KNOWLEDGE';

/** Vynucené volby na křižovatkách života; ostatní rozhoduje bot enginu. */
export interface Forced {
  path?: string;
  field?: string;
  route?: string;
  wedding?: string;
  learning?: string;
  secondRoute?: string;
  celebration?: string;
}

/** Prázdný plán = vyrovnaný bot z enginu. */
export interface Plan {
  focus?: Focus;
  force?: Forced;
}

/** Koníčky, které dávají daný pilíř (RULES.md kap. 11). */
const HOBBIES: Readonly<Record<Focus, readonly string[]>> = {
  WEALTH: ['podcast', 'investblog'],
  HAPPINESS: ['garden', 'ceramics'],
  KNOWLEDGE: ['indie', 'tutoring'],
};
/** Pokryje i nejdražší vylepšení, takže se strategie nevrací s prázdnou. */
const RENOVATION_RESERVE = 120;
const RENOVATION: Readonly<Record<Focus, string>> = {
  WEALTH: 'SOLAR',
  HAPPINESS: 'GARDEN',
  KNOWLEDGE: 'LIBRARY',
};

export function choose(
  view: GameView,
  decision: Decision,
  plan: Plan,
  level: BotLevel,
  seed: string,
): string {
  const open = decision.options.filter((option) => !option.locked);
  const forced = forcedChoice(decision, plan.force);
  if (forced && open.some((option) => option.id === forced)) return forced;
  const fallback = () => chooseForBot(content, view, decision, level, seed);
  if (!plan.focus) return fallback();
  return focused(view, decision, open, plan.focus) ?? fallback();
}

function forcedChoice(decision: Decision, force: Forced | undefined): string | undefined {
  if (!force) return undefined;
  switch (decision.kind) {
    case 'START_PATH':
      return force.path;
    case 'FIELD':
      return decision.data.reason === 'START_FIELD' ? force.field : undefined;
    case 'ROUTE':
      return force.route;
    case 'WEDDING':
      return force.wedding;
    case 'LEARNING':
      return force.learning;
    case 'SECOND_ROUTE':
      return force.secondRoute;
    case 'CELEBRATION':
      return force.celebration;
    default:
      return undefined;
  }
}

function pillarPoints(effect: Effect | undefined, focus: Focus): number {
  if (focus === 'KNOWLEDGE') return effect?.knowledge ?? 0;
  return (effect?.love ?? 0) + (effect?.rest ?? 0);
}

/** Zisk ve sledovaném pilíři; u bodových pilířů peníze jen rozhodují shodu. */
function gain(option: DecisionOption, focus: Focus): number {
  const cash = option.preview?.cash ?? 0;
  if (focus === 'WEALTH') return cash;
  return pillarPoints(option.preview, focus) + cash / 10_000;
}

function best(options: readonly DecisionOption[], value: (option: DecisionOption) => number) {
  let chosen: DecisionOption | undefined;
  for (const option of options) {
    if (!chosen || value(option) > value(chosen)) chosen = option;
  }
  return chosen?.id;
}

const has = (options: readonly DecisionOption[], id: string) =>
  options.some((option) => option.id === id) ? id : undefined;

/** Strategie jednoho pilíře; `undefined` = rozhodnutí se pilíře netýká. */
function focused(
  view: GameView,
  decision: Decision,
  open: readonly DecisionOption[],
  focus: Focus,
): string | undefined {
  const me = view.players.find((player) => player.id === decision.playerId);
  if (!me) return undefined;
  switch (decision.kind) {
    case 'CARD_CHOICE':
    case 'CELEBRATION':
    case 'PROJECT_REPLY':
      return best(open, (option) => gain(option, focus));
    case 'PROJECT_INVITE': {
      // Odměna karty je v obsahu, nabídka hostů ji neukazuje.
      const card = content.cards.find((candidate) => candidate.id === decision.data.cardId);
      if (card?.kind !== 'PROJECT') return undefined;
      const worth =
        focus === 'WEALTH'
          ? (card.reward.cash ?? 0) - card.cost > 10
          : pillarPoints(card.reward, focus) > 0;
      if (!worth) return has(open, 'alone');
      return open.find((option) => option.id !== 'alone')?.id ?? has(open, 'alone');
    }
    case 'CLINIC':
      if (focus === 'WEALTH') return has(open, 'help');
      return focus === 'HAPPINESS' ? has(open, 'child') : undefined;
    case 'SHELTER':
      if (focus === 'WEALTH') return has(open, 'help');
      return best(open, (option) => gain(option, focus));
    case 'WEDDING':
      if (focus === 'HAPPINESS') return has(open, 'yes');
      return has(open, 'no');
    case 'LEARNING':
      if (focus === 'KNOWLEDGE') return has(open, 'study') ?? has(open, 'work');
      return has(open, 'work');
    case 'RETIREMENT_STYLE':
      if (focus === 'HAPPINESS') return has(open, 'VILLA');
      return has(open, 'RESORT');
    case 'CAREER_TILE':
      if (focus === 'KNOWLEDGE') return has(open, 'course') ?? has(open, 'promote');
      if (focus === 'WEALTH') return has(open, 'business') ?? has(open, 'promote');
      return undefined;
    case 'HOBBY_OFFER': {
      const wanted = open.find((option) => HOBBIES[focus].includes(option.id));
      if (me.hobbyId && HOBBIES[focus].includes(me.hobbyId)) return has(open, 'keep');
      return wanted?.id ?? has(open, 'keep');
    }
    case 'DUEL':
      // Riziko se vyplatí tomu, kdo sbírá peníze; odpočinek z hlediště tomu, kdo sbírá štěstí.
      return focus === 'WEALTH' ? undefined : has(open, 'watch');
    case 'PREP': {
      const mode = focus === 'HAPPINESS' ? 'FLEX_REST' : 'FULL';
      if (me.workMode !== mode && me.career) return has(open, `mode:${mode}`);
      if (focus === 'WEALTH' && view.round <= 10 && has(open, 'number')) return 'number';
      if (me.cash >= RENOVATION_RESERVE && has(open, 'renovate')) return 'renovate';
      return has(open, 'spin');
    }
    case 'RENOVATE':
    case 'HOUSE': {
      const renovation = open.find(
        (option) =>
          option.id.startsWith('renovate:') && option.id.endsWith(`:${RENOVATION[focus]}`),
      );
      // Dům koupí nejvýš s jednou novou půjčkou, jinak by strategii potopily dluhy.
      const homes = open.filter(
        (option) =>
          option.id.startsWith('buy:') && Number(option.params?.price ?? 0) <= me.cash + 50,
      );
      const points = (option: DecisionOption) =>
        focus === 'WEALTH'
          ? Number(option.params?.price ?? 0)
          : pillarPoints(option.preview, focus);
      const home = best(
        homes.filter((option) => points(option) > 0),
        points,
      );
      return home ?? renovation?.id ?? has(open, 'done') ?? has(open, 'back');
    }
    default:
      return undefined;
  }
}
