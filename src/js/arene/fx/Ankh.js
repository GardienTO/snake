import { Game } from '../Game.js';
import { fields, int } from '../../common/compat.js';
import { Col } from '../../mt/Lib.js';
import { CardType } from '../../common/CardType.js';
import { FlashScreen } from './FlashScreen.js';
import { Fx } from '../Fx.js';

export class Ankh extends Fx {
	static {
		fields(this, {
			timer: 0,
			step: 0,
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
			case 0: {
				const inc = int( Math.max( 255 -this.sn.queue.length*20, 0) );
				Col.setColor( Game.me.screen, 0, inc );
				if( this.sn.queue.length == 0 && Game.me.have(CardType.ANKH) ) this.step++;
				break;
			}
			case 1:
				if( Game.me.have(CardType.ANKH)&& this.timer++ == 6 ) this.resurect();
				break;
		}
	}

	resurect() {
		Game.me.getCard(CardType.ANKH).flipOut();
		Col.setColor( Game.me.screen, 0, 0 );
		this.sn.init();
		Game.me.initPlay();
		this.kill();

		const m = [
			0, 1, 1, 0, 0,
			1, 0, 1, 0, 0,
			1, 1, 0, 0, 0,
			0, 0, 0, 1, 0.0,
		];

		new FlashScreen(0.1, m);
	}
}
