import { startServer } from './server.ts';

const server = await startServer(Number(process.env.PORT ?? 3000));
console.info(`Server běží na http://localhost:${server.port}`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await server.close();
    process.exit(0);
  });
}
