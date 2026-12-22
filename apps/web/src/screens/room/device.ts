import { useEffect } from 'react';

const BUZZ_MS = 60;

/** Krátké zavibrování; kde to zařízení neumí, nestane se nic. */
export function buzz(): void {
  if ('vibrate' in navigator) navigator.vibrate(BUZZ_MS);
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
