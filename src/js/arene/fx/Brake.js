import { Fx } from '../Fx.js';

export class Brake extends Fx {
	static LIMIT = 30;
	static ACTIVE = false;
	static coef = NaN;
	static timer = 0;

	construct() {
		Brake.timer = 200;
		if( Brake.ACTIVE ) return;
		Brake.coef = 1;
		super.construct();
		Brake.ACTIVE = true;
	}

	update() {
		super.update();
		let ta = 0.5;
		if( Brake.timer-- < 0 ) ta = 1;
		Brake.coef += (ta - Brake.coef) * 0.1;
		if( Brake.coef > 0.99 )this.kill();
	}

	kill() {
		Brake.ACTIVE = false;
		super.kill();
	}
}
