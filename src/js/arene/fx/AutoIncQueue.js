import { CardFx } from './CardFx.js';
import { fields } from '../../common/compat.js';

export class AutoIncQueue extends CardFx {
	static {
		fields(this, {
			timer: 0,
			inc: NaN,
		});
	}

	construct(ca) {
		super.construct(ca);
		this.timer = 0;
	}

	update() {
		this.timer++;
		if (this.timer % 10 == 0) this.sn.length += 2;
		super.update();
	}
}
