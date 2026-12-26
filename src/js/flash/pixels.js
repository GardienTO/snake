import { Matrix, Rectangle } from './geom.js';
import { applyFilterTo } from './filters.js';

// Pixels RGBA prémultipliés. Tout le rendu passe par ici, sans canvas : le même code tourne dans Node.

export const BlendMode = {
	NORMAL: 'normal', LAYER: 'layer', ADD: 'add', ERASE: 'erase', OVERLAY: 'overlay', HARDLIGHT: 'hardlight',
	MULTIPLY: 'multiply', SCREEN: 'screen', SUBTRACT: 'subtract', DIFFERENCE: 'difference', LIGHTEN: 'lighten', DARKEN: 'darken',
	INVERT: 'invert', ALPHA: 'alpha',
};

const BLENDS = {
	overlay: (b, s) => b <= 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s),
	hardlight: (b, s) => s <= 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s),
	multiply: (b, s) => b * s,
	screen: (b, s) => b + s - b * s,
	subtract: (b, s) => Math.max(0, b - s),
	difference: (b, s) => Math.abs(b - s),
	lighten: Math.max,
	darken: Math.min,
	invert: b => 1 - b,
};

let LINE = new Float32Array(4 * 1024);
export function line(n) {
	if (LINE.length < n * 4) LINE = new Float32Array(n * 4);
	return LINE;
}

export function tint(L, n, ct) {
	const am = ct.alphaMultiplier;
	const { redMultiplier: rm, greenMultiplier: gm, blueMultiplier: bm, redOffset: ro, greenOffset: go, blueOffset: bo, alphaOffset: ao } = ct;
	const simple = rm === 1 && gm === 1 && bm === 1 && !ro && !go && !bo && !ao;
	if (simple && am <= 1) {
		for (let i = 0, e = n * 4; i < e; i++) L[i] *= am;
		return;
	}
	for (let i = 0, e = n * 4; i < e; i += 4) {
		const a = L[i + 3];
		if (a === 0 && ao <= 0) continue;
		let a2 = a * am + ao;
		a2 = a2 < 0 ? 0 : a2 > 255 ? 255 : a2;
		const k = a ? 255 / a : 0;
		const f = a2 / 255;
		const r = L[i] * k * rm + ro;
		const g = L[i + 1] * k * gm + go;
		const b = L[i + 2] * k * bm + bo;
		L[i] = (r < 0 ? 0 : r > 255 ? 255 : r) * f;
		L[i + 1] = (g < 0 ? 0 : g > 255 ? 255 : g) * f;
		L[i + 2] = (b < 0 ? 0 : b > 255 ? 255 : b) * f;
		L[i + 3] = a2;
	}
}

export function blend(D, o, L, n, mode) {
	const e = n * 4;
	if (mode === 'normal' || mode === 'layer') {
		for (let i = 0; i < e; i += 4, o += 4) {
			const a = L[i + 3];
			if (a <= 0) continue;
			if (a >= 255) {
				D[o] = L[i];
				D[o + 1] = L[i + 1];
				D[o + 2] = L[i + 2];
				D[o + 3] = 255;
				continue;
			}
			const k = 1 - a / 255;
			D[o] = L[i] + D[o] * k;
			D[o + 1] = L[i + 1] + D[o + 1] * k;
			D[o + 2] = L[i + 2] + D[o + 2] * k;
			D[o + 3] = a + D[o + 3] * k;
		}
	} else if (mode === 'add') {
		for (let i = 0; i < e; i += 4, o += 4) {
			if (L[i + 3] <= 0) continue;
			D[o] += L[i];
			D[o + 1] += L[i + 1];
			D[o + 2] += L[i + 2];
			D[o + 3] += L[i + 3];
		}
	} else if (mode === 'erase' || mode === 'alpha') {
		for (let i = 0; i < e; i += 4, o += 4) {
			const k = mode === 'erase' ? 1 - L[i + 3] / 255 : L[i + 3] / 255;
			D[o] *= k;
			D[o + 1] *= k;
			D[o + 2] *= k;
			D[o + 3] *= k;
		}
	} else {
		const f = BLENDS[mode];
		if (!f) throw new Error('mode de fusion inconnu : ' + mode);
		for (let i = 0; i < e; i += 4, o += 4) {
			const as = L[i + 3] / 255;
			if (as <= 0) continue;
			const ab = D[o + 3] / 255;
			for (let c = 0; c < 3; c++) {
				const s = L[i + c];
				const b = D[o + c];
				const m = ab > 0 ? f(b / 255 / ab, s / 255 / as) * as * ab * 255 : 0;
				D[o + c] = (1 - ab) * s + (1 - as) * b + m;
			}
			D[o + 3] = (as + ab - as * ab) * 255;
		}
	}
}

