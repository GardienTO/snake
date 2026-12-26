import { Element } from '../../pix/index.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Rectangle } from '../../flash/index.js';
import { Game } from '../Game.js';
import { CardType } from '../../common/CardType.js';
import { FruitToTarget } from './FruitToTarget.js';
import { CardFx } from './CardFx.js';
import { fields } from '../../common/compat.js';

export class PinkRibbon extends CardFx {
	static {
		fields(this, {
			ribbon: null,
		});
	}

	construct(ca) {
		super.construct(ca);
		this.ribbon = new Element();
		this.ribbon.drawFrame(Gfx.fx.get("pink_ribbon"));

		Stage.me.dm.add(this.ribbon, Stage.DP_SNAKE);
	}

	update() {
		super.update();

		const n = this.sn.length - 10;
		const o = this.sn.getRingData(n);

		this.ribbon.visible = this.sn.isRingIn(o.ring);
		this.ribbon.x = o.ring.x;
		this.ribbon.y = o.ring.y;
		this.ribbon.rotation = o.a / 0.0174 + 90;
		this.ribbon.scaleX = this.ribbon.scaleY = 0.75 * o.ring.size;

		this.checkCols();
	}

	checkCols() {
		const ray = 10*this.ribbon.scaleX;
		const rect = new Rectangle(this.ribbon.x - ray, this.ribbon.y - ray, ray * 2, ray * 2);
		let a = Game.me.fruits.slice();
		for (const fr of a) {
			if( fr.hitTest2(rect) && !fr.dummy) {
				Game.me.have(CardType.PINK_RIBBON, true);
				new FruitToTarget(fr, 10,this.sn);
			}
		}

		a = Game.me.bonus.slice();
		for (const b of a) if( b.hitTest2(rect) ) b.trig();
	}

	kill() {
		this.ribbon.kill();
		super.kill();
	}
}
