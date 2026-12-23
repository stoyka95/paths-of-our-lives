import type { Board, GameView } from '@paths/engine';
import { SECONDS } from '@paths/protocol';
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

const WHEEL_SECONDS = SECONDS.spin - 0.5;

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
        // Stejný hod vybere i 3D scéna, zvuk proto sedí na dopady.
        const force = beat.kind === 'spin' ? beat.spins[0]?.force : undefined;
        const { beatId } = useGame.getState();
        if (cue) output.play(cue, WHEEL_SECONDS, force ? throwFor(beatId, force) : beatId);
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
