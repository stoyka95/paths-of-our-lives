import type { Region } from '../scene/world/terrain.ts';
import type { Turn } from './conductor.ts';
import type { InstrumentName, Wave } from './instruments.ts';
import type { MixedBar } from './mixer.ts';
import { keep } from './players.ts';

export interface BarRequest extends Turn {
  kind: 'bar';
  id: number;
}

export type StudioRequest = { kind: 'cues' } | { kind: 'region'; region: Region } | BarRequest;

export type StudioReport =
  | { kind: 'sample'; name: InstrumentName; root: number; wave: Wave }
  | { kind: 'ready'; region: Region }
  | { kind: 'bar'; id: number; mixed: MixedBar };

/**
 * Nahrávací studio ve vedlejším vlákně. Kde vedlejší vlákna nejsou, hudba mlčí a zvuky událostí
 * se spočítají až při zahrání; hra běží dál.
 */
export class Studio {
  private worker: Worker | null = null;
  private readonly asked = new Set<Region>();
  private readonly ready = new Set<Region>();
  private readonly waiting = new Map<number, (mixed: MixedBar) => void>();
  private lastId = 0;

  constructor() {
    if (typeof Worker === 'undefined') return;
    try {
      this.worker = new Worker(new URL('./studio.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      return;
    }
    this.worker.onmessage = ({ data }: MessageEvent<StudioReport>) => this.receive(data);
    this.worker.onerror = () => {
      this.worker = null;
      this.ready.clear();
    };
    this.send({ kind: 'cues' });
  }

  /** Jsou nástroje čtvrti spočítané? Když ne, řekne si o ně. */
  has(region: Region): boolean {
    if (this.ready.has(region)) return true;
    if (!this.asked.has(region)) {
      this.asked.add(region);
      this.send({ kind: 'region', region });
    }
    return false;
  }

  mix(turn: Turn, done: (mixed: MixedBar) => void): void {
    if (!this.worker) return;
    this.lastId += 1;
    this.waiting.set(this.lastId, done);
    this.send({ kind: 'bar', id: this.lastId, ...turn });
  }

  private send(request: StudioRequest): void {
    this.worker?.postMessage(request);
  }

  private receive(report: StudioReport): void {
    if (report.kind === 'sample') keep(report.name, report.root, report.wave);
    else if (report.kind === 'ready') this.ready.add(report.region);
    else {
      this.waiting.get(report.id)?.(report.mixed);
      this.waiting.delete(report.id);
    }
  }
}
