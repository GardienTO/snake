import { Game } from '../Game.js';
import { fields, int, random } from '../../common/compat.js';
import { Line } from '../part/Line.js';
import { Snk } from '../../common/Snk.js';
import { Filt } from '../../mt/Lib.js';
import { BlendMode } from '../../flash/index.js';
import { Fx } from '../Fx.js';

export class Pillule extends Fx{
	static {
		fields(this, {
			timer: 0,
		});
	}

	construct( ) {
		super.construct();
		this.timer = 70;
	}

	update() {
		Game.me.snake.boost = 3;

		let max = 2;
		if( this.sn.length > 200 ) max++;
		if( this.sn.length > 600 ) max++;
		if( this.sn.length > 1000 ) max++;

		for (let n = 0, nMax = max; n < nMax; n++){
			const o = this.sn.getRingData(random(int(this.sn.length)));
			if( o == null || o.ring == null ) continue;
			const p = Line.get();

			p.x = o.ring.x;
			p.y = o.ring.y;
			p.timer = 10 + random(10);
			p.x += random(10) - 5;
			p.y += random(10) - 5;
			const a = o.a+3.14;
			const sp = Math.random() * 5;
			p.vx = Snk.cos(a) * sp;
			p.vy = Snk.sin(a) * sp;
			Filt.glow(p.sprite, 4, 1, 0x00FFFF);

			p.sprite.blendMode = BlendMode.ADD;
		}

		if( this.timer-- == 0 ) this.kill();
	}
}
