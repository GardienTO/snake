import { Visibility } from './Visibility.js';
import { fields } from '../../common/compat.js';

export class Spawn extends Visibility{
	static {
		fields(this, {
			spc: NaN,
		});
	}

	construct(mc, spc = 0.1, alpha = true, grow = false ) {
		super.construct(mc);
		this.spc = spc;
		if( alpha ) this.setFadeAlpha();
		if( grow ) this.setFadeScale(1,1);
	}

	setFadeScale(x,y) {
		this.fadeScale = { sx:x, sy:y, scx:this.root.scaleX, scy:this.root.scaleY };
		switch(x) {
			case -1: this.root.scaleX = 100000; break;
			case 1: this.root.scaleX = 0; break;
		}
		switch(y) {
			case -1: this.root.scaleY = 100000; break;
			case 1: this.root.scaleY = 0; break;
		}
	}
	setFadeAlpha() {
		this.alpha = this.root.alpha;
		this.root.alpha = 0;
		this.fadeAlpha = true;
	}

	setFadeBlur(x,y) {
		this.fadeBlur = { x:x, y:y };
	}

	update() {
		super.update();
		this.coef = Math.min(this.coef + this.spc, 1);
		this.setVisibility( this.curve(this.coef) );

		if( this.coef == 1 ) this.kill();
	}
}