const IMAGES = new Map();

export function registerImage(name, width, height, rgba) {
	const px = new Uint8ClampedArray(rgba.length);
	for (let i = 0; i < px.length; i += 4) {
		const a = rgba[i + 3];
		px[i] = rgba[i] * a / 255;
		px[i + 1] = rgba[i + 1] * a / 255;
		px[i + 2] = rgba[i + 2] * a / 255;
		px[i + 3] = a;
	}
	IMAGES.set(name, { width, height, px });
}

export class BitmapData {
	constructor(width, height, transparent = true, fill = 0xFFFFFFFF) {
		const name = new.target.IMAGE;
		if (name) {
			const im = IMAGES.get(name);
			if (!im) throw new Error('image non chargée : ' + name);
			this.width = im.width;
			this.height = im.height;
			this.transparent = true;
			this.px = im.px.slice();
			return;
		}
		this.width = Math.max(1, width | 0);
		this.height = Math.max(1, height | 0);
		this.transparent = transparent;
		this.px = new Uint8ClampedArray(this.width * this.height * 4);
		if (fill !== 0 || !transparent) this.fillRect(this.rect, fill);
	}
	get rect() {
		return new Rectangle(0, 0, this.width, this.height);
	}
	get px32() {
		return this._px32 ||= new Uint32Array(this.px.buffer, this.px.byteOffset, this.px.length >> 2);
	}
	clone() {
		const b = new BitmapData(this.width, this.height, this.transparent, 0);
		b.px.set(this.px);
		return b;
	}
	dispose() { }
	// Image vide d'une autre taille dans la même mémoire, si elle y tient
	static empty(w, h, old = null) {
		const n = w * h * 4;
		if (!old || old.px.buffer.byteLength < n) return new BitmapData(w, h, true, 0);
		Object.assign(old, { width: w, height: h, px: new Uint8ClampedArray(old.px.buffer, 0, n), _px32: null });
		old.px32.fill(0);
		return old;
	}

