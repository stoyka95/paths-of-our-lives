import { type Board, type GameView, isSimultaneous, type PlayerView } from '@paths/engine';
import { type ReactNode, useMemo, useState } from 'react';
import type { GameClient } from '../../client/GameClient.ts';
import { useGame } from '../../client/gameStore.ts';
import { shownDecision, type Viewer } from '../../client/shown.ts';
import { createStageDriver } from '../../client/stageDriver.ts';
import { usePlayer } from '../../client/usePlayer.ts';
import type { TextKey } from '../../i18n/index.ts';
import type { Traffic } from '../../scene/stage/traffic.ts';
import { speaker } from '../../sound/speaker.ts';
import { useSpeaker } from '../../sound/useSpeaker.ts';
import { withSound } from '../../sound/withSound.ts';
import { useHotkeys } from '../../ui/useHotkeys.ts';
import { AssetPanel } from './AssetPanel.tsx';
import { GoalsDialog } from './Goals.tsx';
import { Plates, TopBar, WorldNotice } from './Hud.tsx';
import { LifeDialog } from './LifeDialog.tsx';
import { MenuDialog } from './MenuDialog.tsx';
import { Results } from './Results.tsx';
import { SidePanel } from './SidePanel.tsx';

interface GameTableProps {
  client: GameClient;
  board: Board;
  traffic: Traffic;
  viewer: Viewer;
  /** Zbývající čas na rozhodnutí; při hře na jednom zařízení se nespěchá. */
  timer?: ReactNode;
  onHome: () => void;
  onAgain?: (() => void) | undefined;
  onPause?: (() => void) | undefined;
  leaveHow?: TextKey;
}

/** Rozhraní nad scénou. Samo o pravidlech nerozhoduje, jen ukazuje stav a posílá volby. */
export function GameTable({
  client,
  board,
  traffic,
  viewer,
  timer,
  onHome,
  onAgain,
  onPause,
  leaveHow,
}: GameTableProps) {
  const view = useGame((game) => game.view);
  const isPlaying = useGame((game) => game.isPlaying);
  const [lifeOf, setLifeOf] = useState<string | null>(null);
  const [areGoalsOpen, setGoalsOpen] = useState(false);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const driver = useMemo(
    () => withSound(createStageDriver(board, traffic, viewer), speaker, board, viewer),
    [board, traffic, viewer],
  );
  useSpeaker();
  const player = usePlayer(client, driver);
  useHotkeys((key) => {
    if (key !== ' ' && key !== 'Enter') return false;
    player.current?.skip();
    return true;
  }, isPlaying);

  if (!view) return null;
  const inspected = view.players.find((candidate) => candidate.id === lifeOf);
  const owner = ownerOf(view, viewer);
  const isOver = view.phase === 'FINISHED' && view.result !== null && !isPlaying;
  return (
    <>
      {isPlaying && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => player.current?.skip()}
          className="absolute inset-0 cursor-default"
        />
      )}
      {isOver && view.result ? (
        <Results view={view} result={view.result} onAgain={onAgain} onHome={onHome} />
      ) : (
        <div className="pointer-events-none absolute inset-0 flex flex-col gap-4 p-4 *:pointer-events-auto">
          <TopBar
            view={view}
            board={board}
            onGoals={() => setGoalsOpen(true)}
            onMenu={() => setMenuOpen(true)}
          />
          <div className="pointer-events-none flex min-h-0 flex-1 items-center justify-between gap-4 portrait:items-end portrait:justify-center">
            <div className="pointer-events-auto w-[21rem] self-start portrait:hidden">
              {owner && (
                <AssetPanel view={view} player={owner} onOpen={() => setLifeOf(owner.id)} />
              )}
            </div>
            <div
              data-testid="side"
              className="pointer-events-auto flex max-h-full w-[38rem] flex-col portrait:w-full"
            >
              <SidePanel
                view={view}
                viewer={viewer}
                timer={timer}
                onChoose={(playerId, decisionId, optionId) => {
                  speaker.play('tap');
                  player.current?.markOwn(decisionId);
                  client.choose({ playerId, decisionId, optionId });
                }}
              />
            </div>
          </div>
          <footer className="flex items-end justify-between gap-4 portrait:flex-col-reverse portrait:items-stretch">
            <Plates view={view} isPlaying={isPlaying} onOpen={setLifeOf} />
            <WorldNotice view={view} />
          </footer>
        </div>
      )}
      {inspected && (
        <LifeDialog
          view={view}
          player={inspected}
          canSeeDream={viewer === 'LOCAL' || viewer === inspected.id}
          onClose={() => setLifeOf(null)}
        />
      )}
      {areGoalsOpen && <GoalsDialog view={view} onClose={() => setGoalsOpen(false)} />}
      {isMenuOpen && (
        <MenuDialog
          onClose={() => setMenuOpen(false)}
          onLeave={onHome}
          leaveHow={leaveHow}
          onPause={
            onPause &&
            (() => {
              setMenuOpen(false);
              onPause();
            })
          }
        />
      )}
    </>
  );
}

/** Čí majetek je na obrazovce vidět: vlastní na svém zařízení, jinak hráče na tahu. */
function ownerOf(view: GameView, viewer: Viewer): PlayerView | undefined {
  if (view.phase === 'SETUP') return undefined;
  const onTurn = isSimultaneous(view) ? shownDecision(view, viewer)?.playerId : view.batch[0];
  const id = viewer === 'LOCAL' || viewer === 'TABLE' ? onTurn : viewer;
  return view.players.find((player) => player.id === id);
}
