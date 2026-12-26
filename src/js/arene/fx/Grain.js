import { Part } from '../Part.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Game } from '../Game.js';
import { CardType } from '../../common/CardType.js';
import { fields, int, remove } from '../../common/compat.js';
import { Fruit } from '../Fruit.js';
import { Fx } from '../Fx.js';

export class Grain extends Fx {
	static {
		fields(this, {
			list: null,
		});
	}

	construct(sx,sy,max = 16) {
		super.construct();
		this.list = [];
		for (let i = 0, iMax = max; i < iMax; i++) {
			const p = Part.get();
			p.sprite.drawFrame(Gfx.fx.get(0, "grain"));
			Stage.me.dm.add(p.sprite, Stage.DP_FRUITS);
			p.x = sx;
			p.y = sy;
			p.launch( i / max * 6.28, Game.me.seed.rand() * 5, -(2 + Game.me.seed.rand() * 3) );
			p.weight = 0.2;
			p.dropShade();
			p.frict = 0.96;

			const o = { part:p, timer:0, max:40 + Game.me.seed.random(600) };
			this.list.push(o);
			if( Game.me.have(CardType.BUCKET) ) o.max = 20 + Game.me.seed.random(40);
		}
	}

	update() {
		const a = this.list.slice();
		const inc = 1 + Game.me.numCard(CardType.FERTILIZER)*3;
		for (const o of a) {
			if( o.part.z <-1 ) continue;
			o.timer+=inc;
			const c = Math.min( o.timer / o.max, 1);
			if( c == 1 ) {
				this.spawnFruit(o);
				continue;
			}
			const fr = int( c * 5 );
			o.part.sprite.drawFrame(Gfx.fx.get(fr, "grain"));
		}
	}
	spawnFruit(o) {
		remove(this.list, o);
		o.part.kill();
		const rank = Game.me.getRandomFruitRank();
		const fr = Fruit.get(rank);
		fr.x = o.part.x;
		fr.y = o.part.y;
		fr.updatePos();
		fr.specialSpawn();
	}
}
