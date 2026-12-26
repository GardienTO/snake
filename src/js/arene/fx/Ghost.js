import { Maths } from '../../common/maths.js';
import { Part } from '../Part.js';
import { PixSprite } from '../../pix/index.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Num } from '../../mt/Lib.js';
import { Snk } from '../../common/Snk.js';
import { ShockWave } from '../../mt/fx/ShockWave.js';
import { Tween } from '../../mt/fx/Tween.js';
import { Exit } from './Exit.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class Ghost extends Fx {
	static {
		fields(this, {
			ghost: null,
			float: 0,
			acc: NaN,
		});
	}

	construct() {
		super.construct();
		this.float = 0;

		this.ghost = Part.get();
		this.ghost.sprite = new PixSprite();
		this.ghost.sprite.setAnim( Gfx.fx.getAnim("ghost") );
		this.ghost.sprite.anim.stop();
		this.ghost.ray = 3;
		this.ghost.dropShade(false);

		this.ghost.frict = 0.91;
		this.acc = 0.025;

		const pos = Stage.me.getRandomPos(20, 100);
		this.ghost.x = pos.x;
		this.ghost.y = pos.y;
		this.ghost.z = -10;

		Stage.me.dm.add(this.ghost.sprite, Stage.DP_FX);
	}

	update() {
		super.update();

		const dx = this.sn.x - this.ghost.x;
		const dy = this.sn.y - this.ghost.y;

		const a = Maths.atan2(dy, dx);

		let cur = this.ghost.sprite.anim.cursor;
		const trg = (a / 6.28) * 16;

		const dif = Num.hMod(Math.round(trg-cur), 8);

		if( dif > 0 ) cur++;
		if( dif < 0 ) cur--;

		this.ghost.sprite.anim.goto( Num.sMod(cur, 16) );

		this.ghost.vx += Snk.cos(a) * this.acc;
		this.ghost.vy += Snk.sin(a) * this.acc;

		this.acc += 0.0001;

		this.float = (this.float + 9) % 628;
		this.ghost.z = -9 + Snk.cos(this.float * 0.01) * 6;

		if( this.ghost.z > -6 && Math.sqrt(dx * dx + dy * dy) < 12 ) {
			let e = new ShockWave(16, 46, 0.05);
			e.setPos(this.ghost.x,this.ghost.y);
			Stage.me.dm.add(e.root, Stage.DP_UNDER_FX);

			const sp = this.ghost.sprite;
			e = new Tween(sp, this.sn.x, this.sn.y,0.2);
			e.onFinish = () => { sp.visible = false;};
			this.ghost.sprite = new PixSprite();
			this.ghost.kill();
			this.kill();
			new Exit();
		}

		if( this.sn.dead ) this.vanish();
	}

	vanish() {
		this.ghost.timer = 10;
		this.ghost.fadeType = 1;
		this.kill();
	}
}
