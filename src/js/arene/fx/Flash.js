import { Col } from '../../mt/Lib.js';
import { fields, int } from '../../common/compat.js';
import { GlowFilter } from '../../flash/index.js';
import { Fx } from '../Fx.js';

export class FxFlash extends Fx{
	static {
		fields(this, {
			dataGlow: null,
			type: 0,
			color: null,
			coef: NaN,
			speed: NaN,
			root: null,
		});
	}

	construct(mc, sp = 0.1, type,color ) {
		this.color = color;
		this.type = type;
		super.construct();
		this.root = mc;
		this.speed = sp;
		this.coef = 1.0;

		this.maj();
	}

	update() {
		if( !this.root.visible ) return;
		this.coef = Math.max(this.coef - this.speed, 0);
		this.maj();
		if( this.coef == 0 ) this.kill();
	}

	maj() {
		if( this.color == null ) Col.setColor(this.root, 0, int(255 * this.coef));
		else Col.setPercentColor(this.root, this.coef, this.color);

		if( this.dataGlow != null ) {
			this.root.filters = [];
			const col = this.color;
			if( col == null ) this.color = 0xFFFFFF;
			const bl = this.dataGlow.bl * this.coef;
			const str = this.dataGlow.str * this.coef;
			if( this.coef > 0 ) this.root.filters = [new GlowFilter(this.color,1,bl,bl,str)];
		}
	}

	glow(str,bl) {
		this.dataGlow = { str:str, bl:bl};
		this.maj();
	}
}
