import { Game } from '../Game.js';
import { Fx } from '../Fx.js';

export class Retro extends Fx {
	construct() {
		super.construct();
	}

	update() {
		super.update();

		Game.me.gtimer -= 20;
		if( Game.me.gtimer <= 0 ) {
			Game.me.gtimer = 0;
			this.kill();
		}
	}
}
