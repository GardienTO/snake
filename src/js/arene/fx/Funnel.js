import { Game } from '../Game.js';
import { CardType } from '../../common/CardType.js';
import { FruitToTarget } from './FruitToTarget.js';
import { CardFx } from './CardFx.js';

export class Funnel extends CardFx {
	update() {
		super.update();
		const a = [];
		for (const fr of Game.me.fruits) if (!fr.dummy) a.push(fr);

		let max = 12;
		if ( Game.me.have(CardType.SOAP) ) max >>= 1;

		if( a.length >= max ) {
			this.card.fxUse();
			for (const fr of a) new FruitToTarget(fr, 8,this.sn);
		}
	}
}
