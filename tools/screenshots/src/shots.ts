import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Browser, Page } from '@playwright/test';
import { audit } from './audit.ts';
import { openStage } from './browser.ts';
import { brokenScenarios, type Scenario, SIZES, type Size, scenarios } from './scenarios.ts';

const OUTPUT = join(import.meta.dirname, '../shots');
const READY_TIMEOUT_MS = 30_000;
const MIN_DISTINCT_COLORS = 8;
const PARALLEL_PAGES = 2;

/** Počet různých barev na zmenšeném snímku plátna; prázdná scéna má jednu. */
async function countCanvasColors(page: Page): Promise<number> {
  const png = await page.locator('canvas').first().screenshot();
  return page.evaluate(
    async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Chybí 2D kontext.');
      context.drawImage(image, 0, 0, 64, 64);
      const { data } = context.getImageData(0, 0, 64, 64);
      const colors = new Set<number>();
      for (let i = 0; i < data.length; i += 4) {
        colors.add(((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0));
      }
      return colors.size;
    },
    `data:image/png;base64,${png.toString('base64')}`,
  );
}

async function capture(
  browser: Browser,
  origin: string,
  name: string,
  scenario: Scenario,
  size: Size,
): Promise<string[]> {
  const context = await browser.newContext({
    viewport: SIZES[size],
    // Dotykové zařízení nemá klávesové zkratky ani stav pod kurzorem.
    hasTouch: size === 'phone',
    isMobile: size === 'phone',
    locale: 'cs-CZ',
    reducedMotion: scenario.isMoving ? 'no-preference' : 'reduce',
  });
  const page = await context.newPage();
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`konzole: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`výjimka: ${error.message}`));

  try {
    await page.goto(new URL(scenario.path, origin).href);
    if (scenario.scene) {
      await page.waitForFunction(() => window.__sceneReady === true, null, {
        timeout: READY_TIMEOUT_MS,
      });
      const colors = await countCanvasColors(page);
      if (colors < MIN_DISTINCT_COLORS) {
        problems.push(`plátno je prázdné nebo jednobarevné (barev: ${colors})`);
      }
    }
    // Obrazovky se načítají až při otevření, prázdná stránka by prošla bez povšimnutí.
    await page.locator(scenario.waitFor ?? 'main').waitFor({ timeout: READY_TIMEOUT_MS });
    if (scenario.click) await page.locator(scenario.click).click();
    await page.evaluate(() => document.fonts.ready);
    problems.push(...(await audit(page, size)));
    // Dlouhá stránka se fotí po oknech: snímek vcelku by přepnul rozvržení na výšku.
    const pages = scenario.isFull
      ? await page.evaluate(() => Math.ceil(document.body.scrollHeight / window.innerHeight))
      : 1;
    for (let i = 0; i < pages; i++) {
      if (i > 0) await page.evaluate((index) => scrollTo(0, index * innerHeight), i);
      const file = join(OUTPUT, `${name}-${size}${i > 0 ? `-${i + 1}` : ''}.png`);
      await page.screenshot({ path: file });
      console.info(`${problems.length === 0 ? 'OK   ' : 'CHYBA'} ${file}`);
    }
  } catch (error) {
    problems.push(error instanceof Error ? error.message : String(error));
  } finally {
    await context.close();
  }
  return problems.map((problem) => `${name} (${size}): ${problem}`);
}

const requested = process.argv.slice(2);
const known = { ...scenarios, ...brokenScenarios };
const names = requested.length > 0 ? requested : Object.keys(scenarios);
const unknown = names.filter((name) => !Object.hasOwn(known, name));
if (unknown.length > 0) {
  console.error(`Neznámý scénář: ${unknown.join(', ')}. Známé: ${Object.keys(known).join(', ')}`);
  process.exit(1);
}

await mkdir(OUTPUT, { recursive: true });
const stage = await openStage();

const queue = names.flatMap((name) => {
  const scenario = known[name];
  return scenario ? scenario.sizes.map((size) => ({ name, scenario, size })) : [];
});
const problems: string[] = [];

async function work(): Promise<void> {
  for (let job = queue.shift(); job; job = queue.shift()) {
    problems.push(
      ...(await capture(stage.browser, stage.origin, job.name, job.scenario, job.size)),
    );
  }
}

try {
  await Promise.all(Array.from({ length: PARALLEL_PAGES }, work));
} finally {
  await stage.close();
}

for (const problem of problems) console.error(problem);
process.exit(problems.length > 0 ? 1 : 0);
