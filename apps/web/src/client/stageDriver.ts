import {
  type Board,
  type Decision,
  type GameView,
  isSimultaneous,
  type NodeId,
  type PlayerView,
} from '@paths/engine';
import type { Beat, Change } from '@paths/protocol';
import { THROW_SECONDS, throwFor } from '../scene/dice/timing.ts';
import { sceneClock } from '../scene/stage/clock.ts';
import { FIRST_ROUND } from '../scene/stage/growth.ts';
import {
  type CarView,
  type DiceView,
  type HouseView,
  type Passenger,
  type Shot,
  useStage,
} from '../scene/stage/store.ts';
import type { Traffic } from '../scene/stage/traffic.ts';
import { signed } from '../ui/format.ts';
import { prefersReducedMotion } from '../ui/motion.ts';
import { partiesOf } from './celebrate.ts';
import type { StageDriver } from './EventPlayer.ts';
import { useGame } from './gameStore.ts';
import { growthOf } from './growth.ts';
import { landingsOf } from './landings.ts';
import { progressAt, shownDecision, type Viewer } from './shown.ts';

const POPUP_MS = 1800;
/** Jak dlouho se dívat na výsledek hodu, než se kamera vrátí k autu. */
const DICE_LOOK = 0.45;

const passengersOf = (player: PlayerView): Passenger[] => [
  ...(player.partner ? (['PARTNER'] as const) : []),
  ...Array.from({ length: player.children }, () => 'CHILD' as const),
  ...Array.from({ length: player.pets }, () => 'PET' as const),
];

const carOf = (player: PlayerView): CarView => ({
  id: player.id,
  seat: player.seat,
  color: player.color,
  vehicle: player.vehicle,
  passengers: passengersOf(player),
});

/** Kdo koupil dřív, je první: podle něj má společný dům dveře. */
const housesOf = (view: GameView): HouseView[] =>
  view.players
    .flatMap(({ seat, color, houses }) =>
      houses.map(({ houseId, renovation, boughtAtRound }) => ({
        house: { houseId, seat, color, renovation },
        boughtAtRound,
      })),
    )
    .sort((a, b) => a.boughtAtRound - b.boughtAtRound)
    .map(({ house }) => house);

