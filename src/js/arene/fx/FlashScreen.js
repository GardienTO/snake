import { Game } from '../Game.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';
import { Cs } from '../Cs.js';

export class FlashScreen extends Fx{
	static {
		fields(this, {
			matrix: null,
			coef: NaN,
			speed: NaN,
		});
	}

	construct(sp = 0.1, m ) {
		if( m == null ) {
			m = [
				0,0,0,0,255,
				0,0,0,0,255,
				0,0,0,0,255,
				0,0,0,1,0.0,
			];
		}

		super.construct();
		this.speed = sp;
		this.coef = 1.0;
		this.matrix = m;
		this.maj();
	}

	update() {
		this.coef = Math.max(this.coef - this.speed, 0);
		this.maj();
		if( this.coef == 0 ) this.kill();
	}

	maj() {
		if( !Game.me.willDraw || !Cs.option("flashes", true) ) return;
		Game.me.screen.setColorMatrix(this.matrix, this.coef);
	}
}
