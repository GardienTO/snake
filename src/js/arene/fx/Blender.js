import { Maths } from '../../common/maths.js';
import { Game } from '../Game.js';
import { CardFx } from './CardFx.js';

export class Blender extends CardFx {
	construct(ca) {
		super.construct(ca);
	}

	update() {
		super.update();

		const fruits = Game.me.fruits.slice();
		const a = [];
		for (const fr of fruits) {
			const fr2 = a[fr.data.rank];
			if ( fr2 == null ) {
				a[fr.data.rank] = fr;
				continue;
			}
			a[fr.data.rank] = null;

			if ( fr.z < -5 || fr2.z < -5 || Math.abs(fr.vy)>1 || Math.abs(fr2.vy)>1 ) continue;

			const dx = fr2.x - fr.x;
			const dy = fr2.y - fr.y;
			const a2 = Maths.atan2(dy, dx);
			const speed = 3;
			const vx = Maths.cos(a2) * speed;
			const vy = Maths.sin(a2) * speed;

			fr.x += vx;
			fr.y += vy;
			fr2.x -= vx;
			fr2.y -= vy;

			if ( Math.abs(dx) + Math.abs(dy) < 5 ) {
				fr2.kill();
				fr.evolve(12);
				this.card.fxUse();
			}
		}
	}

	kill() {
		super.kill();
	}
}
