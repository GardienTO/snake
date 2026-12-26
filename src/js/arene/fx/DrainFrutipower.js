import { Game } from '../Game.js';
import { Reduce } from './Reduce.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class DrainFrutipower extends Fx {
	static {
		fields(this, {
			timer: NaN,
			type: 0,
		});
	}
	static INC = 1;

	construct(t = 0) {
		super.construct();
		this.type = t;
	}

	update() {
		super.update();
		Game.me.incFrutipower( -1);

		switch(this.type) {
			case 1: if( Game.me.gtimer % 2 == 0 ) Game.me.incScore(750); break;
			case 2:
				new Reduce(10,1);
				break;
		}

		if( Game.me.frutipower == Game.me.getFrutipowerMinimum() || this.sn.dead ) this.kill();
	}
}
