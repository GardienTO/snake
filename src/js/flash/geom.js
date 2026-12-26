// Géométrie façon flash.geom

export class Point {
	constructor(x = 0, y = 0) {
		this.x = x;
		this.y = y;
	}
	get length() {
		return Math.sqrt(this.x * this.x + this.y * this.y);
	}
	clone() {
		return new Point(this.x, this.y);
	}
}

export class Rectangle {
	constructor(x = 0, y = 0, width = 0, height = 0) {
		this.x = x;
		this.y = y;
		this.width = width;
		this.height = height;
	}
	get left() { return this.x; }
	get top() { return this.y; }
	get right() { return this.x + this.width; }
	get bottom() { return this.y + this.height; }

	clone() {
		return new Rectangle(this.x, this.y, this.width, this.height);
	}
	isEmpty() {
		return !(this.width > 0 && this.height > 0);
	}
	contains(x, y) {
		return x >= this.x && x < this.right && y >= this.y && y < this.bottom;
	}
	intersects(r) {
		return !this.intersection(r).isEmpty();
	}
	intersection(r) {
		const x = Math.max(this.x, r.x);
		const y = Math.max(this.y, r.y);
		const w = Math.min(this.right, r.right) - x;
		const h = Math.min(this.bottom, r.bottom) - y;
		return w > 0 && h > 0 ? new Rectangle(x, y, w, h) : new Rectangle();
	}
	union(r) {
		if (this.isEmpty()) return r.clone();
		if (r.isEmpty()) return this.clone();
		const x = Math.min(this.x, r.x);
		const y = Math.min(this.y, r.y);
		return new Rectangle(x, y, Math.max(this.right, r.right) - x, Math.max(this.bottom, r.bottom) - y);
	}
	offset(dx, dy) {
		this.x += dx;
		this.y += dy;
	}
	inflate(dx, dy) {
		this.x -= dx;
		this.y -= dy;
		this.width += dx * 2;
		this.height += dy * 2;
	}
}

export class Matrix {
	constructor(a = 1, b = 0, c = 0, d = 1, tx = 0, ty = 0) {
		this.a = a;
		this.b = b;
		this.c = c;
		this.d = d;
		this.tx = tx;
		this.ty = ty;
	}
	clone() {
		return new Matrix(this.a, this.b, this.c, this.d, this.tx, this.ty);
	}
	concat(m) {
		const { a, b, c, d, tx, ty } = this;
		this.a = a * m.a + b * m.c;
		this.b = a * m.b + b * m.d;
		this.c = c * m.a + d * m.c;
		this.d = c * m.b + d * m.d;
		this.tx = tx * m.a + ty * m.c + m.tx;
		this.ty = tx * m.b + ty * m.d + m.ty;
	}
	translate(x, y) {
		this.tx += x;
		this.ty += y;
	}
	scale(sx, sy) {
		this.a *= sx;
		this.c *= sx;
		this.tx *= sx;
		this.b *= sy;
		this.d *= sy;
		this.ty *= sy;
	}
	rotate(angle) {
		const c = Math.cos(angle);
		const s = Math.sin(angle);
		this.concat(new Matrix(c, s, -s, c, 0, 0));
	}
	invert() {
		const { a, b, c, d, tx, ty } = this;
		const det = a * d - b * c;
		if (!det) {
			this.a = this.b = this.c = this.d = this.tx = this.ty = 0;
			return;
		}
		this.a = d / det;
		this.b = -b / det;
		this.c = -c / det;
		this.d = a / det;
		this.tx = (c * ty - d * tx) / det;
		this.ty = (b * tx - a * ty) / det;
	}
	transformPoint(p) {
		return new Point(p.x * this.a + p.y * this.c + this.tx, p.x * this.b + p.y * this.d + this.ty);
	}
	// Dégradés : carré de référence de 1638,4 unités, centré
	createGradientBox(w, h, rotation = 0, tx = 0, ty = 0) {
		const c = Math.cos(rotation);
		const s = Math.sin(rotation);
		this.a = c * w / 1638.4;
		this.b = s * h / 1638.4;
		this.c = -s * w / 1638.4;
		this.d = c * h / 1638.4;
		this.tx = tx + w / 2;
		this.ty = ty + h / 2;
	}
}

export class ColorTransform {
	constructor(rm = 1, gm = 1, bm = 1, am = 1, ro = 0, go = 0, bo = 0, ao = 0) {
		this.redMultiplier = rm;
		this.greenMultiplier = gm;
		this.blueMultiplier = bm;
		this.alphaMultiplier = am;
		this.redOffset = ro;
		this.greenOffset = go;
		this.blueOffset = bo;
		this.alphaOffset = ao;
	}
	get color() {
		return (this.redOffset & 255) << 16 | (this.greenOffset & 255) << 8 | this.blueOffset & 255;
	}
	set color(c) {
		this.redMultiplier = this.greenMultiplier = this.blueMultiplier = 0;
		this.redOffset = c >> 16 & 255;
		this.greenOffset = c >> 8 & 255;
		this.blueOffset = c & 255;
	}
	clone() {
		return new ColorTransform(this.redMultiplier, this.greenMultiplier, this.blueMultiplier, this.alphaMultiplier,
			this.redOffset, this.greenOffset, this.blueOffset, this.alphaOffset);
	}
	isNeutral() {
		return this.redMultiplier === 1 && this.greenMultiplier === 1 && this.blueMultiplier === 1 && this.alphaMultiplier === 1
			&& !this.redOffset && !this.greenOffset && !this.blueOffset && !this.alphaOffset;
	}
	concat(m) {
		this.redOffset += this.redMultiplier * m.redOffset;
		this.greenOffset += this.greenMultiplier * m.greenOffset;
		this.blueOffset += this.blueMultiplier * m.blueOffset;
		this.alphaOffset += this.alphaMultiplier * m.alphaOffset;
		this.redMultiplier *= m.redMultiplier;
		this.greenMultiplier *= m.greenMultiplier;
		this.blueMultiplier *= m.blueMultiplier;
		this.alphaMultiplier *= m.alphaMultiplier;
	}
}
