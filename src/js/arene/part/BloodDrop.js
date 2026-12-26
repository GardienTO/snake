import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Game } from '../Game.js';
import { Element } from '../../pix/index.js';
import { fields, int, random } from '../../common/compat.js';
import { Matrix, Rectangle } from '../../flash/index.js';
import { Col } from '../../mt/Lib.js';
import { Part } from '../Part.js';

export class BloodDrop extends Part
{
	static {
		fields(this, {
			prev: null,
		});
	}
	static POOL = [];

	construct() {
		super.construct();
		this.backPool = BloodDrop.POOL;
	}
	static get() {
		if( BloodDrop.POOL.length == 0 ) return new BloodDrop();
		const p = BloodDrop.POOL.pop();
		p.init();
		return p;
	}

	init() {
		super.init();
		this.sprite.drawFrame(Gfx.fx.get("blood_drop"));
		this.weight = 0.25;
		this.ray = 0;
		this.dropShade(true);
		this.prev = null;
		Stage.me.dm.add(this.sprite, Stage.DP_FX);
	}

	update() {
		super.update();
		if (this.prev != null) {
			const dx = this.prev.x-this.x;
			const dy = this.prev.y-this.y;
			this.sprite.graphics.clear();
			this.sprite.graphics.lineStyle(1, Game.me.bloodColor);
			this.sprite.graphics.moveTo(0, 0);
			this.sprite.graphics.lineTo( dx, dy);
		}
		this.prev = { x:this.x, y:this.y };
	}

	groundBounce() {
		const brush = new Element();
		brush.drawFrame(Gfx.fx.get(1 + random(4), "blood_mini_spot"));

		const bmp = Stage.me.gore.bitmapData;
		const m = new Matrix();
		m.translate(int(this.x), int(this.y));

		bmp.draw(brush, m, this.sprite.transform.colorTransform);

		const n = 4;
		Stage.me.renderBg(new Rectangle(this.x-n,this.y-n,n*2,n*2));

		this.kill();
	}

	setColor(color) {
		Col.setPercentColor(this.sprite, 1, color);
	}
}
