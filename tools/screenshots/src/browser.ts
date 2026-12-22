import { join } from 'node:path';
import { type Browser, chromium } from '@playwright/test';
import { createServer } from 'vite';

const WEB_ROOT = join(import.meta.dirname, '../../../apps/web');

export interface Stage {
  browser: Browser;
  origin: string;
  close: () => Promise<void>;
}

interface StageOptions {
  /** Další přepínače prohlížeče. */
  extra?: readonly string[];
  /** Port běžícího herního serveru; bez něj se hraje jen na jednom zařízení. */
  serverPort?: number;
}

/** Spustí web a prohlížeč pro snímky i měření. */
export async function openStage({ extra = [], serverPort }: StageOptions = {}): Promise<Stage> {
  const vite = await createServer({
    root: WEB_ROOT,
    logLevel: 'error',
    server: {
      port: 5199,
      strictPort: false,
      ...(serverPort
        ? { proxy: { '/socket.io': { target: `http://localhost:${serverPort}`, ws: true } } }
        : {}),
    },
  });
  await vite.listen();
  const origin = vite.resolvedUrls?.local[0];
  if (!origin) throw new Error('Vite nevrátil adresu.');

  // V CI grafická karta není, tam kreslí softwarové WebGL. Na počítači je karta mnohem rychlejší.
  // Edge je součástí Windows a na rozdíl od přibaleného prohlížeče ji umí i bez okna.
  const hasGraphicsCard = process.platform === 'win32' && !process.env.CI;
  const browser = await chromium.launch(
    hasGraphicsCard
      ? { channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', ...extra] }
      : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...extra] },
  );
  return {
    browser,
    origin,
    close: async () => {
      await browser.close();
      await vite.close();
    },
  };
}
