import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { startServer } from '@paths/server';
import type { Page } from '@playwright/test';
import { audit } from './audit.ts';
import { openStage } from './browser.ts';
import { SIZES } from './scenarios.ts';

/**
 * Vyfotí stavy místnosti, do kterých se běžná partie nedostane: vyhození, výpadek, pauza.
 * Použití: pnpm rooms [cs|en|uk]
 */
const language = process.argv[2] ?? 'en';
const say = (cs: string, en: string, uk: string) =>
  language === 'cs' ? cs : language === 'uk' ? uk : en;
const OUTPUT = join(import.meta.dirname, `../shots/rooms-${say('cs', 'en', 'uk')}`);

const server = await startServer(0);
const stage = await openStage({ serverPort: server.port });
const problems: string[] = [];
await rm(OUTPUT, { recursive: true, force: true });
await mkdir(OUTPUT, { recursive: true });
let isServerDown = false;

async function openDevice(name: string, size: keyof typeof SIZES): Promise<Page> {
  const context = await stage.browser.newContext({
    viewport: SIZES[size],
    locale: say('cs-CZ', 'en-GB', 'uk-UA'),
    hasTouch: size === 'phone',
    isMobile: size === 'phone',
    deviceScaleFactor: size === 'phone' ? 2 : 1,
  });
  const page = await context.newPage();
  page.on('console', (message) => {
    // Vypnutý server prohlížeč hlásí jako chybu sám, a tady je vypnutý schválně.
    if (message.type() === 'error' && !isServerDown) problems.push(`${name}: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`${name}, výjimka: ${error.message}`));
  return page;
}

const shoot = async (page: Page, name: string, pause = 300) => {
  await page.waitForTimeout(pause);
  await page.screenshot({ path: join(OUTPUT, `${name}.jpg`), type: 'jpeg', quality: 85 });
  problems.push(...(await audit(page, name)));
};
const press = (page: Page, cs: string, en: string, uk: string) =>
  page.getByRole('button', { name: say(cs, en, uk), exact: true }).click({ timeout: 8000 });

try {
  const [tv, ema, jan, eva] = await Promise.all([
    openDevice('televize', 'table'),
    openDevice('Ema', 'phone'),
    openDevice('Jan', 'phone'),
    openDevice('Eva', 'phone'),
  ]);
  await tv.goto(stage.origin);
  await press(
    tv,
    'Hrát na televizi s mobily',
    'Play on a TV with phones',
    'Грати на телевізорі з телефонами',
  );
  await tv.waitForURL(/\/table\/[A-Z0-9]{5}/, { timeout: 8000 }).catch(async (error: unknown) => {
    await shoot(tv, 'stuck');
    throw error;
  });
  const code = new URL(tv.url()).pathname.split('/')[2] ?? '';
  const url = new URL(`/play/${code}`, stage.origin).href;
  await tv.waitForFunction(() => window.__sceneReady === true, null, { timeout: 30_000 });

  await jan.goto(new URL('/play/ZZZZZ', stage.origin).href);
  await shoot(jan, 'wrong-code', 900);
  for (const [page, name] of [
    [ema, 'Ema'],
    [jan, 'Jan'],
  ] as const) {
    await page.goto(url);
    await page.getByRole('textbox').fill(name);
    if (page === jan) await shoot(page, 'join');
    await press(page, 'Nasednout', 'Get in', 'Сісти в авто');
  }
  await shoot(ema, 'lobby-phone');
  await shoot(tv, 'lobby-tv', 1200);
  await tv.getByRole('button', { name: /Jan/ }).click();
  await shoot(jan, 'kicked');

  await press(ema, 'Můžeme vyrazit', 'Ready to go', 'Можна рушати');
  await press(tv, 'Přidat bota', 'Add a bot', 'Додати бота');
  await press(tv, 'Začít hru', 'Start the game', 'Почати гру');
  await shoot(ema, 'game-phone', 1500);
  await eva.goto(url);
  await shoot(eva, 'late', 900);
  await shoot(tv, 'game-tv');

  await tv.getByRole('button', { name: say('Nabídka', 'Menu', 'Меню') }).click();
  await shoot(tv, 'menu');
  await press(tv, 'Pozastavit hru', 'Pause the game', 'Поставити на паузу');
  await shoot(tv, 'paused-tv');
  await shoot(ema, 'paused-phone');

  isServerDown = true;
  await server.close();
  await shoot(ema, 'lost-phone', 800);
  await shoot(tv, 'lost-tv');
  await eva.goto(url);
  await shoot(eva, 'no-server', 1200);
} catch (error) {
  problems.push(error instanceof Error ? error.message : String(error));
} finally {
  await stage.close();
  if (!isServerDown) await server.close();
}

for (const problem of new Set(problems)) console.error(problem);
process.exit(problems.length > 0 ? 1 : 0);
