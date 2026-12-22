import { useEffect, useRef } from 'react';

/** Klávesy hry. Psaní do políčka a zkratky prohlížeče se nechávají být. */
export function useHotkeys(onKey: (key: string) => boolean, isEnabled = true): void {
  const handler = useRef(onKey);
  useEffect(() => {
    handler.current = onKey;
  });
  useEffect(() => {
    if (!isEnabled) return;
    const listen = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const { target } = event;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) return;
      // Mezerník a Enter patří tlačítku, na kterém je zaměření.
      const isPress = event.key === ' ' || event.key === 'Enter';
      if (isPress && target instanceof HTMLButtonElement) return;
      if (handler.current(event.key)) event.preventDefault();
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [isEnabled]);
}
