import { fields, int } from '../../common/compat.js';
import { Stage } from '../Stage.js';
import { Fx } from '../Fx.js';

export class IncHeight extends Fx{
	static {
		fields(this, {
			timer: 0,
			coef: NaN,
			inc: NaN,
		});
	}

	construct(hh,t = 10) {
		super.construct();
		this.timer = t;
		this.inc = hh / t;
		this.coef = 0;
	}

	update() {
		this.coef += this.inc;
		const scroll = int(this.coef);
		if( scroll != 0 ){
			Stage.me.incSize(0,scroll);
			this.coef -= scroll;
		}
		if( this.timer-- == 0 ) this.kill();
	}
}
