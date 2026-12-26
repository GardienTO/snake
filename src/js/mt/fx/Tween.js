import { Maths } from '../../common/maths.js';
import { Tween2 } from '../Lib.js';
import { bind, fields, int } from '../../common/compat.js';
import { MtFx } from './Fx.js';

export class Tween extends MtFx {
	static {
		fields(this, {
			sin: null,
			root: null,
			speed: NaN,
			fitPix: false,
			tw: null,
			f: null,
		});
	}

	construct(mc, ex, ey, sp = 0.1, sx, sy, pManager) {
		super.construct(pManager);
		this.root = mc;
		this.speed = sp;
		if( sx == null ) sx = this.root.x;
		if( sy == null ) sy = this.root.y;
		this.tw = new Tween2(sx, sy, ex, ey);
		this.f = bind(this.tw, this.tw.getPos);
	}

	update() {
		this.coef = Math.min(this.coef + this.speed, 1);
		const c = this.curve(this.coef);
		const p = this.f(c);
		if( this.sin != null ) {
			const cc = Maths.sin(c * 3.14);
			p.x += this.sin.dx * cc;
			p.y += this.sin.dy * cc;
		}

		this.root.x = p.x;
		this.root.y = p.y;
		if( this.fitPix ) {
			this.root.x = int(this.root.x);
			this.root.y = int(this.root.y);
		}

		if( this.coef == 1 ) this.kill();
	}

	setSin(pow,a = -1.57) {
		this.sin = { dx:Maths.cos(a)*pow, dy:Maths.sin(a)*pow };
	}
}
