import { Game } from '../Game.js';
import { Rand } from '../../mt/Rand.js';
import { Element } from '../../pix/index.js';
import { Gfx } from '../Gfx.js';
import { fields, int, random } from '../../common/compat.js';
import { Stage } from '../Stage.js';
import { CardFx } from './CardFx.js';

export class Pin extends CardFx {
	static {
		fields(this, {
			pins: null,
			timer: 0,
		});
	}

	construct(ca) {
		super.construct(ca);
		this.pins = [];
		this.timer = 0;
	}

	update() {
		this.timer++;

		const seed = new Rand(Game.me.seedNum);

		let n = 30;
		const sn = Game.me.snake;
		let id = 0;

		while( n < sn.length ) {
			if( id == this.pins.length ) {
				const sp = new Element();
				sp.drawFrame(Gfx.fx.get(random(2),"pin"));
				Stage.me.dm.add(sp, Stage.DP_SNAKE);
				this.pins.push(sp);
			}

			const sp = this.pins[id];
			const o = sn.getRingData(n);

			sp.x = int(o.ring.x);
			sp.y = int(o.ring.y - o.ring.size*3);
			sp.visible = sn.isRingIn(o.ring);

			id++;
			n += 10+seed.random(50);
		}

		while( this.pins.length > id ) this.pins.pop().kill();

		if(this.timer%10==0) Game.me.incFrutipower( -0.05 );

		super.update();
	}

	kill() {
		while( this.pins.length > 0 ) this.pins.pop().kill();
		super.kill();
	}
}
