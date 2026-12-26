import { parentPort, workerData } from 'node:worker_threads';
import { Recording } from '../../src/js/common/recording.js';
import { headless, loadImages, replay } from './engine.mjs';

loadImages(workerData);
headless();
parentPort.once('message', game => {
	try {
		parentPort.postMessage({ report: replay({ ...game, commands: Recording.read(game.rec) }) });
	} catch (e) {
		parentPort.postMessage({ error: String(e?.stack || e) });
	}
});
