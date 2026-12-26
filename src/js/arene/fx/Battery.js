import { Maths } from '../../common/maths.js';
import { BlendMode, Sprite } from '../../flash/index.js';
import { Stage } from '../Stage.js';
import { bind, fields, int } from '../../common/compat.js';
import { Game } from '../Game.js';
import { Arc } from './Arc.js';
import { CardFx } from './CardFx.js';

export class Battery extends CardFx {
	static {
		fields(this, {
			layer: null,
		});
	}

	static LIMIT = 30;
	static ACTIVE = false;
	static coef = NaN;

	construct(ca) {
		if( Battery.ACTIVE ) return;
		super.construct(ca);
		Battery.ACTIVE = true;
		Battery.coef = 1;

		this.layer = new Sprite();
		this.layer.blendMode = BlendMode.ADD;
		Stage.me.dm.add(this.layer, Stage.DP_BG);
	}

	update() {
		super.update();

		const dif = this.getWallDist(this.sn.x, this.sn.y);
		Battery.coef = 0.1+Math.min(1,dif / Battery.LIMIT)*0.9;

		this.fxQueue();
	}
	fxQueue() {
		if( this.sn.queue == null ) return;
		const gfx = this.layer.graphics;
		gfx.clear();

		const a = [];
		for (const o of this.sn.queue) {
			const dist = this.getWallDist(o.x, o.y);
			if( dist < Battery.LIMIT ) a.push({dist:dist,ring:o});
		}
		a.sort(bind(this, this.sortRings));
		if( a.length == 0 ) return;

		if( Game.me.gtimer%1 == 0 ) {
			const coef = Maths.pow(Math.random(), 2);
			const ring = a[int(coef * a.length)].ring;
			new Arc( ring.pos, this.layer.graphics );
		}
	}

	sortRings(a,b) {
		if( a.dist < b.dist ) return -1;
		return 1;
	}

	getWallDist(x, y) {
		const ddx = Math.min(x, Math.abs(Stage.me.width - x));
		const ddy = Math.min(y, Math.abs(Stage.me.height - y));
		return Math.min(ddx, ddy);
	}

	kill() {
		this.layer.parent.removeChild(this.layer);
		Battery.ACTIVE = false;
		super.kill();
	}
}
