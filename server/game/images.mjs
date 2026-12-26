// Planches du jeu, décodées une fois et partagées avec les arbitres
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readPng } from '../../src/js/common/png.js';

const GFX = fileURLToPath(new URL('../../src/gfx/', import.meta.url));

export function readImages(names = null) {
	const l = [];
	for (const f of readdirSync(GFX)) {
		const name = f.replace(/\.png$/, '');
		if (name === f || names && !names.includes(name)) continue;
		const { width, height, data } = readPng(readFileSync(GFX + f));
		const shared = new Uint8ClampedArray(new SharedArrayBuffer(data.length));
		shared.set(data);
		l.push({ name, width, height, data: shared });
	}
	return l;
}
