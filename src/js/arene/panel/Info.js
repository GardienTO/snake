import { Game } from '../Game.js';
import { bind, fields, int } from '../../common/compat.js';
import { Lang } from '../../common/Lang.js';
import { But } from '../But.js';
import { Cs } from '../Cs.js';
import { Snk } from '../../common/Snk.js';
import { Gfx } from '../Gfx.js';
import { GlowFilter } from '../../flash/index.js';
import { Panel } from '../Panel.js';

export class Info extends Panel {
	static {
		fields(this, {
			timer: 0,
			title: null,
			desc: null,
			fieldTime: null,
			but: null,
		});
	}

	static TIME = 8;

	construct(title,desc,t) {
		this.pww = 200;
		this.phh = 92;
		this.timer = t;
		this.title = title;
		this.desc = desc;
		super.construct();

		Game.me.dm.add(this, 2);
		Game.me.action = bind(this, this.update);

		this.timer = Info.TIME*40;
	}
	updateDisplay() {
		super.updateDisplay();
		this.timer--;
		this.fieldTime.text = Lang.GAME_WILL_START + int(this.timer / 40) + " "+Lang.SECONDES;
		this.centerField(this.fieldTime);

		if( this.timer < 0 ) {
			if(this.fieldTime.visible) {
				this.fieldTime.visible = false;
				this.but = new But(Lang.START,bind(this, this.leave));
				this.box.addChild(this.but);
				this.but.y = this.fieldTime.y;
				this.but.x = Cs.mcw * 0.5;
			}
			this.but.update();
		}
	}

	display() {
		super.display();
		this.setTitle(this.title);

		const fieldDesc = Snk.getField(0xDDFFAA, 8, -1, "nokia");
		fieldDesc.x = Game.MARGIN;
		fieldDesc.y = 82;
		fieldDesc.multiline = true;
		fieldDesc.wordWrap = true;
		fieldDesc.width = this.width;
		fieldDesc.filters = [new GlowFilter(Gfx.col("green_1"),1,2,2,100)];
		this.box.addChild(fieldDesc);
		fieldDesc.text = this.desc;
		this.centerField(fieldDesc);

		this.fieldTime = Snk.getField(0xDDFFAA, 8, -1, "nokia");
		this.fieldTime.text = "";
		this.centerField(this.fieldTime);
		this.fieldTime.y = 132;
		this.box.addChild(this.fieldTime);
	}

	kill() {
		super.kill();
		Game.me.initIntro();
	}
}
