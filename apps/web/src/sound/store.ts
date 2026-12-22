import { create } from 'zustand';

const KEY = 'paths.sound';

export interface SoundSettings {
  isMuted: boolean;
  /** Hlasitosti 0 až 1. */
  effects: number;
  music: number;
}

/** DESIGN.md kap. 8: hudba jen v pozadí. */
export const DEFAULT_SOUND: SoundSettings = { isMuted: false, effects: 0.8, music: 0.4 };

const volumeOf = (value: unknown, fallback: number): number =>
  typeof value === 'number' && value >= 0 && value <= 1 ? value : fallback;

/** Poškozené nebo cizí hodnoty v úložišti nahradí výchozí. */
export function parseSound(stored: string | null): SoundSettings {
  let known: Partial<Record<keyof SoundSettings, unknown>> = {};
  try {
    const parsed: unknown = JSON.parse(stored ?? '{}');
    if (typeof parsed === 'object' && parsed !== null) known = parsed;
  } catch {
    // Nečitelný záznam se přepíše při první změně.
  }
  return {
    isMuted: known.isMuted === true,
    effects: volumeOf(known.effects, DEFAULT_SOUND.effects),
    music: volumeOf(known.music, DEFAULT_SOUND.music),
  };
}

const hasStorage = typeof localStorage !== 'undefined';

export const useSound = create<SoundSettings>(() =>
  parseSound(hasStorage ? localStorage.getItem(KEY) : null),
);

if (hasStorage) {
  useSound.subscribe(({ isMuted, effects, music }) =>
    localStorage.setItem(KEY, JSON.stringify({ isMuted, effects, music })),
  );
}
