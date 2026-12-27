import { Bitmap, BitmapData, BlendMode, ColorMatrixFilter, ColorTransform, Matrix, Point, Rectangle, Sprite, between, host, onReset, track } from '../flash/index.js';
import { Obj, int, random, remove } from '../common/compat.js';
import { Col, Num } from '../mt/Lib.js';

// Bibliothèque pix de Motion Twin : planches d'images, animations, particules, textes en pixels

class Frame {
	constructor(texture, x, y, width, height, swapX = false, swapY = false, rot = null) {
		this.texture = texture;
		this.x = x;
		this.y = y;
		this.width = width;
		this.height = height;
		this.swapX = swapX;
		this.swapY = swapY;
		this.rot = rot;
		this.rect = new Rectangle(x, y, width, height);
		this.ddx = this.ddy = 0;
	}
	slice(x, y, w, h) {
		return new Frame(this.texture, this.x + x, this.y + y, w, h, this.swapX, this.swapY, this.rot);
	}
	drawAt(bmp, x, y) {
		bmp.copyPixels(this.texture, this.rect, new Point(int(x), int(y)));
	}
}

class Anim {
	constructor(store) {
		this.store = store;
		this.timeline = [0];
		this.cursor = 0;
		this.playSpeed = 1;
		this.loop = true;
		this.onFinish = () => { };
	}
	update() {
		const n = this.timeline.length;
		this.cursor += this.playSpeed;
		if (this.cursor >= n) {
			if (this.loop) this.cursor -= n;
			else {
				this.cursor = n - 1;
				this.playSpeed = 0;
			}
			this.onFinish();
		}
		if (this.cursor < 0) {
			if (this.loop) this.cursor += n;
			else {
				this.cursor = 0;
				this.playSpeed = 0;
			}
			this.onFinish();
		}
	}
	play(v = 1) {
		this.playSpeed = v;
	}
	stop() {
		this.play(0);
	}
	reverse() {
		this.playSpeed = -this.playSpeed;
		this.cursor = this.timeline.length - (1 + this.cursor);
	}
	goto(n) {
		this.cursor = n;
	}
	gotoRandom() {
		this.cursor = random(this.timeline.length);
	}
	getCurrentFrame() {
		return this.store.get(this.timeline[int(this.cursor)]);
	}
}

export class Store extends Obj {
	construct(texture) {
		this.texture = texture;
		this.frames = [];
		this.ddx = this.ddy = 0;
		this.lastIndex = 0;
		this.index = new Map();
		this.timelines = new Map();
	}
	addIndex(name) {
		this.index.set(name, this.frames.length);
		this.lastIndex = this.frames.length;
	}
	addFrame(x, y, w, h, swapX = false, swapY = false, rot = null) {
		const f = new Frame(this.texture, x, y, w, h, swapX, swapY, rot);
		f.ddx = this.ddx;
		f.ddy = this.ddy;
		this.frames.push(f);
		return f;
	}
	slice(x, y, w, h, xmax = 1, ymax = 1, swapX = false, swapY = false, rot = null) {
		for (let j = 0; j < ymax; j++) for (let i = 0; i < xmax; i++) this.addFrame(x + i * w, y + j * h, w, h, swapX, swapY, rot);
	}
	addAnim(name, frames, pace = null, directions = 1) {
		const t = [];
		frames.forEach((f, i) => {
			const n = pace ? pace[Math.min(i, pace.length - 1)] : 1;
			for (let k = 0; k < n; k++) t.push(f + this.lastIndex);
		});
		if (directions > 1) for (let i = 0; i < directions; i++) this.timelines.set(name + '_' + i, t);
		else this.timelines.set(name, t);
	}
	getAnim(name) {
		const a = new Anim(this);
		a.timeline = this.timelines.get(name);
		return a;
	}
	get(id = null, name = null) {
		if (typeof id === 'string') return this.frames[this.index.get(id)];
		return this.frames[(id ?? 0) + (name != null ? this.index.get(name) : 0)];
	}
}

export class Font extends Store {
	construct(bmp, ww, hh, x = 0, y = 0, xmax = 10, ymax = 4) {
		this.ww = ww;
		this.hh = hh;
		super.construct(bmp);
		this.slice(x, y, ww, hh, xmax, ymax);
		this.specials = [];
	}
	setSpecialChar(ch, id) {
		this.specials[ch.charCodeAt(0)] = id;
	}
	getChar(c) {
		if (this.specials[c] != null) return this.get(this.specials[c]);
		if (c >= 48 && c < 58) return this.get(c - 48);
		if (c >= 97 && c < 123) return this.get(10 + c - 97);
		return this.get(0);
	}
}

