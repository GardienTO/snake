import { Sprite } from '../../flash/index.js';
import { Stage } from '../Stage.js';
import { Game } from '../Game.js';
import { Snake } from '../Snake.js';
import { Col } from '../../mt/Lib.js';
import { fields, int, random } from '../../common/compat.js';
import { Fx } from '../Fx.js';

export class QueueDeath extends Fx {
	static {
		fields(this, {
			burning: false,
			queue: null,
			coef: NaN,
			mcq: null,
		});
	}

	construct(from,to) {
		super.construct();
		this.coef = 0;
		this.mcq = new Sprite();
		Stage.me.dm.add(this.mcq, Stage.DP_SNAKE);

		const a = Game.me.snake.queue;
		this.queue = [];
		for (const p of a) {
			if ( p.pos >= from && p.pos <= to ) this.queue.push(p);
		}

		if (this.queue.length == 0) this.kill();
	}

	update() {
		this.coef = Math.min(this.coef +0.07,1);
		this.mcq.graphics.clear();
		Snake.drawQueue(this.queue, this.mcq.graphics, 1-this.coef);

		if ( this.burning ) {
			let col = 0;
			const lim = 0.2;
			if( this.coef < lim ){
				const c = 1 - this.coef / lim;
				col = Col.objToCol( { r:255, g:int(c * 255), b:0 } );
			}else {
				const c = Math.max(1-((this.coef - lim) / (1 - lim))*2,0);
				col = Col.objToCol( { r:int(255*c), g:0, b:0 } );
			}
			Col.setPercentColor( this.mcq, 1, col);

			const max = int(Math.max(1, this.queue.length / 4));
			const ec = 4+(1-this.coef)*14;
			for (let i = 0, iMax = max; i < iMax; i++) {
				const ring = this.queue[random(this.queue.length)];
				const p = this.stg.getPart("miniflame");
				p.x = ring.x + (Math.random() - 0.5) * ec;
				p.y = ring.y + (Math.random() - 0.5) * ec;
				p.weight = -0.1;
			}
		}

		if ( this.coef == 1 ) this.kill();
	}

	setBurn() {
		this.burning = true;
	}

	kill() {
		this.mcq.parent.removeChild(this.mcq);
		super.kill();
	}
}
