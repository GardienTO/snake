import { Collection } from './Collection.js';
import { Snk } from '../common/Snk.js';
import { Gfx } from './Gfx.js';
import { fields, int } from '../common/compat.js';
import { Sprite } from '../flash/index.js';

export class Module extends Sprite {
	static {
		fields(this, {
			mid: 0,
			mcw: 0,
			mch: 0,
		});
	}

	static MARGIN = 52;

	construct() {
		this.mcw = Collection.WIDTH - Module.MARGIN;
		this.mch = Collection.HEIGHT;
		super.construct();
		this.x = Module.MARGIN;
		Collection.me.addChild(this);
	}

	init() {
	}

	update() {
	}

	kill() {
		Collection.me.removeChild(this);
	}

	getTitle(str) {
		const field = Snk.getField(Gfx.col("green_0", 50), 20, -1, "upheaval");
		field.text = str;
		field.width = field.textWidth+4;
		field.x = int((this.mcw - field.width) * 0.5);
		return field;
	}
}
