import { BitmapData } from './pixels.js';

export class BlurFilter {
	constructor(blurX = 4, blurY = 4, quality = 1) {
		Object.assign(this, { type: 'blur', blurX, blurY, quality });
	}
}
export class GlowFilter {
	constructor(color = 0xFF0000, alpha = 1, blurX = 6, blurY = 6, strength = 2, quality = 1, inner = false, knockout = false) {
		Object.assign(this, { type: 'glow', color, alpha, blurX, blurY, strength, quality, inner, knockout, distance: 0, angle: 0, hideObject: false });
	}
}
export class DropShadowFilter {
	constructor(distance = 4, angle = 45, color = 0, alpha = 1, blurX = 4, blurY = 4, strength = 1, quality = 1, inner = false, knockout = false, hideObject = false) {
		Object.assign(this, { type: 'glow', distance, angle, color, alpha, blurX, blurY, strength, quality, inner, knockout, hideObject });
	}
}
export class ColorMatrixFilter {
	constructor(matrix = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]) {
		this.type = 'matrix';
		this.matrix = matrix;
	}
}

const offset = f => {
	const a = f.angle * Math.PI / 180;
	return [Math.round(Math.cos(a) * f.distance), Math.round(Math.sin(a) * f.distance)];
};

export const filterKey = f => f.type === 'matrix' ? 'm' + f.matrix.join()
	: f.type === 'blur' ? `f${f.blurX},${f.blurY},${f.quality}`
	: `l${f.color},${f.alpha},${f.blurX},${f.blurY},${f.strength},${f.quality},${f.inner},${f.knockout},${f.distance},${f.angle},${f.hideObject}`;

// Débordement du filtre autour de l'objet, en pixels
export function margin(f) {
	if (f.type === 'matrix') return 0;
	const q = Math.max(1, f.quality | 0);
	const b = Math.ceil(Math.max(f.blurX, f.blurY, 0) / 2) * q + 1;
	return b + (f.distance ? Math.ceil(Math.abs(f.distance)) : 0);
}

// Flou en boîte de largeur fractionnaire sur un canal (pas = octets entre deux échantillons)
function box(src, dst, n, step, start, width) {
	const r = (width - 1) / 2;
	const ent = Math.floor(r);
	const frac = r - ent;
	let sum = 0;
	for (let i = 0; i <= ent && i < n; i++) sum += src[start + i * step];
	let o = start, av = start + (ent + 1) * step, ar = start - ent * step;
	for (let i = 0; i < n; i++, o += step, av += step, ar += step) {
		const a = i + ent + 1 < n ? src[av] : 0;
		dst[o] = (sum + frac * ((i > ent ? src[ar - step] : 0) + a)) / width;
		sum += a - (i >= ent ? src[ar] : 0);
	}
}

function blur(px, w, h, channels, bx, by, q) {
	let a = new Float32Array(px);
	let b = new Float32Array(a.length);
	const nc = px.length / (w * h);
	for (let p = 0; p < q; p++) {
		if (bx > 1) {
			for (const c of channels) for (let y = 0; y < h; y++) box(a, b, w, nc, y * w * nc + c, bx);
			[a, b] = [b, a];
		}
		if (by > 1) {
			for (const c of channels) for (let x = 0; x < w; x++) box(a, b, h, w * nc, x * nc + c, by);
			[a, b] = [b, a];
		}
	}
	return a;
}

// Flou d'une ombre : pixels pleins de l'image seulement. G[y] et D[y] bornent la partie non vide de chaque ligne.
let MEMORY = [], G = new Int32Array(0), D = new Int32Array(0);
function blurShadow(src, inverse, bx, by, q) {
	const { width: w, height: h, px32: P } = src, n = w * h;
	if (!(MEMORY[0]?.length >= n)) MEMORY = [new Float32Array(n), new Float32Array(n)];
	if (G.length < h) [G, D] = [new Int32Array(h), new Int32Array(h)];
	let [a, b] = MEMORY;
	a.fill(0, 0, n);
	for (let y = 0; y < h; y++) {
		const o = y * w;
		let g = 0, d = w;
		if (!inverse) {
			while (g < w && !(P[o + g] >>> 24)) g++;
			while (d > g && !(P[o + d - 1] >>> 24)) d--;
		}
		G[y] = g;
		D[y] = d;
		for (let x = g; x < d; x++) a[o + x] = inverse ? 255 - (P[o + x] >>> 24) : P[o + x] >>> 24;
	}
	for (let p = 0; p < q; p++) {
		if (bx > 1) {
			const r = (bx - 1) / 2, ent = Math.floor(r), frac = r - ent;
			b.fill(0, 0, n);
			for (let y = 0; y < h; y++) {
				if (G[y] >= D[y]) continue;
				const o = y * w, g = G[y] = Math.max(0, G[y] - ent - 1), d = D[y] = Math.min(w, D[y] + ent + 1);
				let sum = 0;
				for (let x = Math.max(0, g - ent); x <= g + ent && x < w; x++) sum += a[o + x];
				for (let x = g; x < d; x++) {
					const av = x + ent + 1 < w ? a[o + x + ent + 1] : 0;
					b[o + x] = (sum + frac * ((x > ent ? a[o + x - ent - 1] : 0) + av)) / bx;
					sum += av - (x >= ent ? a[o + x - ent] : 0);
				}
			}
			[a, b] = [b, a];
		}
		if (by > 1) {
			const r = (by - 1) / 2, ent = Math.floor(r), frac = r - ent;
			const g0 = G.slice(0, h), d0 = D.slice(0, h), sums = new Float64Array(w);
			b.fill(0, 0, n);
			const add = (y, s) => {
				if (y >= 0 && y < h) for (let x = g0[y], o = y * w; x < d0[y]; x++) sums[x] += s * a[o + x];
			};
			for (let y = 0; y <= ent; y++) add(y, 1);
			for (let y = 0; y < h; y++) {
				let g = w, d = 0;
				for (let k = Math.max(0, y - ent - 1), end = Math.min(h - 1, y + ent + 1); k <= end; k++) if (g0[k] < d0[k]) {
					if (g0[k] < g) g = g0[k];
					if (d0[k] > d) d = d0[k];
				}
				G[y] = g;
				D[y] = d;
				const o = y * w, top = y > ent ? o - (ent + 1) * w : -1, bottom = y + ent + 1 < h ? o + (ent + 1) * w : -1;
				for (let x = g; x < d; x++) b[o + x] = (sums[x] + frac * ((top < 0 ? 0 : a[top + x]) + (bottom < 0 ? 0 : a[bottom + x]))) / by;
				add(y + ent + 1, 1);
				add(y - ent, -1);
			}
			[a, b] = [b, a];
		}
	}
	return a;
}

