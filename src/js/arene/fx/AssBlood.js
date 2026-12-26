import { Maths } from '../../common/maths.js';
import { PixSprite } from '../../pix/index.js';
import { Gfx } from '../Gfx.js';
import { bind, fields } from '../../common/compat.js';
import { Stage } from '../Stage.js';
import { Matrix, Rectangle } from '../../flash/index.js';
import { Game } from '../Game.js';
import { Fx } from '../Fx.js';

export class AssBlood extends Fx {
	static {
		fields(this, {
			brush: null,
		});
	}
	construct(speed = 0.2) {
		super.construct();

		this.brush = new PixSprite();
		this.brush.setAnim(Gfx.fx.getAnim("blood_trace"), false);
		this.brush.anim.onFinish = bind(this, this.kill);
		this.brush.anim.play(speed);
	}

	update() {
		// Le serpent a pu sortir (carte Exit) pendant que sa queue saigne
		if( Game.me.snake == null || !Game.me.goreSpots ) return;
		const bmp = Stage.me.gore.bitmapData;
		const m = new Matrix();
		let a = Game.me.snake.queue;
		if (a.length < 2 ) return;

		const p = a[a.length - 1];
		const p2 = a[a.length - 2];
		const dx = p2.x - p.x;
		const dy = p2.y - p.y;
		a = Maths.atan2(dy, dx);
		m.rotate(a);
		m.translate(p.x,p.y);
		bmp.draw(this.brush, m);

		const n = 8;
		Stage.me.renderBg(new Rectangle(p.x-n,p.y-n,n*2,n*2));
	}

	kill() {
		super.kill();
		this.brush.kill();
	}
}
