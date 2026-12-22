import { parentPort } from 'node:worker_threads';
import { type GameSpec, playGame } from './game.ts';

const port = parentPort;
if (!port) throw new Error('Spouští se jen jako worker.');
port.on('message', (specs: GameSpec[]) => port.postMessage(specs.map(playGame)));
