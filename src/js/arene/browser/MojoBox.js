import { Browser } from '../Browser.js';
import { Cs } from '../Cs.js';
import { Lang } from '../../common/Lang.js';
import { Gfx } from '../Gfx.js';
import { BlendMode, ColorMatrixFilter, GlowFilter } from '../../flash/index.js';
import { fields, int } from '../../common/compat.js';
import { Filt, Tween2 } from '../../mt/Lib.js';
import { Card } from '../Card.js';
import { Element } from '../../pix/index.js';

export class MojoBox extends Element {
	static {
		fields(this, {
			over: false,
			tween: null,
			coef: NaN,
			spc: NaN,
			field: null,
			desc: null,
			play: null,
			ready: false,
		});
	}

	static WIDTH = 76;
	static HEIGHT = 62;
	static SPEED = 16;

	construct() {
		super.construct();
		Browser.me.dm.add(this, 2);

		this.x = (Cs.mcw - MojoBox.WIDTH) * 0.5;
		this.y = Browser.me.getHandY();

		let f = Cs.getField(0xFFBBBB, 8, -1, "nokia");
		this.addChild(f);
		f.wordWrap = true;
		f.multiline = true;
		f.x = 1;
		f.y = 3;
		f.text = Lang.MOJO_LEFT;
		f.width = MojoBox.WIDTH - 1;
		f.height = 32;
		f.filters = [ new GlowFilter(Gfx.col("red_1"), 1, 2, 2, 40)];
		this.desc = f;

		f = Cs.getField( Gfx.col("green_2"), 16, -1, "nokia");
		this.addChild(f);
		f.y = 17;
		f.text = Lang.PLAY;
		f.width = f.textWidth + 3;
		f.x = int((MojoBox.WIDTH - f.width) * 0.5);
		f.filters = [ new GlowFilter(Gfx.col("green_0"), 1, 4, 4 , 40)];
		this.play = f;

		f = Cs.getField(0xFFBBBB, 40, 0, "upheavel");
		this.addChild(f);
		f.y = 12;
		f.text = "6";
		f.width = MojoBox.WIDTH;
		this.field = f;

		this.ready = true;
		this.setReady(false);
		this.setValue(6);
	}

	update() {
		if( this.tween != null ) {
			this.coef = Math.min(this.coef + this.spc, 1);
			const p = this.tween.getPos(this.coef);
			this.x = p.x;
			this.y = p.y;
			if( this.coef == 1 ) {
				this.tween = null;
			}
		}

		const xm = (this.mouseX - this.x) * 0.5;
		const ym = (this.mouseY - this.y) * 0.5;
		this.over = xm > 0 && xm < MojoBox.WIDTH && ym > 0 && ym < MojoBox.HEIGHT;

		if( this.ready ){
			this.filters = [];
			this.blendMode = BlendMode.NORMAL;
			this.alpha = 1;
			if( this.over ) {
				this.blendMode = BlendMode.ADD;
				this.alpha = 0.6;
				Filt.glow(this, 8, 1, 0xFFFFFF);
			}
		}
	}

	moveTo(ex, ey) {
		const dx = ex - this.x;
		const dy = ey - this.y;
		const dist = Math.sqrt(dx * dx + dy * dy);
		this.tween = new Tween2( this.x, this.y, ex, ey );
		this.coef = 0;
		this.spc = MojoBox.SPEED / dist;
	}

	setValue(n) {
		this.desc.text = Lang.MOJO_LEFT;

		const m = [
			0, 1, 0, 0, 80,
			0, 0, 1, 0, 0,
			1, 0, 0, 0, 0,
			0, 0, 0, 1, 0,
		];
		this.filters = [ new ColorMatrixFilter(m)];

		if( n < 0 ) {
			n *= -1;
			this.desc.text = Lang.MOJO_FULL;
			this.filters = [];
		}
		const str = String(n);
		this.field.text = str;

		this.desc.x = int((MojoBox.WIDTH - this.desc.textWidth) * 0.5);
		this.desc.y = 10 - int(this.desc.textHeight * 0.5);
	}

	majPos() {
		const max = Browser.me.getHandTotal();
		const ec = 3;
		const ww = max * Card.WIDTH + (max - 1) * ec + MojoBox.WIDTH;
		const bx = int((Cs.mcw - ww) * 0.5);
		this.moveTo( bx, Browser.me.getHandY() );
	}
	setReady( fl) {
		if( fl == this.ready ) return;
		this.ready = fl;
		this.drawFrame( Gfx.main.get(this.ready?1:0, "mojo"),0,0);
		this.field.visible = !this.ready;
		this.desc.visible = !this.ready;
		this.play.visible = this.ready;
	}

	isAction() {
		return this.ready && this.over;
	}
}
