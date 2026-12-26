import { Game } from '../Game.js';
import { CardFx } from './CardFx.js';
import { fields } from '../../common/compat.js';

export class Chrono extends CardFx {
	static {
		fields(this, {
			time: 0,
			action: null,
		});
	}

	construct(ca, seconds, f) {
		super.construct(ca);
		this.time = seconds*1000;
		this.action = f;
	}

	update() {
		super.update();
		if( Game.me.getTime() > this.time ) {
			this.card.flip();
			this.kill();
			this.action();
		}
	}
}
