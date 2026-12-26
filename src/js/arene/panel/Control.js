import { Game } from '../Game.js';
import { bind, fields, int } from '../../common/compat.js';
import { BlendMode, DropShadowFilter, GlowFilter, Lib, MouseEvent, SharedObject, Sprite } from '../../flash/index.js';
import { Lang } from '../../common/Lang.js';
import { Element } from '../../pix/index.js';
import { Cs } from '../Cs.js';
import { Gfx } from '../Gfx.js';
import { Snk } from '../../common/Snk.js';
import { Panel } from '../Panel.js';

export class Control extends Panel {
	static {
		fields(this, {
			buts: null,
			fieldDesc: null,
			illus: null,
			next: null,
			descId: null,
		});
	}
	static me = null;

	construct(f) {
		this.next = f;
		this.pww = 200;
		this.phh = 150;
		Control.me = this;
		super.construct();
		Game.me.dm.add(this, 10);
		Game.me.action = bind(this, this.update);
		Lib.current.stage.addEventListener( MouseEvent.CLICK, bind(this, this.validate) );
	}
	update() {
		super.update();
	}
	updateDisplay() {
		for (const b of this.buts) b.update();
	}

	display() {
		super.display();

		this.setTitle(Lang.CHOOSE_CONTROL);

		this.illus = new Element();
		this.illus.x = Cs.mcw * 0.5;
		this.illus.y = 80;
		this.box.addChild(this.illus);
		this.illus.filters = [new DropShadowFilter(3, 45,Gfx.col("green_1"), 1, 0, 0, 10)];

		this.buts = [];
		for (let id = 0; id < 3; id++) {
			const but = new ControlBut(id);
			but.x = Cs.mcw * 0.5 + (id - 1.5) * (ControlBut.WIDTH+2) +1;
			but.y = this.illus.y + 40;

			this.box.addChild(but);
			this.buts.push(but);
		}

		this.fieldDesc = Snk.getField(0xDDFFAA, 8, -1, "nokia");
		this.fieldDesc.x = Game.MARGIN;
		this.fieldDesc.y = this.illus.y+60;
		this.fieldDesc.multiline = true;
		this.fieldDesc.wordWrap = true;
		this.fieldDesc.width = this.width;
		this.fieldDesc.filters = [new GlowFilter(Gfx.col("green_1"),1,2,2,100)];
		this.box.addChild(this.fieldDesc);

		const so = SharedObject.getLocal("snake");
		let auto = so.data.controlType;
		if( auto == null ) auto = 0;
		this.buts[auto].select();
	}
	showDesc(id) {
		this.descId = id;
		this.displayDesc(id);
	}
	hideDesc(id) {
		if( this.descId != id ) return;
		this.displayDesc();
		this.descId = null;
		this.illus.visible = false;
	}
	displayDesc(id) {
		let str = "";
		if( id!=null ) str = Lang.DESC_CONTROL[this.descId];
		this.fieldDesc.htmlText = str;
		this.centerField(this.fieldDesc,this.win.width);
		this.illus.visible = true;
		this.illus.drawFrame(Gfx.main.get([2, 3, 0][id], "art_control"));
		if( id == 3 ) this.illus.visible = false;
	}

	validate(e) {
		if( this.descId == null ) return;
		const so = SharedObject.getLocal("snake");
		if(so.data.controlType == this.descId ) so.data.controlRepeat++;
		else so.data.controlRepeat = 0;
		so.data.controlType = this.descId;
		so.flush();

		this.leave();
		Lib.current.stage.removeEventListener( MouseEvent.CLICK, bind(this, this.validate) );
	}

	kill() {
		super.kill();

		this.next();
	}
}

class ControlBut extends Sprite {
	static {
		fields(this, {
			id: 0,
			selected: false,
			light: null,
		});
	}

	static WIDTH = 60;
	static HEIGHT = 12;

	construct(id) {
		this.id = id;
		super.construct();

		this.selected = false;

		const gfx = this.graphics;
		gfx.beginFill(0xFFFFFF);
		gfx.drawRect(0, 0, ControlBut.WIDTH, ControlBut.HEIGHT);
		let ma = 1;
		gfx.beginFill(Gfx.col("red_0"));
		gfx.drawRect(ma,ma,ControlBut.WIDTH-2*ma,ControlBut.HEIGHT-2*ma);

		const f = Snk.getField(0xFFFFFF, 8, -1, "nokia");
		f.text = Lang.CONTROL_NAMES[id];
		f.y = -1;
		f.width = f.textWidth + 3;
		f.x = int((ControlBut.WIDTH - f.width) * 0.5);
		f.blendMode = BlendMode.OVERLAY;
		this.addChild(f);

		ma = 2;
		this.light = new Sprite();
		this.light.graphics.lineStyle(2, 0xFFFFFF,1);
		this.light.graphics.beginFill(0xFFFFFF);
		this.light.graphics.drawRect( -ma, -ma, ControlBut.WIDTH + 2 * ma, ControlBut.HEIGHT + 2 * ma);
		this.light.alpha = 0.25;
		this.light.blendMode = BlendMode.ADD;
		this.light.visible = false;
		this.addChild(this.light);
	}

	update() {
		const xm = (this.mouseX - this.x) * 0.5;
		const ym = (this.mouseY - this.y) * 0.5;
		const over = xm > 0 && xm < ControlBut.WIDTH && ym > 0 && ym < ControlBut.HEIGHT;

		if( over && !this.selected ) this.select();
	}

	select() {
		for (const but of Control.me.buts) {
			if( but == this ) continue;
			but.unselect();
		}

		this.selected = true;
		Control.me.showDesc(this.id);

		this.light.visible = true;
	}
	unselect() {
		this.selected = false;
		Control.me.hideDesc(this.id);
		this.light.visible = false;
	}
}
