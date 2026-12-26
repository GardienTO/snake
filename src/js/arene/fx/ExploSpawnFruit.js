import { Game } from '../Game.js';
import { Part } from '../Part.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Fruit } from '../Fruit.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class ExploSpawnFruit extends Fx {
	static {
		fields(this, {
			type: null,
		});
	}

	construct(x,y,t,max) {
		this.type = t;
		super.construct();

		for (let i = 0, iMax = max; i < iMax; i++) {
			const a = ((i + Game.me.seed.rand()) / max) * 6.28;
			const speed = 3 + Game.me.seed.rand() * 2;
			const p = Part.get();
			p.sprite.setAnim(Gfx.fx.getAnim("spark_dust_pulse"));
			Stage.me.dm.add(p.sprite, Stage.DP_FX );
			p.launch(a, speed, -(4+Game.me.seed.rand()*2));
			p.x = x;
			p.y = y;
			p.dropShade();
			p.weight = 0.2;
			p.frict = 0.95;
			const me = this;
			p.onGroundBounce = () => { me.bounce(p); };
		}
	}

	update() {
		super.update();
	}

	bounce(p) {
		let rank = Game.me.getRandomFruitRank();
		rank = Fruit.getNearest( rank, this.type);
		const fr = Fruit.get(rank);
		fr.x = p.x;
		fr.y = p.y;
		fr.updatePos();
		fr.specialSpawn();

		p.kill();
	}
}
