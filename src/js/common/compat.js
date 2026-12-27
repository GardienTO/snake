// Ce que Haxe fournissait et que le code traduit utilise encore

import { onReset } from '../flash/system.js';

// Les constructeurs Haxe deviennent construct(), pour pouvoir écrire des champs avant super
export class Obj {
	constructor(...a) {
		this.construct(...a);
	}
	construct() { }
}

export function fields(cls, values) {
	for (const k in values) Object.defineProperty(cls.prototype, k, { value: values[k], writable: true, enumerable: true, configurable: true });
}

export const int = x => x | 0;

export const random = n => Math.floor(Math.random() * n);

// Méthode liée à son objet, toujours la même pour un couple donné (removeEventListener, comparaisons)
const LINKS = new WeakMap();
export function bind(o, f) {
	if (typeof f !== 'function') return f;
	let m = LINKS.get(o);
	if (!m) LINKS.set(o, m = new Map());
	let g = m.get(f);
	if (!g) m.set(f, g = f.bind(o));
	return g;
}

export function remove(a, x) {
	const i = a.indexOf(x);
	if (i < 0) return false;
	a.splice(i, 1);
	return true;
}

const TIMERS = new Set();
onReset(() => {
	for (const id of TIMERS) clearInterval(id);
	TIMERS.clear();
});

export class Timer {
	constructor(ms) {
		this.id = setInterval(() => this.run(), ms);
		this.id.unref?.();
		TIMERS.add(this.id);
	}
	run() { }
	stop() {
		clearInterval(this.id);
		TIMERS.delete(this.id);
	}
	static delay(f, ms) {
		const id = setTimeout(() => {
			TIMERS.delete(id);
			f();
		}, ms);
		id.unref?.();
		TIMERS.add(id);
		return { stop: () => {
			clearTimeout(id);
			TIMERS.delete(id);
		} };
	}
}

export const DateTools = {
	parse: t => ({
		ms: t % 1000,
		seconds: Math.floor(t / 1000) % 60,
		minutes: Math.floor(t / 60000) % 60,
		hours: Math.floor(t / 3600000) % 24,
		days: Math.floor(t / 86400000),
	}),
};

export const Phoneme = {
	removeAccentsUTF8: s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/Œ/g, 'OE'),
};

export const DecodeBitmap = { run() { } };
