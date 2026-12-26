import { parentPort, workerData } from 'node:worker_threads';
import { Recording } from '../src/js/common/recording.js';
import { done, headless, launch, loadImages, report } from '../server/game/engine.mjs';

// Joue une partie comme un humain (vise les fruits, évite les murs et sa queue) et renvoie l'enregistrement

loadImages();
headless();
const { seed, hand, version, max = 4000 } = workerData;
const g = launch({ seed, hand, version });
g.control = function () {
	const s = g.snake;
	const side = a => {
		let free = 0;
		for (let d = 6; d <= 60; d += 6) {
			const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
			if (x < 8 || y < 8 || x > g.stage.width - 8 || y > g.stage.height - 8) break;
			if (s.queue?.some((q, i) => i > 10 && Math.hypot(q.x - x, q.y - y) < 12)) break;
			if (g.obstacles.some(o => Math.hypot(o.x - x, o.y - y) < o.ray + 8)) break;
			free = d;
		}
		return free;
	};
	let best = 0, note = -1e9;
	const f = s.getNearestFruit();
	for (const t of [0, -1, 1]) {
		const a = s.angle + t * 0.5;
		let n = side(a) * 4;
		if (f) {
			let da = Math.atan2(f.y - s.y, f.x - s.x) - (s.angle + t * 0.3);
			da = Math.atan2(Math.sin(da), Math.cos(da));
			n -= Math.abs(da) * 20;
		}
		if (n > note) { note = n; best = t; }
	}
	if (g.rgtimer > max) best = 0;
	if (best) s.turn(best);
	g.recInput(best === 0 ? 0 : best < 0 ? 1 : 2);
	if (g.rgtimer % 97 < 12) {
		s.thrusting = true;
		g.recInput(3);
	}
	for (const c of g.cards) if (c.mcKey && c.active && c.cooldown === 0 && g.rgtimer % 150 === 60 + c.id) {
		c.action();
		g.recInput(4 + c.id);
	}
};
let error = null;
try {
	for (let i = 0; i < 60000 && !done(g); i++) g.update();
} catch (e) {
	error = e.stack;
}
parentPort.postMessage({ error, report: report(g), rec: Recording.write(g.record.slice(0, g.recordIndex)) });
process.exit(0);
