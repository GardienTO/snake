import { Element } from '../pix/index.js';
import { Lib, MouseEvent, Sprite } from '../flash/index.js';
import { bind, fields } from '../common/compat.js';
import { Snk } from '../common/Snk.js';
import { Main } from './Main.js';

export class But extends Sprite {
	static {
		fields(this, {
			ww: 0,
			hh: 0,
			ax: NaN,
			ay: NaN,
			frames: null,
			gfx: null,
			action: null,
			active: false,
		});
	}

	construct(f,fr) {
		this.action = f;
		super.construct();
		this.frames = fr;
		this.ax = 0.5;
		this.ay = 0.5;
		this.ww = 21;
		this.hh = 12;

		this.gfx = new Element();
		this.addChild(this.gfx);

		Lib.current.stage.addEventListener( MouseEvent.CLICK, bind(this, this.click) );

		this.out();
	}

	update() {
		const pos = Snk.getMousePos(this);
		const isActive = Math.abs(pos.x) < this.ww * 0.5 && Math.abs(pos.y) < this.hh * 0.5 && Main.MOUSE_IN;
		if( this.active && !isActive ) this.out();
		if( !this.active && isActive ) this.over();
	}

	over() {
		this.active = true;
		this.setState(1);
	}
	out() {
		this.active = false;
		this.setState(0);
	}
	click(e) {
		if(!this.active) return;
		this.over();
		this.action();
	}
	setState(n) {
		const fr = this.frames[n];
		if( fr == null ) return;
		this.gfx.drawFrame(fr, this.ax, this.ay);
		Main.screen.update();
	}

	kill() {
		Lib.current.stage.removeEventListener( MouseEvent.CLICK, bind(this, this.click) );
		if( this.parent != null ) this.parent.removeChild(this);
	}
}
