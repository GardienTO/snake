import { Lib, MouseEvent, Sprite } from '../flash/index.js';
import { bind, fields } from '../common/compat.js';
import { Snk } from '../common/Snk.js';

export class But extends Sprite {
	static {
		fields(this, {
			ww: 0,
			hh: 0,
			action: null,
			sleepAlpha: NaN,
			active: false,
			highlight: false,
			sleep: false,
		});
	}

	construct(f) {
		this.action = f;
		super.construct();
		this.sleep = false;
		this.active = false;
		this.highlight = false;
		this.ww = 10;
		this.hh = 10;
		this.sleepAlpha = 1;

		Lib.current.stage.addEventListener( MouseEvent.MOUSE_DOWN, bind(this, this.mouseDown) );
		Lib.current.stage.addEventListener( MouseEvent.MOUSE_UP, bind(this, this.mouseUp) );
		Lib.current.stage.addEventListener( MouseEvent.CLICK, bind(this, this.click) );
	}

	update() {
		if( this.sleep ) return;

		const pos = Snk.getMousePos(this);
		const on = Math.abs(pos.x) < this.ww * 0.5 && Math.abs(pos.y) < this.hh * 0.5 ;

		if( this.active && !on ) this.out();
		if( !this.active && on ) this.over();
	}

	over() {
		this.active = true;
		this.setState(1);
	}
	out() {
		this.active = false;
		this.setState(this.highlight?3:0);
	}
	mouseDown(e) {
		if( this.sleep || !this.active ) return;
		this.setState(2);
	}
	mouseUp(e) {
		if( this.sleep ) return;
		if(this.active) this.over();
		else this.out();
	}

	click(e) {
		if(!this.active) return;
		this.over();
		this.action();
	}
	setState(n) {
	}

	setHighlight(flag) {
		this.highlight = flag;
		this.setState(this.highlight?3:0);
	}
	setSleep(flag) {
		this.alpha = flag?this.sleepAlpha:1;
		this.sleep = flag;
		this.active = false;
		this.setState(this.sleep?4:0);
	}

	setSize(w,h) {
		this.ww = w;
		this.hh = h;
		this.setState(0);
	}

	kill() {
		Lib.current.stage.removeEventListener( MouseEvent.MOUSE_DOWN, bind(this, this.mouseDown) );
		Lib.current.stage.removeEventListener( MouseEvent.MOUSE_UP, bind(this, this.mouseUp) );
		Lib.current.stage.removeEventListener( MouseEvent.CLICK, bind(this, this.click) );
		if( this.parent != null ) this.parent.removeChild(this);
	}
}
