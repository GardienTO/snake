import { Snk } from '../../common/Snk.js';
import { Fruit } from '../Fruit.js';
import { Stage } from '../Stage.js';
import { DFruit } from '../../common/DFruit.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class FruitPath extends Fx {
	static {
		fields(this, {
			speed: NaN,
			x: NaN,
			y: NaN,
			an: NaN,
			timer: 0,
			freq: 0,
			rank: 0,
		});
	}

	construct(nx,ny,a,first,freq = 4) {
		super.construct();
		this.x = nx;
		this.y = ny;
		this.an = a;
		this.rank = first;

		this.speed = 5;
		this.timer = 0;
		this.freq = freq;
	}

	update() {
		super.update();

		this.x += Snk.cos(this.an) * this.speed;
		this.y += Snk.sin(this.an) * this.speed;

		this.timer++;
		if( this.timer% this.freq == 0 ) {
			const fr = Fruit.get(this.rank);
			fr.x = this.x;
			fr.y = this.y;
			fr.specialSpawn();
			this.rank++;
			this.rank = Fruit.getClassic(this.rank);
		}

		if( !Stage.me.isIn(this.x, this.y, 10) || this.rank >= DFruit.LIST.length ) this.kill();
	}
}
