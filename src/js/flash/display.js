import { Obj } from '../common/compat.js';
import { ColorTransform, Matrix, Point, Rectangle } from './geom.js';
import { BitmapData, blit, samePixels } from './pixels.js';
import { applyFilterTo, filterKey, margin } from './filters.js';
import { Graphics } from './graphics.js';
import { Event, IOErrorEvent, MouseEvent, StageFlash, host, listener, onReset } from './system.js';

// Flash range les positions au vingtième de pixel
const twips = v => Math.trunc(v * 20) / 20 || 0;

// Images de travail réutilisées d'un calque à l'autre
const FREE = [];
const take = (w, h) => BitmapData.empty(w, h, FREE.pop());

class Transform {
	constructor(o) {
		this.o = o;
	}
	get colorTransform() {
		return this.o._ct.clone();
	}
	set colorTransform(ct) {
		this.o._ct = ct.clone();
	}
	get matrix() {
		return this.o.localMatrix();
	}
	set matrix(m) {
		const o = this.o;
		o.x = m.tx;
		o.y = m.ty;
		o._sx = Math.sqrt(m.a * m.a + m.b * m.b) * (m.a * m.d - m.b * m.c < 0 ? -1 : 1);
		o._sy = Math.sqrt(m.c * m.c + m.d * m.d);
		o._rot = Math.atan2(-m.c, m.d) * 180 / Math.PI;
	}
}

const transformRect = (r, m) => {
	if (r.isEmpty()) return new Rectangle();
	const xs = [], ys = [];
	for (const [x, y] of [[r.x, r.y], [r.right, r.y], [r.x, r.bottom], [r.right, r.bottom]]) {
		xs.push(x * m.a + y * m.c + m.tx);
		ys.push(x * m.b + y * m.d + m.ty);
	}
	const x = Math.min(...xs), y = Math.min(...ys);
	return new Rectangle(x, y, Math.max(...xs) - x, Math.max(...ys) - y);
};

export class DisplayObject extends listener(Obj) {
	construct() {
		this._x = this._y = 0;
		this._sx = this._sy = 1;
		this._rot = 0;
		this._ct = new ColorTransform();
		this._filters = [];
		this.visible = true;
		this.blendMode = 'normal';
		this._mask = null;
		this.isMask = false;
		this.parent = null;
		this.name = '';
		this.cacheAsBitmap = false;
		this.glide = this._pose = null;
	}
	get x() { return this._x; }
	set x(v) { this._x = twips(v); }
	get y() { return this._y; }
	set y(v) { this._y = twips(v); }
	get scaleX() { return this._sx; }
	set scaleX(v) { this._sx = v || 0; }
	get scaleY() { return this._sy; }
	set scaleY(v) { this._sy = v || 0; }
	get rotation() { return this._rot; }
	set rotation(v) {
		v = (v || 0) % 360;
		this._rot = v > 180 ? v - 360 : v < -180 ? v + 360 : v;
	}
	get alpha() { return this._ct.alphaMultiplier; }
	set alpha(v) { this._ct.alphaMultiplier = v || 0; }
	get filters() { return this._filters.slice(); }
	set filters(f) { this._filters = f ? f.slice() : []; }
	get transform() { return new Transform(this); }
	set transform(t) {
		this._ct = t.o._ct.clone();
		this.transform.matrix = t.matrix;
	}
	get mask() { return this._mask; }
	set mask(o) {
		if (this._mask) this._mask.isMask = false;
		this._mask = o;
		if (o) o.isMask = true;
	}
	get stage() { return Lib.current.stage; }
	get root() { return Lib.current; }

	localMatrix() {
		const m = new Matrix(this._sx, 0, 0, this._sy, 0, 0);
		if (this._rot) m.rotate(this._rot * Math.PI / 180);
		m.tx = this._x;
		m.ty = this._y;
		return m;
	}
	globalMatrix() {
		const m = this.localMatrix();
		for (let p = this.parent; p; p = p.parent) m.concat(p.localMatrix());
		return m;
	}

