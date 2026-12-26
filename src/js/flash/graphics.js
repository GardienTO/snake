import { Matrix, Rectangle } from './geom.js';
import { blend, blit, line, tint } from './pixels.js';

export const GradientType = { LINEAR: 'linear', RADIAL: 'radial' };

const SUB = 4;             // sous-lignes par pixel pour l'anticrénelage

// Tracés vectoriels de Flash : remplissages pair-impair, traits à bouts ronds
export class Graphics {
	constructor() {
		this.clear();
	}
	clear() {
		this.ops = [];
		this.op = null;
		this.stroke = null;
		this.poly = null;
		this.x = this.y = 0;
		this.x0 = this.y0 = Infinity;
		this.x1 = this.y1 = -Infinity;
	}
	isBlank() {
		return this.x0 > this.x1;
	}
	bounds() {
		return this.isBlank() ? new Rectangle() : new Rectangle(this.x0, this.y0, this.x1 - this.x0, this.y1 - this.y0);
	}
	extend(x, y, r = 0) {
		if (x - r < this.x0) this.x0 = x - r;
		if (y - r < this.y0) this.y0 = y - r;
		if (x + r > this.x1) this.x1 = x + r;
		if (y + r > this.y1) this.y1 = y + r;
	}
	newOp(paint) {
		this.op = { paint, polys: [], strokes: [] };
		this.ops.push(this.op);
		this.poly = null;
		if (this.stroke) this.linkStroke();
	}
	linkStroke() {
		this.stroke = { ...this.stroke, segs: [] };
		this.op.strokes.push(this.stroke);
	}
	beginFill(color = 0, alpha = 1) {
		this.newOp({ type: 'plain', r: color >> 16 & 255, g: color >> 8 & 255, b: color & 255, a: Math.max(0, Math.min(1, alpha)) });
	}
	beginGradientFill(type, colors, alphas, ratios, m = null) {
		const inv = (m || new Matrix()).clone();
		this.newOp({ type, colors, alphas, ratios, m: inv });
	}
	endFill() {
		this.newOp(null);
	}
	lineStyle(thickness = null, color = 0, alpha = 1) {
		if (!this.op) this.newOp(null);
		if (thickness === null || Number.isNaN(thickness)) {
			this.stroke = null;
			return;
		}
		this.stroke = { ep: Math.max(0, thickness), r: color >> 16 & 255, g: color >> 8 & 255, b: color & 255, a: Math.max(0, Math.min(1, alpha)) };
		this.linkStroke();
	}
	moveTo(x, y) {
		this.x = x;
		this.y = y;
		this.poly = null;
	}
	lineTo(x, y) {
		if (!this.op) this.newOp(null);
		if (this.op.paint) {
			if (!this.poly) this.op.polys.push(this.poly = [this.x, this.y]);
			this.poly.push(x, y);
			this.extend(this.x, this.y);
			this.extend(x, y);
		}
		if (this.stroke) {
			const r = this.stroke.ep / 2;
			this.stroke.segs.push(this.x, this.y, x, y);
			this.extend(this.x, this.y, r);
			this.extend(x, y, r);
		}
		this.x = x;
		this.y = y;
	}
	drawRect(x, y, w, h) {
		this.moveTo(x, y);
		this.lineTo(x + w, y);
		this.lineTo(x + w, y + h);
		this.lineTo(x, y + h);
		this.lineTo(x, y);
		this.poly = null;
	}
	drawRoundRect(x, y, w, h, ew, eh = ew) {
		const rx = Math.min(ew, w) / 2, ry = Math.min(eh, h) / 2;
		const corners = [[x + w - rx, y + h - ry], [x + rx, y + h - ry], [x + rx, y + ry], [x + w - rx, y + ry]];
		this.moveTo(x + w, y + h - ry);
		for (let c = 0; c < 4; c++) for (let i = 0; i <= 4; i++) {
			const a = (c + i / 4) * Math.PI / 2;
			this.lineTo(corners[c][0] + Math.cos(a) * rx, corners[c][1] + Math.sin(a) * ry);
		}
		this.lineTo(x + w, y + h - ry);
		this.poly = null;
	}
	drawEllipse(x, y, w, h) {
		const rx = w / 2, ry = h / 2, cx = x + rx, cy = y + ry;
		const n = Math.max(12, Math.min(64, Math.ceil(Math.max(rx, ry) * 2)));
		this.moveTo(cx + rx, cy);
		for (let i = 1; i <= n; i++) {
			const a = i / n * Math.PI * 2;
			this.lineTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
		}
		this.poly = null;
	}
	drawCircle(x, y, r) {
		this.drawEllipse(x - r, y - r, r * 2, r * 2);
	}
	image(bmp, sx, sy, w, h, m) {
		this.ops.push({ bmp, sx, sy, w, h, m });
		this.op = null;
		for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) this.extend(x * m.a + y * m.c + m.tx, x * m.b + y * m.d + m.ty);
	}

	render(dst, clip, m, ct, mode) {
		for (const op of this.ops) {
			if (op.bmp) {
				const mm = op.m.clone();
				mm.concat(m);
				blit(dst, clip, op.bmp, op.sx, op.sy, op.w, op.h, mm, ct, mode);
				continue;
			}
			if (op.paint && op.polys.length) fill(dst, clip, op, m, ct, mode);
			for (const t of op.strokes) if (t.segs.length) trace(dst, clip, t, m, ct, mode);
		}
	}
}

