import { Snk } from '../common/Snk.js';
import { fields, int } from '../common/compat.js';
import { But } from './But.js';

export class ButText extends But {
	static {
		fields(this, {
			field: null,
			bgColors: null,
			textColors: null,
			hBordColors: null,
		});
	}

	construct(f,str) {
		super.construct(f);

		this.bgColors = [0, 0x880000, 0, 0x440000];
		this.textColors = [0xFFFFFF,0xFFFFFF,0xFFFFFF,0xFFFFFF];
		this.hBordColors = [null,null,null,null];

		this.field = Snk.getField(0xFFFFFF, 8, -1, "nokia");
		this.field.y -= 7;
		this.field.text = str;

		this.addChild(this.field);

		this.over();
	}

	setSize(w,h) {
		this.field.width = w;
		this.field.x = -int((this.field.textWidth+3) * 0.5);
		super.setSize(w, h);
	}

	setState(n) {
		super.setState(n);

		this.graphics.clear();

		const hbc = this.hBordColors[n];
		if( hbc != null) {
			const ma = 1;
			this.graphics.beginFill( hbc );
			this.graphics.drawRect( -this.ww * 0.5, -(ma+this.hh * 0.5), this.ww, this.hh+2*ma);
		}

		this.graphics.beginFill( this.bgColors[n] );
		this.graphics.drawRect( -this.ww * 0.5, -this.hh * 0.5, this.ww, this.hh);

		this.field.textColor = this.textColors[n];
	}
}
