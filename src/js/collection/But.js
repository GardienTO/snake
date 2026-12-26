import { Lib, MouseEvent, Sprite } from '../flash/index.js';
import { Main } from './Main.js';
import { PixSprite } from '../pix/index.js';
import { Gfx } from './Gfx.js';
import { bind, fields, int } from '../common/compat.js';

export class But extends Sprite {
	static {
		fields(this, {
			ww: 0,
			hh: 0,
			box: null,
			action: null,
			actionOver: null,
			actionOut: null,
			field: null,
			icon: null,
			disabled: false,
		});
	}

	construct(name,f,img = "icon_play") {
		this.action = f;
		super.construct();

		const mx = 6;

		this.box = new Sprite();

		this.field = Main.getField(0xFFFFFF, 8, -1, "nokia");
		this.field.text = name;
		this.field.width = this.field.textWidth + 3;
		this.field.height = this.field.textHeight + 3;
		this.field.x = mx+8;
		this.field.y = -1;

		this.icon = new PixSprite();
		this.icon.drawFrame( Gfx.main.get(0,img));
		this.icon.x = mx+4;
		this.icon.y = 6;

		this.box.addChild(this.field);
		this.box.addChild(this.icon);
		this.addChild(this.box);

		this.ww = int(this.field.width + 8 + 2 * mx);
		this.hh = 12;
		this.box.x = -int(this.ww * 0.5);

		this.addEventListener( MouseEvent.CLICK, bind(this, this.click) );
		this.addEventListener( MouseEvent.MOUSE_OVER, bind(this, this.over) );
		this.addEventListener( MouseEvent.MOUSE_OUT, bind(this, this.out) );

		this.out(null);
	}

	disable() {
		this.disabled = true;
		this.field.alpha = this.icon.alpha = 0.6;
		this.out(null);
	}
	over(e) {
		if( this.actionOver != null ) this.actionOver();
		if( this.disabled ) return;
		this.box.y = 1;
		this.box.graphics.clear();
		this.box.graphics.beginFill(Gfx.col("green_1"));
		this.box.graphics.drawRect(0, 0, this.ww, this.hh );
	}
	out(e) {
		if( this.actionOut != null ) this.actionOut();
		this.box.y = 0;
		this.box.graphics.clear();
		this.box.graphics.beginFill(this.disabled ? 0x9AA693 : Gfx.col("green_1"));
		this.box.graphics.drawRect(0, 0, this.ww, this.hh );
		this.box.graphics.beginFill(this.disabled ? 0x7C8776 : Gfx.col("green_2"));
		this.box.graphics.drawRect(0, this.hh, this.ww, 1 );
	}
	click(e) {
		if( this.disabled ) return;
		this.over(null);
		this.action();
	}

	kill() {
		Lib.current.stage.removeEventListener( MouseEvent.CLICK, bind(this, this.click) );
		if( this.parent != null ) this.parent.removeChild(this);
	}
}
