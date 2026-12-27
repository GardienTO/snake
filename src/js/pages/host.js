import { BitmapData, Lib, SharedObject, between, host, mouse, nextFrame, registerImage, reset, track } from '../flash/index.js';
import { samePixels } from '../flash/pixels.js';
import { readPng } from '../common/png.js';
import { Codec } from '../common/Codec.js';
import { Screen } from '../pix/index.js';
import { go } from './nav.js';
import { createPhotos } from './photos.js';
import { bindPad } from './pad.js';
import { down, move, up } from './touch.js';

// Fait vivre un écran du jeu dans un canvas : 40 pas par seconde, images intermédiaires au rythme de l'écran, souris, clavier

const STEP = 25, MARGIN = 4;
const SHORTEST = 5.5;
const GAME_KEYS = new Set([32, 37, 38, 39, 40]);
const urls = import.meta.glob('../../gfx/*.png', { query: '?url', import: 'default', eager: true });

const loaded = new Set();
export async function loadImages(names) {
	await Promise.all(names.filter(n => !loaded.has(n)).map(async name => {
		const r = await fetch(urls[`../../gfx/${name}.png`]);
		if (!r.ok) throw new Error('image absente : ' + name);
		const im = readPng(new Uint8Array(await r.arrayBuffer()));
		registerImage(name, im.width, im.height, im.data);
		loaded.add(name);
	}));
}

function bindHost(canvas) {
	host.open = (url, target) => {
		if (target === '_self') go(url);
		else window.open(url, target, 'noopener');
	};
	host.cursor = visible => canvas.style.cursor = visible ? '' : 'none';
	host.copy = t => navigator.clipboard?.writeText(t).catch(() => { });
	host.call = (name, args) => window.dispatchEvent(new CustomEvent('snake:' + name, { detail: args }));
	host.read = name => localStorage.getItem('so:' + name);
	host.write = (name, text) => {
		try {
			localStorage.setItem('so:' + name, text);
		} catch { }
	};
	const images = new Map(), ready = new Map();
	const read = async url => {
		const im = new Image();
		im.src = url;
		await im.decode();
		const c = document.createElement('canvas');
		c.width = im.naturalWidth;
		c.height = im.naturalHeight;
		const g = c.getContext('2d');
		g.drawImage(im, 0, 0);
		return Object.assign(g.getImageData(0, 0, c.width, c.height), { source: im });
	};
	host.loadImage = url => {
		if (!images.has(url)) images.set(url, read(url).then(im => (ready.set(url, im), im)));
		return images.get(url);
	};
	host.readyImage = url => ready.get(url);
}

function bindInputs(canvas, signal) {
	const scene = Lib.current.stage;
	const send = (type, extra) => protect(() => scene.dispatchEvent({ type, ...extra }));
	const pointer = type => protect(() => mouse(type));
	const position = e => {
		const r = canvas.getBoundingClientRect();
		return [(e.clientX - r.left) * scene.stageWidth / r.width, (e.clientY - r.top) * scene.stageHeight / r.height];
	};
	const place = e => [scene.mouseX, scene.mouseY] = position(e);
	window.addEventListener('pointermove', e => {
		if (!move(e)) return;
		place(e);
		pointer('mouseMove');
	}, { signal });
	let press = false;
	canvas.addEventListener('pointerdown', e => {
		if (e.button || !down(e, ...position(e))) return;
		place(e);
		canvas.focus({ preventScroll: true });
		press = true;
		pointer('mouseMove');
		// Au doigt, le bouton visé doit d'abord se savoir survolé
		if (e.pointerType !== 'mouse') advance(1);
		pointer('mouseDown');
	});
	window.addEventListener('pointerup', e => {
		if (!up(e) || !press || e.button) return;
		press = false;
		place(e);
		pointer('mouseUp');
		pointer('click');
	}, { signal });
	window.addEventListener('pointercancel', e => {
		if (!up(e)) return;
		if (press) send('mouseUp');
		press = false;
	}, { signal });
	canvas.addEventListener('pointerleave', () => send('mouseLeave'));
	canvas.addEventListener('contextmenu', e => e.preventDefault());

	const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.ctrlKey || e.metaKey || e.altKey;
	window.addEventListener('keydown', e => {
		if (typing(e)) return;
		if (GAME_KEYS.has(e.keyCode)) e.preventDefault();
		if (!e.repeat) send('keyDown', { keyCode: e.keyCode });
	}, { signal });
	window.addEventListener('keyup', e => send('keyUp', { keyCode: e.keyCode }), { signal });
	window.addEventListener('blur', () => send('deactivate'), { signal });
	// Sur téléphone, changer d'application cache la page sans lui retirer le focus
	window.addEventListener('visibilitychange', () => document.hidden && send('deactivate'), { signal });
	bindPad(canvas, send, signal);
	window.addEventListener('pagehide', () => SharedObject.saveAll(), { signal });
	window.addEventListener('storage', e => e.key?.startsWith('so:') && SharedObject.reread(e.key.slice(3)), { signal });
}

