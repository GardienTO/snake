import { BlurFilter } from '../../flash/index.js';
import { MtFx } from './Fx.js';
import { fields } from '../../common/compat.js';

export class Visibility extends MtFx{
	static {
		fields(this, {
			alpha: NaN,
			fadeAlpha: false,
			fadeScale: null,
			fadeBlur: null,
			root: null,
		});
	}

	construct(mc) {
		super.construct();
		this.root = mc;
	}

	setVisibility(c) {
		if( this.fadeAlpha ) this.root.alpha = c * this.alpha;
		if( this.fadeBlur != null ) this.root.filters = [ new BlurFilter(this.fadeBlur.x*(1-c),this.fadeBlur.y*(1-c)) ];

		if( this.fadeScale != null ) {
			switch(this.fadeScale.sx) {
				case -1: this.root.scaleX = this.fadeScale.scx / c; break;
				case 1: this.root.scaleX = this.fadeScale.scx * c; break;
			}
			switch(this.fadeScale.sy) {
				case -1: this.root.scaleY = this.fadeScale.scy / c; break;
				case 1: this.root.scaleY = this.fadeScale.scy * c; break;
			}
		}

		return this;
	}
}
