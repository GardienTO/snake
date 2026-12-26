import { Game } from '../Game.js';
import { CardType } from '../../common/CardType.js';
import { CardFx } from './CardFx.js';
import { fields } from '../../common/compat.js';

export class Fertilizer extends CardFx {
	static {
		fields(this, {
			timer: 0,
		});
	}
	construct(ca) {
		super.construct(ca);
		this.timer = 20;
	}

	update() {
		const min = 3;
		if( this.timer-- < 0 && Game.me.getTime() >= min * 60 * 1000 ) {
			Game.me.getCard(CardType.FERTILIZER).flipOut();
			Game.me.incFrutipower(25);
			this.kill();
		}
		super.update();
	}
}
