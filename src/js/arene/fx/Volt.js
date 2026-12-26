import { Stage } from '../Stage.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class Volt extends Fx {
	static {
		fields(this, {
			sprite: null,
			coef: NaN,
			spc: NaN,
			rx: NaN,
			ry: NaN,
		});
	}

	construct(sp,rx = 10.0,ry = 10.0,spc = 0.1) {
		super.construct();
		this.spc = spc;
		this.rx = rx;
		this.ry = ry;

		this.sprite = sp;
		this.coef = 0 ;
	}

	update() {
		super.update();

		this.coef = Math.min(this.coef + this.spc, 1);

		if( Math.random() > this.coef ) {
			const p = Stage.me.getPart("volt");
			p.x = this.sprite.x + Math.random()*2*this.rx - this.rx;
			p.y = this.sprite.y + Math.random() * 2 * this.ry - this.ry;
			p.randMirror();
		}

		if( this.coef == 1 ) this.kill();
	}
}
