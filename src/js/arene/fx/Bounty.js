import { Maths } from '../../common/maths.js';
import { BlendMode, DropShadowFilter, GlowFilter, Sprite } from '../../flash/index.js';
import { Game } from '../Game.js';
import { Element } from '../../pix/index.js';
import { Gfx } from '../Gfx.js';
import { Filt } from '../../mt/Lib.js';
import { Spawn } from '../../mt/fx/Spawn.js';
import { MtFlash } from '../../mt/fx/Flash.js';
import { Fruit } from '../Fruit.js';
import { fields, int } from '../../common/compat.js';
import { Stage } from '../Stage.js';
import { CardFx } from './CardFx.js';

export class Bounty extends CardFx {
	static {
		fields(this, {
			board: null,
			slots: null,
			timer: null,
		});
	}

	static MAX = 3;
	static me = null;

	construct(ca) {
		super.construct(ca);
		this.board = new Sprite();
		Game.me.dm.add(this.board, Game.DP_INTER);

		Bounty.me = this;

		this.slots = [];
		for (let i = 0, iMax = Bounty.MAX; i < iMax; i++) {
			const el = new Element();
			el.drawFrame(Gfx.main.get("prime"));
			const p = Game.getCardPos(3 + i);
			el.x = p.x;
			el.y = p.y;
			this.board.addChild(el);

			const fruit = new Element();
			fruit.y = -2;
			el.addChild(fruit);

			Filt.grey(fruit, 1);
			fruit.blendMode = BlendMode.OVERLAY;
			Filt.glow(fruit, 2, 4, 0x222222 );

			const slot = { el:el, fruit:fruit, data:null };
			this.slots.push(slot);

			el.filters = [
				new GlowFilter(0, 0.5, 2, 2, 4),
				new DropShadowFilter(1,90,0,0.2,0,0,1),
			];

			const e = new Spawn(el,0.1,false);
			e.setFadeScale(0, 1);

			this.majBounty(slot);
		}
	}

	update() {
		super.update();
		if ( this.timer == null ) return;
		if ( this.timer-- < 0 ) {
			for (const sl of this.slots) {
				this.majBounty(sl);
				new MtFlash(sl.el);
			}
			this.timer = null;
		}
	}

	majBounty(slot ) {
		const rank = Game.me.getRandomFruitRank();
		const data = Fruit.getData(rank);
		slot.data = data;
		const id = Fruit.getId(rank);
		slot.fruit.drawFrame( Gfx.fruits.get(id));
		slot.fruit.visible = true;
	}

	onEat(fr) {
		let max = 0;

		for (const sl of this.slots) if (sl.fruit.visible) max++;
		for (const sl of this.slots) {
			if ( !sl.fruit.visible || fr.data.rank != sl.data.rank ) continue;
			sl.fruit.visible = false;
			const score = int( 16000*Maths.pow(2,3-max));
			max--;
			Game.me.incScore(score, sl.el.x- Stage.me.root.x, sl.el.y-Stage.me.root.y );
			this.timer = 1600;
			if ( max == 0 ) this.timer = 20;
			break;
		}
	}

	kill() {
		super.kill();
		this.board.parent.removeChild(this.board);
	}
}