/** Převádí stav hry na to, co má scéna ukazovat: auta, záběr, denní dobu a značky. */
export function createStageDriver(board: Board, traffic: Traffic, viewer: Viewer): StageDriver {
  let popupId = 0;
  let partyId = 0;
  let growth = FIRST_ROUND;

  const diceOf = (
    view: GameView,
    beat: Beat | null,
    decision: Decision | null,
  ): DiceView | null => {
    const colorOf = (id: string) => view.players.find((player) => player.id === id)?.color ?? 'red';
    const waiting = beat ? throwerOf(view, beat) : decision?.kind === 'PREP' && decision.playerId;
    if (waiting) return { key: 'wait', color: colorOf(waiting), values: null, seed: 0 };
    if (beat?.kind !== 'spin' || beat.spins.length !== 1) return null;
    const [roll] = beat.spins;
    if (!roll?.dice) return null;
    const { beatId } = useGame.getState();
    return {
      key: `throw:${beatId}`,
      color: colorOf(roll.playerId),
      values: roll.dice,
      seed: throwFor(beatId, roll.force ?? 'NORMAL'),
    };
  };

  let thrown = { key: '', until: 0 };
  /** Hází se v aréně; po dopadu se kamera vrátí k autu dřív, než se rozjede. */
  const diceShot = ({ key, values }: DiceView, playerId: string): Shot => {
    if (!values || prefersReducedMotion()) return { mode: 'DICE', playerId };
    if (thrown.key !== key) {
      thrown = { key, until: sceneClock.time + THROW_SECONDS + DICE_LOOK };
    }
    return { mode: 'DICE', playerId, until: thrown.until };
  };

  const placeCars = (view: GameView) => {
    traffic.finish();
    for (const player of view.players) traffic.park(player.id, player.seat, player.position);
  };

  const show = (view: GameView, shot: Shot, focusId: string | null, activeIds: string[]) => {
    const focus = view.players.find((player) => player.id === focusId);
    const { cars, houses } = useStage.getState();
    const grown = growthOf(board, view.players, growth);
    // Beze změny zůstane týž objekt, scéna se pak zbytečně nepřekresluje.
    if (JSON.stringify(grown) !== JSON.stringify(growth)) growth = grown;
    const next = view.players.map(carOf);
    const nextHouses = housesOf(view);
    useStage.setState({
      shot,
      activeIds,
      growth,
      // Beze změny posádky se auta nesmí stavět znovu.
      ...(JSON.stringify(cars) === JSON.stringify(next) ? {} : { cars: next }),
      ...(JSON.stringify(houses) === JSON.stringify(nextHouses) ? {} : { houses: nextHouses }),
      ...(focus ? { progress: progressAt(board, focus.position) } : {}),
    });
  };

  return {
    sync(view, beat, choice) {
      placeCars(view);
      const decision = choice ?? (beat ? null : shownDecision(view, viewer));
      const focusId = focusOf(view, beat, decision);
      const dice = diceOf(view, beat, decision);
      const shot =
        dice && focusId
          ? diceShot(dice, focusId)
          : (shotOf(view, beat, decision, focusId) ?? useStage.getState().shot);
      show(view, shot, focusId, activeOf(view, beat, decision));
      useStage.setState({ targets: targetsOf(decision), dice });
      const parties = partiesOf(beat);
      if (parties.length > 0) {
        partyId += 1;
        useStage.setState({ celebrations: { key: partyId, parties } });
      }
    },

    drive(beat, view) {
      const seatOf = (id: string) => view.players.find((player) => player.id === id)?.seat ?? 0;
      const moves = beat.moves.map((move) => ({ ...move, seat: seatOf(move.playerId) }));
      const ids = moves.map((move) => move.playerId);
      const [only] = ids;
      const shot: Shot =
        only && ids.length === 1
          ? { mode: 'FOLLOW', playerId: only }
          : { mode: 'GROUP', playerIds: ids };
      show(view, shot, null, ids);
      const target = moves.length === 1 ? moves[0]?.path.at(-1) : undefined;
      useStage.setState({
        targets: [],
        dice: null,
        ...(target ? { progress: progressAt(board, target) } : {}),
      });
      const plans = traffic.drive(moves, sceneClock.time);
      const trips = plans.map((plan, i) => ({
        path: moves[i]?.path ?? [],
        marks: plan.marks,
        end: plan.end,
      }));
      useStage.setState({
        landings: landingsOf(board, traffic.layout, trips, sceneClock.time),
      });
      return {
        duration: Math.max(...plans.map((plan) => plan.end)),
        marks: plans.flatMap((plan, i) =>
          plan.marks.map((at, j) => ({
            at,
            playerId: plan.playerId,
            node: moves[i]?.path[j] as NodeId,
          })),
        ),
      };
    },

    popup(playerId, node, change) {
      popupId += 1;
      const id = popupId;
      const { text, isGain } = labelOf(change);
      useStage.setState(({ popups }) => ({
        popups: [...popups, { id, node, playerId, text, isGain }],
      }));
      setTimeout(
        () =>
          useStage.setState(({ popups }) => ({
            popups: popups.filter((popup) => popup.id !== id),
          })),
        POPUP_MS,
      );
    },
  };
}

/** Kdo bude hned po začátku tahu házet; kamera k aréně vyrazí už teď, ať hod nečeká na ni. */
function throwerOf(view: GameView, beat: Beat): string | null {
  if (beat.kind !== 'turn' || beat.playerIds.length !== 1) return null;
  const player = view.players.find(({ id }) => id === beat.playerIds[0]);
  return player && player.retirement === null ? player.id : null;
}

function labelOf({ effect }: Change): { text: string; isGain: boolean } {
  const { cash = 0, happiness = 0 } = effect;
  if (cash !== 0) return { text: signed(cash, 'K'), isGain: cash > 0 };
  return { text: signed(happiness), isGain: happiness > 0 };
}

