import { Worker } from 'node:worker_threads';
import type { GameRecord, GameSpec } from './game.ts';

const CHUNK = 20;

/** Rozdělí partie mezi vlákna; pořadí výsledků odpovídá pořadí zadání. */
export async function playAll(jobs: readonly GameSpec[], size: number): Promise<GameRecord[]> {
  const chunks: GameRecord[][] = [];
  let next = 0;
  const run = (): Promise<void> =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url));
      let current = 0;
      const send = () => {
        if (next * CHUNK >= jobs.length) {
          void worker.terminate().then(() => resolve());
          return;
        }
        current = next++;
        worker.postMessage(jobs.slice(current * CHUNK, (current + 1) * CHUNK));
      };
      worker.on('message', (records: GameRecord[]) => {
        chunks[current] = records;
        send();
      });
      worker.on('error', reject);
      send();
    });
  await Promise.all(Array.from({ length: size }, run));
  return chunks.flat();
}