function paintRow(dst, y, x0, x1, cov, paint, inv, ct, mode) {
	const n = x1 - x0;
	const L = line(n);
	if (paint.type === 'plain') {
		const { r, g, b, a } = paint;
		for (let i = 0, k = 0; i < n; i++, k += 4) {
			const c = cov[i] * a;
			L[k] = r * c;
			L[k + 1] = g * c;
			L[k + 2] = b * c;
			L[k + 3] = 255 * c;
		}
	} else {
		for (let i = 0, k = 0; i < n; i++, k += 4) {
			const c = cov[i];
			if (c <= 0) {
				L[k] = L[k + 1] = L[k + 2] = L[k + 3] = 0;
				continue;
			}
			const X = x0 + i + 0.5, Y = y + 0.5;
			const u = X * inv.a + Y * inv.c + inv.tx;
			const v = X * inv.b + Y * inv.d + inv.ty;
			if (paint.type === 'image') {
				const bmp = paint.bmp;
				let px = Math.floor(u + 1e-7), py = Math.floor(v + 1e-7);
				if (paint.repeat) {
					px = (px % bmp.width + bmp.width) % bmp.width;
					py = (py % bmp.height + bmp.height) % bmp.height;
				} else {
					px = Math.max(0, Math.min(bmp.width - 1, px));
					py = Math.max(0, Math.min(bmp.height - 1, py));
				}
				const s = (py * bmp.width + px) * 4;
				for (let j = 0; j < 4; j++) L[k + j] = bmp.px[s + j] * c;
			} else {
				let t = paint.type === 'radial' ? Math.sqrt(u * u + v * v) / 819.2 : (u + 819.2) / 1638.4;
				t = Math.max(0, Math.min(1, t)) * 255;
				const { colors, alphas, ratios } = paint;
				let j = 0;
				while (j < ratios.length && ratios[j] < t) j++;
				const i0 = Math.max(0, j - 1), i1 = Math.min(ratios.length - 1, j);
				const f = i0 === i1 || ratios[i1] === ratios[i0] ? 0 : (t - ratios[i0]) / (ratios[i1] - ratios[i0]);
				const mix = d => (colors[i0] >> d & 255) * (1 - f) + (colors[i1] >> d & 255) * f;
				const a = (alphas[i0] * (1 - f) + alphas[i1] * f) * c;
				L[k] = mix(16) * a;
				L[k + 1] = mix(8) * a;
				L[k + 2] = mix(0) * a;
				L[k + 3] = 255 * a;
			}
		}
	}
	if (ct) tint(L, n, ct);
	blend(dst.px, (y * dst.width + x0) * 4, L, n, mode);
}

let COV = new Float32Array(1024);
let DIF = new Float32Array(1024);

