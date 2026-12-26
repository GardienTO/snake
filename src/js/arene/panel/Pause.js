import { Game } from '../Game.js';
import { Lang } from '../../common/Lang.js';
import { Cs } from '../Cs.js';
import { bind, fields, int } from '../../common/compat.js';
import { But } from '../But.js';
import { SharedObject } from '../../flash/index.js';
import { Snk } from '../../common/Snk.js';
import { ControlType } from '../../common/Protocol.js';
import { Panel } from '../Panel.js';

export class Pause extends Panel {
	static {
		fields(this, {
			buts: null,
			butControl: null,
			butGore: null,
		});
	}

	construct() {
		this.pww = 100;
		this.phh = 110;
		super.construct();
		Game.me.dm.add(this, 10);
	}

	update() {
		super.update();
	}
	display() {
		super.display();
		this.setTitle(Lang.PAUSE_TITLE);
		this.buts = [];

		let y = (Cs.mch-this.phh)*0.5 + 20 ;

		let f = this.getSect(Lang.CONTROL);
		f.y = y;
		y += 14;

		let but = new But("", bind(this, this.toggleControls),null,null);
		but.x = Cs.mcw * 0.5;
		but.y = y;
		this.box.addChild(but);
		this.buts.push(but);
		this.butControl = but;
		this.displayControlType();
		y += 16;

		f = this.getSect(Lang.GORE);
		f.y = y;
		y += 14;

		but = new But("", bind(this, this.toggleGore),null,null);
		but.x = Cs.mcw * 0.5;
		but.y = y;
		this.box.addChild(but);
		this.buts.push(but);
		this.butGore = but;
		this.displayGore();

		but = new But(Lang.PAUSE_OFF, bind(this, this.fadeOut), null);
		but.x = Cs.mcw * 0.5;
		but.y = (Cs.mch + this.phh) * 0.5 - 16;
		this.buts.push(but);
		this.box.addChild(but);
	}

	toggleControls() {
		const so = SharedObject.getLocal("snake");
		const type = so.data.controlType;
		const newType = (type + 1) % 3;
		so.data.controlType = newType;
		Game.me.setControl( Snk.getEnum(ControlType, newType) );
		so.flush();
		this.displayControlType();
	}
	displayControlType() {
		const so = SharedObject.getLocal("snake");
		const type = so.data.controlType;
		this.butControl.setTitle(Lang.CONTROL_NAMES[type],null);
	}

	toggleGore() {
		const so = SharedObject.getLocal("snake");
		const n = (Cs.blood() + 1) % 3;
		so.data.gore = n != 1;
		so.data.stains = n != 2;
		so.flush();
		Game.me.setBlood(n);
		this.displayGore();
	}
	displayGore() {
		this.butGore.setTitle(Lang.GORE_NAMES[Cs.blood()],null);
	}

	getSect(str) {
		const f = Cs.getField(0xFFFFFF,8,-1,"nokia");
		f.text = str;
		f.width = f.textWidth+3;
		f.x = int((Cs.mcw - f.width) * 0.5);
		this.box.addChild(f);
		return f;
	}

	updateDisplay() {
		super.updateDisplay();
		for (const b of this.buts) b.update();
	}

	kill() {
		this.butControl.kill();
		this.butGore.kill();
		super.kill();
		Game.me.pause = null;
	}
}
