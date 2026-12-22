import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { NetworkInterfaceInfo } from 'node:os';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { browserPort, isTrustedRequest, lanAddresses, originsFor } from '../src/lan.ts';
import { startWorld } from './helpers.ts';

const root = mkdtempSync(join(tmpdir(), 'paths-web-'));
const webDir = join(root, 'dist');

beforeAll(() => {
  mkdirSync(join(webDir, 'assets'), { recursive: true });
  writeFileSync(join(root, 'secret.txt'), 'tajemství');
  writeFileSync(join(webDir, 'index.html'), '<!doctype html><title>Hra</title>');
  writeFileSync(join(webDir, 'assets', 'index-abc.js'), `console.log("${'a'.repeat(5000)}")`);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** `fetch` by adresu s `..` sám uklidil, proto holý dotaz. */
function get(port: number, path: string, headers: Record<string, string> = {}, method = 'GET') {
  return new Promise<{ status: number; body: string; type: string }>((resolve, reject) => {
    request({ port, path, headers, method, host: 'localhost' }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () =>
        resolve({
          status: response.statusCode ?? 0,
          body: Buffer.concat(chunks).toString(),
          type: response.headers['content-type'] ?? '',
        }),
      );
    })
      .on('error', reject)
      .end();
  });
}

describe('podávání webu', () => {
  test('všechny adresy hry vrátí stránku, neznámé 404', async () => {
    const { server } = await startWorld({ webDir });
    for (const path of ['/', '/local', '/table/AB2CD', '/play/AB2CD', '/play/AB2CD?x=1']) {
      const page = await get(server.port, path);
      expect([page.status, page.type], path).toEqual([200, 'text/html; charset=utf-8']);
      expect(page.body).toContain('<title>Hra</title>');
    }
    for (const path of ['/nic', '/table/', '/assets/nic.js', '/assets/', '/table/AB2CD/x']) {
      expect((await get(server.port, path)).status, path).toBe(404);
    }
    expect((await get(server.port, '/', {}, 'POST')).status).toBe(405);
  });

  test('mimo složku s webem se nikdo nedostane', async () => {
    const { server } = await startWorld({ webDir });
    for (const path of [
      '/../secret.txt',
      '/assets/../../secret.txt',
      '/%2e%2e/secret.txt',
      '/..%2fsecret.txt',
      '/..%5csecret.txt',
      '/..\\secret.txt',
      '//secret.txt',
      '/play/..%2f..%2fsecret.txt',
      '/index.html::$DATA',
      '/%',
      '/%00',
    ]) {
      const { status, body } = await get(server.port, path);
      expect(status, path).toBe(404);
      expect(body).toBe('404');
    }
  });

  test('soubory s otiskem se ukládají natrvalo a posílají stlačené', async () => {
    const { server } = await startWorld({ webDir });
    const url = `http://localhost:${server.port}`;
    for (const encoding of ['br', 'gzip']) {
      const asset = await fetch(`${url}/assets/index-abc.js`, {
        headers: { 'accept-encoding': encoding },
      });
      expect(asset.headers.get('content-encoding')).toBe(encoding);
      expect(asset.headers.get('cache-control')).toContain('immutable');
      expect(asset.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
      expect(Number(asset.headers.get('content-length'))).toBeLessThan(500);
      expect(await asset.text()).toContain('aaaa');
    }
    const page = await fetch(url);
    expect(page.headers.get('cache-control')).toBe('no-cache');
    expect(page.headers.get('x-content-type-options')).toBe('nosniff');
  });
});

describe('místní síť', () => {
  const info = (address: string, internal = false): NetworkInterfaceInfo => ({
    address,
    internal,
    family: 'IPv4',
    netmask: '255.255.255.0',
    mac: '00:00:00:00:00:00',
    cidr: `${address}/24`,
  });

  test('domácí síť je první, virtuální adaptéry poslední, localhost chybí', () => {
    const addresses = lanAddresses({
      'Loopback Pseudo-Interface 1': [info('127.0.0.1', true)],
      'vEthernet (WSL)': [info('192.168.96.1')],
      Tailscale: [info('100.101.102.103')],
      'Ethernet 2': [info('169.254.10.20')],
      Ethernet: [info('10.0.0.5')],
      'Wi-Fi': [info('192.168.1.20')],
    });
    expect(addresses).toEqual(['192.168.1.20', '10.0.0.5', '192.168.96.1', '100.101.102.103']);
    expect(originsFor(3000, addresses)[0]).toBe('http://192.168.1.20:3000');
    expect(originsFor(3000, [])).toEqual(['http://localhost:3000']);
  });

  test('port se bere z adresy, kterou má prohlížeč, tedy při vývoji z Vite', () => {
    expect(browserPort('localhost:5173')).toBe(5173);
    expect(browserPort('192.168.1.20:3000')).toBe(3000);
    expect(browserPort('omen')).toBe(80);
  });

  test('cizí web se nepřipojí, ani když svou doménu nasměruje sem', () => {
    const trusted = (host: string, origin?: string) =>
      isTrustedRequest({ host, ...(origin ? { origin } : {}) });
    expect(trusted('192.168.1.20:3000', 'http://192.168.1.20:3000')).toBe(true);
    expect(trusted('localhost:5173', 'http://localhost:5173')).toBe(true);
    expect(trusted('[::1]:3000', 'http://[::1]:3000')).toBe(true);
    expect(trusted('omen.local:3000', 'http://omen.local:3000')).toBe(true);
    expect(trusted('localhost:3000')).toBe(true);
    expect(trusted('192.168.1.20:3000', 'https://evil.example')).toBe(false);
    expect(trusted('localhost:3000', 'null')).toBe(false);
    expect(trusted('evil.example:3000', 'http://evil.example:3000')).toBe(false);
    expect(trusted('evil.example:3000')).toBe(false);
  });

  test('server cizí stránku opravdu odmítne', async () => {
    const { server } = await startWorld();
    const path = '/socket.io/?EIO=4&transport=polling';
    expect((await get(server.port, path)).status).toBe(200);
    expect((await get(server.port, path, { origin: 'https://evil.example' })).status).toBe(403);
  });
});