function paintRect(dst, clip, op, m, ct, mode) {
	const { paint: c, polys: [p] } = op;
	if (ct || mode !== 'normal' || c.type !== 'plain' || c.a !== 1 || op.polys.length > 1 || p.length !== 10 || m.b || m.c) return false;
	if (p[0] !== p[6] || p[0] !== p[8] || p[1] !== p[3] || p[1] !== p[9] || p[2] !== p[4] || p[5] !== p[7]) return false;
	const xa = p[0] * m.a + m.tx, xb = p[2] * m.a + m.tx, ya = p[1] * m.d + m.ty, yb = p[5] * m.d + m.ty;
	if (!Number.isInteger(xa) || !Number.isInteger(xb) || !Number.isInteger(ya) || !Number.isInteger(yb)) return false;
	const x0 = Math.max(clip ? clip.x0 : 0, Math.min(xa, xb)), x1 = Math.min(clip ? clip.x1 : dst.width, Math.max(xa, xb));
	const y0 = Math.max(clip ? clip.y0 : 0, Math.min(ya, yb)), y1 = Math.min(clip ? clip.y1 : dst.height, Math.max(ya, yb));
	const v = (255 << 24 | c.b << 16 | c.g << 8 | c.r) >>> 0;
	if (x1 - x0 === dst.width && y1 > y0) dst.px32.fill(v, y0 * dst.width, y1 * dst.width);
	else if (x1 > x0) for (let y = y0; y < y1; y++) dst.px32.fill(v, y * dst.width + x0, y * dst.width + x1);
	return true;
}

function fill(dst, clip, op, m, ct, mode) {
	if (paintRect(dst, clip, op, m, ct, mode)) return;
	const edges = [];
	let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
	for (const p of op.polys) {
		const n = p.length / 2;
		let px = p[n * 2 - 2] * m.a + p[n * 2 - 1] * m.c + m.tx;
		let py = p[n * 2 - 2] * m.b + p[n * 2 - 1] * m.d + m.ty;
		for (let i = 0; i < n; i++) {
			const x = p[i * 2] * m.a + p[i * 2 + 1] * m.c + m.tx;
			const y = p[i * 2] * m.b + p[i * 2 + 1] * m.d + m.ty;
			if (py !== y) edges.push(py < y ? [px, py, x, y] : [x, y, px, py]);
			if (x < bx0) bx0 = x;
			if (x > bx1) bx1 = x;
			if (y < by0) by0 = y;
			if (y > by1) by1 = y;
			px = x;
			py = y;
		}
	}
	const x0 = Math.max(clip ? clip.x0 : 0, Math.floor(bx0));
	const x1 = Math.min(clip ? clip.x1 : dst.width, Math.ceil(bx1));
	const y0 = Math.max(clip ? clip.y0 : 0, Math.floor(by0));
	const y1 = Math.min(clip ? clip.y1 : dst.height, Math.ceil(by1));
	const n = x1 - x0;
	if (!(n > 0) || !(y1 > y0)) return;
	let inv = null;
	if (op.paint.type !== 'plain') {
		inv = op.paint.m.clone();
		inv.concat(m);
		inv.invert();
	}
	if (COV.length < n + 2) {
		COV = new Float32Array(n + 2);
		DIF = new Float32Array(n + 2);
	}
	const xs = [];
	for (let y = y0; y < y1; y++) {
		COV.fill(0, 0, n + 2);
		DIF.fill(0, 0, n + 2);
		let seen = false;
		for (let s = 0; s < SUB; s++) {
			const yy = y + (s + 0.5) / SUB;
			xs.length = 0;
			for (const e of edges) if (yy >= e[1] && yy < e[3]) xs.push(e[0] + (yy - e[1]) * (e[2] - e[0]) / (e[3] - e[1]));
			xs.sort((a, b) => a - b);
			for (let i = 0; i + 1 < xs.length; i += 2) {
				const a = Math.max(0, xs[i] - x0);
				const b = Math.min(n, xs[i + 1] - x0);
				if (b <= a) continue;
				seen = true;
				const ia = Math.floor(a), ib = Math.floor(b);
				if (ia === ib) COV[ia] += (b - a) / SUB;
				else {
					COV[ia] += (ia + 1 - a) / SUB;
					DIF[ia + 1] += 1 / SUB;
					DIF[ib] -= 1 / SUB;
					COV[ib] += (b - ib) / SUB;
				}
			}
		}
		if (!seen) continue;
		let covered = 0;
		for (let i = 0; i < n; i++) {
			covered += DIF[i];
			COV[i] = Math.min(1, COV[i] + covered);
		}
		paintRow(dst, y, x0, x1, COV, op.paint, inv, ct, mode);
	}
}

