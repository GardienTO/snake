import { Num } from '../../mt/Lib.js';
import { Game } from '../Game.js';
import { CardFx } from './CardFx.js';
import { fields } from '../../common/compat.js';

export class Globe extends CardFx {
	static {
		fields(this, {
			angle: NaN,
			sum: NaN,
		});
	}

	construct(ca) {
		super.construct(ca);
		this.angle = this.sn.angle;
		this.sum = 0;
	}

	update() {
		super.update();

		const da = Num.hMod(this.sn.angle-this.angle, 3.14);
		this.angle = this.sn.angle;
		this.sum += da;

		const lim = 6.28;
		if( this.sum > lim ) {
			this.sum -= lim;
			this.incTime(1);
		}
		if( this.sum <= -lim ) {
			this.sum += lim;
			this.incTime(-1);
		}
	}

	incTime(inc) {
		Game.me.gtimer += 50 * inc;
		if( Game.me.gtimer < 0 ) Game.me.gtimer = 0;
		this.card.fxUse();
	}
}
