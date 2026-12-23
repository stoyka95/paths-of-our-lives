import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { openStage } from './browser.ts';
import { SIZES } from './scenarios.ts';

/**
 * Odehraje celou partii klikáním v prohlížeči a od každé situace uloží první snímek.
 * Použití: pnpm play [lidé] [boti] [semínko] [zrychlení]
 */
const [humans = '2', bots = '2', seed = 'play', speed = '40'] = process.argv.slice(2);
const isSlow = Number(speed) <= 3;
const OUTPUT = join(import.meta.dirname, `../shots/play-${humans}-${bots}${isSlow ? '-slow' : ''}`);
const LIMIT_MS = 150_000;
// Tři boti po sobě hrají při pomalém běhu i půl minuty.
const STUCK_MS = isSlow ? 45_000 : 10_000;

let random = [...seed].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
const pick = (count: number): number => {
  random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
  return Math.floor((random / 2 ** 32) * count);
};

async function prepareLobby(page: Page): Promise<void> {
  const seats = Number(humans) + Number(bots);
  const controls = page.getByLabel('Kdo hraje');
  while ((await controls.count()) < seats) {
    await page.getByRole('button', { name: 'Přidat hráče' }).click();
  }
  while ((await controls.count()) > seats) {
    await page
      .getByRole('button', { name: /^Odebrat/ })
      .last()
      .click();
  }
  for (let i = 0; i < seats; i++) {
    await controls.nth(i).selectOption(i < Number(humans) ? 'HUMAN' : 'NORMAL');
  }
  await page.getByRole('button', { name: 'Vyrazit' }).click();
}

const stage = await openStage();
const problems: string[] = [];
await rm(OUTPUT, { recursive: true, force: true });
await mkdir(OUTPUT, { recursive: true });

try {
  const page = await stage.browser.newPage({ viewport: SIZES.table, locale: 'cs-CZ' });
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`konzole: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`výjimka: ${error.message}`));
  await page.goto(new URL(`/local?seed=${seed}&speed=${speed}`, stage.origin).href);
  await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 30_000 });
  await prepareLobby(page);

  const seen = new Set<string>();
  const shoot = async (name: string) => {
    if (seen.has(name)) return;
    seen.add(name);
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(OUTPUT, `${name}.jpg`), type: 'jpeg', quality: 82 });
  };

  // Při pomalém běhu se fotí i to, co hra zrovna přehrává.
  const beats = new Map<string, number>();
  let lastBeat = '';
  const shootBeat = async () => {
    if (!isSlow) return;
    const beat = await page
      .locator('[data-beat]')
      .getAttribute('data-beat', { timeout: 50 })
      .catch(() => null);
    const title = await side.innerText();
    if (!beat || `${beat}${title}` === lastBeat) return;
    lastBeat = `${beat}${title}`;
    const count = (beats.get(beat) ?? 0) + 1;
    beats.set(beat, count);
    if (count > 5) return;
    await page.waitForTimeout(500);
    await page.screenshot({
      path: join(OUTPUT, `beat-${beat}-${count}.jpg`),
      type: 'jpeg',
      quality: 82,
    });
  };

  const side = page.getByTestId('side');
  const over = page.getByRole('button', { name: 'Nová hra' });
  const skip = page.getByRole('button', { name: 'Rovnou výsledek' });
  const start = Date.now();
  let lastMove = start;
  let clicks = 0;
  while (Date.now() - start < LIMIT_MS) {
    if (await over.isVisible()) break;
    if (await skip.isVisible()) {
      await shoot('RESULTS_START');
      await skip.click();
      continue;
    }
    const kind = await side
      .locator('[data-waiting]')
      .getAttribute('data-waiting', { timeout: 50 })
      .catch(() => null);
    if (!kind) {
      await shootBeat();
      if (Date.now() - lastMove > STUCK_MS) throw new Error('Hra nenabízí žádnou volbu.');
      await page.waitForTimeout(30);
      continue;
    }
    lastMove = Date.now();
    const reveal = side.getByRole('button', { name: 'Ukázat moje sny' });
    if (kind === 'DREAM' && (await reveal.isVisible())) {
      await shoot('HANDOFF');
      await reveal.click();
    }
    await shoot(kind);
    const spin = side.locator('.key-main:enabled');
    const choices = side.locator('.choice:enabled, .road:enabled');
    const target =
      kind === 'PREP' || kind === 'LOTTERY_SPIN' || kind === 'DUEL_THROW'
        ? spin.first()
        : choices.nth(pick(Math.max(1, await choices.count())));
    await target.click({ timeout: 5000 });
    clicks += 1;
  }
  if (!(await over.isVisible())) problems.push('Partie neskončila včas.');
  else await shoot('RESULTS');
  const seconds = Math.round((Date.now() - start) / 1000);
  console.info(`Kliknutí ${clicks}, ${seconds} s, situace: ${[...seen].join(', ')}`);
} catch (error) {
  problems.push(error instanceof Error ? error.message : String(error));
} finally {
  await stage.close();
}

for (const problem of problems) console.error(problem);
process.exit(problems.length > 0 ? 1 : 0);
