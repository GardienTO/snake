import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class CardFx extends Fx {
	static {
		fields(this, {
			card: null,
		});
	}

	construct(ca) {
		this.card=ca;
		super.construct();
	}

	update() {
		super.update();
		if ( !this.card.active ) this.vanish();
	}

	vanish() {
		this.kill();
	}
}
