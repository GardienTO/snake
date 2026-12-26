import { Stage } from '../Stage.js';
import { ColorTransform } from '../../flash/index.js';
import { CardFx } from './CardFx.js';
import { fields } from '../../common/compat.js';

export class Broom extends CardFx {
	static {
		fields(this, {
			timer: 0,
		});
	}

	construct(ca) {
		super.construct(ca);
		this.timer = 0;
	}

	update() {
		super.update();

		if( this.timer++ % 5 == 0 ) {
			const bmp = Stage.me.gore.bitmapData;
			const ct = new ColorTransform( 1, 1, 1, 1, 0, 0, 0, -10);
			bmp.colorTransform(bmp.rect,ct);
			Stage.me.renderBg(bmp.rect);
		}
	}
}
