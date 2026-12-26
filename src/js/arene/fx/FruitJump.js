import { Game } from '../Game.js';
import { Stage } from '../Stage.js';
import { CardFx } from './CardFx.js';

export class FruitJump extends CardFx {
	update() {
		super.update();

		if( Game.me.gtimer % 4 != 0 ) return;

		for (const fr of Game.me.fruits) {
			if( fr.z == 0 && Game.me.seed.random(20) == 0 ) {
				fr.launch( Game.me.seed.rand() * 6.28, Game.me.seed.rand() * 5, -(1 + Game.me.seed.rand() * 3));

				const p = Stage.me.getPart("onde_slow",Stage.DP_BG);
				p.x = fr.x;
				p.y = fr.y;
			}
		}
	}
}
