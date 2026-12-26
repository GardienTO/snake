import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { readImages } from './images.mjs';

// Rejoue les parties dans des fils séparés, neufs à chaque fois. Un fil d'avance attend, déjà chargé.

const TIMEOUT = 480000;
const MAX = Math.max(1, Math.min(4, availableParallelism() - 1));
const queue = [];
const busy = new Set();   // un joueur n'occupe qu'un arbitre à la fois
let active = 0, images = null, spare = null;

function spawnReferee() {
	const w = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: images ??= readImages(), resourceLimits: { maxOldGenerationSizeMb: 512 } });
	const gone = () => { if (spare === w) spare = null; };
	w.on('error', gone);
	w.on('exit', gone);
	w.unref();
	return w;
}
export function prepareReferee() {
	spare ??= spawnReferee();
}
export function closeReferee() {
	spare?.terminate();
	spare = null;
}

export function judge(game, player = null) {
	return new Promise((ok, ko) => {
		queue.push({ game, player, ok, ko });
		nextGame();
	});
}

function nextGame() {
	if (active >= MAX) return;
	const i = queue.findIndex(x => x.player === null || !busy.has(x.player));
	if (i < 0) return;
	const [{ game, player, ok, ko }] = queue.splice(i, 1);
	active++;
	if (player !== null) busy.add(player);
	const w = spare ?? spawnReferee();
	spare = null;
	w.ref();
	let done = false;
	const end = (f, v) => {
		if (done) return;
		done = true;
		clearTimeout(delay);
		active--;
		busy.delete(player);
		w.terminate();
		f(v);
		nextGame();
	};
	const delay = setTimeout(() => end(ko, new Error('arbitrage trop long')), TIMEOUT);
	w.on('message', m => {
		m.error ? end(ko, new Error(m.error)) : end(ok, m.report);
		prepareReferee();
	});
	w.on('error', e => end(ko, e));
	w.on('exit', () => end(ko, new Error('arbitre arrêté')));
	w.postMessage(game);
	nextGame();
}
