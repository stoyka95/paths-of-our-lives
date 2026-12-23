import { GOAL_POINTS } from './constants.ts';
import { type Context, evaluationOrder, happinessOf, milestone } from './context.ts';
import { type DreamProgress, reach } from './dreams.ts';
import { shuffle } from './rng.ts';
import type { Content, GameState, GoalDef, Pillar, Player, PlayerView } from './types.ts';

const PILLARS: readonly Pillar[] = ['WEALTH', 'HAPPINESS', 'KNOWLEDGE'];

/** Jeden veřejný cíl z každého pilíře. */
export function dealGoals(rng: GameState['rng'], content: Content): GameState['goals'] {
  return PILLARS.flatMap((pillar) => {
    const offered = content.goals.filter((goal) => goal.pillar === pillar);
    return shuffle(rng, 'world', offered)
      .slice(0, 1)
      .map((goal) => ({ id: goal.id, reached: [] }));
  });
}

/** Splnění cíle podle RULES.md kap. 18; rozhraní z něj kreslí i průběh. */
export function goalProgress({ id, target }: GoalDef, player: Player | PlayerView): DreamProgress {
  switch (id) {
    case 'homes':
      return reach(player.houses.length, target);
    case 'toplevel':
      return reach(player.career?.level ?? 0, target);
    case 'savings':
      return reach(Math.max(0, player.cash), target, player.loans.length === 0);
    case 'fullcar':
      return reach((player.partner ? 1 : 0) + player.children + player.pets.length, target);
    case 'joy':
      return reach(happinessOf(player), target);
    case 'balance':
      return reach((player.partner ? 1 : 0) + (player.hobbyId ? 1 : 0), target);
    case 'wisdom':
      return reach(player.knowledge, target);
    case 'degrees':
      return reach(player.degrees.length + player.doctorates.length, target);
    case 'careers':
      return reach(player.careersHeld.length, target);
  }
}

/** Kdo splní cíl v nejdřívějším kole, má víc bodů; ve stejném kole je mají všichni stejně. */
export function checkGoals(ctx: Context): void {
  for (const goal of ctx.state.goals) {
    const def = ctx.content.goals.find((candidate) => candidate.id === goal.id);
    if (!def) throw new Error(`Neznámý cíl ${goal.id}`);
    const points = goal.reached.length === 0 ? GOAL_POINTS.FIRST : GOAL_POINTS.LATER;
    for (const player of evaluationOrder(ctx.state)) {
      if (goal.reached.some(({ playerId }) => playerId === player.id)) continue;
      if (!goalProgress(def, player).done) continue;
      goal.reached.push({ playerId: player.id, points });
      ctx.events.push({ type: 'GOAL_REACHED', playerId: player.id, goalId: goal.id, points });
      milestone(ctx, player, 'GOAL', goal.id);
    }
  }
}
