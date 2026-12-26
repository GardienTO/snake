import { Snk } from '../../common/Snk.js';
import { Game } from '../Game.js';
import { fields, int } from '../../common/compat.js';
import { Fx } from '../Fx.js';

export class Watch extends Fx{
	static {
		fields(this, {
			matrix: null,
			coef: NaN,
			parc: NaN,
		});
	}

	construct( ) {
		super.construct();
		this.coef = 0;
		this.sn.freeze = true;
		this.parc = 0;

		const a = 0.3;
		const b = 0.1;
		const c = 0.6;
		this.matrix = [
			a, b, c, 0, 0,
			a, b, c, 0, 0,
			a, b, c, 0, 0,
			0, 0, 0, 1, 0,
		];
	}

	update() {
		super.update();
		this.coef = Math.min(this.coef + 0.01, 1);

		const cc = Snk.sin(this.coef * 3.14);
		this.parc += cc*2;
		while( this.parc > 0 ) {
			this.sn.back();
			this.parc--;
		}

		Game.me.screen.setColorMatrix(this.matrix, cc);

		Game.me.gtimer -= 1+int(cc*5);
		if( Game.me.gtimer < 0 ) Game.me.gtimer = 0;

		if( this.coef == 1 || this.sn.trq.length < 5 ) {
			this.sn.freeze = false;
			this.kill();
		}
	}
}
