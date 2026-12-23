import { useEffect } from 'react';

/** Vibrace a pauzy v ms: na řadu upozorní dvě dlouhé, další otázku připomene jedna krátká. */
const BUZZ_MS = { TURN: [180, 90, 180], ASK: [60] } as const;

/** Zavibruje; kde to zařízení neumí, nestane se nic. */
export function buzz(kind: keyof typeof BUZZ_MS): void {
  if ('vibrate' in navigator) navigator.vibrate([...BUZZ_MS[kind]]);
}

/** Displej při hře nezhasne. Prohlížeče to dovolí jen na zabezpečené adrese, jinde se nic nestane. */
export function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let isOver = false;
    const request = async () => {
      if (document.hidden || isOver) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (isOver) await lock.release();
      } catch {
        // Úsporný režim zámek odmítne; hrát se dá i tak.
      }
    };
    void request();
    // Po přepnutí na jinou aplikaci zámek zaniká.
    document.addEventListener('visibilitychange', request);
    return () => {
      isOver = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, []);
}
