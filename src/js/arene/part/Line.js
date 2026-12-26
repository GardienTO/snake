import { Stage } from '../Stage.js';
import { Filt } from '../../mt/Lib.js';
import { Part } from '../Part.js';
import { fields } from '../../common/compat.js';

export class Line extends Part
{
	static {
		fields(this, {
			multi: NaN,
			prev: null,
			color: 0,
			glowCoef: null,
		});
	}
	static POOL = [];

	construct() {
		super.construct();
		this.backPool = Line.POOL;
	}
	init() {
		super.init();
		this.weight = 0.25;
		this.ray = 0;
		this.color = 0xFFFFFF;
		this.multi = 1;
		this.prev = null;
		this.glowCoef = null;
		Stage.me.dm.add(this.sprite, Stage.DP_FX);
	}
	static get() {
		if( Line.POOL.length == 0 ) return new Line();
		const p = Line.POOL.pop();
		p.init();
		return p;
	}

	update() {
		super.update();
		if (this.prev != null) {
			let dx = this.prev.x-this.x;
			let dy = this.prev.y - this.y;
			dx *= this.multi;
			dy *= this.multi;
			this.sprite.graphics.clear();
			this.sprite.graphics.lineStyle(0, this.color );
			this.sprite.graphics.moveTo(0, 0);
			this.sprite.graphics.lineTo( dx, dy);
		}
		this.prev = { x:this.x, y:this.y };

		if(this.glowCoef != null) {
			this.glowCoef = Math.max(this.glowCoef - 0.05, 0);
			const c = this.glowCoef;
			this.sprite.filters = [];
			Filt.glow(this.sprite, c*24, c*3, this.color);
			if( this.glowCoef <= 0 ) this.glowCoef = null;
		}
	}
}
