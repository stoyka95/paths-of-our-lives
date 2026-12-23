import { UNIVERSITY_FIELDS } from './constants.ts';
import { happinessOf, houseDef } from './context.ts';
import type { Content, DreamId, GameState, Player, PlayerView } from './types.ts';

export interface DreamProgress {
  value: number;
  target: number;
  done: boolean;
}

type Subject = Player | PlayerView;
type Situation = Pick<GameState, 'config'> & { players: readonly Subject[] };

const bool = (value: boolean): number => (value ? 1 : 0);
const hasUniversity = ({ degrees }: Subject): boolean =>
  UNIVERSITY_FIELDS.some((field) => degrees.includes(field));

export function reach(value: number, target: number, extra = true): DreamProgress {
  return { value: Math.min(value, target), target, done: value >= target && extra };
}

/** Splnění snu podle RULES.md kap. 12; volá se průběžně i v závěru. */
export function dreamProgress(
  content: Content,
  state: Situation,
  player: Subject,
  dreamId: DreamId,
): DreamProgress {
  const isParty = state.config.mode === 'PARTY';
  switch (dreamId) {
    case 'magnate':
      return reach(player.houses.filter((house) => house.renovation !== null).length, 3);
    case 'threejobs':
      return reach(player.careersHeld.length, 3);
    case 'bigfamily':
      return reach(player.children, 3, !hasUniversity(player));
    case 'twodegrees':
      return reach(player.degrees.length + player.doctorates.length, 2);
    case 'debtfree': {
      const better = new Set(
        state.players.map(happinessOf).filter((happiness) => happiness > happinessOf(player)),
      );
      const isHappy = better.size <= (isParty ? 1 : 0);
      return reach(bool(!player.everLoan) + bool(isHappy), 2);
    }
    case 'top':
      return reach(player.career?.level ?? 0, 6);
    case 'flexlife':
      return reach(player.flexPaydays, 16);
    case 'zoo':
      return reach(player.pets.length, 3);
    case 'networker':
      return reach(player.projectsDone, 2);
    case 'million':
      return reach(Math.max(0, player.cash), 1000, player.loans.length === 0);
    case 'polymath':
      return reach(player.knowledge, 40);
    case 'fullhouse':
      return reach(
        bool(player.partner) + Math.min(2, player.children) + Math.min(1, player.pets.length),
        4,
      );
    case 'early': {
      const rank = player.retirement?.rank ?? null;
      return reach(bool(rank !== null && rank <= (isParty ? 2 : 1)), 1);
    }
    case 'collector':
      return reach(
        new Set(player.houses.map((house) => houseDef(content, house.houseId).district)).size,
        3,
      );
  }
}
