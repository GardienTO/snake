import { DropShadowFilter, Mouse, Sprite } from '../flash/index.js';
import { Game, GameMode } from './Game.js';
import { Stage } from './Stage.js';
import { Gfx } from './Gfx.js';
import { PixSprite, PixText } from '../pix/index.js';
import { Cs } from './Cs.js';
import { Obj, fields, int } from '../common/compat.js';
import { Frutibar } from './Frutibar.js';
import { ControlType } from '../common/Protocol.js';
import { Part } from './Part.js';
import { Brandy } from './fx/Brandy.js';
import { FxFlash } from './fx/Flash.js';

export class Inter extends Obj {
	static {
		fields(this, {
			width: NaN,
			score: null,
			timer: null,
			frutibar: null,
			shields: null,
			root: null,
			mouseIcon: null,
		});
	}
	static me = null;

	construct() {
		Inter.me = this;
		this.root = new Sprite();
		Game.me.dm.add(this.root, Game.DP_INTER);
		this.root.x = Game.MARGIN;
		this.root.y = -100;

		this.width = Stage.me.width;
		const shadowFilter = new DropShadowFilter(1, 90, 0x004400, 1, 0, 0, 4);
		let x = 0;

		this.score = new PixText(Gfx.fontD);
		this.root.addChild(this.score);
		this.score.x = x;
		this.score.y = 5 ;
		this.score.ec += 1;
		this.score.filters = [shadowFilter];
		this.majScore();
		x += 39;

		const tw = 28;
		this.timer = Cs.getField(0xFFFFFF,8,-1);
		this.timer.x = int(this.width-tw);
		this.timer.y = 1;
		this.timer.text = "00:00";
		this.timer.width = this.timer.textWidth + 5;
		this.root.addChild(this.timer);
		this.timer.filters = [shadowFilter];

		this.shields = [];
		for (let i = 0, iMax = Game.me.shieldMax; i < iMax; i++) {
			const sp = new PixSprite();
			sp.drawFrame(Gfx.main.get(0, "shield"),0,0);
			sp.x = x;
			sp.y = 2;
			this.root.addChild(sp);
			x += 8;
			this.shields.push(sp);
		}
		x += 1;

		this.frutibar = new Frutibar( int(this.width-100), 0 );
		this.frutibar.x = x;
		this.frutibar.y = 2;
		this.majFrutipower(0);
	}
	majShields() {
		let count = Game.me.shield;
		let coef = Game.me.shieldCoef;

		for (const sh of this.shields) {
			let frame = 0;
			if( count > 0 ) {
				count--;
				frame = 9;
			}else if( coef > 0 ) {
				frame = int(coef * 9);
				coef = 0;
			}
			sh.drawFrame( Gfx.main.get(frame, "shield") );
		}
	}
	majFrutipower(c) {
		this.frutibar.set(c);
	}
	majScore() {
		let str = String(Game.me.score);
		while (str.length < 6) str = "0" + str;
		this.score.setText(str);
		if( Game.me.score == 0 ) return;
		this.score.setWave(0, 2, 40, 90, 0.8);
	}

	updateChrono(time) {
		this.timer.text = Cs.formatTime(time);
		Game.me.gameLog.chrono = time;
	}
	updateMouseIcon() {
		if( Game.me.controlType != ControlType.CT_MOUSE || Game.me.demo || Game.me.mode == GameMode.GM_REPLAY ) {
			if(this.mouseIcon != null ) {
				this.mouseIcon.kill();
				this.mouseIcon = null;
			}
			Mouse.show();
			return;
		}

		if( this.mouseIcon == null ) {
			this.mouseIcon = Part.get();
			this.mouseIcon.sprite.setAnim(Gfx.main.getAnim("mouse_icon"));
			this.mouseIcon.sprite.anim.stop();
			this.mouseIcon.dropShade();
			Stage.me.dm.add(this.mouseIcon.sprite, Stage.DP_FX);
		}

		let pos = Cs.getMousePos(Stage.me.root);
		pos.x += Brandy.DECAL.x;
		pos.y += Brandy.DECAL.y;
		pos = Stage.me.clamp(pos.x, pos.y, 5);

		this.mouseIcon.x = pos.x;
		this.mouseIcon.y = pos.y;

		const visible = Stage.me.isIn(pos.x, pos.y, 8);
		if( visible ) Mouse.hide();
		else Mouse.show();
	}

	setThrust(flag) {
		if( this.mouseIcon == null ) return;
		this.mouseIcon.sprite.anim.play(flag?1:0);
		if( flag && Game.me.gtimer % 10 == 0 ) new FxFlash(this.mouseIcon.sprite);
	}
}
