import { content } from '@paths/content';
import { type Board, happinessOf, houseDef, type PlayerView } from '@paths/engine';
import { ownsFirm } from '../game/career.ts';
import type { DistrictLevel, Growth, PillarLevel } from '../scene/stage/growth.ts';
import type { Region } from '../scene/world/terrain.ts';
import { progressAt } from './shown.ts';

/** Průměr na hráče, od kterého má stavba pilíře další patro; poslední stihne dostavět dobrá parta. */
const STEPS = {
  wealth: [150, 450, 820, 1250],
  happiness: [3, 11, 20, 31],
  knowledge: [4, 13, 23, 32],
} as const;

/** Část života, po které čtvrť přistaví první a druhou várku domů. */
const DISTRICT_STEPS: Readonly<Record<Region, readonly [number, number]>> = {
  campus: [0.12, 0.42],
  center: [0.2, 0.5],
  finance: [0.28, 0.6],
  suburb: [0.32, 0.65],
  techpark: [0.3, 0.6],
  outskirts: [0.36, 0.68],
  country: [0.4, 0.7],
  coast: [0.45, 0.72],
  island: [0.5, 0.75],
};

type Measure = (player: PlayerView) => number;

const worth: Measure = ({ cash, houses }) =>
  cash + houses.reduce((sum, { houseId }) => sum + houseDef(content, houseId).price, 0);
const family: Measure = ({ partner, children, pets }) => (partner ? 1 : 0) + children + pets.length;

/** Co čtvrť popohání a kolik toho mívá jeden hráč na konci hry. */
const DISTRICT_DRIVE: Readonly<Record<Region, readonly [measure: Measure, full: number]>> = {
  campus: [({ degrees }) => degrees.length, 1.3],
  center: [({ careersHeld }) => careersHeld.length, 1.3],
  finance: [worth, 1400],
  suburb: [family, 2.4],
  techpark: [(player) => player.projectsDone + (ownsFirm(player) ? 1 : 0), 1.4],
  outskirts: [({ houses }) => houses.length, 1.3],
  country: [family, 2.4],
  coast: [happinessOf, 36],
  island: [({ rest }) => rest, 20],
};
/** Čtvrť, které se nikdo nevěnuje, roste o čtvrtinu pomaleji, oblíbená o čtvrtinu rychleji. */
const [SLOWEST, CHOICE] = [0.75, 0.5];

const countOf = (steps: readonly number[], value: number) =>
  steps.filter((step) => value >= step).length;

/** Kraj roste s životem hráčů a nejvíc tam, kam míří jejich volby. Nikdy se nezmenší. */
export function growthOf(board: Board, players: readonly PlayerView[], before: Growth): Growth {
  if (players.length === 0) return before;
  const average = (measure: Measure) =>
    players.reduce((sum, player) => sum + measure(player), 0) / players.length;
  const life = average(({ position }) => progressAt(board, position));
  const pillar = (name: keyof Growth['pillars'], measure: Measure) =>
    Math.max(before.pillars[name], countOf(STEPS[name], average(measure))) as PillarLevel;
  const district = (region: Region) => {
    const [measure, full] = DISTRICT_DRIVE[region];
    const pace = SLOWEST + CHOICE * Math.min(1, average(measure) / full);
    const level = countOf(DISTRICT_STEPS[region], life * pace);
    return Math.max(before.districts[region], level) as DistrictLevel;
  };
  return {
    pillars: {
      wealth: pillar('wealth', worth),
      happiness: pillar('happiness', happinessOf),
      knowledge: pillar('knowledge', (player) => player.knowledge),
    },
    districts: {
      campus: district('campus'),
      center: district('center'),
      finance: district('finance'),
      suburb: district('suburb'),
      techpark: district('techpark'),
      outskirts: district('outskirts'),
      country: district('country'),
      coast: district('coast'),
      island: district('island'),
    },
  };
}
