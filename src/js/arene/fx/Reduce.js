import { Snake } from '../Snake.js';
import { Stage } from '../Stage.js';
import { fields, random } from '../../common/compat.js';
import { Fx } from '../Fx.js';

export class Reduce extends Fx{
	static {
		fields(this, {
			quant: NaN,
			spc: NaN,
		});
	}

	construct(q, c) {
		super.construct();
		this.quant = q;
		this.spc = c;
	}

	update() {
		super.update();
		this.quant -= this.spc;
		this.sn.length -= this.spc;
		if( this.sn.length < Snake.MINIMUM_LENGTH && !this.sn.dead ) this.sn.length = Snake.MINIMUM_LENGTH;

		const o = this.sn.getRingData(this.sn.length);
		const p = Stage.me.getPart("spark_onde");
		p.x = o.ring.x + random(10) - 5;
		p.y = o.ring.y + random(10) - 5;
		p.weight = -(0.1 + Math.random() * 0.1);
		if( this.quant <= 0 || this.sn.length == Snake.MINIMUM_LENGTH ) this.kill();
	}

	spark() {
	}
}