	localBounds(effects = false) {
		return new Rectangle();
	}
	get width() { return transformRect(this.localBounds(), this.localMatrix()).width; }
	set width(v) {
		const w = this.localBounds().width;
		if (w > 0) this._sx = v / w;
	}
	get height() { return transformRect(this.localBounds(), this.localMatrix()).height; }
	set height(v) {
		const h = this.localBounds().height;
		if (h > 0) this._sy = v / h;
	}
	getBounds(target) {
		if (target === this) return this.localBounds();
		const m = this.globalMatrix();
		if (target) {
			const i = target.globalMatrix();
			i.invert();
			m.concat(i);
		}
		return transformRect(this.localBounds(), m);
	}
	globalToLocal(p) {
		const m = this.globalMatrix();
		m.invert();
		return m.transformPoint(p);
	}
	get mouseX() { return this.globalToLocal(new Point(Lib.current.stage.mouseX, Lib.current.stage.mouseY)).x; }
	get mouseY() { return this.globalToLocal(new Point(Lib.current.stage.mouseX, Lib.current.stage.mouseY)).y; }

	renderContent(dst, clip, m, ct, mode) { }
	// Vrai si le contenu tient en un seul dessin, donc sans calque pour un mode de fusion
	isPlain() {
		return true;
	}

	renderInto(dst, clip, mParent, ctParent) {
		if (!this.visible || this.isMask) return;
		let ct = this._ct;
		if (ctParent) {
			const c = ctParent.clone();
			c.concat(ct);
			ct = c;
		}
		if (ct.alphaMultiplier <= 0 && ct.alphaOffset <= 0) return;
		if (ct.isNeutral()) ct = null;
		const m = this.localMatrix();
		m.concat(mParent);
		const mode = this.blendMode || 'normal';
		if (this._filters.length || this.mask || (mode !== 'normal' && !this.isPlain())) this.renderLayer(dst, clip, m, ct, mode, this._filters);
		else this.renderContent(dst, clip, m, ct, mode);
	}
	renderLayer(dst, clip, m, ct, mode, filters) {
		let mg = 0;
		for (const f of filters) mg += margin(f);
		const b = transformRect(this.localBounds(true), m);
		if (b.isEmpty()) return;
		const c = clip || { x0: 0, y0: 0, x1: dst.width, y1: dst.height };
		const x0 = Math.max(c.x0 - mg, Math.floor(b.x) - mg);
		const y0 = Math.max(c.y0 - mg, Math.floor(b.y) - mg);
		const x1 = Math.min(c.x1 + mg, Math.ceil(b.right) + mg);
		const y1 = Math.min(c.y1 + mg, Math.ceil(b.bottom) + mg);
		if (!(x1 > x0) || !(y1 > y0)) return;
		let t = take(x1 - x0, y1 - y0);
		const work = [t];
		const mm = m.clone();
		mm.translate(-x0, -y0);
		this.renderContent(t, null, mm, null, 'normal');
		if (filters.length) {
			// Mêmes pixels et mêmes filtres qu'à l'image d'avant (texte, décor immobile) : même résultat
			const key = filters.map(filterKey).join('|'), g = this._saved;
			if (g && g.key === key && g.before.width === t.width && samePixels(g.before.px32, t.px32)) t = g.after;
			else {
				const before = t;
				filters.forEach((f, i) => {
					const end = i === filters.length - 1;
					t = applyFilterTo(t, f, end ? g?.after : FREE.pop());
					if (!end) work.push(t);
				});
				this._saved = { key, before, after: t };
				work[0] = g?.before;
			}
			if (this.mask) t = t.clone();
		}
		if (this.mask) {
			const mq = take(t.width, t.height);
			work.push(mq);
			const g = this.mask.globalMatrix();
			const inv = this.globalMatrix();
			inv.invert();
			g.concat(inv);
			g.concat(mm);
			this.mask.renderContent(mq, null, g, null, 'normal');
			blit(t, null, mq, 0, 0, t.width, t.height, new Matrix(), null, 'alpha');
		}
		blit(dst, clip, t, 0, 0, t.width, t.height, new Matrix(1, 0, 0, 1, x0, y0), ct, mode);
		for (const b of work) if (b) FREE.push(b);
	}
	// BitmapData.draw : les transformations propres de l'objet sont ignorées
	drawOnto(dst, clip, m, ct, mode) {
		if (mode === 'normal' || this.isPlain()) this.renderContent(dst, clip, m, ct, mode);
		else this.renderLayer(dst, clip, m, ct, mode, []);
	}
}

export class Shape extends DisplayObject {
	get graphics() {
		return this._g ||= new Graphics();
	}
	localBounds() {
		return this._g ? this._g.bounds() : new Rectangle();
	}
	isPlain() {
		return !this._g || this._g.ops.length <= 1;
	}
	renderContent(dst, clip, m, ct, mode) {
		this._g?.render(dst, clip, m, ct, mode);
	}
}

