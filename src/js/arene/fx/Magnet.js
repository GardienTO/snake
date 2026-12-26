import { Sprite } from '../../flash/index.js';
import { Stage } from '../Stage.js';
import { Game } from '../Game.js';
import { CardType } from '../../common/CardType.js';
import { FruitToTarget } from './FruitToTarget.js';
import { fields, int } from '../../common/compat.js';
import { Snk } from '../../common/Snk.js';
import { CardFx } from './CardFx.js';

export class Magnet extends CardFx {
	static {
		fields(this, {
			dec: NaN,
			layer: null,
		});
	}
	static me = null;

	construct(ca) {
		if( Magnet.me != null ) return;
		Magnet.me = this;
		super.construct(ca);
		this.dec = 0;
		this.layer = new Sprite();
		Stage.me.dm.add(this.layer, Stage.DP_BG);
	}

	update() {
		const ray = 40 * Game.me.numCard(CardType.MAGNET) + 20 * Game.me.numCard(CardType.LASSO);
		const a = Game.me.fruits.slice();
		for (const fr of a) {
			if( fr.dummy || fr.z < -3 ) continue;
			const dx = this.sn.x - fr.x;
			const dy = this.sn.y - fr.y;
			if( Math.sqrt(dx * dx + dy * dy) < ray ) new FruitToTarget(fr, 6,this.sn);
		}

		this.dec = (this.dec + 0.2) % 6.28;
		let max = int( (Math.PI * ray * 2) / 16 );
		const ec = 6.28 / max;
		max++;
		const b = [];
		for (let i = 0, iMax = max; i < iMax; i++) {
			const a = (i + 1) * ec;
			const cycle = Snk.sin(a) * 4;
			const dist = ray + Snk.sin(this.dec + cycle) * 8;
			const dx = Snk.cos(a) * dist;
			const dy = Snk.sin(a) * dist;
			b.push( { dx:dx, dy:dy } );
		}

		this.layer.graphics.clear();

		for (let i = 0; i < 2; i++) {
			let first = true;
			const c = 1 - i * 0.5;
			this.layer.graphics.beginFill(0xFFFF66, 0.15);
			if( i == 0 )this.layer.graphics.lineStyle(1, 0xFFFF88,0.2);
			for (const p of b) {
				const x = this.sn.x + p.dx*c;
				const y = this.sn.y + p.dy*c;
				const p2 = Stage.me.clamp(x, y, 2);
				if(first) {
					this.layer.graphics.moveTo(p2.x, p2.y);
					first = false;
					continue;
				}
				this.layer.graphics.lineTo(p2.x, p2.y);
			}
			this.layer.graphics.endFill();
		}

		super.update();
		this.layer.visible = !this.sn.dead && this.sn.rlength > 5;
	}

	kill() {
		if(!Game.me.have(CardType.MAGNET)) {
			this.layer.parent.removeChild(this.layer);
			Magnet.me = null;
			super.kill();
		}
	}
}
