import { fileURLToPath } from 'node:url';
import { originsFor } from './lan.ts';
import { startServer } from './server.ts';

const fromRoot = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

const server = await startServer(Number(process.env.PORT ?? 3000), {
  dataDir: fromRoot('data/rooms'),
  webDir: fromRoot('apps/web/dist'),
});
const [first, ...others] = originsFor(server.port);
console.info(`Server běží na http://localhost:${server.port}`);
console.info(`V místní síti: ${first}`);
if (others.length > 0) console.info(`Další adresy počítače: ${others.join(', ')}`);

// SIGHUP přijde ve Windows při zavření okna; uložení je synchronní, takže se stihne.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const) {
  process.once(signal, async () => {
    await server.close();
    process.exit(0);
  });
}
