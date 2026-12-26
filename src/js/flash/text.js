import { Rectangle } from './geom.js';
import { BitmapData, blit } from './pixels.js';
import { DisplayObject } from './display.js';
import { FONTS } from './fonts.js';

export const TextFormatAlign = { LEFT: 'left', CENTER: 'center', RIGHT: 'right', JUSTIFY: 'justify' };

const FIELDS = ['font', 'size', 'color', 'bold', 'italic', 'underline', 'url', 'target', 'align', 'leftMargin', 'rightMargin', 'indent', 'leading', 'letterSpacing'];
const DEFAULT = { font: '04b03', size: 10, color: 0, bold: false, italic: false, underline: false, url: '', target: '', align: 'left', leftMargin: 0, rightMargin: 0, indent: 0, leading: 0, letterSpacing: 0 };

class TextFormat {
	constructor(...v) {
		FIELDS.forEach((c, i) => this[c] = v[i] ?? null);
	}
}

const GUTTER = 2;
const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: '\'', nbsp: '\u00a0' };

// Police la plus proche parmi les tailles rastérisées
function font(name, size) {
	name = name === 'upheaval' ? 'upheavel' : FONTS[name + ':8'] || name === 'upheavel' ? name : '04b03';
	const exact = FONTS[`${name}:${size}`];
	if (exact) return exact;
	let best = null;
	for (const k in FONTS) if (k.startsWith(name + ':') && (!best || Math.abs(k.split(':')[1] - size) < Math.abs(best.split(':')[1] - size))) best = k;
	return FONTS[best];
}

