import { PixSprite } from '../../pix/index.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Game } from '../Game.js';
import { bind, fields, remove } from '../../common/compat.js';
import { Col } from '../../mt/Lib.js';
import { FxFlash } from './Flash.js';
import { Fx } from '../Fx.js';

export class Smiley extends Fx {
	static {
		fields(this, {
			card: null,
			sprite: null,
			shade: null,
			obs: null,
		});
	}

	static list = [];
	static RAY = 13;

	construct(ca) {
		Smiley.list.push(this);
		this.card=ca;
		super.construct();
		this.sprite = new PixSprite();
		this.sprite.drawFrame(Gfx.fx.get("smiley"));
		Stage.me.dm.add(this.sprite, Stage.DP_FRUITS);

		let pos = null;
		do{
			pos = Stage.me.getRandomPos(40, 40, 15);
		}while( Game.me.gtimer < 100 && Math.abs(pos.y - this.sn.y) < 30 && pos.x < 150 );

		this.sprite.x = pos.x;
		this.sprite.y = pos.y;
		this.obs = Game.me.addObstacle( this.sprite.x, this.sprite.y, Smiley.RAY, bind(this, this.collide) );

		this.shade = new PixSprite();
		this.shade.drawFrame(Gfx.fx.get("smiley"));
		Col.setPercentColor(this.shade, 1, 0);
		this.shade.x = this.sprite.x + 3;
		this.shade.y = this.sprite.y + 3;
		Stage.me.shadeLayer.addChild(this.shade);
	}

	collide() {
		new FxFlash( this.sprite, 0.1 );
	}
	update() {
		super.update();
		if ( !this.card.active ) this.vanish();
	}

	vanish() {
		this.kill();
	}
	kill() {
		remove(Smiley.list, this);
		this.sprite.kill();
		this.shade.kill();
		Game.me.removeObstacle(this.obs);
	}
}
