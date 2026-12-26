import { Game } from '../Game.js';
import { Stage } from '../Stage.js';
import { remove } from '../../common/compat.js';
import { CardFx } from './CardFx.js';

export class Seer extends CardFx {
	static LIST = [];

	construct(ca) {
		Seer.LIST.push(this);
		super.construct(ca);
	}

	update() {
		super.update();
		if( Seer.LIST[0] != this ) return;
		if( Game.me.gtimer % 12 != 0 ) return;
		let id = 0;
		for (const pos of Game.me.nextPos){
			const p = Stage.me.getPart("onde_slow",Stage.DP_BG);
			p.x = pos.x;
			p.y = pos.y;
			p.sprite.alpha = 1/(id+1);
			p.updatePos();
			id++;
			if( id == Seer.LIST.length ) break;
		}
	}

	kill() {
		remove(Seer.LIST, this);
		super.kill();
	}
}
