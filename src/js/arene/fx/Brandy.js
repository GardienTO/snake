import { Maths } from '../../common/maths.js';
import { Reduce } from './Reduce.js';
import { Game } from '../Game.js';
import { ControlType } from '../../common/Protocol.js';
import { Stage } from '../Stage.js';
import { fields, random } from '../../common/compat.js';
import { Fx } from '../Fx.js';

export class Brandy extends Fx {
	static {
		fields(this, {
			turn: NaN,
			timer: 0,
		});
	}

	static DECAL = { x:0.0, y:0.0 };
	static TIME = 80;

	construct() {
		super.construct();
		this.timer = Brandy.TIME;
		this.turn = 0;
		new Reduce(50, 5);
	}

	update() {
		super.update();

		switch(Game.me.controlType) {
			case ControlType.CT_MOUSE: {
				const coef = 1 - this.timer / Brandy.TIME;
				const ray = Maths.sin(coef * 3.14)*60;
				const angle = (this.timer * 20) % 628;
				Brandy.DECAL.x = Maths.cos(angle*0.01) * ray;
				Brandy.DECAL.y = Maths.sin(angle*0.01) * ray;
				break;
			}

			default: break;
		}
		this.turn += (Game.me.seed.rand() * 2 - 1) * 0.02;
		this.turn *= 0.95;
		this.sn.angle += this.turn;

		if( Game.me.gtimer % 4 == 0 ) {
			const p = Stage.me.getPart("bubble");
			p.x = this.sn.x + random(11)-5;
			p.y = this.sn.y + random(11)-8;
			p.weight = -0.2;
			p.vy = -1;
			p.frict = 0.92;
		}
		if ( this.timer-- < 0 ) this.kill();
	}

	kill() {
		super.kill();
		Brandy.DECAL.x = 0;
		Brandy.DECAL.y = 0;
	}
}
