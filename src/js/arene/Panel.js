import { Maths } from '../common/maths.js';
import { Mouse, Sprite } from '../flash/index.js';
import { fields, int } from '../common/compat.js';
import { Cs } from './Cs.js';
import { Gfx } from './Gfx.js';
import { Snk } from '../common/Snk.js';
import { Game } from './Game.js';

export class Panel extends Sprite {
	static {
		fields(this, {
			pww: 0,
			phh: 0,
			step: 0,
			coef: NaN,
			box: null,
			win: null,
		});
	}

	static me = null;

	construct() {
		Panel.me = this;
		super.construct();
		this.step = 0;
		this.coef = 0;
		Mouse.show();
	}

	update() {
		switch(this.step) {
			case 0:
				this.coef = Math.min(this.coef + 0.1, 1);
				this.setWindow(this.coef);
				if( this.coef == 1 ) {
					this.display();
					this.step++;
				}
				break;

			case 1:
				this.updateDisplay();
				break;

			case 2:
				this.coef = Math.min(this.coef + 0.1, 1);
				this.setWindow(1-this.coef);
				if( this.coef == 1 ) this.kill();
				break;
		}
	}
	updateDisplay() {
	}

	setWindow(coef) {
		coef = Maths.pow(coef, 2);

		const ww = int(this.pww*0.5 * coef);
		const hh = int(this.phh*0.5 * coef);

		if( this.win == null ) {
			this.win = new Sprite();
			this.addChild(this.win);
		}
		this.win.x = Cs.mcw * 0.5;
		this.win.y = Cs.mch * 0.5;
		let ma = 2;
		this.win.graphics.clear();
		this.win.graphics.beginFill(0xFFFFFF);
		this.win.graphics.drawRect( -(ww + ma), -(hh + ma), (ww + ma) * 2, (hh + ma) * 2);
		ma--;
		this.win.graphics.beginFill(Gfx.col("green_1"));
		this.win.graphics.drawRect(-(ww+ma),-(hh+ma),(ww+ma)*2,(hh+ma)*2);
		this.win.graphics.beginFill(Gfx.col("green_0"));
		this.win.graphics.drawRect( -ww, -hh, ww * 2, hh * 2);

		this.win.graphics.beginFill(0xFFFFFF);
		this.win.graphics.drawRect( -(ww+ma),-(hh+ma),(ww+ma)*2, int(14*coef));
	}

	display() {
		this.box = new Sprite();
		this.addChild(this.box);
	}

	setTitle(str) {
		const f = Snk.getField(Gfx.col("green_1"), 8, -1, "nokia");
		f.text = str;
		f.y = Cs.mch*0.5-(this.phh*0.5);
		f.width = f.textWidth + 3;
		f.x = int((Cs.mcw - f.width) * 0.5);
		this.box.addChild(f);
	}

	fadeOut() {
		if( this.step != 1 ) return;
		this.step = 2;
		this.coef = 0;
		this.box.visible = false;
	}

	centerField(f, widthMax) {
		// Mesuré sur toute la largeur : le champ garde sinon celle du texte précédent, nulle pour un texte vide
		if( widthMax != null ) f.width = widthMax;
		f.width = f.textWidth + 4;
		if( widthMax!= null && f.width > widthMax ) f.width = widthMax;
		f.x = Game.MARGIN + int((Cs.mcw - ( f.textWidth + Game.MARGIN * 2)) * 0.5);
	}

	kill() {
		Panel.me = null;
		if( this.parent!=null ) this.parent.removeChild(this);
	}

	leave() {
		this.coef = 0;
		this.step = 2;
		this.box.visible = false;
	}
}
