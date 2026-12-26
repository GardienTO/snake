import { Game } from '../Game.js';
import { Snk } from '../../common/Snk.js';
import { fields, remove } from '../../common/compat.js';
import { Fx } from '../Fx.js';

export class Tongue extends Fx {
	static {
		fields(this, {
			coef: NaN,
			fruits: null,
			x: NaN,
			y: NaN,
		});
	}

	static LENGTH_MAX = 80;

	construct() {
		if ( Game.me.snake.tongue != null ) return;
		super.construct();
		this.coef = 0;
		Game.me.snake.tongue = this;
		this.fruits = [];
		this.update();
	}

	update() {
		const sn = Game.me.snake;
		if ( sn == null ) { this.kill(); return;}
		this.coef = Math.min(this.coef + 0.05, 1);
		const length = Snk.sin(this.coef * 3.14) * Tongue.LENGTH_MAX ;

		const ddx = Snk.cos(sn.angle) * length;
		const ddy = Snk.sin(sn.angle) * length;
		this.x = sn.x + ddx;
		this.y = sn.y + ddy;

		const max = 4;
		for (let i = 0, iMax = max; i < iMax; i++) {
			const tc = 1 - i/max;
			for (const fr of Game.me.fruits) {
				const tx = sn.x + ddx * tc;
				const ty = sn.y + ddy * tc;
				const dx = tx - fr.x;
				const dy = ty - fr.y;
				const lim = 14;
				if ( Math.sqrt(dx * dx + dy * dy) < lim && fr.z > -1 ) {
					fr.scoreCoef *= 2;
					fr.unregister();
					this.fruits.push({fr:fr,fid:fr.initId,tc:tc});
				}
			}
		}

		const a = this.fruits.slice();
		for (const o of a) {
			if( o.fr.initId != o.fid || o.fr.death ) {
				remove(this.fruits, o);
				continue;
			}
			o.fr.x = sn.x + ddx * o.tc;
			o.fr.y = sn.y + ddy * o.tc;
			o.fr.updatePos();
		}
		if ( this.coef > 0.9 )
			while (this.fruits.length > 0)
				Game.me.snake.eat(this.fruits.pop().fr);

		if ( this.coef == 1 ) this.kill();
	}

	kill() {
		Game.me.snake.tongue = null;
		super.kill();
	}
}
