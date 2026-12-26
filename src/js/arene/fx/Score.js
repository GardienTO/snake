import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { PixText } from '../../pix/index.js';
import { fields } from '../../common/compat.js';

export class Score extends PixText
{
	static {
		fields(this, {
			timer: 0,
		});
	}
	construct(x, y, score) {
		const str = String(score);
		let font = Gfx.fontA;
		if ( score < 0 ) {
			font = Gfx.fontB;
		}

		super.construct(font);
		this.x = x;
		this.y = y;
		this.pxx();

		this.align = 0.5;
		this.ec -= 2;
		this.setText(str);

		Stage.me.dm.add(this, Stage.DP_FX);
		this.setWave(6, 0, 60, 80, 0.9);
		this.timer = 40;
	}
	update() {
		if ( --this.timer == 0 ) {
			this.squeeze( -0.15 );
		}
		if ( this.timer<0 && this.coef == 0 ) {
			this.kill();
		}

		super.update();
	}
}