// Comme le lecteur Flash : une erreur arrête l'action en cours, pas le jeu
function protect(f) {
	try {
		f();
	} catch (e) {
		console.error(e);
		window.dispatchEvent(new CustomEvent('snake:crash', { detail: e }));
	}
}
function advance(n) {
	host.smooth = SharedObject.getLocal('snake').data.smooth !== false;
	if (Screen.me) Screen.me.moving = [];
	for (let i = 0; i < n; i++) protect(nextFrame);
}

// Rendu une fois l'écran affiché avec son contenu ; signal : la page est quittée, l'écran s'arrête
export async function start({ signal, canvas, width, height, launch }) {
	const w = width >> 1, h = height >> 1;
	Lib.current.stage.stageWidth = width;
	Lib.current.stage.stageHeight = height;
	canvas.width = w;
	canvas.height = h;
	canvas.tabIndex = 0;
	bindHost(canvas);
	Codec.displayError = e => window.dispatchEvent(new CustomEvent('snake:error', { detail: e }));

	const drawing = canvas.getContext('2d', { alpha: false });
	const screen = new BitmapData(w, h, false, 0xFFFFFF);
	const image = new ImageData(screen.px, w, h);
	const pixels = screen.px32, shown = new Uint32Array(pixels.length);
	const half = { a: 0.5, b: 0, c: 0, d: 0.5, tx: 0, ty: 0 };

	launch();
	bindInputs(canvas, signal);
	const photos = createPhotos(canvas, screen);
	// Toile vidée par le navigateur : tout redessiner
	canvas.addEventListener('contextrestored', () => shown.fill(0));

	// Ce que le jeu pose directement sur la scène, hors de son écran
	let moving = [];
	let before = performance.now(), rest = STEP;
	let displayed;
	const first = new Promise(ok => displayed = ok);
	const loop = t => {
		if (signal.aborted) return;
		// Écran à 240 Hz : une image sur deux suffit
		if (t - before < SHORTEST) return void requestAnimationFrame(loop);
		rest += Math.min(t - before, 250);
		before = t;
		const n = Math.floor(rest / STEP);
		rest -= n * STEP;
		if (n) {
			advance(n);
			moving = host.smooth ? track(Lib.current) : [];
		}
		let changed = n > 0 || moving.length > 0;
		protect(() => changed = Screen.me?.show(rest / STEP) || changed);
		if (changed) {
			screen.fillRect(screen.rect, 0xFFFFFFFF);
			between(moving, rest / STEP, () => screen.draw(Lib.current, half));
			// Image inchangée : le navigateur n'a rien à réafficher
			if (!samePixels(pixels, shown)) {
				shown.set(pixels);
				drawing.putImageData(image, 0, 0);
				displayed();
				protect(photos);
			}
		}
		// Rien ne bouge : on dort jusqu'au prochain pas
		const wait = STEP - rest - (performance.now() - t) - MARGIN;
		if (wait > MARGIN && !moving.length && !Screen.me?.moving.length) setTimeout(() => requestAnimationFrame(loop), wait);
		else requestAnimationFrame(loop);
	};
	requestAnimationFrame(loop);
	// Onglet caché : le jeu est en pause, mais le tournoi continue
	const asleep = setInterval(() => {
		if (!document.hidden) return;
		host.hidden = true;
		advance(40);
		host.hidden = false;
		before = performance.now();
	}, 1000);
	signal.addEventListener('abort', () => {
		clearInterval(asleep);
		SharedObject.saveAll();
		reset();
	});
	const sleep = ms => new Promise(r => setTimeout(r, ms));
	await Promise.race([first.then(() => Codec.waiting).then(() => sleep(2 * STEP)), sleep(500)]);
}