export const blurAlpha = (src, bx, by) => new Uint8ClampedArray(blurShadow(src, false, bx, by, 1).subarray(0, src.width * src.height));

export function applyFilterTo(src, f, old = null) {
	const { width: w, height: h, px } = src;
	const out = BitmapData.empty(w, h, old);
	const S = out.px;
	if (f.type === 'blur') {
		S.set(blur(px, w, h, [0, 1, 2, 3], Math.min(255, f.blurX), Math.min(255, f.blurY), Math.max(0, f.quality | 0)));
		return out;
	}
	if (f.type === 'matrix') {
		const [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, m12, m13, m14, m15, m16, m17, m18, m19] = f.matrix;
		const clamp = v => v > 255 ? 255 : v > 0 ? v : 0;
		for (let o = 0; o < px.length; o += 4) {
			const a = px[o + 3];
			const k = a ? 255 / a : 0;
			const r = px[o] * k, g = px[o + 1] * k, b = px[o + 2] * k;
			const a2 = clamp(m15 * r + m16 * g + m17 * b + m18 * a + m19);
			if (!a2) continue;
			S[o] = clamp(m0 * r + m1 * g + m2 * b + m3 * a + m4) * a2 / 255;
			S[o + 1] = clamp(m5 * r + m6 * g + m7 * b + m8 * a + m9) * a2 / 255;
			S[o + 2] = clamp(m10 * r + m11 * g + m12 * b + m13 * a + m14) * a2 / 255;
			S[o + 3] = a2;
		}
		return out;
	}
	const blurred = blurShadow(src, f.inner, Math.min(255, f.blurX), Math.min(255, f.blurY), Math.max(0, f.quality | 0));
	const [dx, dy] = offset(f);
	const P32 = src.px32, S32 = out.px32;
	const R = f.color >> 16 & 255, V = f.color >> 8 & 255, B = f.color & 255;
	const outside = !f.inner && !f.knockout && !f.hideObject;
	if (outside) S32.set(P32);
	for (let y = 0; y < h; y++) {
		let x0 = 0, x1 = w;
		if (outside) {
			if (y < dy || y - dy >= h) continue;
			x0 = Math.max(0, G[y - dy] + dx);
			x1 = Math.min(w, D[y - dy] + dx);
		}
		for (let x = x0, i = y * w + x0; x < x1; x++, i++) {
			// Hors de l'ombre, ou sous un pixel opaque : l'image seule
			if (outside && P32[i] >>> 24 === 255) continue;
			const sx = x - dx, sy = y - dy;
			const v = sx < 0 || sy < 0 || sx >= w || sy >= h ? (f.inner ? 255 : 0) : blurred[sy * w + sx];
			let g = Math.min(255, v * f.strength) * f.alpha / 255;
			if (g > 1) g = 1;
			const o = i * 4;
			if (!g && !f.knockout && !f.hideObject) {
				S32[i] = P32[i];
				continue;
			}
			const s = px[o + 3] / 255;
			let ks, kg;
			if (f.inner) {
				kg = g * s;
				ks = f.knockout ? 0 : 1 - g;
			} else if (f.knockout) {
				kg = g * (1 - s);
				ks = 0;
			} else if (f.hideObject) {
				kg = g;
				ks = 0;
			} else {
				kg = g * (1 - s);
				ks = 1;
			}
			S[o] = px[o] * ks + R * kg;
			S[o + 1] = px[o + 1] * ks + V * kg;
			S[o + 2] = px[o + 2] * ks + B * kg;
			S[o + 3] = px[o + 3] * ks + 255 * kg;
		}
	}
	return out;
}
