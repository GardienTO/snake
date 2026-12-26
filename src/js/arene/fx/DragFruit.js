import { Maths } from '../../common/maths.js';
import { Game } from '../Game.js';
import { Snk } from '../../common/Snk.js';
import { Gfx } from '../Gfx.js';
import { BlendMode } from '../../flash/index.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class DragFruit extends Fx{
	static {
		fields(this, {
			fid: 0,
			fruit: null,
			speed: NaN,
			frict: NaN,
		});
	}

	construct(fr,pow) {
		this.fruit = fr;
		this.fid = this.fruit.initId;
		super.construct();
		this.speed = 3+pow*0.5;
		this.frict = 0.95;
		switch(pow) {
			case 1: this.frict = 0.91; break;
			case 2: this.frict = 0.95; break;
			case 3: this.frict = 0.97; break;
			default: this.frict = 0.98; break;
		}
	}

	update() {
		if( this.fruit.death || this.fruit.initId != this.fid ) {
			this.kill();
			return;
		}

		let trg = null;
		let dist = 9999.9;
		for (const fr of Game.me.fruits) {
			if( fr == this.fruit ) continue;
			const dx = fr.x - this.fruit.x;
			const dy = fr.y - this.fruit.y;
			const d = Math.sqrt(dx * dx + dy * dy);
			if( d < dist ) {
				trg = fr;
				dist = d;
			}
		}

		if( trg != null ) {
			if( dist>18 ){
				const dx = trg.x - this.fruit.x;
				const dy = trg.y - this.fruit.y;
				const a = Maths.atan2(dy, dx);
				this.fruit.x += Snk.cos(a) * this.speed;
				this.fruit.y += Snk.sin(a) * this.speed;
				this.fruit.updatePos();
				this.fruit.sprite.pxx();

				if( Game.me.gtimer%3 == 0 ) this.fruit.fxShade(Gfx.col("green_0"),BlendMode.ADD);
			}
			this.speed *= this.frict;
		}

		if( this.speed < 0.5 ) this.kill();
	}
}
