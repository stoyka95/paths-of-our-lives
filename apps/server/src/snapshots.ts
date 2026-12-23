import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import type { GameState } from '@paths/engine';
import { configSchema, type LobbyBot, type RoomConfig } from '@paths/protocol';
import type { SeatData } from './room.ts';

export interface RoomSnapshot {
  version: 1;
  code: string;
  hostTokenHash: string;
  config: RoomConfig;
  bots: LobbyBot[];
  seats: SeatData[];
  needsScreen: boolean;
  isPaused: boolean;
  game: { seed: string; seq: number; state: GameState } | null;
}

export interface SnapshotStore {
  save(snapshot: RoomSnapshot): void;
  load(code: string): RoomSnapshot | null;
  remove(code: string): void;
  /** Smaže zálohy, do kterých se dlouho nezapsalo. */
  sweep(olderThanMs: number): void;
}

/** Bez složky pro data (v testech) místnosti restart nepřežijí. */
export const noSnapshots: SnapshotStore = {
  save() {},
  load: () => null,
  remove() {},
  sweep() {},
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Soubor píše jen tento server, kontrola proto hlídá jinou verzi a poškození, ne každé pole. */
function isSnapshot(value: unknown, code: string): value is RoomSnapshot {
  if (!isObject(value) || value.version !== 1 || value.code !== code) return false;
  const { game } = value;
  const isGame =
    game === null ||
    (isObject(game) &&
      typeof game.seed === 'string' &&
      typeof game.seq === 'number' &&
      isObject(game.state) &&
      game.state.schemaVersion === 3 &&
      Array.isArray(game.state.players) &&
      Array.isArray(game.state.pending));
  return (
    isGame &&
    typeof value.hostTokenHash === 'string' &&
    configSchema.safeParse(value.config).success &&
    Array.isArray(value.bots) &&
    Array.isArray(value.seats) &&
    value.seats.every((seat) => isObject(seat) && typeof seat.tokenHash === 'string')
  );
}

/**
 * Zápis je synchronní: soubor má desítky KB a novější stav tak nikdy nepředběhne starší.
 * Selhání disku hru nezastaví, jen o ni restart připraví.
 */
export function fileSnapshots(dir: string): SnapshotStore {
  mkdirSync(dir, { recursive: true });
  // Kód prošel schématem zprávy, takže z něj nejde složit cesta jinam.
  const fileFor = (code: string) => join(dir, `${code}.json`);
  const attempt = (what: string, run: () => void) => {
    try {
      run();
    } catch (error) {
      console.error(`Záloha místnosti: ${what} se nepodařilo.`, error);
    }
  };

  return {
    save(snapshot) {
      attempt('uložení', () => {
        const file = fileFor(snapshot.code);
        // Přejmenování je nedělitelné, pád uprostřed zápisu nechá platnou starší zálohu.
        writeFileSync(`${file}.tmp`, JSON.stringify(snapshot), { mode: 0o600 });
        renameSync(`${file}.tmp`, file);
      });
    },
    load(code) {
      let text: string;
      try {
        text = readFileSync(fileFor(code), 'utf8');
      } catch {
        return null;
      }
      try {
        const value: unknown = JSON.parse(text);
        if (isSnapshot(value, code)) return value;
      } catch {
        // Poškozený soubor je totéž co neznámý formát.
      }
      console.error(`Záloha místnosti ${code} je poškozená nebo z jiné verze.`);
      return null;
    },
    remove(code) {
      attempt('smazání', () => rmSync(fileFor(code), { force: true }));
    },
    sweep(olderThanMs) {
      attempt('úklid', () => {
        const limit = Date.now() - olderThanMs;
        for (const name of readdirSync(dir)) {
          const file = join(dir, name);
          if (statSync(file).mtimeMs < limit) rmSync(file, { force: true });
        }
      });
    },
  };
}
