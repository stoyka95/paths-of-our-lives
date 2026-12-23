import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { startServer } from '@paths/server';
import type { Page } from '@playwright/test';
import { audit } from './audit.ts';
import { openStage } from './browser.ts';
import { SIZES } from './scenarios.ts';

/**
 * Odehraje partii přes server: `tv` = televize a mobily, `map` = dva prohlížeče bez televize.
 * Použití: pnpm online [tv|map] [lidé] [boti] [zrychlení] [klavesnice]
 * S `klavesnice` se celá partie odehraje jen klávesami Tab a Enter. Přístupnost se hlídá vždy.
 */
const [mode = 'tv', humans = '2', bots = '1', speed = '40', input] = process.argv.slice(2);
const OUTPUT = join(import.meta.dirname, `../shots/online-${mode}`);
const STUCK_MS = 15_000;
const NAMES = ['Ema', 'Jan', 'Klára', 'Tomáš', 'Nela', 'Petr', 'Olga', 'Vít'];

const server = await startServer(0);
const stage = await openStage({ serverPort: server.port });
const problems: string[] = [];
await rm(OUTPUT, { recursive: true, force: true });
await mkdir(OUTPUT, { recursive: true });

const isMap = mode === 'map';
// Dvě mapy vykreslované najednou hrají zhruba poloviční rychlostí.
// Osm hráčů má dvakrát víc kol k přehrání než čtyři.
const LIMIT_MS = isMap || input || Number(humans) + Number(bots) > 4 ? 210_000 : 170_000;
const people = Array.from({ length: Number(humans) }, (_, i) => NAMES[i] ?? `Hráč ${i + 1}`);

/** Každé zařízení má vlastní úložiště, jinak by si klíče k místnosti přepsala. */
async function openDevice(name: string, size: keyof typeof SIZES): Promise<Page> {
  const context = await stage.browser.newContext({
    // Dvě mapy najednou grafickou kartu zahltí, proto jsou menší a bez přejezdů.
    viewport: isMap ? { width: 1280, height: 720 } : SIZES[size],
    reducedMotion: isMap ? 'reduce' : 'no-preference',
    locale: 'cs-CZ',
    hasTouch: size === 'phone',
    isMobile: size === 'phone',
    deviceScaleFactor: size === 'phone' ? 2 : 1,
  });
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${name}, konzole: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`${name}, výjimka: ${error.message}`));
  return page;
}

const seen = new Set<string>();
async function shoot(page: Page, name: string, pause = 250): Promise<void> {
  if (seen.has(name)) return;
  seen.add(name);
  await page.waitForTimeout(pause);
  await page.screenshot({ path: join(OUTPUT, `${name}.jpg`), type: 'jpeg', quality: 85 });
  problems.push(...(await audit(page, name)));
}

async function enterRoom(page: Page, name: string): Promise<void> {
  await page.getByLabel('Jméno').fill(name);
  await shoot(page, 'join');
  await page.getByRole('button', { name: 'Nasednout' }).click();
}

let picks = 7;
const pick = (count: number): number => {
  picks = (picks * 31 + 17) % 1009;
  return picks % count;
};

const CHOICES = '.choice:enabled, .road:enabled';
const MAX_TABS = 40;

/** Dojde na `turn`-tou volbu tabulátorem a potvrdí ji Enterem. */
async function pressKeys(page: Page, selector: string, turn: number): Promise<boolean> {
  let passed = -1;
  for (let i = 0; i < MAX_TABS; i++) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate((wanted) => {
      const { activeElement } = document;
      if (!activeElement?.matches(wanted)) return null;
      const { outlineStyle, outlineWidth } = getComputedStyle(activeElement);
      return { isVisible: outlineStyle !== 'none' && Number.parseFloat(outlineWidth) >= 2 };
    }, selector);
    if (!focused) continue;
    if (!focused.isVisible) problems.push('Zaměřené tlačítko nemá viditelný obrys.');
    passed += 1;
    if (passed < turn) continue;
    await page.keyboard.press('Enter');
    tabs.push(i + 1);
    return true;
  }
  return false;
}

const tabs: number[] = [];

/** Zvolí jednu z nabídnutých možností; `false`, když hráč zrovna nevybírá. */
async function play(page: Page, prefix: string): Promise<boolean> {
  const waiting = page.locator('[data-waiting]').first();
  const kind = await waiting.getAttribute('data-waiting', { timeout: 50 }).catch(() => null);
  if (!kind) return false;
  await shoot(page, `${prefix}-${kind}`);
  const throwDice = page.locator('.key-main:enabled').last();
  const choices = page.locator(CHOICES);
  const count = await choices.count();
  if (input === 'klavesnice') {
    const isMain = kind === 'PREP' || kind === 'LOTTERY_SPIN' || count === 0;
    return pressKeys(page, isMain ? '.key-main:enabled' : CHOICES, isMain ? 0 : pick(count));
  }
  const target =
    kind === 'PREP' || kind === 'LOTTERY_SPIN' || count === 0
      ? throwDice
      : choices.nth(pick(count));
  // Mezitím mohl vypršet limit nebo přijít nový stav; příští průchod to zkusí znovu.
  return await target.click({ timeout: 1500 }).then(
    () => true,
    () => false,
  );
}

