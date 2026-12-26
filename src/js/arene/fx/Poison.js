import { fields, int } from '../../common/compat.js';
import { AssBlood } from './AssBlood.js';
import { Game } from '../Game.js';
import { Fx } from '../Fx.js';

export class Poison extends Fx {
	static {
		fields(this, {
			timer: 0,
			cycle: 0,
		});
	}

	static MULTI = 20;

	construct() {
		super.construct();
		this.timer = 0;
		this.cycle = 18*Poison.MULTI;
	}

	update() {
		if( this.sn.dead) {
			this.kill();
			return;
		}

		if ( this.timer++ == int(this.cycle / Poison.MULTI ) ) {
			this.cycle--;
			this.sn.explode(10);
			new AssBlood(1);
			this.timer = 0;
		}
		if ( this.sn.length <= 0 ) {
			this.kill();
			Game.me.gameover();
		}
	}
}
