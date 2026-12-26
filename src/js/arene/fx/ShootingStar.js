import { Maths } from '../../common/maths.js';
import { Element } from '../../pix/index.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Game } from '../Game.js';
import { CardType } from '../../common/CardType.js';
import { FruitToTarget } from './FruitToTarget.js';
import { BlendMode, Sprite } from '../../flash/index.js';
import { MtPart } from '../../mt/fx/Part.js';
import { Filt } from '../../mt/Lib.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class ShootingStar extends Fx {
	static {
		fields(this, {
			star: null,
			trg: null,
			tid: 0,
			life: 0,
		});
	}

	static SPEED = 20;

	construct(fr) {
		super.construct();
		this.star = new Element();
		this.star.x = fr.x;
		this.star.y = fr.y;
		this.star.drawFrame(Gfx.fx.get("mini_star"));
		Stage.me.dm.add(this.star, Stage.DP_FX);

		this.life = Game.me.numCard(CardType.SHOOTING_STAR)*3;
	}

	update() {
		super.update();

		if ( this.trg!=null && (this.trg.death || this.trg.dummy || this.tid != this.trg.initId ) ) this.trg = null;

		if ( this.trg == null && this.life > 0 ) this.getTarget();
		if ( this.trg == null ) {
			this.kill();
			return;
		}

		let dx = this.trg.x - this.star.x;
		let dy = this.trg.y - this.star.y;

		let dist = Math.sqrt(dx * dx + dy * dy);

		if ( dist > ShootingStar.SPEED ) {
			dx *= ShootingStar.SPEED / dist;
			dy *= ShootingStar.SPEED / dist;
			dist = ShootingStar.SPEED;
		}else {
			this.life--;
			this.trg.star = true;
			new FruitToTarget(this.trg, 10,this.sn);
			if ( Game.me.fruits.length == 0 ) this.kill();
		}

		this.star.x += dx;
		this.star.y += dy;

		const ray = 1;
		const sp = new Sprite();
		const p = new MtPart(sp);
		sp.graphics.beginFill(0xFFFFFF, 1);
		sp.graphics.drawRect(0, -ray, dist, 2 * ray);
		Stage.me.dm.add(sp, Stage.DP_UNDER_FX);

		p.setPos( this.star.x, this.star.y ) ;
		sp.rotation = 180 + Maths.atan2(dy, dx) / 0.0174;
		p.timer = 10;
		p.fadeType = 2;

		Filt.glow(p.root, 10, 1, 0xFFFFFF);
		sp.blendMode = BlendMode.ADD;
	}

	getTarget() {
		for (const fr of Game.me.fruits) {
			if ( !fr.dummy ) {
				this.trg = fr;
				this.tid = this.trg.initId;
				break;
			}
		}
	}

	kill() {
		super.kill();
		this.star.kill();
	}
}