	getPixel32(x, y) {
		if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
		const o = ((y | 0) * this.width + (x | 0)) * 4;
		const p = this.px;
		const a = p[o + 3];
		if (!a) return 0;
		const k = 255 / a;
		return (a << 24 | Math.min(255, Math.round(p[o] * k)) << 16 | Math.min(255, Math.round(p[o + 1] * k)) << 8 | Math.min(255, Math.round(p[o + 2] * k))) >>> 0;
	}
	getPixel(x, y) {
		return this.getPixel32(x, y) & 0xFFFFFF;
	}
	setPixel32(x, y, c) {
		if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
		const o = ((y | 0) * this.width + (x | 0)) * 4;
		const p = this.px;
		const a = this.transparent ? c >>> 24 : 255;
		const k = a / 255;
		p[o] = (c >> 16 & 255) * k;
		p[o + 1] = (c >> 8 & 255) * k;
		p[o + 2] = (c & 255) * k;
		p[o + 3] = a;
	}
	zone(r) {
		const x0 = Math.max(0, Math.floor(r.x));
		const y0 = Math.max(0, Math.floor(r.y));
		return { x0, y0, x1: Math.min(this.width, Math.ceil(r.x + r.width)), y1: Math.min(this.height, Math.ceil(r.y + r.height)) };
	}
	fillRect(r, c) {
		const { x0, y0, x1, y1 } = this.zone(r);
		const a = this.transparent ? c >>> 24 : 255;
		const k = a / 255;
		if (x1 <= x0 || y1 <= y0) return;
		const o = (y0 * this.width + x0) * 4;
		this.px[o] = (c >> 16 & 255) * k;
		this.px[o + 1] = (c >> 8 & 255) * k;
		this.px[o + 2] = (c & 255) * k;
		this.px[o + 3] = a;
		const p = this.px32, v = p[o >> 2];
		if (x1 - x0 === this.width) p.fill(v, y0 * this.width, y1 * this.width);
		else for (let y = y0; y < y1; y++) p.fill(v, y * this.width + x0, y * this.width + x1);
	}
	getColorBoundsRect(mask, color, found = true) {
		let x0 = this.width, y0 = this.height, x1 = -1, y1 = -1;
		mask >>>= 0;
		color >>>= 0;
		for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
			if (((this.getPixel32(x, y) & mask) >>> 0 === color) !== found) continue;
			if (x < x0) x0 = x;
			if (x > x1) x1 = x;
			if (y < y0) y0 = y;
			if (y > y1) y1 = y;
		}
		return x1 < 0 ? new Rectangle() : new Rectangle(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
	}
	colorTransform(r, ct) {
		const { x0, y0, x1, y1 } = this.zone(r);
		const n = x1 - x0;
		if (n <= 0) return;
		const L = line(n);
		for (let y = y0; y < y1; y++) {
			const o = (y * this.width + x0) * 4;
			for (let i = 0; i < n * 4; i++) L[i] = this.px[o + i];
			tint(L, n, ct);
			for (let i = 0; i < n * 4; i++) this.px[o + i] = L[i];
		}
	}
	threshold(src, r, p, op, cutoff, color = 0) {
		if (op !== '==') throw new Error('threshold ' + op);
		const { x0, y0, x1, y1 } = src.zone(r);
		cutoff >>>= 0;
		for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
			if (src.getPixel32(x, y) === cutoff) this.setPixel32(x - x0 + p.x, y - y0 + p.y, color);
		}
	}
	copyPixels(src, r, p, a, b, blend = false) {
		// Sur une image opaque, les pixels transparents laissent voir le fond
		if (!blend && this.transparent) this.fillRect(new Rectangle(p.x, p.y, r.width, r.height), 0);
		blit(this, null, src, r.x, r.y, r.width, r.height, new Matrix(1, 0, 0, 1, p.x, p.y), null, 'normal');
	}
	applyFilter(src, r, p, filter) {
		const z = src.zone(r);
		let t = src;
		if (z.x0 || z.y0 || z.x1 < src.width || z.y1 < src.height) {
			t = new BitmapData(z.x1 - z.x0, z.y1 - z.y0, true, 0);
			blit(t, null, src, z.x0, z.y0, t.width, t.height, new Matrix(), null, 'normal');
		}
		const f = applyFilterTo(t, filter);
		const px = p.x | 0, py = p.y | 0, x0 = Math.max(0, -px), x1 = Math.min(f.width, this.width - px);
		if (x1 > x0) for (let y = Math.max(0, -py), end = Math.min(f.height, this.height - py); y < end; y++) {
			this.px32.set(f.px32.subarray(y * f.width + x0, y * f.width + x1), (y + py) * this.width + px + x0);
		}
	}
	draw(source, m = null, ct = null, mode = null, clip = null) {
		m ||= new Matrix();
		mode ||= 'normal';
		if (ct && ct.isNeutral()) ct = null;
		const c = clip ? this.zone(clip) : null;
		if (source instanceof BitmapData) blit(this, c, source, 0, 0, source.width, source.height, m, ct, mode);
		else source.drawOnto(this, c, m, ct, mode);
		if (!this.transparent && mode === 'erase') for (let o = 3; o < this.px.length; o += 4) this.px[o] = 255;
	}
}