export class TextField extends DisplayObject {
	construct() {
		super.construct();
		this._w = this._h = 100;
		this._fmt = { ...DEFAULT };
		this._runs = [];
		this._html = '';
		this._multi = this._wrap = false;
		this._auto = 'none';
		this._layout = this._image = null;
		this.selectable = true;
		this.embedFonts = false;
		this.background = this.border = false;
	}
	expire() {
		this._layout = this._image = null;
	}
	get multiline() { return this._multi; }
	set multiline(v) { this._multi = v; this.expire(); }
	get wordWrap() { return this._wrap; }
	set wordWrap(v) { this._wrap = v; this.expire(); }
	get autoSize() { return this._auto; }
	set autoSize(v) { this._auto = v; this.expire(); }
	get defaultTextFormat() { return this.getTextFormat(); }
	set defaultTextFormat(f) {
		for (const c of FIELDS) if (f[c] != null) this._fmt[c] = f[c];
	}
	getTextFormat() {
		const f = new TextFormat();
		for (const c of FIELDS) f[c] = this._fmt[c];
		return f;
	}
	get textColor() { return this._fmt.color; }
	set textColor(c) {
		this._fmt.color = c;
		for (const r of this._runs) r.fmt = { ...r.fmt, color: c };
		this.expire();
	}
	get text() { return this._runs.map(r => r.txt).join(''); }
	set text(t) {
		this._runs = [{ txt: String(t ?? '').replace(/\r\n?/g, '\n'), fmt: { ...this._fmt } }];
		this.expire();
	}
	get length() { return this.text.length; }
	get htmlText() { return this._html; }
	set htmlText(h) {
		this._html = h = String(h ?? '');
		this._runs = [];
		const stack = [{ ...this._fmt }];
		const add = txt => txt && this._runs.push({ txt, fmt: stack.at(-1) });
		for (const m of h.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)\/?>|([^<]+)|</g)) {
			if (m[4] !== undefined || !m[2]) {
				add((m[4] ?? '<').replace(/&(#x?[0-9a-fA-F]+|[a-z]+);/g, (t, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENTITIES[e] ?? t).replace(/\r\n?/g, '\n'));
				continue;
			}
			const name = m[2].toLowerCase();
			if (name === 'br') add('\n');
			else if (m[1]) {
				if (name === 'p') add('\n');
				if (['font', 'a', 'p', 'b', 'i', 'u'].includes(name) && stack.length > 1) stack.pop();
			} else if (['font', 'a', 'p', 'b', 'i', 'u'].includes(name)) {
				const fmt = { ...stack.at(-1) };
				const attr = n => new RegExp(`\\b${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(m[3])?.slice(1).find(v => v !== undefined);
				if (attr('color')) fmt.color = parseInt(attr('color').replace('#', ''), 16);
				if (attr('size')) fmt.size = +attr('size');
				if (attr('face')) fmt.font = attr('face');
				if (attr('align')) fmt.align = attr('align');
				if (attr('href')) fmt.url = attr('href');
				stack.push(fmt);
			}
		}
		this.expire();
	}

	get layout() {
		if (this._layout) return this._layout;
		const rows = [];
		let l;
		const newRow = fmt => rows.push(l = { car: [], w: 0, asc: 0, desc: 0, lead: 0, fmt });
		newRow(this._fmt);
		const max = this._wrap ? this._w - GUTTER * 2 : Infinity;
		const width = chars => chars.reduce((s, c) => s + c.adv, 0);
		for (const r of this._runs) {
			const p = font(r.fmt.font, r.fmt.size);
			for (const ch of r.txt) {
				if (!l.car.length) l.fmt = r.fmt;
				l.asc = Math.max(l.asc, p.asc);
				l.desc = Math.max(l.desc, p.desc);
				l.lead = r.fmt.leading;
				if (ch === '\n') {
					newRow(r.fmt);
					l.asc = p.asc;
					l.desc = p.desc;
					continue;
				}
				const g = p.g[ch] || p.g[ch.normalize('NFD')[0]] || p.g['?'];
				l.car.push({ ch, g, p, adv: g[0] + r.fmt.letterSpacing, fmt: r.fmt });
				l.w += l.car.at(-1).adv;
				if (l.w > max && ch !== ' ') {
					let k = l.car.length - 1;
					while (k > 0 && l.car[k - 1].ch !== ' ') k--;
					if (k === 0) k = l.car.length - 1;
					if (k === 0) continue;
					const run = l.car.splice(k);
					l.w = width(l.car);
					newRow(r.fmt);
					l.car = run;
					l.w = width(run);
					l.asc = p.asc;
					l.desc = p.desc;
				}
			}
		}
		if (!l.asc) {
			const p = font(l.fmt.font, l.fmt.size);
			l.asc = p.asc;
			l.desc = p.desc;
		}
		let w = 0, h = 0;
		for (const li of rows) {
			w = Math.max(w, li.w);
			li.y = h;
			h += li.asc + li.desc + li.lead;
		}
		return this._layout = { rows, w, h };
	}
	get textWidth() { return this.layout.w; }
	get textHeight() { return this.text === '' ? 0 : this.layout.h; }

	get _size() {
		if (this._auto === 'none') return { w: this._w, h: this._h };
		return { w: this._wrap ? this._w : this.layout.w + GUTTER * 2, h: this.layout.h + GUTTER * 2 };
	}
	localBounds() {
		const t = this._size;
		return new Rectangle(0, 0, t.w, t.h);
	}
	get width() { return this._size.w * Math.abs(this._sx); }
	set width(v) {
		this._w = v;
		this.expire();
	}
	get height() { return this._size.h * Math.abs(this._sy); }
	set height(v) {
		this._h = v;
		this.expire();
	}

	renderContent(dst, clip, m, ct, mode) {
		const im = this._image ||= this.drawText();
		if (im !== true) blit(dst, clip, im, 0, 0, im.width, im.height, m, ct, mode);
	}
	drawText() {
		const { rows, h } = this.layout;
		if (!this._runs.some(r => r.txt)) return true;
		const t = this._size;
		const im = new BitmapData(Math.ceil(t.w), Math.min(Math.ceil(t.h), Math.ceil(h) + GUTTER * 2), true, 0);
		for (const l of rows) {
			const free = t.w - GUTTER * 2 - l.w;
			let x = GUTTER + l.fmt.leftMargin + (l.fmt.align === 'center' ? Math.floor(free / 2) : l.fmt.align === 'right' ? free : 0);
			x = Math.round(Math.max(x, GUTTER));
			for (const { g, p, adv, fmt } of l.car) {
				const [, dx, dy, gw, gh, bits] = g;
				const y0 = GUTTER + l.y + l.asc - p.asc + dy;
				const c = (0xFF000000 | fmt.color) >>> 0;
				for (let k = 0, n = gw * gh; k < n; k++) {
					if (parseInt(bits[k >> 2], 16) >> 3 - (k & 3) & 1) im.setPixel32(Math.round(x) + dx + k % gw, y0 + (k / gw | 0), c);
				}
				x += adv;
			}
		}
		return im;
	}
}
