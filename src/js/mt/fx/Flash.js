import { Col } from '../Lib.js';
import { fields, int } from '../../common/compat.js';
import { ColorTransform, GlowFilter } from '../../flash/index.js';
import { MtFx } from './Fx.js';

export class MtFlash extends MtFx{
	static {
		fields(this, {
			dataGlow: null,
			color: null,
			additive: false,
			speed: NaN,
			root: null,
			first: false,
			power: NaN,
		});
	}

	construct(mc, sp = 0.1, color, power = 1.0 ) {
		this.color = color;
		this.power = power;
		super.construct();
		this.root = mc;
		this.speed = sp;
		this.first = true;
		this.additive = false;

		if ( this.color == null ) {
			this.color = 0xFFFFFF;
			this.additive = true;
		}
	}

	kill()
	{
		super.kill();
		this.root = null;
	}

	update() {
		if( !this.root.visible ) return;
		if(!this.first) this.coef = Math.min(this.coef+this.speed, 1);
		this.first = false;
		this.maj();
		if( this.coef == 1 ) this.kill();
	}

	maj() {
		const c = 1-this.curve(this.coef);

		if ( this.additive ) {
			const o = Col.colToObj(this.color);
			o.r = int(o.r*c*this.power);
			o.g = int(o.g*c*this.power);
			o.b = int(o.b*c*this.power);
			this.root.transform.colorTransform = new ColorTransform(1,1,1,1,o.r,o.g,o.b,0);
		}else {
			Col.setPercentColor(this.root, c*this.power, this.color);
		}

		if( this.dataGlow != null ) {
			this.root.filters = [];
			let col = this.color;
			if( col == null ) this.color = 0xFFFFFF;
			if( this.dataGlow.color != null ) col = this.dataGlow.color;
			const bl = this.dataGlow.bl * c;
			const str = this.dataGlow.str * c;
			if( this.coef > 0 ) this.root.filters = [new GlowFilter(col,1,bl,bl,str)];
		}
	}

	glow(str,bl,color) {
		this.dataGlow = { str:str, bl:bl, color:color};
		this.maj();
	}
}
