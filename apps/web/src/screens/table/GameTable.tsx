import type { Board } from '@paths/engine';
import { useEffect, useMemo, useState } from 'react';
import { browserTiming, EventPlayer } from '../../client/EventPlayer.ts';
import type { GameClient } from '../../client/GameClient.ts';
import { useGame } from '../../client/gameStore.ts';
import { createStageDriver } from '../../client/stageDriver.ts';
import type { Traffic } from '../../scene/stage/traffic.ts';
import { useHotkeys } from '../../ui/useHotkeys.ts';
import { Plates, TopBar, WorldNotice } from './Hud.tsx';
import { LifeDialog } from './LifeDialog.tsx';
import { MenuDialog } from './MenuDialog.tsx';
import { Results } from './Results.tsx';
import { SidePanel } from './SidePanel.tsx';

interface GameTableProps {
  client: GameClient;
  board: Board;
  traffic: Traffic;
  /** Hraje se přímo na tomto zařízení, ne z mobilů. */
  isLocal: boolean;
  onHome: () => void;
  onAgain?: (() => void) | undefined;
}

/** Rozhraní nad scénou. Samo o pravidlech nerozhoduje, jen ukazuje stav a posílá volby. */
export function GameTable({ client, board, traffic, isLocal, onHome, onAgain }: GameTableProps) {
  const view = useGame((game) => game.view);
  const isPlaying = useGame((game) => game.isPlaying);
  const [lifeOf, setLifeOf] = useState<string | null>(null);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const driver = useMemo(
    () => createStageDriver(board, traffic, isLocal),
    [board, traffic, isLocal],
  );
  const player = usePlayer(client, driver);
  useHotkeys((key) => {
    if (key !== ' ' && key !== 'Enter') return false;
    player.current?.skip();
    return true;
  }, isPlaying);

  if (!view) return null;
  const inspected = view.players.find((candidate) => candidate.id === lifeOf);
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
          <TopBar view={view} board={board} onMenu={() => setMenuOpen(true)} />
          <div className="pointer-events-none flex min-h-0 flex-1 items-center justify-end portrait:items-end portrait:justify-center">
            <div
              data-testid="side"
              className="pointer-events-auto flex max-h-full w-[38rem] flex-col portrait:w-full"
            >
              <SidePanel
                view={view}
                isLocal={isLocal}
                onChoose={(playerId, decisionId, optionId) => {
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
      {inspected && <LifeDialog view={view} player={inspected} onClose={() => setLifeOf(null)} />}
      {isMenuOpen && <MenuDialog onClose={() => setMenuOpen(false)} onLeave={onHome} />}
    </>
  );
}

/** `?speed=` zrychlí hru, ale jen ve vývoji. */
function testSpeed(): number {
  if (!import.meta.env.DEV) return 1;
  return Number(new URLSearchParams(window.location.search).get('speed')) || 1;
}

/** Spojí klienta s přehrávačem. Ve skryté kartě se nehraje, ale stav zůstává správný. */
function usePlayer(client: GameClient, driver: ReturnType<typeof createStageDriver>) {
  const [player] = useState<{ current: EventPlayer | null }>({ current: null });
  useEffect(() => {
    let waiting: number | null = null;
    const settle = (seq: number) => {
      if (document.hidden) waiting = seq;
      else client.settled(seq);
    };
    const current = new EventPlayer(driver, browserTiming(testSpeed()), settle);
    player.current = current;
    const onVisibility = () => {
      if (document.hidden) current.jump();
      else if (waiting !== null) {
        const seq = waiting;
        waiting = null;
        client.settled(seq);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    const stop = client.subscribe((update) => current.push(update));
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
      current.close();
      player.current = null;
    };
  }, [client, driver, player]);
  return player;
}
