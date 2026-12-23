import type { Region } from '../scene/world/terrain.ts';
import { waveOf } from './instruments.ts';
import { mixBar, musicWave } from './mixer.ts';
import type { BarRequest, StudioReport, StudioRequest } from './studio.ts';
import { cueSamples, musicSamples, type SampleId } from './warmup.ts';

/**
 * Počítá nástroje a míchá takty mimo hlavní vlákno, aby kvůli hudbě nespadl ani jeden snímek
 * 3D scény. Mezi úkoly se vždy dostane na řadu nová zpráva: takt spěchá, zvuky do zásoby ne.
 */
const bars: BarRequest[] = [];
const regions: { region: Region; rest: SampleId[] }[] = [];
let cues: SampleId[] = [];
let isBusy = false;

const report = (message: StudioReport, transfer: Transferable[] = []) =>
  self.postMessage(message, { transfer });

function work(): boolean {
  const request = bars.shift();
  if (request) {
    const mixed = mixBar(request.region, request.bar, request.isEntry);
    report(
      { kind: 'bar', id: request.id, mixed },
      mixed.channels.map(({ buffer }) => buffer),
    );
    return true;
  }
  const [next] = regions;
  if (next) {
    const id = next.rest.pop();
    if (id) musicWave(...id);
    else {
      regions.shift();
      report({ kind: 'ready', region: next.region });
    }
    return true;
  }
  const cue = cues.pop();
  if (!cue) return false;
  const [name, root] = cue;
  const wave = waveOf(name, root);
  report(
    { kind: 'sample', name, root, wave },
    wave.channels.map(({ buffer }) => buffer),
  );
  return true;
}

function run(): void {
  isBusy = work();
  if (isBusy) setTimeout(run);
}

self.onmessage = ({ data }: MessageEvent<StudioRequest>) => {
  if (data.kind === 'bar') bars.push(data);
  else if (data.kind === 'region') {
    regions.push({ region: data.region, rest: musicSamples(data.region) });
  } else cues = cueSamples();
  if (!isBusy) run();
};
