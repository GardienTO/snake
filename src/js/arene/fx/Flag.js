import { Cs } from '../Cs.js';
import { Filt } from '../../mt/Lib.js';
import { Game } from '../Game.js';
import { fields, int } from '../../common/compat.js';
import { CardFx } from './CardFx.js';

export class Flag extends CardFx {
	static {
		fields(this, {
			field: null,
			score: 0,
			step: 0,
		});
	}
	static me = null;

	construct(ca) {
		super.construct(ca);
		Flag.me = this;

		this.field = Cs.getField(0xFFFFFF, 8, -1);

		this.card.gfx.illus.addChild(this.field);

		Filt.glow(this.field, 2, 4, 0);

		this.step = 0;
	}

	update() {
		super.update();

		if( this.step == 1 ) this.majScore();
	}

	bet() {
		this.score = Game.me.score;
		this.majScore();
		this.card.removeAction();
		this.step = 1;
		this.card.fxUse();
	}

	majScore() {
		const sc = 2 * this.score-Game.me.score;
		this.field.text = String(sc);
		this.field.x = -int(this.field.textWidth * 0.5);
		if ( sc < 0 ) {
			this.field.visible = false;
			this.card.flipOut();
			this.card.cash(this.score);
			this.kill();
		}
	}

	kill() {
		super.kill();
		Flag.me = null;
		this.field.parent.removeChild(this.field);
	}
}
