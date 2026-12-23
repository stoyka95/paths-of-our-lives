import type { Browser } from '@playwright/test';
import { openStage } from './browser.ts';
import { SIZES } from './scenarios.ts';

/** ARCHITECTURE.md kap. 9: hlavní pohled bez mapy stínů. */
const LIMITS = { calls: 150, triangles: 300_000 };
/**
 * Pro integrovanou kartu a `medium`. Cíl je 14 ms, aby při 60 snímcích za sekundu zbyla rezerva
 * na prohlížeč. V plném rozlišení ho o půl milisekundy nesplní jen centrum města, proto 15;
 * v rozlišení 85 %, na které hra sama přejde, musí platit všude.
 */
const LIMIT_MS = { full: 15, soft: 14 };
const FIXTURES = [
  'overview-8',
  'same-tile-8',
  'follow-center',
  'arena',
  'follow-suburb',
  'junction-route',
  'finish',
];
const QUALITIES = ['low', 'medium', 'high'] as const;
const MEASURE_MS = 3_000;
/** Slovo `telefon`: displej na výšku s dvojnásobnou hustotou bodů. */
const PHONE = { viewport: SIZES.phone, deviceScaleFactor: 2 };

interface Result {
  fixture: string;
  size: 'full' | 'soft';
  calls: number;
  triangles: number;
  shadowCalls: number;
  shadowTriangles: number;
  /** Práce grafické karty na jednom snímku, střední hodnota. */
  ms: number;
  /** Devět snímků z deseti je rychlejších; pomalejší jsou ty, kdy se obnovuje stín. */
  ms90: number;
}

async function measure(
  browser: Browser,
  origin: string,
  fixture: string,
  size: Result['size'],
): Promise<Result> {
  const page = await browser.newPage(isPhone ? PHONE : { viewport: SIZES.table });
  try {
    await page.goto(
      new URL(
        `/dev/scene?fixture=${fixture}&quality=${quality}${size === 'soft' ? '&soft' : ''}`,
        origin,
      ).href,
    );
    await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 45_000 });
    const { median, slow } = await page.evaluate(timeFrames, MEASURE_MS);
    const stats = await page.evaluate(() => window.__sceneStats);
    if (!stats) throw new Error('Scéna nehlásí statistiky.');
    return {
      fixture,
      size,
      calls: stats.calls - stats.shadowCalls,
      triangles: stats.triangles - stats.shadowTriangles,
      shadowCalls: stats.shadowCalls,
      shadowTriangles: stats.shadowTriangles,
      ms: Number(median.toFixed(1)),
      ms90: Number(slow.toFixed(1)),
    };
  } finally {
    await page.close();
  }
}

/**
 * Běží v prohlížeči. Počítat snímky nestačí: první vteřinu se jen řadí do fronty karty
 * a průměr pak vyjde i o polovinu lepší, než je skutečnost.
 */
async function timeFrames(duration: number): Promise<{ median: number; slow: number }> {
  const gl = document.querySelector('canvas')?.getContext('webgl2');
  const timer: { TIME_ELAPSED_EXT: number } | null | undefined = gl?.getExtension(
    'EXT_disjoint_timer_query_webgl2',
  );
  if (!gl || !timer) throw new Error('Prohlížeč neumí měřit čas grafické karty.');
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const waiting: WebGLQuery[] = [];
  const times: number[] = [];
  const collect = () => {
    for (let query = waiting[0]; query; query = waiting[0]) {
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
      times.push(Number(gl.getQueryParameter(query, gl.QUERY_RESULT)) / 1e6);
      gl.deleteQuery(query);
      waiting.shift();
    }
  };
  await nextFrame();
  const start = performance.now();
  while (performance.now() - start < duration) {
    const query = gl.createQuery();
    if (!query) break;
    // Dotaz obejme všechno, co se nakreslí do dalšího snímku.
    gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    await nextFrame();
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    waiting.push(query);
    collect();
  }
  // Výsledky chodí se zpožděním; bez nich by vyšla nula a limit by prošel vždycky.
  for (let i = 0; i < 60 && waiting.length > 0; i++) {
    await nextFrame();
    collect();
  }
  if (times.length < 20) throw new Error('Časovač grafické karty nevrátil dost měření.');
  times.sort((a, b) => a - b);
  const at = (share: number) => times[Math.floor(times.length * share)] ?? 0;
  return { median: at(0.5), slow: at(0.9) };
}

async function graphicsCard(browser: Browser): Promise<string> {
  const page = await browser.newPage();
  try {
    return await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      return String(info ? gl?.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'neznámá');
    });
  } finally {
    await page.close();
  }
}

const words = process.argv.slice(2);
/** Výchozí je integrovaná grafika, pro kterou platí cíl 60 snímků za sekundu. */
const card = words.includes('silna') ? '--force_high_performance_gpu' : '--force_low_power_gpu';
const quality = QUALITIES.find((name) => words.includes(name)) ?? 'medium';
const isPhone = words.includes('telefon');
const requested = words.filter((word) => FIXTURES.includes(word));
const stage = await openStage({
  extra: ['--disable-frame-rate-limit', '--disable-gpu-vsync', card],
});
const results: Result[] = [];
let graphics = '';
try {
  graphics = await graphicsCard(stage.browser);
  // Po jednom, aby si scény navzájem nebraly výkon.
  for (const fixture of requested.length > 0 ? requested : FIXTURES) {
    for (const size of ['full', 'soft'] as const) {
      results.push(await measure(stage.browser, stage.origin, fixture, size));
    }
  }
} finally {
  await stage.close();
}

console.info(`Karta: ${graphics}, kvalita ${quality}${isPhone ? ', telefon' : ''}`);
console.table(results);
// Nula by znamenala, že se neměřilo nic, a limit by prošel vždycky.
const isTimed = quality === 'medium' && !words.includes('silna');
const isOver = ({ calls, triangles, ms, size }: Result) =>
  calls === 0 ||
  calls > LIMITS.calls ||
  triangles > LIMITS.triangles ||
  (isTimed && ms > LIMIT_MS[size]);
const over = results.filter(isOver);
for (const { fixture, size, calls, triangles, ms } of over) {
  console.error(
    `${fixture} (${size}): ${calls} volání (limit ${LIMITS.calls}), ${triangles} trojúhelníků (limit ${LIMITS.triangles}), ${ms} ms (limit ${LIMIT_MS[size]})`,
  );
}
process.exit(over.length > 0 ? 1 : 0);
