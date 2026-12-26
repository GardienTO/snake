import { Snk } from '../../common/Snk.js';
import { Stage } from '../Stage.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class Soap extends Fx {
	static {
		fields(this, {
			coef: NaN,
		});
	}

	static ACTIVE = false;

	static speedCoef = NaN;

	construct() {
		if( Soap.ACTIVE ) return;
		super.construct();

		Soap.ACTIVE = true;
		this.coef = 0;
		Soap.speedCoef = 1.0;
	}

	update() {
		super.update();

		this.coef = Math.min(this.coef + 0.1, 1);
		Soap.speedCoef = 1 + Snk.sin(this.coef*3.14)*2;

		const ray = 4;
		const p = Stage.me.getPart("soap");
		Stage.me.dm.add(p.sprite, Stage.DP_UNDER_FX);
		p.x = this.sn.x + (Math.random() * 2 - 1) * ray;
		p.y = this.sn.y + (Math.random() * 2 - 1) * ray;
		p.randMirror();
		p.updatePos();

		if( this.coef == 1 || this.sn.dead ) this.kill();
	}

	kill() {
		super.kill();
		Soap.ACTIVE = false;
	}
}