function targetsOf(decision: Decision | null) {
  if (decision?.kind !== 'ADJUST') return [];
  const byNode = new Map<NodeId, string>();
  for (const { params } of decision.options) {
    // Před zastávkou vedou různé hodnoty na totéž políčko, platí nejmenší číslo.
    const node = params?.node === undefined ? null : (String(params.node) as NodeId);
    const value = Number(params?.value);
    if (node && value < Number(byNode.get(node) ?? Number.POSITIVE_INFINITY)) {
      byNode.set(node, String(value));
    }
  }
  return [...byNode].map(([node, label]) => ({ node, label }));
}

function focusOf(view: GameView, beat: Beat | null, decision: Decision | null): string | null {
  const onTurn = isSimultaneous(view) ? null : (view.batch[0] ?? null);
  if (beat?.kind === 'spin' && beat.spins.length === 1) return beat.spins[0]?.playerId ?? onTurn;
  if (beat?.kind === 'news' && beat.items.length === 1) return beat.items[0]?.playerId ?? onTurn;
  if (beat) return onTurn;
  return onTurn ?? decision?.playerId ?? null;
}

/** V přípravě se nejezdí; ukáže se hráč, který vybírá nebo právě vybral. */
function choosing(beat: Beat | null, decision: Decision | null): string[] {
  const id = beat?.kind === 'news' && beat.items.length === 1 ? beat.items[0]?.playerId : undefined;
  const playerId = id ?? (beat ? undefined : decision?.playerId);
  return playerId ? [playerId] : [];
}

function activeOf(view: GameView, beat: Beat | null, decision: Decision | null): string[] {
  if (view.phase === 'FINISHED') return [];
  if (view.phase === 'SETUP') return choosing(beat, decision);
  if (!isSimultaneous(view)) return view.batch;
  if (decision) return [decision.playerId];
  if (beat) return [];
  return view.pending.map((candidate) => candidate.playerId);
}

/** Záběr podle DESIGN.md kap. 6; `null` nechá kameru, kde je. */
function shotOf(
  view: GameView,
  beat: Beat | null,
  decision: Decision | null,
  focusId: string | null,
): Shot | null {
  if (view.phase === 'FINISHED' && !beat) return { mode: 'FINISH', isCovered: true };
  if (beat?.kind === 'finish') return { mode: 'FINISH' };
  if (view.phase === 'SETUP') {
    const [playerId] = choosing(beat, decision);
    return playerId ? { mode: 'MEET', playerId } : { mode: 'TITLE' };
  }
  if (beat?.kind === 'round') return isSimultaneous(view) ? { mode: 'OVERVIEW' } : null;

  const focus = view.players.find((player) => player.id === focusId);
  if (!focus) return beat?.kind === 'quiet' ? null : groupShot(view);
  if (decision && ['ROUTE', 'LEARNING', 'SECOND_ROUTE'].includes(decision.kind)) {
    return { mode: 'JUNCTION', node: focus.position };
  }
  if (decision?.kind === 'ADJUST') {
    const nodes = targetsOf(decision).map((target) => target.node);
    return { mode: 'RANGE', playerId: focus.id, nodes };
  }
  if (beat?.kind === 'news') {
    const [item] = beat.items;
    const event = item?.event;
    if (event?.type === 'HOUSE_BOUGHT' || event?.type === 'HOUSE_RENOVATED') {
      return { mode: 'PLOT', houseId: event.houseId };
    }
    if (event?.type === 'MET') return { mode: 'TILE', node: event.nodeId };
    return { mode: 'TILE', node: focus.position };
  }
  if (beat?.kind === 'spin' && beat.purpose !== 'MOVE') return null;
  if (beat?.kind === 'quiet') return null;
  if (decision && decision.kind !== 'PREP' && decision.kind !== 'MENTEE') {
    return { mode: 'TILE', node: focus.position };
  }
  return { mode: 'FOLLOW', playerId: focus.id };
}

const groupShot = (view: GameView): Shot => ({
  mode: 'GROUP',
  playerIds: view.players.filter((player) => player.retirement === null).map((player) => player.id),
});
