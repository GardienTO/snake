import { Lang } from '../common/Lang.js';
import { bind, fields } from '../common/compat.js';
import { But } from './But.js';
import { Gfx } from './Gfx.js';
import { Main } from './Main.js';
import { Cs } from './Cs.js';
import { DropShadowFilter, ExternalInterface, Sprite } from '../flash/index.js';

export class Promo extends Sprite{
	static {
		fields(this, {
			but: null,
		});
	}

	static WIDTH = 136;
	static HEIGHT = 200;

	construct() {
		super.construct();

		this.initBg();

		this.but = new But(Lang.I_SUBSCRIBE,bind(this, this.subscribe));
		this.addChild(this.but);
		this.but.x = Promo.WIDTH * 0.5;
		this.but.y = Promo.HEIGHT - 20;

		this.initText();
	}

	initBg() {
		const border = 1;
		const shade = 1;

		this.graphics.beginFill(0xFFFFFF);
		this.graphics.drawRect(0, 0, Promo.WIDTH, Promo.HEIGHT);

		this.graphics.beginFill(Gfx.col("green_1"));
		this.graphics.drawRect(border, border, Promo.WIDTH-border*2, Promo.HEIGHT-border*2);

		const m = border + shade;
		this.graphics.beginFill(Gfx.col("green_0"));
		this.graphics.drawRect(m, m, Promo.WIDTH-m*2, Promo.HEIGHT-m*2 );

		this.graphics.beginFill(Gfx.col("green_2"));
		this.graphics.drawRect(0, Promo.HEIGHT, Promo.WIDTH, 1);
	}

	update() {
		this.but.update();
	}

	initText() {
		const ma = 7;

		let y = 20.0;

		if( Main.slogan == null ) Main.slogan = "param slogan not found!" ;
		const a = Main.slogan.split(";");

		for (const str of a) {
			const f = Cs.getField(0xFFFFFF, 8, 0, "nokia");

			f.width = Promo.WIDTH - (ma+1);
			f.multiline = true;
			f.wordWrap = true;
			f.htmlText = this.center(str);
			f.x = ma;
			f.y = y;
			f.height = f.textHeight + 6;
			this.addChild(f);
			y += f.height + 6;

			f.filters = [ new DropShadowFilter(1,90,Gfx.col("green_1"),1,0,0,10)];
		}
	}
	red(str) {
		return "<font color='#FF6666'>" + str + "</font>";
	}
	center(str) {
		return "<p align='center'>" + str + "</p>" ;
	}

	subscribe() {
		ExternalInterface.call("_twSignUp", []) ;
	}
}