export class Element extends Sprite {
	construct() {
		super.construct();
		this.frameAlignX = this.frameAlignY = 0.5;
		this.currentFrame = null;
		this.store = null;
	}
	setAlign(x, y) {
		this.frameAlignX = x;
		this.frameAlignY = y;
	}
	pxx() {
		this.x = Math.round(this.x);
		this.y = Math.round(this.y);
	}
	kill() {
		if (this.parent != null) this.parent.removeChild(this);
	}
	drawFrame(f, ax = null, ay = null) {
		if (ax != null) this.frameAlignX = ax;
		if (ay != null) this.frameAlignY = ay;
		const x = f.ddx - int(f.width * this.frameAlignX);
		const y = f.ddy - int(f.height * this.frameAlignY);
		let sx = f.x, sy = f.y;
		const m = new Matrix(1, 0, 0, 1, x, y);
		// Le miroir se fait autour de l'origine, comme la matrice du remplissage d'origine
		if (f.swapX) {
			m.a = -1;
			m.tx = x + f.width;
			sx = f.x - 2 * x - f.width;
		}
		if (f.swapY) {
			m.d = -1;
			m.ty = y + f.height;
			sy = f.y - 2 * y - f.height;
		}
		if (f.rot != null) m.rotate(f.rot);
		this.graphics.clear();
		this.graphics.image(f.texture, sx, sy, f.width, f.height, m);
		this.currentFrame = f;
	}
	clear() {
		this.frameAlignX = this.frameAlignY = 0.5;
		this.graphics.clear();
		this.currentFrame = null;
		this.blendMode = BlendMode.NORMAL;
		this.transform.colorTransform = new ColorTransform();
		this.scaleX = this.scaleY = 1;
		this.rotation = 0;
		this.alpha = 1;
		this.x = this.y = -100;
		this.visible = true;
		this.filters = [];
		this._pose = null;
	}
}

export class PixSprite extends Element {
	static all = [];

	construct() {
		super.construct();
		PixSprite.all.push(this);
		this.snapPix = true;
		this.anim = this.chain = null;
	}
	update() {
		if (this.anim != null) {
			this.anim.update();
			if (this.visible && this.anim != null) {
				const f = this.anim.getCurrentFrame();
				if (f !== this.currentFrame) this.drawFrame(f);
			}
		}
		if (this.snapPix) this.pxx();
	}
	setAnim(a, loop = true) {
		this.anim = a;
		if (a == null) return;
		a.loop = loop;
		this.drawFrame(a.getCurrentFrame());
	}
	next() {
		this.setAnim(this.chain.shift());
		if (this.chain.length > 0) this.anim.onFinish = () => this.next();
	}
	kill() {
		remove(PixSprite.all, this);
		super.kill();
	}
	clear() {
		super.clear();
		this.anim = this.chain = null;
		this.snapPix = true;
	}
}

export class PixPart extends PixSprite {
	construct() {
		super.construct();
		this.xx = this.yy = this.vx = this.vy = this.weight = 0;
		this.frict = 1;
		this.fadeLimit = 10;
		this.fadeType = 0;
		this.timer = this.sleep = this.ground = this.onDeath = null;
	}
	updatePos() {
		this.x = this.xx;
		this.y = this.yy;
	}
	setPos(x, y) {
		this.xx = x;
		this.yy = y;
		this.updatePos();
	}
	setGround(y, frx = 1, fry = 0.5) {
		this.ground = { y, frx, fry };
	}
	update() {
		if (this.sleep != null) {
			if (--this.sleep <= 0) {
				this.sleep = null;
				this.visible = true;
			}
			return;
		}
		this.vy += this.weight;
		this.vx *= this.frict;
		this.vy *= this.frict;
		this.xx += this.vx;
		this.yy += this.vy;
		if (this.ground != null && this.yy >= this.ground.y) {
			this.yy = this.ground.y;
			this.vx *= this.ground.frx;
			this.vy *= -this.ground.fry;
		}
		this.updatePos();
		if (this.timer != null) {
			this.timer--;
			if (this.timer < this.fadeLimit) {
				const c = this.timer / this.fadeLimit;
				if (this.fadeType === 1) this.alpha = c;
				else if (this.fadeType === 2) this.scaleX = this.scaleY = c;
				else if (this.fadeType === 3) this.visible = this.timer % 4 < 2;
				else if (this.fadeType === 4) Col.setColor(this, 0, int(255 * (1 - c)));
			}
			if (this.timer <= 0) this.kill();
		}
		super.update();
	}
	kill() {
		if (this.onDeath != null) this.onDeath();
		super.kill();
	}
}

