import { parentPort, workerData } from 'node:worker_threads';

const { url, page, cookie, search, memory = {}, click } = workerData;
const errors = [];
let images = 0, colors = 0;

class FakeNode {
	constructor(tag) {
		Object.assign(this, { tagName: tag.toUpperCase(), children: [], style: { setProperty() { } }, dataset: {}, listeners: {} });
	}
	append(...l) { this.children.push(...l); }
	prepend(...l) { this.children.unshift(...l); }
	replaceChildren(...l) { this.children = l; }
	replaceWith(n) { this.children = [n]; }
	addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
	querySelector() { return null; }
	get childNodes() { return this.children; }
	get childElementCount() { return this.children.length; }
	getAttribute() { return null; }
	setAttribute() { }
	focus() { }
	showModal() { this.open = true; }
	close() { this.open = false; }
	remove() { }
	after() { }
	scrollIntoView() { }
	getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 420 }; }
	getContext() {
		return { putImageData: im => {
			images++;
			colors = new Set(new Uint32Array(im.data.buffer, im.data.byteOffset, im.data.length / 4)).size;
		} };
	}
	get text() { return (this.textContent ?? '') + (this.innerHTML ?? '').replace(/<[^>]+>/g, ' ') + this.children.map(e => e?.text ?? e).join(' '); }
}

const html = await (await fetch(url + (page === 'index' ? '' : page), { headers: { cookie } })).text();
const script = /<script[^>]*src="\.\/([^"]+)"/.exec(html)[1];
if (!script.includes(`/${page}-`)) throw new Error(`${page} : autre page reçue (${script})`);
const body = new FakeNode('body');
body.dataset.page = page;
const elements = {};
globalThis.window = globalThis;
globalThis.location = new URL(url + (page === 'index' ? '' : page) + search);
globalThis.document = {
	body, hidden: false, getElementsByTagName: () => [], querySelectorAll: () => [],
	createElement: b => new FakeNode(b), querySelector: q => q.startsWith('meta') ? null : elements[q] ||= new FakeNode('div'),
	head: { appendChild: l => setImmediate(() => l.listeners.load?.[0]?.()) },
};
globalThis.localStorage = { getItem: k => memory[k] ?? null, setItem(k, v) { memory[k] = v; } };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
globalThis.Image = class { decode() { return Promise.reject(new Error('pas d\'image ici')); } };
globalThis.addEventListener ??= () => { };
globalThis.history = {};
globalThis.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 16);
const actual = globalThis.fetch;
globalThis.fetch = (u, o = {}) => actual(new URL(u, String(u).startsWith('file:') ? undefined : location.href), { ...o, headers: { ...o.headers, cookie } });
console.error = (...l) => errors.push(l.map(e => e?.stack || String(e)).join(' '));
process.on('unhandledRejection', e => errors.push(e?.stack || String(e)));

// Vite écrit des adresses de fichiers à partir du module : les images sont lues sur le serveur
const file = new URL('../public/' + script, import.meta.url);
const root = new URL('../public/', import.meta.url).href;
const f2 = globalThis.fetch;
globalThis.fetch = (u, o) => f2(String(u).replace(root, url), o);

await import(file.href);
await new Promise(r => setTimeout(r, 2500));
const all = e => e instanceof FakeNode ? [e, ...e.children.flatMap(all)] : [];
const nodes = () => Object.values(elements).flatMap(all);
if (click) nodes().find(e => e.tagName === 'BUTTON' && [e.textContent, e.title].includes(click)).onclick();
const dialog = nodes().some(e => e.tagName === 'DIALOG' && e.open);
const cards = nodes().filter(e => e.className?.startsWith('card')).map(e => e.title.split(' : ')[0]);
const rewards = nodes().filter(e => /^reward( no)?$/.test(e.className)).map(e => e.className === 'reward');
parentPort.postMessage({ memory, cards, rewards, dialog, errors, images, colors, toast: body.text, text: Object.values(elements).map(e => e.text).join(' ') });
process.exit(0);
