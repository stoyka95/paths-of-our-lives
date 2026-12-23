import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { openStage } from './browser.ts';

/** Vyfotí auta a postavy pro rozhraní do `apps/web/public/portraits`. */
const OUTPUT = join(import.meta.dirname, '../../../apps/web/public/portraits');
const PREFIX = 'data:image/webp;base64,';
const TIMEOUT_MS = 120_000;

const stage = await openStage();
const problems: string[] = [];
try {
  const page = await stage.browser.newPage();
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(new URL('/dev/portraits', stage.origin).href);
  await page.waitForFunction(() => window.__portraits !== undefined, null, { timeout: TIMEOUT_MS });
  const portraits = await page.evaluate(() => window.__portraits ?? []);
  let bytes = 0;
  for (const { name, image } of portraits) {
    if (!image.startsWith(PREFIX)) throw new Error(`${name} není WebP.`);
    const file = Buffer.from(image.slice(PREFIX.length), 'base64');
    const path = join(OUTPUT, `${name}.webp`);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, file);
    bytes += file.length;
  }
  console.info(`Portrétů: ${portraits.length}, dohromady ${Math.round(bytes / 1024)} KB.`);
} catch (error) {
  problems.push(error instanceof Error ? error.message : String(error));
} finally {
  await stage.close();
}
for (const problem of problems) console.error(problem);
process.exit(problems.length > 0 ? 1 : 0);
