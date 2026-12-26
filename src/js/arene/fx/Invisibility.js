import { Game } from '../Game.js';
import { FlashScreen } from './FlashScreen.js';
import { Globule } from '../part/Globule.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Col, Filt } from '../../mt/Lib.js';
import { fields, random } from '../../common/compat.js';
import { BlendMode } from '../../flash/index.js';
import { Fx } from '../Fx.js';

export class Invisibility extends Fx {
	static {
		fields(this, {
			timer: 0,
		});
	}

	construct() {
		super.construct();
		this.sn.invicible = true;
		this.timer = 400;
		this.sn.setPalette(1);

		Game.me.shake(0, 8);
		const m = [
			1,1,0,0,0,
			0,1,1,0,0,
			1,0,1,0,400,
			0,0,0,1,0.0,
		];
		new FlashScreen(0.1,m);
	}

	update() {
		super.update();
		if( Game.me.snake == null ||Game.me.snake.length == 0 ) return;
		for (let i = 0; i < 2; i++) {
			const p = Globule.get();
			this.initSprite(p.sprite);
		}

		if( this.timer < 60 ) {
			const blink = 3;
			this.sn.setPalette( (this.timer % (blink * 2) < blink )?0:1 );
		}

		if( this.timer-- == 0 ) this.kill();
	}

	initSprite(sprite) {
		sprite.setAnim(Gfx.fx.getAnim("spark_dust_pulse"), true);
		Stage.me.dm.add(sprite, Stage.DP_FX);
		const color = Col.objToCol({ r:0, g:random(100), b:random(255) } );
		Filt.glow(sprite, 8, 8, color);
		sprite.blendMode = BlendMode.ADD;
		sprite.alpha = 0.75;
	}

	kill() {
		this.sn.invicible = false;
		this.sn.setPalette(0);
		super.kill();
	}
}
