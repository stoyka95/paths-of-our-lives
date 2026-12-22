import { useEffect, useRef } from 'react';
import { browserTiming, EventPlayer, type StageDriver } from './EventPlayer.ts';
import type { GameClient } from './GameClient.ts';

/** `?speed=` zrychlí hru, ale jen ve vývoji. */
function testSpeed(): number {
  if (!import.meta.env.DEV) return 1;
  return Number(new URLSearchParams(window.location.search).get('speed')) || 1;
}

/** Spojí klienta s přehrávačem. Ve skryté kartě se nehraje, ale stav zůstává správný. */
export function usePlayer(client: GameClient, driver: StageDriver) {
  const player = useRef<EventPlayer | null>(null);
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
  }, [client, driver]);
  return player;
}
