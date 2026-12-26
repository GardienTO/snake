import { Game } from '../Game.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class ShieldBoost extends Fx {
	static {
		fields(this, {
			timer: NaN,
		});
	}
	static INC = 0.05;

	construct(ammount = 1.0) {
		super.construct();
		this.timer = ammount/ShieldBoost.INC;
	}

	update() {
		super.update();
		Game.me.incShield(ShieldBoost.INC);
		if( this.timer-- <= 0 ) this.kill();
	}
}