try {
  const host = await openDevice('hostitel', 'table');
  await host.goto(stage.origin);
  await host.getByRole('button', { name: isMap ? /bez televize/ : /televizi/ }).click();
  await host.waitForURL(/\/(table|play)\/[A-Z0-9]{5}/);
  const code = new URL(host.url()).pathname.split('/')[2] ?? '';
  const withSpeed = (path: string) =>
    new URL(`${path}${path.includes('?') ? '&' : '?'}speed=${speed}`, stage.origin).href;
  await host.goto(withSpeed(isMap ? `/play/${code}?map` : `/table/${code}`));
  await host.waitForFunction(() => window.__sceneReady === true, null, { timeout: 30_000 });
  if (!isMap) await shoot(host, 'tv-lobby-empty', 1500);

  const phones: Page[] = [];
  for (const [i, name] of people.entries()) {
    const page = isMap && i === 0 ? host : await openDevice(name, isMap ? 'table' : 'phone');
    if (page !== host) await page.goto(withSpeed(`/play/${code}${isMap ? '?map' : ''}`));
    await enterRoom(page, name);
    phones.push(page);
  }
  for (const page of phones) {
    const ready = page.getByRole('button', { name: 'Můžeme vyrazit' });
    if (page === host) continue;
    await shoot(page, 'phone-lobby');
    await ready.click();
  }
  for (let i = 0; i < Number(bots); i++) {
    await host.getByRole('button', { name: 'Přidat bota' }).click();
  }
  await shoot(host, 'lobby-full', 1200);
  await host.getByRole('button', { name: 'Začít hru' }).click();

  const over = host.getByRole('button', { name: 'Nová hra' });
  const skip = host.getByRole('button', { name: 'Rovnou výsledek' });
  const start = Date.now();
  let lastMove = start;
  let clicks = 0;
  let round = 0;
  while (Date.now() - start < LIMIT_MS) {
    if (await over.isVisible()) break;
    if (await skip.isVisible()) await skip.click();
    round += 1;
    const played = await Promise.all(phones.map((page, i) => play(page, i === 0 ? 'p1' : 'p')));
    clicks += played.filter(Boolean).length;
    if (played.some(Boolean)) lastMove = Date.now();
    else await host.waitForTimeout(30);
    if (!isMap && round % 40 === 7 && round < 400) {
      await shoot(host, `tv-${round}`, 0);
      for (const [i, page] of phones.entries()) await shoot(page, `phone${i}-${round}`, 0);
    }
    if (clicks === 25 && !isMap) {
      const [first] = phones;
      await first?.getByRole('button', { name: 'Můj život' }).click();
      if (first) await shoot(first, 'phone-life', 200);
      await first?.getByRole('button', { name: 'Cíle', exact: true }).click();
      if (first) await shoot(first, 'phone-dream', 200);
      await first?.getByRole('button', { name: 'Hra', exact: true }).click();
      clicks += 1;
    }
    if (Date.now() - lastMove > STUCK_MS) {
      await shoot(host, 'stuck-host');
      for (const [i, page] of phones.entries()) await shoot(page, `stuck-${i}`);
      throw new Error('Hra nenabízí žádnou volbu.');
    }
  }
  if (!(await over.isVisible())) {
    throw new Error(
      `Partie neskončila včas: ${clicks} kliknutí, ${await host.getByText(/^Kolo/).innerText()}`,
    );
  }
  await shoot(host, 'results', 1200);
  const [first] = phones;
  if (first && first !== host) await shoot(first, 'phone-result', 9200);
  await host.getByRole('button', { name: 'Nová hra' }).click();
  await shoot(host, 'again', 1500);
  const seconds = Math.round((Date.now() - start) / 1000);
  if (tabs.length > 0) {
    const average = tabs.reduce((sum, count) => sum + count, 0) / tabs.length;
    console.info(`Klávesnice: průměrně ${average.toFixed(1)} stisků Tab na volbu`);
  }
  console.info(`Kliknutí ${clicks}, ${seconds} s, snímky: ${[...seen].join(', ')}`);
} catch (error) {
  problems.push(error instanceof Error ? error.message : String(error));
} finally {
  await stage.close();
  await server.close();
}

for (const problem of new Set(problems)) console.error(problem);
process.exit(problems.length > 0 ? 1 : 0);