export class Bitmap extends DisplayObject {
	construct(bitmapData = null, pixelSnapping = null, smoothing = false) {
		super.construct();
		this.bitmapData = bitmapData;
		this.smoothing = smoothing;
	}
	localBounds() {
		return this.bitmapData ? this.bitmapData.rect : new Rectangle();
	}
	renderContent(dst, clip, m, ct, mode) {
		const b = this.bitmapData;
		if (b) blit(dst, clip, b, 0, 0, b.width, b.height, m, ct, mode);
	}
}

export class Sprite extends Shape {
	construct() {
		super.construct();
		this.children = [];
		this.mouseEnabled = this.mouseChildren = true;
		this.buttonMode = this.useHandCursor = false;
	}
	onOver(f) { this.addEventListener(MouseEvent.MOUSE_OVER, () => f()); }
	onOut(f) { this.addEventListener(MouseEvent.MOUSE_OUT, () => f()); }
	onClick(f) { this.addEventListener(MouseEvent.CLICK, () => f()); }
	get numChildren() {
		return this.children.length;
	}
	addChild(o) {
		return this.addChildAt(o, this.children.length - (o.parent === this ? 1 : 0));
	}
	addChildAt(o, i) {
		if (o.parent) o.parent.removeChild(o);
		this.children.splice(i, 0, o);
		o.parent = this;
		return o;
	}
	removeChild(o) {
		const i = this.children.indexOf(o);
		if (i < 0) throw new Error('removeChild : objet absent');
		this.children.splice(i, 1);
		o.parent = null;
		return o;
	}
	removeChildAt(i) {
		return this.removeChild(this.children[i]);
	}
	getChildAt(i) {
		return this.children[i];
	}
	getChildIndex(o) {
		const i = this.children.indexOf(o);
		if (i < 0) throw new Error('getChildIndex : objet absent');
		return i;
	}
	contains(o) {
		for (; o; o = o.parent) if (o === this) return true;
		return false;
	}
	localBounds(effects = false) {
		let r = super.localBounds();
		for (const e of this.children) {
			if (effects && !e.visible) continue;
			let b = transformRect(e.localBounds(effects), e.localMatrix());
			if (b.isEmpty()) continue;
			if (effects && e._filters.length) {
				let mg = 0;
				for (const f of e._filters) mg += margin(f);
				b = b.clone();
				b.inflate(mg, mg);
			}
			r = r.union(b);
		}
		return r;
	}
	isPlain() {
		return !this.children.length && super.isPlain();
	}
	renderContent(dst, clip, m, ct, mode) {
		super.renderContent(dst, clip, m, ct, mode);
		for (const e of this.children) e.renderInto(dst, clip, m, ct);
	}
}

export class MovieClip extends Sprite { }

export class Loader extends Sprite {
	construct() {
		super.construct();
		this.contentLoaderInfo = new (listener(Object))();
		this.content = null;
	}
	load(req) {
		const info = this.contentLoaderInfo;
		const failed = () => info.dispatchEvent({ type: IOErrorEvent.IO_ERROR });
		if (!host.loadImage || !req.url) return;
		const receive = im => {
			const b = new BitmapData(im.width, im.height, true, 0);
			for (let o = 0; o < b.px.length; o += 4) {
				const a = im.data[o + 3];
				for (let c = 0; c < 3; c++) b.px[o + c] = im.data[o + c] * a / 255;
				b.px[o + 3] = a;
			}
			this.addChild(this.content = new Bitmap(b));
			if (im.source) host.photos.push({ ref: new WeakRef(this.content), source: im.source });
			info.dispatchEvent({ type: Event.INIT });
			info.dispatchEvent({ type: Event.COMPLETE });
		};
		const ready = host.readyImage(req.url);
		if (ready) receive(ready);
		else host.loadImage(req.url).then(receive, failed);
	}
}

export const Lib = {
	current: new MovieClip(),
	getURL(req, target = '_blank') {
		host.open(req.url, target);
	},
	getTimer: () => performance.now() | 0,
	attach(name) {
		throw new Error('symbole absent : ' + name);
	},
};
Object.defineProperty(Lib.current, 'stage', { value: new StageFlash(800, 420) });
onReset(() => {
	const { current } = Lib;
	for (const o of [...current.children]) current.removeChild(o);
	current.listeners = new Map();
	current.stage.listeners = new Map();
});
