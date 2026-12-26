import { Snk } from '../../common/Snk.js';
import { Game } from '../Game.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class Chausson extends Fx {
	static {
		fields(this, {
			matrix: null,
			timer: 0,
		});
	}

	static SLOW = 0.3;
	static DURATION = 50;

	static ACTIVE = false;
	static coef = NaN;

	construct() {
		if( Chausson.ACTIVE ) return;
		super.construct();
		Chausson.ACTIVE = true;
		this.timer = Chausson.DURATION;
		Chausson.coef = 1;

		const a = 0.3;
		const b = 0.1;
		const c = 0.6;
		this.matrix = [
			a, b, c, 0, 50,
			a, b, c, 0, 40,
			a, b, c, 0, 0,
			0, 0, 0, 1, 0,
		];
	}

	update() {
		super.update();
		this.timer--;

		let c = (this.timer / Chausson.DURATION);
		c = 1 - Snk.sin(c * 3.14);
		Chausson.coef = Chausson.SLOW + c * (1 - Chausson.SLOW);

		const cc = Math.min( (1 - c) * 1.5, 1);

		Game.me.screen.setColorMatrix(this.matrix, cc);

		if( this.timer == 0 ) this.kill();
	}

	kill() {
		Chausson.ACTIVE = false;
		super.kill();
	}
}
