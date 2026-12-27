import { CardType } from '../common/CardType.js';
import { Lib, SharedObject, host, TextField, TextFormatAlign } from '../flash/index.js';
import { Obj, int } from '../common/compat.js';
import { PixSprite } from '../pix/index.js';
import { Gfx } from './Gfx.js';
import { Lang } from '../common/Lang.js';

export class Cs extends Obj
{
	static mcw = 400;
	static mch = 210;

	static option(name, fallback) {
		return SharedObject.getLocal("snake").data[name] ?? fallback;
	}
	// Souris et clavier d'un côté, doigt de l'autre : chacun garde son mode
	static control() {
		return host.touch.on ? Cs.option("touchType", 1) : SharedObject.getLocal("snake").data.controlType;
	}
	static setControl(id) {
		SharedObject.getLocal("snake").data[host.touch.on ? "touchType" : "controlType"] = id;
	}
	static controlNames() {
		return host.touch.on ? Lang.TOUCH_NAMES : Lang.CONTROL_NAMES;
	}
	static controlDescs() {
		return host.touch.on ? Lang.DESC_TOUCH : Lang.DESC_CONTROL;
	}
	static blood() {
		return Cs.option("stains", true) ? (Cs.option("gore", true) ? 0 : 1) : 2;
	}

	static START_CARDS = [CardType.POO, CardType.SQUIRREL, CardType.RUNE_BOOST, CardType.PIN, CardType.HORMONES ];

	static MAX_HAND = 6;
	static MAX_MOJO = 6;

	static SNAKE_DEFAULT_LENGTH = 120;
	static SNAKE_AUTO_ACC = 0.3;

	static SNAKE_SPEED = 1.3;
	static SNAKE_THRUST = 2;
	static SNAKE_SPEED_PENALTY = 6;

	static SNAKE_TURN_SPEED = 0.105;

	static FRUIT_TIMER = 360;
	static BONUS_TIMER = 360;

	static FRUTIPOWER_MAX = 100;
	static FRUTIPOWER_PENALTY = 200;

	static FREQ_FRUIT = 90;
	static FREQ_BONUS = 10000;
	static TIME_BLINK = 80;

	static DEFAULT_KEYS = [65, 90, 69, 82, 84, 89];
	static PIX = "<font color='#92d930'>.</font>";
	static PIX2 = "<font color='#52b31e'>.</font>";

	static getField(color = 0xFFFFFF,size = 10,align = 0,font = "04b03") {
		const field = new TextField();
		field.selectable = true;
		field.embedFonts = true;
		const tf = field.getTextFormat();
		tf.color = color;
		tf.font = font;
		tf.size = size;
		tf.align = [TextFormatAlign.LEFT, TextFormatAlign.CENTER, TextFormatAlign.RIGHT][align + 1];
		field.defaultTextFormat = tf;
		return field;
	}

	static getEnum(en,n) {
		return en[Object.keys(en)[n]];
	}

	static formatTime(time) {
		let sec = String(int(time/1000)%60);
		let min = String(int(time / 60000)%60);
		const h = int(time / (60000 * 60));

		while(sec.length < 2) sec = "0" + sec;
		while(min.length < 2) min = "0" + min;
		if( h == 0 ) return min + ":" + sec;

		let hou = String(h);
		while(hou.length < 2) hou = "0" + hou;
		return hou + ":" + min + ":" + sec;
	}

	static getLoadingBox() {
		const box = new PixSprite();
		box.x = Cs.mcw * 0.5;
		box.y = Cs.mch * 0.5;
		box.setAnim( Gfx.main.getAnim("loading_bar") );

		const f = Cs.getField(0xFFFFFF, 8, -1, "nokia");
		f.text = Lang.LOADING;
		f.width = f.textWidth + 3;
		f.x = -int(f.width * 0.5);
		f.y = - 15;
		box.addChild(f);

		return { base:box, field:f, field2:f, n:0 };
	}

	static getMousePos(mc) {
		let xm = 0;
		let ym = 0;

		while( mc != null ) {
			xm += mc.x;
			ym += mc.y;
			mc = mc.parent;
		}

		const root = Lib.current;
		xm = -(xm - root.mouseX*0.5);
		ym = -(ym - root.mouseY*0.5);

		return { x:xm, y:ym };
	}
}
