import { Game } from '../Game.js';
import { Stage } from '../Stage.js';
import { Timer } from '../../common/compat.js';
import { Fx } from '../Fx.js';

export class Sponge extends Fx {
	construct() {
		super.construct();

		const a = Game.me.fruits.slice();
		for (const fr of a) {
			const ray = fr.getRay()*0.25;
			for (let i = 0; i < 4; i++) {
				const f = () => {
					const p = Stage.me.getPart("soap");
					p.x = fr.x + (Math.random() * 2 - 1) * ray;
					p.y = fr.y + (Math.random() * 2 - 1) * ray;
					p.setSleep( i * 2);
					p.randMirror();
					p.updatePos();
				};
				Timer.delay(f, i * 100);
			}
			fr.kill();
		}
		this.kill();
	}
}
