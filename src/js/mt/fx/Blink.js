import { MtFx } from './Fx.js';
import { fields } from '../../common/compat.js';

export class Blink extends MtFx{
	static {
		fields(this, {
			mc: null,
			timer: 0,
			on: 0,
			off: 0,
		});
	}

	construct(mc, timer = 10, on = 2, off = 2) {
		super.construct();
		this.mc = mc;
		this.timer = timer;
		this.on = on;
		this.off = off;
	}

	update() {
		this.mc.visible = Math.abs(this.timer) % (this.on + this.off) < this.on;
		this.timer--;
		if(this.mc.parent == null) this.kill();

		if( this.timer == 0 ) this.kill();
	}
}
