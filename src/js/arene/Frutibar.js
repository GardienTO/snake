import { Inter } from './Inter.js';
import { Gfx } from './Gfx.js';
import { Extendable } from '../pix/index.js';
import { fields, int } from '../common/compat.js';
import { Col } from '../mt/Lib.js';
import { Sprite } from '../flash/index.js';

export class Frutibar extends Sprite
{
	static {
		fields(this, {
			bar: null,
			bg: null,
			totalWidth: NaN,
			flh: null,
		});
	}

	construct(w,skin) {
		super.construct();
		this.totalWidth = w - 8;
		Inter.me.root.addChild(this);

		this.bg = new Extendable( Gfx.main.get(0, "frutibar_bg"), 4, 8 );
		this.bar = new Extendable( Gfx.main.get(skin, "frutibar"), 4, 9 );
		this.addChild(this.bg);
		this.addChild(this.bar);
		this.bg.setWidth(this.totalWidth);
	}

	set(c) {
		this.bar.setWidth( c*this.totalWidth );
	}

	update() {
		if ( this.flh != null) {
			this.flh *= 0.75;
			let inc = int(this.flh * 255);
			if ( inc < 10 ) {
				inc = 0;
				this.flh = null;
			}
			Col.setColor(this.bar, 0, inc );
		}
	}
}
