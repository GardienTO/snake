import { Maths } from '../../common/maths.js';
import { Snk } from '../../common/Snk.js';
import { Stage } from '../Stage.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class Horn extends Fx {
	static {
		fields(this, {
			coef: NaN,
		});
	}

	construct(nx,ny) {
		super.construct();
		this.coef = 1.0;
	}

	update() {
		super.update();

		this.coef *= 0.95;

		let id = 0;
		for (const p of this.sn.trq) {
			id++;
			if( id < 10 ) continue;
			const dx = p.x - this.sn.x;
			const dy = p.y - this.sn.y;
			const a = Maths.atan2(dy,dx);
			const dist = Math.sqrt(dx * dx + dy * dy);
			const lim = 550;
			const speed = Math.max((lim - dist) / lim , 0) * 3 * this.coef;

			p.x += Snk.cos(a) * speed;
			p.y += Snk.sin(a) * speed;
			const pos = Stage.me.clamp(p.x, p.y, 4);
			p.x = pos.x;
			p.y = pos.y;
		}

		if( this.coef < 0.05 ) this.kill();
	}
}
