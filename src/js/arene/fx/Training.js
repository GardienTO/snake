import { ColorTransform, Sprite } from '../../flash/index.js';
import { Game } from '../Game.js';
import { Lang } from '../../common/Lang.js';
import { bind, fields, int } from '../../common/compat.js';
import { But } from '../But.js';
import { Col } from '../../mt/Lib.js';
import { IncWidth } from './IncWidth.js';
import { IncHeight } from './IncHeight.js';
import { Cs } from '../Cs.js';
import { Panel } from '../Panel.js';
import { Stage } from '../Stage.js';
import { Fx } from '../Fx.js';

export class Training extends Fx {
	static {
		fields(this, {
			lifetime: NaN,
			buts: null,
			box: null,
			fieldControl: null,
		});
	}
	static me = null;

	construct() {
		Training.me = this;
		super.construct();

		this.box = new Sprite();
		Game.me.dm.add(this.box, 0);

		this.buts = [];
		let but = new But(Lang.OPTIONS, bind(Game.me, Game.me.togglePause),null,null,4 );
		but.x = 28;
		but.y = 74;
		but.mx = 2;
		Col.setColor(but, 0, 20);
		this.box.addChild(but);
		this.buts.push(but);

		but = new But(Lang.QUIT, bind(this, this.leave),null,null,4 );
		but.x = 28;
		but.y = 90;
		but.mx = 2;
		Col.setColor(but, 0, 20);
		this.box.addChild(but);
		this.buts.push(but);

		new IncWidth(48);
		new IncHeight(-18);

		this.fieldControl = Cs.getField(0xCCFF88, 8, -1, "nokia");
		this.fieldControl.y = Cs.mch;
		this.box.addChild(this.fieldControl);
	}

	update() {
		if( Panel.me != null ) return;
		for (const but of this.buts)but.update();

		this.fieldControl.htmlText = Lang.DESC_CONTROL[ Game.me.controlType];
		this.fieldControl.y = Math.max( this.fieldControl.y - 1, Cs.mch - 2 - this.fieldControl.textHeight );
		this.fieldControl.width = this.fieldControl.textWidth + 3;
		this.fieldControl.x = int((Cs.mcw-this.fieldControl.width)*0.5);

		if( Game.me.gtimer % 2 == 0 ) {
			const bmp = Stage.me.gore.bitmapData;
			let ct = new ColorTransform( 1, 1, 1, 1, 0, 0, 0, -10);
			ct = new ColorTransform( 1, 1, 1, 1, 0, 0, 0, -10);
			bmp.colorTransform(bmp.rect,ct);
			Stage.me.renderBg(bmp.rect);
		}
	}

	leave() {
		if( Panel.me != null ) return;
		this.kill();
		if(this.sn.dead) {
			Game.me.endGame();
			return;
		}
		Game.me.exit();
	}

	kill() {
		super.kill();
		this.box.parent.removeChild(this.box);
	}
}