export function samePixels(a, b) {
	if (a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
	return true;
}

// Couleurs déjà teintées pendant un dessin : une image du jeu n'en a qu'une poignée
const VIEWS = new Uint32Array(256), TINTS = new Float32Array(4 * 256);

// blit sans échelle ni rotation, le cas de presque tous les dessins : mêmes pixels, sans calcul de position
function copy(dst, src, sx, sy, w, h, m, ct, mode, bx0, by0, bx1, by1) {
	const u0 = Math.floor(bx0 + 0.5 - m.tx + 1e-7), v0 = Math.floor(by0 + 0.5 - m.ty + 1e-7);
	const n = bx1 - bx0;
	const empty = mode === 'alpha' || ct && ct.alphaOffset > 0;
	const i0 = Math.max(0, -u0, -(sx + u0)), i1 = Math.min(n, Math.ceil(w - u0), src.width - sx - u0);
	const j0 = Math.max(0, -v0, -(sy + v0)), j1 = Math.min(by1 - by0, Math.ceil(h - v0), src.height - sy - v0);
	const S = src.px, D = dst.px, S32 = src.px32, D32 = dst.px32;
	if (!ct && (mode === 'normal' || mode === 'layer')) {
		if (!src.transparent) {
			if (i1 > i0) for (let j = j0; j < j1; j++) {
				const s = (sy + v0 + j) * src.width + sx + u0;
				D32.set(S32.subarray(s + i0, s + i1), (by0 + j) * dst.width + bx0 + i0);
			}
			return;
		}
		for (let j = j0; j < j1; j++) {
			let s = (sy + v0 + j) * src.width + sx + u0 + i0;
			let d = (by0 + j) * dst.width + bx0 + i0;
			for (let i = i0; i < i1; i++, s++, d++) {
				const v = S32[s], a = v >>> 24;
				if (a === 255) D32[d] = v;
				else if (a) {
					const k = 1 - a / 255, o = d * 4, q = s * 4;
					D[o] = S[q] + D[o] * k;
					D[o + 1] = S[q + 1] + D[o + 1] * k;
					D[o + 2] = S[q + 2] + D[o + 2] * k;
					D[o + 3] = a + D[o + 3] * k;
				}
			}
		}
		return;
	}
	const L = line(n);
	if (empty) {
		for (let j = 0; j < by1 - by0; j++) {
			L.fill(0, 0, n * 4);
			if (j >= j0 && j < j1) for (let i = i0 * 4, s = ((sy + v0 + j) * src.width + sx + u0 + i0) * 4; i < i1 * 4; i++, s++) L[i] = S[s];
			if (ct) tint(L, n, ct);
			blend(D, ((by0 + j) * dst.width + bx0) * 4, L, n, mode);
		}
		return;
	}
	// Un pixel vide ne change rien, et deux pixels voisins sont souvent pareils : même calcul, même résultat
	const normal = mode === 'normal' || mode === 'layer';
	if (ct) VIEWS.fill(0);
	let seen = 0, backdrop = -1, result = 0, r = 0, g = 0, b = 0, a = 0, k = 0;
	for (let j = j0; j < j1; j++) {
		let s = (sy + v0 + j) * src.width + sx + u0 + i0, d = (by0 + j) * dst.width + bx0 + i0;
		for (const end = s + i1 - i0; s < end; s++, d++) {
			const v = S32[s];
			if (v >>> 24 === 0) continue;
			if (v !== seen) {
				seen = v;
				backdrop = -1;
				const t = Math.imul(v, 0x9E3779B1) >>> 24;
				if (ct && VIEWS[t] === v) for (let c = 0; c < 4; c++) L[c] = TINTS[t * 4 + c];
				else {
					for (let c = 0; c < 4; c++) L[c] = S[s * 4 + c];
					if (ct) {
						tint(L, 1, ct);
						VIEWS[t] = v;
						for (let c = 0; c < 4; c++) TINTS[t * 4 + c] = L[c];
					}
				}
				r = L[0];
				g = L[1];
				b = L[2];
				a = L[3];
				k = a >= 255 ? 0 : 1 - a / 255;
			}
			if (a <= 0) continue;
			const f = D32[d];
			if (f !== backdrop) {
				const o = d * 4;
				backdrop = f;
				if (normal) {
					D[o] = r + D[o] * k;
					D[o + 1] = g + D[o + 1] * k;
					D[o + 2] = b + D[o + 2] * k;
					D[o + 3] = a + D[o + 3] * k;
				} else blend(D, o, L, 1, mode);
				result = D32[d];
			} else D32[d] = result;
		}
	}
}

// Dessine la zone (sx, sy, w, h) de src ; m place cette zone (coin en 0,0) dans dst. Échantillonnage au plus proche.
export function blit(dst, clip, src, sx, sy, w, h, m, ct, mode) {
	let bx0, by0, bx1, by1;
	{
		const xs = [m.tx, m.tx + m.a * w, m.tx + m.c * h, m.tx + m.a * w + m.c * h];
		const ys = [m.ty, m.ty + m.b * w, m.ty + m.d * h, m.ty + m.b * w + m.d * h];
		bx0 = Math.max(clip ? clip.x0 : 0, Math.floor(Math.min(...xs)));
		by0 = Math.max(clip ? clip.y0 : 0, Math.floor(Math.min(...ys)));
		bx1 = Math.min(clip ? clip.x1 : dst.width, Math.ceil(Math.max(...xs)));
		by1 = Math.min(clip ? clip.y1 : dst.height, Math.ceil(Math.max(...ys)));
	}
	const n = bx1 - bx0;
	if (!(n > 0) || !(by1 > by0)) return;
	if (m.a === 1 && m.d === 1 && !m.b && !m.c && src !== dst && Number.isInteger(sx) && Number.isInteger(sy)) {
		copy(dst, src, sx, sy, w, h, m, ct, mode, bx0, by0, bx1, by1);
		return;
	}
	const det = m.a * m.d - m.b * m.c;
	if (!det) return;
	const all = mode === 'alpha' || ct && ct.alphaOffset > 0;
	const ia = m.d / det, ib = -m.b / det, ic = -m.c / det, id = m.a / det;
	const L = line(n);
	const S = src.px;
	for (let y = by0; y < by1; y++) {
		const dy = y + 0.5 - m.ty;
		let u = (bx0 + 0.5 - m.tx) * ia + dy * ic;
		let v = (bx0 + 0.5 - m.tx) * ib + dy * id;
		// Seule la partie pleine de la ligne est fondue : de start au dernier pixel vu
		let start = all ? 0 : -1, used = 0;
		for (let i = 0, k = 0; i < n; i++, u += ia, v += ib) {
			// Marge minuscule : évite qu'un bord exact saute d'un pixel par arrondi
			const uu = Math.floor(u + 1e-7);
			const vv = Math.floor(v + 1e-7);
			const px = sx + uu, py = sy + vv;
			const s = uu < 0 || vv < 0 || uu >= w || vv >= h || px < 0 || py < 0 || px >= src.width || py >= src.height ? -1 : (py * src.width + px) * 4;
			if (s < 0 || !S[s + 3]) {
				if (start < 0) continue;
				L[k] = L[k + 1] = L[k + 2] = L[k + 3] = 0;
			} else {
				if (start < 0) start = i;
				L[k] = S[s];
				L[k + 1] = S[s + 1];
				L[k + 2] = S[s + 2];
				L[k + 3] = S[s + 3];
				used = i + 1 - start;
			}
			k += 4;
		}
		if (all) used = n;
		if (!used) continue;
		if (ct) tint(L, used, ct);
		blend(dst.px, (y * dst.width + bx0 + start) * 4, L, used, mode);
	}
}
