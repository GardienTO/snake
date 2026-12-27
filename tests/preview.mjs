// Ouvre un écran du jeu hors navigateur, et clique aux points donnés
import { BitmapData, Lib, mouse, nextFrame } from '../src/js/flash/index.js';

const SIZES = { arene: [800, 420], collection: [800, 420], score: [880, 420], fruit: [880, 424], quest: [834, 386] };

export async function preview(screen, data, { images = 40, clicks = [], replies = {} } = {}) {
	const [w, h] = SIZES[screen];
	const scene = Lib.current.stage;
	scene.stageWidth = w;
	scene.stageHeight = h;
	const calls = [];
	globalThis.fetch = async (url, o) => {
		const body = JSON.parse(o.body);
		calls.push([url, body]);
		const r = replies[url.split('/').pop()];
		return { ok: true, json: async () => typeof r === 'function' ? r(body) : r };
	};
	const { Main } = await import(`../src/js/${screen}/Main.js`);
	Main.main(data);
	const advance = async n => {
		for (let i = 0; i < n; i++) {
			nextFrame();
			await new Promise(r => setImmediate(r));
		}
	};
	await advance(images);
	for (const [x, y, n = 40] of clicks) {
		scene.mouseX = x;
		scene.mouseY = y;
		mouse('mouseMove');
		await advance(3);
		for (const type of ['mouseDown', 'mouseUp', 'click']) mouse(type);
		await advance(n);
	}
	const b = new BitmapData(w >> 1, h >> 1, false, 0xFFFFFF);
	b.draw(Lib.current, { a: 0.5, b: 0, c: 0, d: 0.5, tx: 0, ty: 0 });
	return { calls, Main, image: Buffer.from(b.px) };
}
