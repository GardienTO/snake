import { Maths } from '../../common/maths.js';
import { Snk } from '../../common/Snk.js';
import { Stage } from '../Stage.js';
import { CardFx } from './CardFx.js';

export class Closer extends CardFx {
	construct(ca) {
		super.construct(ca);
	}

	update() {
		super.update();

		const coef = 0.3;

		let id = 0;
		for (const p of this.sn.trq) {
			id++;
			if( id < 10 ) continue;
			const dx = p.x - this.sn.x;
			const dy = p.y - this.sn.y;
			const a = Maths.atan2(dy,dx);
			const dist = Math.sqrt(dx * dx + dy * dy);
			const lim = 300;
			const speed = Math.max((lim - dist) / lim , 0) * coef;

			p.x -= Snk.cos(a) * speed;
			p.y -= Snk.sin(a) * speed;
			const pos = Stage.me.clamp(p.x, p.y, 4);
			p.x = pos.x;
			p.y = pos.y;
		}
	}
}
