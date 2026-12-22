import type { Browser } from '@playwright/test';
import { openStage } from './browser.ts';
import { SIZES } from './scenarios.ts';

/** ARCHITECTURE.md kap. 9: hlavní pohled bez mapy stínů. */
const LIMITS = { calls: 150, triangles: 300_000 };
const FIXTURES = [
  'overview-8',
  'same-tile-8',
  'follow-center',
  'follow-suburb',
  'junction-route',
  'finish',
];
const MEASURE_MS = 1_800;

interface Result {
  fixture: string;
  calls: number;
  triangles: number;
  shadowCalls: number;
  shadowTriangles: number;
  /** Skutečný čas snímku bez čekání na obnovení obrazovky. */
  ms: number;
}

async function measure(browser: Browser, origin: string, fixture: string): Promise<Result> {
  const page = await browser.newPage({ viewport: SIZES.table });
  try {
    await page.goto(new URL(`/dev/scene?fixture=${fixture}&quality=medium`, origin).href);
    await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 45_000 });
    const read = () =>
      page.evaluate(() => {
        if (!window.__sceneStats) throw new Error('Scéna nehlásí statistiky.');
        return { ...window.__sceneStats, now: performance.now() };
      });
    const before = await read();
    await page.waitForTimeout(MEASURE_MS);
    const after = await read();
    return {
      fixture,
      calls: after.calls - after.shadowCalls,
      triangles: after.triangles - after.shadowTriangles,
      shadowCalls: after.shadowCalls,
      shadowTriangles: after.shadowTriangles,
      ms: Number(((after.now - before.now) / (after.frames - before.frames)).toFixed(1)),
    };
  } finally {
    await page.close();
  }
}

const requested = process.argv.slice(2);
const stage = await openStage({ extra: ['--disable-frame-rate-limit', '--disable-gpu-vsync'] });
const results: Result[] = [];
try {
  // Po jednom, aby si scény navzájem nebraly výkon.
  for (const fixture of requested.length > 0 ? requested : FIXTURES) {
    results.push(await measure(stage.browser, stage.origin, fixture));
  }
} finally {
  await stage.close();
}

console.table(results);
// Nula by znamenala, že se neměřilo nic, a limit by prošel vždycky.
const over = results.filter(
  ({ calls, triangles }) => calls === 0 || calls > LIMITS.calls || triangles > LIMITS.triangles,
);
for (const { fixture, calls, triangles } of over) {
  console.error(
    `${fixture}: ${calls} volání (limit ${LIMITS.calls}), ${triangles} trojúhelníků (limit ${LIMITS.triangles})`,
  );
}
process.exit(over.length > 0 ? 1 : 0);
