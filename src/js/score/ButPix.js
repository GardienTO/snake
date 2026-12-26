import { Element } from '../pix/index.js';
import { But } from './But.js';
import { fields } from '../common/compat.js';

export class ButPix extends But {
	static {
		fields(this, {
			ax: NaN,
			ay: NaN,
			frames: null,
			gfx: null,
		});
	}

	construct(f,fr) {
		super.construct(f);
		this.frames = fr;
		while(this.frames.length < 5) this.frames.push(fr[0]);
		this.ax = 0.5;
		this.ay = 0.5;
		this.ww = 21;
		this.hh = 22;

		this.gfx = new Element();
		this.addChild(this.gfx);

		this.out();
	}

	setState(n) {
		super.setState(n);
		const fr = this.frames[n];
		if( fr == null ) return;
		this.gfx.drawFrame(fr, this.ax, this.ay);
		this.ww = fr.width;
		this.hh = fr.height;
	}
}
