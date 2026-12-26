import { Game } from '../Game.js';
import { fields, int } from '../../common/compat.js';
import { Fx } from '../Fx.js';

export class Exit extends Fx {
	static {
		fields(this, {
			step: 0,
			timer: 0,
			multi: null,
		});
	}

	construct(multi) {
		super.construct();
		this.multi = multi;
		Game.me.stopPlay();
		this.timer = 0;
		this.step = 0;
	}

	update() {
		this.timer++;
		switch(this.step) {
			case 0: {
				const coef = this.timer / 20;
				this.sn.fxGlow(coef);

				if( this.timer == 20 ) {
					if( this.multi != null ){
						const dif = int(Game.me.score * this.multi );
						Game.me.incScore(dif, this.sn.x, this.sn.y);
					}

					this.sn.fxAllSparkDust();
					this.sn.kill();
					this.step++;
				}
				break;
			}
			case 1:
				if( this.timer > 20 ) Game.me.endGame();
				break;
		}
	}
}
