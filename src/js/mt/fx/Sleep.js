import { MtFx } from './Fx.js';
import { fields } from '../../common/compat.js';

export class Sleep extends MtFx {
	static {
		fields(this, {
			f: null,
			count: 0,
			onWakeUp: null,
		});
	}

	construct(f,onWakeUp,count = 10) {
		this.f = f;
		this.onWakeUp = onWakeUp;
		this.count = count;
		MtFx.DEFAULT_MANAGER.remove(f);
		super.construct();
	}

	update() {
		super.update();
		if( this.count-- <= 0 ) {
			if( this.f!= null ){
				MtFx.DEFAULT_MANAGER.add(this.f);
				this.f.update();
			}
			if( this.onWakeUp != null ) this.onWakeUp();
			this.kill();
		}
	}

	hide(mc,play = false) {
		mc.visible = false;
		if ( play ) mc.stop();
		this.onWakeUp = () => {
			mc.visible = true;
			if ( play ) mc.play();
		};
	}
}
