import { Gfx } from './Gfx.js';
import { Lib, MouseEvent, Sprite } from '../flash/index.js';
import { Cs } from './Cs.js';
import { Element } from '../pix/index.js';
import { bind, fields, int } from '../common/compat.js';

export class But extends Sprite {
	static {
		fields(this, {
			ww: 0,
			hh: 0,
			mx: 0,
			box: null,
			action: null,
			actionOver: null,
			actionOut: null,
			field: null,
			icon: null,
			icon2: null,
			colors: null,
			active: false,
			fieldNote: null,
		});
	}

	construct(name = "", f, c, ico = "icon_play",mx = 6 ) {
		this.colors = [Gfx.col("green_1"),Gfx.col("green_2")];
		if( c != null ) this.colors = c;
		this.action = f;
		super.construct();

		this.hh = 12;
		this.mx = mx;

		this.box = new Sprite();
		this.addChild(this.box);

		this.field = Cs.getField(0xFFFFFF, 8, -1, "nokia");

		this.field.y = -1;
		this.box.addChild(this.field);

		this.icon = new Element();
		this.icon.x = mx+4;
		this.icon.y = 6;
		this.box.addChild(this.icon);

		this.setTitle(name, ico);

		Lib.current.stage.addEventListener( MouseEvent.CLICK, bind(this, this.click) );
	}
	setTitle( name, ico ) {
		this.ww = 2*this.mx;

		this.field.text = name;
		this.field.width = this.field.textWidth + 3;
		this.field.x = this.mx-1;
		this.ww += int(this.field.textWidth);

		this.icon.visible = false;
		if( ico != null ){
			this.icon.drawFrame( Gfx.main.get(0, "icon_play"));
			this.icon.visible = true;
			this.ww += 8;
			this.field.x += 8+1;
		}

		this.box.x = -int(this.ww * 0.5);
		this.out();
	}

	update() {
		const pos = Cs.getMousePos(this);
		const isActive = Math.abs(pos.x) < this.ww * 0.5 && pos.y > 0 && pos.y < this.hh;
		if( this.active && !isActive ) this.out();
		if( !this.active && isActive ) this.over();
	}
	checkOut() {
		const pos = Cs.getMousePos(this);
		const isActive = Math.abs(pos.x) < this.ww * 0.5 && pos.y > 0 && pos.y < this.hh;
		if( this.active && !isActive ) this.out();
	}
	checkIn() {
		const pos = Cs.getMousePos(this);
		const isActive = Math.abs(pos.x) < this.ww * 0.5 && pos.y > 0 && pos.y < this.hh;
		if( !this.active && isActive ) this.over();
	}

	over() {
		this.active = true;
		this.box.y = 1;
		this.box.graphics.clear();
		this.box.graphics.beginFill(this.colors[0]);
		this.box.graphics.drawRect(0, 0, this.ww, this.hh );
		if( this.actionOver != null ) this.actionOver();
	}
	out() {
		this.active = false;
		this.box.y = 0;
		this.box.graphics.clear();
		this.box.graphics.beginFill(this.colors[0]);
		this.box.graphics.drawRect(0, 0, this.ww, this.hh );
		this.box.graphics.beginFill(this.colors[1]);
		this.box.graphics.drawRect(0, this.hh, this.ww, 1 );
		if( this.actionOut != null ) this.actionOut();
	}
	click(e) {
		if(!this.active) return;
		this.out();
		if( this.action!=null )this.action();
	}
	addNote(str,token = false) {
		const f = Cs.getField(0xFFFFFF, 8, -1, "nokia");
		f.text = str;
		f.width = f.textWidth + 3;
		f.x = int(this.box.width*0.5) + 4;
		f.y = -1;
		this.addChild(f);

		if( token ){
			this.icon2 = new Element();
			this.icon2.drawFrame(Gfx.main.get("icon_token"),0,0);
			this.icon2.x = f.x+f.width;
			this.icon2.y = f.y+2;
			this.addChild(this.icon2);
		}
	}

	kill() {
		Lib.current.stage.removeEventListener( MouseEvent.CLICK, bind(this, this.click) );
		if( this.parent != null ) this.parent.removeChild(this);
	}

	setTransp(width,height) {
		this.ww = width;
		this.hh = height;
		this.visible = false;
	}
}
