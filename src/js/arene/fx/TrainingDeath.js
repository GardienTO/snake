import { Game } from '../Game.js';
import { bind, fields } from '../../common/compat.js';
import { Control } from '../panel/Control.js';
import { Cs } from '../Cs.js';
import { Fx } from '../Fx.js';

export class TrainingDeath extends Fx {
	static {
		fields(this, {
			timer: 0,
			step: 0,
			prec: null,
		});
	}
	construct() {
		super.construct();
		this.step = 0;
		this.timer = 0;
	}

	update() {
		super.update();
		Game.me.timer = 0;

		switch(this.step) {
			case 0:
				if( this.sn.queue.length == 0 ) {
					this.prec = Game.me.action;
					new Control(bind(this, this.reborn));
					this.step++;
				}
				break;
			case 1: break;

			case 2:
				this.timer++;
				if( this.timer == 20 ) {
					this.sn.init();
					Game.me.initPlay();
					this.sn.speed = Cs.SNAKE_SPEED;
					this.kill();
					Game.me.initParams();
				}
				break;
		}
	}

	reborn() {
		Game.me.action = this.prec;
		this.step++;
		this.timer = 0;
	}
}