export class PixText extends PixSprite {
	construct(font) {
		super.construct();
		this.font = font;
		this.chars = [];
		this.ec = font.ww;
		this.align = 0;
		this.coef = 0;
		this.fx = null;
	}
	update() {
		const f = this.fx;
		if (f == null) return;
		if (f.type === 'wave') {
			f.t = (f.t + f.speed) % 628;
			let d = f.t;
			for (const c of this.chars) {
				const k = Math.sin(d * 0.01);
				c.e.x = c.bx + k * f.ax;
				c.e.y = c.by + k * f.ay;
				c.e.pxx();
				d += f.gap;
			}
			f.ax *= f.frict;
			f.ay *= f.frict;
			if (Math.abs(f.ax) < 0.1 && Math.abs(f.ay) < 0.1) this.fx = null;
			return;
		}
		this.coef = Num.mm(0, this.coef + f.step, 1);
		this.visible = true;
		for (const c of this.chars) {
			if (f.type === 'squeeze') {
				c.e.x = c.bx * this.coef;
				c.e.y = c.by * this.coef;
				c.e.pxx();
			} else c.e.scaleX = c.e.scaleY = this.coef;
		}
	}
	squeeze(step = -0.1) {
		this.coef = step > 0 ? 0 : 1;
		this.fx = { type: 'squeeze', step };
	}
	setWave(ax = 0, ay = 4, speed = 50, gap = 80, frict = 1) {
		this.coef = 0;
		this.fx = { type: 'wave', t: 0, speed, ax, ay, gap, frict };
	}
	fadeScale(step = 0.1) {
		this.coef = step > 0 ? 0 : 1;
		if (this.coef === 0) this.visible = false;
		this.fx = { type: 'size', step };
	}
	setText(str) {
		while (this.chars.length > 0) this.chars.pop().e.kill();
		let x = -str.length * this.ec * this.align;
		for (const ch of str) {
			const e = new Element();
			e.drawFrame(this.font.getChar(ch.charCodeAt(0)));
			e.x = x + this.ec * 0.5;
			this.addChild(e);
			x += this.ec;
			this.chars.push({ e, bx: e.x, by: e.y });
		}
	}
	kill() {
		for (const c of this.chars) c.e.kill();
		super.kill();
	}
}

export class Extendable extends Sprite {
	construct(fr, ww, hh) {
		this.ww = ww;
		this.hh = hh;
		super.construct();
		const piece = i => {
			const e = new Element();
			e.drawFrame(fr.slice(ww * i, 0, ww, hh), 0, 0);
			this.addChild(e);
			return e;
		};
		this.left = piece(0);
		this.mid = piece(1);
		this.mid.x = ww;
		this.right = piece(2);
	}
	setWidth(w) {
		this.mid.width = int(w);
		this.right.x = this.mid.width + this.ww;
	}
	kill() {
		if (this.parent != null) this.parent.removeChild(this);
	}
}

export class Screen extends Bitmap {
	static me = null;

	construct(trg, w, h, scale = 1) {
		Screen.me = this;
		super.construct();
		this.trg = trg;
		this.scale = scale;
		this.bitmapData = new BitmapData(int(w / scale), int(h / scale), false, 0);
		this.scaleX = this.scaleY = scale;
		this.nextFilters = [];
		this.moving = [];
		this.fresh = false;
	}
	update() {
		const filters = this.nextFilters;
		this.nextFilters = [];
		// Onglet caché : personne ne regarde
		if (host.hidden) return;
		this.moving = [];
		this.effects = filters;
		if (!host.smooth) return this.draw();
		this.moving = track(this.trg);
		this.fresh = true;
	}
	draw() {
		const b = this.bitmapData;
		b.fillRect(b.rect, 0xFFFF0000);
		b.draw(this.trg);
		for (const f of this.effects) b.applyFilter(b, b.rect, new Point(0, 0), f);
	}
	// Image à la fraction k du pas en cours ; faux si celle déjà dessinée est encore bonne
	show(k) {
		if (!this.fresh && !this.moving.length) return false;
		this.fresh = false;
		between(this.moving, k, () => this.draw());
		return true;
	}
	setColorMatrix(m, c) {
		const id = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
		this.nextFilters.push(new ColorMatrixFilter(id.map((v, i) => v * (1 - c) + m[i] * c)));
	}
	kill() {
		this.bitmapData.dispose();
		if (this.parent != null) this.parent.removeChild(this);
	}
}

onReset(() => {
	PixSprite.all.length = 0;
	Screen.me = null;
});
