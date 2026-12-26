import { Cs } from '../Cs.js';
import { Event, Sprite } from '../../flash/index.js';
import { bind, fields } from '../../common/compat.js';
import { Game } from '../Game.js';
import { Filt } from '../../mt/Lib.js';
import { PixSprite } from '../../pix/index.js';

export class Debug extends Sprite{
	static {
		fields(this, {
			fields: null,
		});
	}

	construct() {
		super.construct();

		this.fields = [];
		for (let i = 0; i < 3; i++){
			const field = Cs.getField(0xFFFFFF, 8, -1, "nokia");
			field.text = "test";
			field.width = Cs.mcw;
			field.x = i * 60;
			this.addChild(field);
			this.fields.push(field);
		}

		this.addEventListener(Event.ENTER_FRAME, bind(this, this.update));
		Game.me.dm.add(this, 10);
		Filt.glow(this, 2, 12, 0x004400);
		this.y = Cs.mch - 12;
	}
	update(e) {
		let i = 0;
		for (const field of this.fields) {
			switch(i) {
				case 0: field.text = "sprites : " + PixSprite.all.length; break;
				case 1: field.text = "parts : " + Game.me.parts.length; break;
				case 2: field.text = "fx : " + Game.me.effects.length; break;
			}
			i++;
		}
	}
	kill() {
		this.removeEventListener(Event.ENTER_FRAME, bind(this, this.update));
		this.parent.removeChild(this);
	}
}
