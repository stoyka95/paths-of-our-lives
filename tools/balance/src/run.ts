import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import type { BotLevel } from '@paths/engine';
import { buildJobs, type Sizes } from './jobs.ts';
import { playAll } from './pool.ts';
import { report } from './report.ts';

const SIZES: Sizes = {
  base: { 2: 3000, 4: 2000, 8: 1000 },
  turbo: 1000,
  focus: { 2: 1000, 4: 600, 8: 400 },
  duel: 500,
};

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: 'balance' },
    scale: { type: 'string', default: '1' },
    level: { type: 'string', default: 'NORMAL' },
  },
});
const LEVELS: readonly BotLevel[] = ['EASY', 'NORMAL', 'HARD'];
const level = LEVELS.find((candidate) => candidate === values.level.toUpperCase());
const scale = Number(values.scale);
if (!level || !(scale > 0))
  throw new Error('Použití: --level EASY|NORMAL|HARD --scale >0 --seed x');

const scaled = (count: number) => Math.max(2, Math.round(count * scale));
const each = (record: Record<number, number>) =>
  Object.fromEntries(Object.entries(record).map(([n, count]) => [n, scaled(count)]));
const jobs = buildJobs(
  {
    base: each(SIZES.base),
    turbo: scaled(SIZES.turbo),
    focus: each(SIZES.focus),
    duel: scaled(SIZES.duel),
  },
  level,
  values.seed,
);

const workers = Math.max(1, availableParallelism() - 2);
const started = performance.now();
console.log(`${jobs.length} partií, ${workers} vláken, boti ${level}, seed „${values.seed}“`);
const checks = report(await playAll(jobs, workers));
const failed = checks.filter((check) => !check.ok).length;
console.log(
  `\nMimo pásmo: ${failed} z ${checks.length}. Čas ${((performance.now() - started) / 1000).toFixed(0)} s.`,
);
process.exitCode = failed > 0 ? 1 : 0;
