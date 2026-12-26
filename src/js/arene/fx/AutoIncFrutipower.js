import { Game } from '../Game.js';
import { CardFx } from './CardFx.js';
import { fields } from '../../common/compat.js';

export class AutoIncFrutipower extends CardFx {
	static {
		fields(this, {
			timer: 0,
			inc: NaN,
		});
	}

	construct(ca, inc) {
		super.construct(ca);
		this.timer = 0;
		this.inc = inc;
	}

	update() {
		this.timer++;
		if(this.timer%10==0) Game.me.incFrutipower( this.inc );
		super.update();
	}
}
