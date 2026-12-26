import { Element } from '../../pix/index.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class Eaten extends Fx {
	static {
		fields(this, {
			timer: 0,
			fruit: null,
			spc: NaN,
			coef: NaN,
			black: null,
		});
	}

	construct(f, bs) {
		this.black = bs;
		super.construct();
		this.fruit = new Element();
		this.fruit.drawFrame( Gfx.fruits.get(f.gid) );
		this.fruit.x = f.x;
		this.fruit.y = f.y;
		Stage.me.dm.add(this.fruit, Stage.DP_BG);
		this.coef = 0;
		this.spc = 0.1;
		if( this.black != null ) this.spc = 0.2;
	}

	update() {
		this.coef = Math.min(this.coef + 0.1, 1);

		let x = this.sn.x;
		let y = this.sn.y;
		if( this.black != null ) {
			x = this.black.x;
			y = this.black.y;
		}

		const dx = x - this.fruit.x;
		const dy = y - this.fruit.y;

		this.fruit.x += dx * this.coef;
		this.fruit.y += dy * this.coef;
		this.fruit.scaleX = this.fruit.scaleY = 1 - this.coef;

		if( this.coef == 1 ) {
			this.kill();
			this.fruit.kill();
		}
	}
}
