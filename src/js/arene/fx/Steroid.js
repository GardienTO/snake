import { Game } from '../Game.js';
import { CardType } from '../../common/CardType.js';
import { CardFx } from './CardFx.js';

export class Steroid extends CardFx {
	construct(ca) {
		super.construct(ca);
	}

	update() {
		const min = 3+Game.me.numCard(CardType.ECSTASY);
		if( Game.me.getTime() >= min * 60 * 1000 ) {
			Game.me.getCard(CardType.STEROID).flipOut();
			this.sn.headCollide();
			this.kill();
		}

		super.update();
	}
}
