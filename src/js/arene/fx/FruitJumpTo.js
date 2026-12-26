import { Maths } from '../../common/maths.js';
import { Tween2 } from '../../mt/Lib.js';
import { Stage } from '../Stage.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class FruitJumpTo extends Fx {
	static {
		fields(this, {
			coef: NaN,
			spc: NaN,
			fr: null,
			tw: null,
		});
	}

	construct(fr,tx,ty) {
		super.construct();
		this.fr = fr;

		this.tw = new Tween2(fr.x, fr.y, tx, ty);
		this.coef = 0;
		fr.dummy = true;

		const speed = 4;
		this.spc = speed / this.tw.getDist();

		Stage.me.dm.over(fr.sprite);
	}

	update() {
		super.update();

		this.coef = Math.min(this.coef + this.spc, 1);
		const p = this.tw.getPos(this.coef);
		this.fr.setPos(p.x, p.y);

		const hh = 20 + 1 / this.spc;
		this.fr.z = -Maths.sin(this.coef * 3.14)*hh;

		if ( this.coef == 1 ) {
			this.fr.dummy = false;
			this.kill();
		}
	}
}
