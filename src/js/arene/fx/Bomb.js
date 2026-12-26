import { PixSprite } from '../../pix/index.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Snk } from '../../common/Snk.js';
import { Game } from '../Game.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class Bomb extends Fx {
	static {
		fields(this, {
			coef: NaN,
			step: 0,
			bomb: null,
			ray: NaN,
			an: NaN,
			cut: null,
		});
	}

	static RAY_MAX = 100;

	construct() {
		super.construct();
		this.bomb = new PixSprite();
		this.bomb.setAnim(Gfx.fx.getAnim("bomb"));
		Stage.me.dm.add( this.bomb, Stage.DP_SNAKE);

		const p = Stage.me.getRandomPos(20, 40);

		this.bomb.x = p.x;
		this.bomb.y = p.y;

		this.step = 0;
		this.coef = 0;
	}

	update() {
		switch(this.step) {
			case 0:
				this.coef = Math.min(this.coef + 0.02, 1);
				if ( this.coef == 1 ) this.explode();
				break;

			case 1: {
				const ec = 20;
				let count = 20;
				while ( true ) {
					const inc = ec / this.ray;
					while ( this.an < 6.28 && count>0 ) {
						const p = Stage.me.getPart("burn");
						const dx = Snk.cos(this.an);
						const dy = Snk.sin(this.an);
						let sp = 1;
						sp = (this.ray / 100) * 4;
						p.frict = 0.9;
						p.x = this.bomb.x + dx * this.ray;
						p.y = this.bomb.y + dy * this.ray;
						p.vx = dx*sp;
						p.vy = dy*sp;
						this.an += inc;
						count--;
					}
					if ( count == 0 ) break;
					this.ray += 12;
					this.an = 0;
				}
				this.checkCols();

				if ( this.ray > Bomb.RAY_MAX ) {
					this.bomb.kill();
					this.kill();
				}
			break;
				}
		}
	}
	explode() {
		this.step = 1;
		this.bomb.visible = false;
		this.ray = 10;
		this.an = 0;
	}
	checkCols() {
		for (const fr of Game.me.fruits) {
			const dx = fr.x - this.bomb.x;
			const dy = fr.y - this.bomb.y;
			if ( Math.sqrt(dx * dx + dy * dy) < this.ray ) {
				fr.fxBurn();
				fr.kill();
			}
		}

		const sn = Game.me.snake;
		let first = true;
		for (const ring of sn.queue) {
			const dx = ring.x - this.bomb.x;
			const dy = ring.y - this.bomb.y;
			if ( Math.sqrt(dx * dx + dy * dy ) < this.ray ) {
				if ( first ) {
					sn.burn();
				}else {
					const q = sn.cut( sn.length - ring.pos );
					q.setBurn();
				}
				break;
			}
			first = false;
		}
	}
}
