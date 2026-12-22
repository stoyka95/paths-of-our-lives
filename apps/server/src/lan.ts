import type { IncomingHttpHeaders } from 'node:http';
import { isIP } from 'node:net';
import { type NetworkInterfaceInfo, networkInterfaces } from 'node:os';

/** Adaptéry virtuálních počítačů a VPN mají také místní adresu, ale mobil se na ni nedostane. */
const VIRTUAL =
  /vethernet|virtual|vmware|vbox|hyper-v|wsl|docker|tailscale|zerotier|hamachi|vpn|wireguard|bluetooth|^(veth|br-|virbr|tun|tap|utun|wg)/i;

const rank = (name: string, address: string): number => {
  if (VIRTUAL.test(name)) return 4;
  if (address.startsWith('192.168.')) return 0;
  if (address.startsWith('10.')) return 1;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) return 2;
  return 3;
};

/** Adresy, na kterých je počítač vidět z místní sítě, nejpravděpodobnější první. */
export function lanAddresses(
  interfaces: NodeJS.Dict<NetworkInterfaceInfo[]> = networkInterfaces(),
): string[] {
  return Object.entries(interfaces)
    .flatMap(([name, infos = []]) =>
      infos
        // 169.254.* si počítač přidělí sám, když žádnou síť nenajde.
        .filter((info) => info.family === 'IPv4' && !info.internal)
        .filter((info) => !info.address.startsWith('169.254.'))
        .map((info) => ({ address: info.address, rank: rank(name, info.address) })),
    )
    .sort((a, b) => a.rank - b.rank)
    .map(({ address }) => address);
}

export function originsFor(port: number, addresses = lanAddresses()): string[] {
  const hosts = addresses.length > 0 ? addresses : ['localhost'];
  return hosts.map((host) => `http://${host}:${port}`);
}

const parseHost = (host = ''): URL | null =>
  URL.canParse(`http://${host}`) ? new URL(`http://${host}`) : null;

const isLocalName = (host: string): boolean =>
  isIP(host.replace(/^\[|\]$/g, '')) !== 0 ||
  !host.includes('.') ||
  /\.(local|lan|home|internal)$/.test(host);

/**
 * Cizí web otevřený v prohlížeči hráče se k serveru připojit nesmí. Nestačí porovnat adresy:
 * útočník může vlastní doménu nasměrovat na místní IP, proto musí jít i o místní jméno.
 */
export function isTrustedRequest({ host, origin }: IncomingHttpHeaders): boolean {
  const target = parseHost(host);
  if (!target || !isLocalName(target.hostname)) return false;
  // Bez hlavičky Origin chodí jen dotazy z téže stránky a programy mimo prohlížeč.
  return origin === undefined || (URL.canParse(origin) && new URL(origin).host === target.host);
}

/** Port, na kterém má stránku otevřenou prohlížeč. Při vývoji je to Vite, ne tento server. */
export const browserPort = (host: string | undefined): number =>
  Number(parseHost(host)?.port) || 80;
