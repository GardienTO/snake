import { Visibility } from './Visibility.js';
import { fields } from '../../common/compat.js';

export class Vanish extends Visibility{
	static {
		fields(this, {
			timer: NaN,
			fadeLimit: NaN,
		});
	}

	construct(mc, timer = 10, fadeLimit = 10, fadeAlpha = false ) {
		super.construct(mc);
		this.timer = timer;
		this.fadeLimit = fadeLimit;
		this.fadeAlpha = fadeAlpha;
		this.alpha = this.root.alpha;
	}

	setFadeScale(x, y) {
		this.fadeScale = { sx:x, sy:y, scx:this.root.scaleX, scy:this.root.scaleY };
		return this;
	}

	setFadeBlur(x,y) {
		this.fadeBlur = { x:x, y:y };
		return this;
	}

	update() {
		if( this.root.parent == null ) {
			this.kill();
			return;
		}
		if ( this.timer-- < this.fadeLimit ) {
			this.setVisibility( this.curve(this.timer / this.fadeLimit));
			if( this.timer == 0 )
				this.kill();
		}
	}

	kill() {
		super.kill();
		if(this.root.parent != null) this.root.parent.removeChild(this.root);
	}
}
