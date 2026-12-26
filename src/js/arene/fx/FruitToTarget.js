import { Maths } from '../../common/maths.js';
import { Snk } from '../../common/Snk.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class FruitToTarget extends Fx {
	static {
		fields(this, {
			fid: 0,
			fruit: null,
			speed: NaN,
			trg: null,
		});
	}

	construct(fr,sp,trg) {
		super.construct();
		this.trg = trg;
		this.fruit = fr;
		this.fid = this.fruit.initId;
		this.speed = sp;
		fr.dummy = true;
	}

	update() {
		super.update();

		if( this.fruit.initId != this.fid ) return;
		if( this.fruit.z < -1 ) return;
		this.fruit.vz = 0;
		this.fruit.z = 0;

		const dx = this.trg.x - this.fruit.x;
		const dy = this.trg.y - this.fruit.y;
		const a = Maths.atan2(dy, dx);
		const dist = Math.sqrt(dx * dx + dy * dy);
		if( dist < this.speed) {
			this.speed = dist;
			this.fruit.dummy = false;
			this.kill();
		}

		this.fruit.x += Snk.cos(a)*this.speed;
		this.fruit.y += Snk.sin(a)*this.speed;
	}
}
