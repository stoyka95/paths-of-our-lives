import { type Board, type GameView, isSimultaneous } from '@paths/engine';
import { type Beat, secondsOf } from '@paths/protocol';
import type { StageDriver } from '../client/EventPlayer.ts';
import { useGame } from '../client/gameStore.ts';
import { shownDecision, type Viewer } from '../client/shown.ts';
import { throwFor } from '../scene/dice/timing.ts';
import { REGION_OF, type Region } from '../scene/world/terrain.ts';
import type { CueName } from './cues.ts';
import { cueOf, cueOfChange } from './score.ts';

export interface SoundOutput {
  play(cue: CueName, seconds?: number, seed?: number): void;
  setRegion(region: Region | null): void;
}

/** Jak dlouho kolo na konci scény stojí a ukazuje výsledek; stejně jako v `SidePanel.tsx`. */
const WHEEL_REST = 0.5;
const LOTTERY_REST = 0.9;

type Spin = Extract<Beat, { kind: 'spin' }>;

const wheelSeconds = (beat: Spin, view: GameView): number =>
  secondsOf(beat, { isSimultaneous: isSimultaneous(view) }) -
  (beat.purpose === 'LOTTERY' ? LOTTERY_REST : WHEEL_REST);

/** Čtvrť, ve které se právě hraje: podle hráče na tahu, jinak podle toho vpředu. */
export function regionOf(board: Board, view: GameView): Region {
  const player =
    view.players.find(({ id }) => id === view.batch[0]) ??
    view.players.find(({ retirement }) => retirement === null) ??
    view.players[0];
  const segment = player && board.nodes[player.position]?.segment;
  return REGION_OF[segment ?? 'START'];
}

/** Přidá ke scéně zvuk. O tom, co se děje, rozhoduje dál jen přehrávač událostí. */
export function withSound(
  driver: StageDriver,
  output: SoundOutput,
  board: Board,
  viewer: Viewer,
): StageDriver {
  let asked: string | null = null;
  return {
    sync(view, beat, choice) {
      driver.sync(view, beat, choice);
      output.setRegion(regionOf(board, view));
      if (beat) {
        const cue = cueOf(beat);
        if (beat.kind === 'spin') {
          const [roll] = beat.spins;
          // Stejný hod vybere i 3D scéna, zvuk proto sedí na dopady.
          const thrown = throwFor(useGame.getState().beatId, roll?.force ?? 'NORMAL');
          if (cue === 'dice') output.play(cue, 0, thrown);
          else if (cue) output.play(cue, wheelSeconds(beat, view), roll?.value ?? 1);
        } else if (cue) output.play(cue);
        return;
      }
      const decision = choice ? null : shownDecision(view, viewer);
      const isHuman = view.players.some(
        ({ id, control }) => id === decision?.playerId && control === 'HUMAN',
      );
      if (decision && isHuman && decision.id !== asked) {
        asked = decision.id;
        output.play('ask');
      }
    },
    drive(beat, view) {
      const plan = driver.drive(beat, view);
      output.play('engine', plan.duration);
      return plan;
    },
    popup(playerId, node, change) {
      driver.popup(playerId, node, change);
      const cue = cueOfChange(change);
      if (cue) output.play(cue);
    },
  };
}
