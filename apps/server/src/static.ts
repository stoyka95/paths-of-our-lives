import { readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.glb', '.wasm', '.txt']);

type Encoding = 'br' | 'gzip';
const brotli = promisify(brotliCompress);
const pack: Record<Encoding, (body: Buffer) => Promise<Buffer>> = {
  // Nejvyšší stupeň by první načtení zdržel o sekundy, zisk je pár procent.
  br: (body) => brotli(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }),
  gzip: promisify(gzip),
};

/** Stránky, které si rozebere až web (ARCHITECTURE.md kap. 6). */
const PAGE = /^\/(local|(table|play)\/[A-Za-z0-9]{1,16})?\/?$/;

/**
 * Podává sestavený web. Seznam souborů se načte předem a hledá se jen v něm, takže žádná adresa
 * nemůže ukázat mimo složku.
 */
export function serveStatic(dir: string) {
  const files = new Map<string, string>();
  try {
    for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const file = join(entry.parentPath, entry.name);
      files.set(file.slice(join(dir, '/').length - 1).replaceAll('\\', '/'), file);
    }
  } catch {
    console.warn('Sestavený web chybí, server podává jen spojení pro hru.');
  }
  const packed = new Map<string, Promise<Buffer>>();

  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const [raw = '/'] = (request.url ?? '/').split('?');
    const path = PAGE.test(raw) ? '/index.html' : raw;
    const file = files.get(path);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { allow: 'GET, HEAD' }).end();
      return;
    }
    if (!file) {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('404');
      return;
    }

    const extension = extname(file);
    const encoding = COMPRESSIBLE.has(extension) ? preferred(request) : null;
    const key = `${encoding}:${path}`;
    let body = packed.get(key);
    if (!body) {
      const source = readFile(file);
      body = encoding ? source.then(pack[encoding]) : source;
      packed.set(key, body);
      // Neúspěch si nepamatuj, soubor mohl zrovna přepisovat nový build.
      body.catch(() => packed.delete(key));
    }
    const data = await body;
    response.writeHead(200, {
      'content-type': TYPES[extension] ?? 'application/octet-stream',
      'content-length': data.length,
      // Soubory v assets/ mají v názvu otisk obsahu, změna jim změní adresu.
      'cache-control': path.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
      vary: 'accept-encoding',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "frame-ancestors 'none'",
      'referrer-policy': 'no-referrer',
      ...(encoding ? { 'content-encoding': encoding } : {}),
    });
    response.end(request.method === 'HEAD' ? undefined : data);
  };
}

function preferred(request: IncomingMessage): Encoding | null {
  const accepted = String(request.headers['accept-encoding'] ?? '');
  if (/\bbr\b/.test(accepted)) return 'br';
  return /\bgzip\b/.test(accepted) ? 'gzip' : null;
}
