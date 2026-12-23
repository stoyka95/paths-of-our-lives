import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { openStage } from './browser.ts';

/**
 * Vykreslí hudbu a zvuky do WAV, aby šly poslechnout a změřit bez hraní.
 * Bez slova ukázku všech čtvrtí a všechny zvuky; `cele` přidá celé skladby po čtvrtích,
 * noty a nejhlasitější možný souběh.
 */
const OUTPUT = join(import.meta.dirname, '../shots');
const REGIONS = [
  'campus',
  'center',
  'finance',
  'suburb',
  'techpark',
  'outskirts',
  'country',
  'coast',
  'island',
];
/** Víc by najednou prohlížeč nepředal. */
const CHUNK = 8_000_000;
const LIMIT_MS = 1;
const problems: string[] = [];

/** Co vrací `apps/web/src/sound/preview.ts`. */
interface Take {
  wav: string;
  marks: { name: string; at: number }[];
  costs: number[];
  mixes?: number[];
  speed: number;
  samples: { names: string[]; bytes: number };
}

declare global {
  interface Window {
    __preview?: {
      tour: () => Promise<Take>;
      catalogue: () => Promise<Take>;
      crush: () => Promise<Take>;
      whole: (region: string) => Promise<Take>;
      sheet: (region: string) => unknown;
      unprepared: () => string[];
    };
    __take?: Take;
  }
}

function spread(times: readonly number[]): { middle: number; worst: number } {
  const sorted = times.toSorted((a, b) => a - b);
  return { middle: sorted[Math.floor(sorted.length / 2)] ?? 0, worst: sorted.at(-1) ?? 0 };
}

async function save(page: Page, name: string, kind: string, region = ''): Promise<void> {
  const { size, ...info } = await page.evaluate(
    async ([what, where]) => {
      const preview = window.__preview;
      if (!preview) throw new Error('Náhled zvuku se nenačetl.');
      const take =
        what === 'whole'
          ? await preview.whole(where)
          : await preview[what === 'tour' ? 'tour' : what === 'crush' ? 'crush' : 'catalogue']();
      window.__take = take;
      const { wav, ...rest } = take;
      return { ...rest, size: wav.length };
    },
    [kind, region] as const,
  );
  const parts: string[] = [];
  for (let at = 0; at < size; at += CHUNK) {
    parts.push(
      await page.evaluate(([from, to]) => window.__take?.wav.slice(from, to) ?? '', [
        at,
        at + CHUNK,
      ] as const),
    );
  }
  await writeFile(join(OUTPUT, `${name}.wav`), Buffer.from(parts.join(''), 'base64'));
  await writeFile(join(OUTPUT, `${name}.json`), JSON.stringify(info));
  const { middle, worst } = spread(info.costs);
  const mixed = info.mixes && spread(info.mixes);
  console.info(
    [
      `${name}.wav: hlavní vlákno ${middle.toFixed(2)} ms, nejhůř ${worst.toFixed(2)} ms`,
      ...(mixed
        ? [`míchání taktu ${mixed.middle.toFixed(0)} ms, nejhůř ${mixed.worst.toFixed(0)}`]
        : []),
      `zvuková karta ${info.speed.toFixed(0)}× rychlejší než zvuk`,
      `vzorky zvuků ${info.samples.names.length} (${(info.samples.bytes / 1024 / 1024).toFixed(0)} MB)`,
    ].join(', '),
  );
  if (kind !== 'catalogue' && middle > LIMIT_MS) problems.push(`${name}: takt zdrží snímek.`);
}

const isWhole = process.argv.includes('cele');
const stage = await openStage();
try {
  await mkdir(OUTPUT, { recursive: true });
  const page = await stage.browser.newPage();
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(stage.origin);
  await page.addScriptTag({
    type: 'module',
    content: "import * as preview from '/src/sound/preview.ts'; window.__preview = preview;",
  });
  await page.waitForFunction(() => window.__preview !== undefined);
  // Podruhé už jsou nástroje v paměti, časy pak odpovídají hře.
  await page.evaluate(async () => {
    await window.__preview?.tour();
    await window.__preview?.catalogue();
  });
  await save(page, 'hudba', 'tour');
  await save(page, 'zvuky', 'catalogue');
  if (isWhole) {
    await save(page, 'soubeh', 'crush');
    for (const region of REGIONS) await save(page, `hudba-${region}`, 'whole', region);
    const sheets = await page.evaluate(
      (regions) => regions.map((region) => [region, window.__preview?.sheet(region)] as const),
      REGIONS,
    );
    await writeFile(join(OUTPUT, 'noty.json'), JSON.stringify(Object.fromEntries(sheets)));
    const late = await page.evaluate(() => window.__preview?.unprepared() ?? []);
    if (late.length > 0) problems.push(`Nepřipravené vzorky: ${late.join(', ')}`);
  }
} catch (error) {
  problems.push(error instanceof Error ? error.message : String(error));
} finally {
  await stage.close();
}
for (const problem of problems) console.error(problem);
process.exit(problems.length > 0 ? 1 : 0);
