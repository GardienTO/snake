import { Part } from '../Part.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Game } from '../Game.js';
import { remove } from '../../common/compat.js';
import { Fx } from '../Fx.js';

export class MagicPowder extends Fx {
	static MAX = 0;
	static LIST = [];

	construct(pow) {
		super.construct();
		const max = pow * 3;

		for (let i = 0, iMax = max; i < iMax; i++) {
			const p = Part.get();
			p.sprite.setAnim( Gfx.fx.getAnim("spark_dust_pulse"));
			Stage.me.dm.add(p.sprite, Stage.DP_BG);
			p.launch( Math.random() * 6.28, 0.5 + Math.random() * 5, -(2+Math.random()*3) );
			p.x = this.sn.x;
			p.y = this.sn.y;
			p.weight = 0.1 + Math.random() * 0.3;
			p.ray = 5;
			p.frict = 0.96;
			p.timer = 900 + Game.me.seed.random(900);
			p.sprite.anim.gotoRandom();
			MagicPowder.LIST.push(p);
			MagicPowder.MAX++;
		}
	}

	update() {
		const a = MagicPowder.LIST.slice();
		for (const p of a) if( p.timer < 2 ) {
			remove(MagicPowder.LIST, p);
			MagicPowder.MAX--;
		}

		if( MagicPowder.LIST.length == 0 ) this.kill();
	}
}
