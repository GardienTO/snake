import { unzlibSync } from 'fflate';

// Lecture de PNG, la même dans le navigateur et sur le serveur : les règles dépendent des pixels au bit près,
// et getImageData peut les modifier (profil de couleurs, protection contre le pistage)

export function readPng(buf) {
	const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
	let i = 8, ihdr, plte, trns;
	const idat = [];
	while (i < buf.length) {
		const n = view.getUint32(i);
		const type = String.fromCharCode(...buf.subarray(i + 4, i + 8));
		const d = buf.subarray(i + 8, i + 8 + n);
		if (type === 'IHDR') ihdr = { w: view.getUint32(i + 8), h: view.getUint32(i + 12), depth: d[8], type: d[9], interlaced: d[12] };
		else if (type === 'PLTE') plte = d;
		else if (type === 'tRNS') trns = d;
		else if (type === 'IDAT') idat.push(d);
		i += n + 12;
	}
	const { w, h, depth, type } = ihdr;
	if (ihdr.interlaced || depth === 16) throw new Error('PNG non pris en charge');
	const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
	const step = Math.ceil(w * channels * depth / 8);
	const bpp = Math.max(1, channels * depth >> 3);
	const comp = new Uint8Array(idat.reduce((s, d) => s + d.length, 0));
	idat.reduce((o, d) => (comp.set(d, o), o + d.length), 0);
	const raw = unzlibSync(comp);
	const data = new Uint8ClampedArray(w * h * 4);
	let prec = new Uint8Array(step);
	for (let y = 0; y < h; y++) {
		const f = raw[y * (step + 1)];
		const l = Uint8Array.from(raw.subarray(y * (step + 1) + 1, (y + 1) * (step + 1)));
		for (let x = 0; x < step; x++) {
			const a = x >= bpp ? l[x - bpp] : 0, b = prec[x], c = x >= bpp ? prec[x - bpp] : 0;
			if (f === 1) l[x] += a;
			else if (f === 2) l[x] += b;
			else if (f === 3) l[x] += a + b >> 1;
			else if (f === 4) {
				const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
				l[x] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
			}
		}
		for (let x = 0; x < w; x++) {
			const o = (y * w + x) * 4;
			const v = k => depth === 8 ? l[x * channels + k] : l[x * depth >> 3] >> 8 - depth - x * depth % 8 & (1 << depth) - 1;
			if (type === 3) {
				const p = v(0);
				data[o] = plte[p * 3];
				data[o + 1] = plte[p * 3 + 1];
				data[o + 2] = plte[p * 3 + 2];
				data[o + 3] = trns && p < trns.length ? trns[p] : 255;
			} else if (type === 0 || type === 4) {
				data[o] = data[o + 1] = data[o + 2] = v(0) * 255 / ((1 << depth) - 1);
				data[o + 3] = type === 4 ? v(1) : 255;
			} else {
				data[o] = v(0);
				data[o + 1] = v(1);
				data[o + 2] = v(2);
				data[o + 3] = type === 6 ? v(3) : 255;
			}
		}
		prec = l;
	}
	return { width: w, height: h, data };
}