let BUFFER = new Float32Array(0), POINTS = new Float64Array(64);

function trace(dst, clip, t, m, ct, mode) {
	const scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
	// Flash ne descend pas sous un pixel d'épaisseur
	const r = Math.max(1, t.ep * scale) / 2;
	const S = t.segs;
	if (POINTS.length < S.length) POINTS = new Float64Array(S.length * 2);
	const P = POINTS;
	let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
	for (let i = 0; i < S.length; i += 2) {
		const x = P[i] = S[i] * m.a + S[i + 1] * m.c + m.tx;
		const y = P[i + 1] = S[i] * m.b + S[i + 1] * m.d + m.ty;
		if (x < bx0) bx0 = x;
		if (x > bx1) bx1 = x;
		if (y < by0) by0 = y;
		if (y > by1) by1 = y;
	}
	const cx0 = clip ? clip.x0 : 0, cy0 = clip ? clip.y0 : 0, cx1 = clip ? clip.x1 : dst.width, cy1 = clip ? clip.y1 : dst.height;
	const x0 = Math.max(cx0, Math.floor(bx0 - r - 0.5)), x1 = Math.min(cx1, Math.ceil(bx1 + r + 0.5));
	const y0 = Math.max(cy0, Math.floor(by0 - r - 0.5)), y1 = Math.min(cy1, Math.ceil(by1 + r + 0.5));
	const w = x1 - x0, h = y1 - y0;
	if (!(w > 0) || !(h > 0)) return;
	if (BUFFER.length < w * h) BUFFER = new Float32Array(w * h);
	else BUFFER.fill(0, 0, w * h);
	const R = r + 0.5, inside = R > 1 ? (R - 1) * (R - 1) - 1e-9 : -1;
	for (let i = 0; i < S.length; i += 4) {
		const ax = P[i], ay = P[i + 1], dx = P[i + 2] - ax, dy = P[i + 3] - ay;
		const l2 = dx * dx + dy * dy;
		const sx0 = Math.max(x0, Math.floor(Math.min(ax, ax + dx) - R)), sx1 = Math.min(x1, Math.ceil(Math.max(ax, ax + dx) + R));
		const sy0 = Math.max(y0, Math.floor(Math.min(ay, ay + dy) - R)), sy1 = Math.min(y1, Math.ceil(Math.max(ay, ay + dy) + R));
		for (let y = sy0; y < sy1; y++) {
			let o = (y - y0) * w + sx0 - x0;
			const py = y + 0.5 - ay;
			for (let x = sx0; x < sx1; x++, o++) {
				const px = x + 0.5 - ax;
				let k = l2 ? (px * dx + py * dy) / l2 : 0;
				k = k < 0 ? 0 : k > 1 ? 1 : k;
				const ex = px - k * dx, ey = py - k * dy;
				const d2 = ex * ex + ey * ey;
				if (d2 >= R * R) continue;
				if (d2 < inside) {
					BUFFER[o] = 1;
					continue;
				}
				const c = R - Math.sqrt(d2);
				if (c > BUFFER[o]) BUFFER[o] = c > 1 ? 1 : c;
			}
		}
	}
	if (!ct && mode === 'normal') {
		const D = dst.px, D32 = dst.px32, { r, g, b, a } = t, v = (255 << 24 | b << 16 | g << 8 | r) >>> 0;
		for (let y = 0, i = 0; y < h; y++) for (let x = 0, d = (y + y0) * dst.width + x0; x < w; x++, i++, d++) {
			const c = BUFFER[i] * a;
			if (c <= 0) continue;
			if (c === 1) {
				D32[d] = v;
				continue;
			}
			const al = Math.fround(255 * c), k = 1 - al / 255, o = d * 4;
			D[o] = Math.fround(r * c) + D[o] * k;
			D[o + 1] = Math.fround(g * c) + D[o + 1] * k;
			D[o + 2] = Math.fround(b * c) + D[o + 2] * k;
			D[o + 3] = al + D[o + 3] * k;
		}
		return;
	}
	const paint = { type: 'plain', r: t.r, g: t.g, b: t.b, a: t.a };
	for (let y = 0; y < h; y++) paintRow(dst, y + y0, x0, x1, BUFFER.subarray(y * w, (y + 1) * w), paint, null, ct, mode);
}
