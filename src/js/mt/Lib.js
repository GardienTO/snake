import { Obj, bind, fields, int, random } from '../common/compat.js';
import { BlurFilter, ColorMatrixFilter, ColorTransform, GlowFilter } from '../flash/index.js';

export class Col extends Obj {
	static colToObj(col) {
		return {
			r:col>>16,
			g:(col>>8)&0xFF,
			b:col&0xFF
		};
	}

	static objToCol(o) {
			return (o.r << 16) | (o.g<<8 ) | o.b;
	}

	static colToObj32(col) {
		return {
			a:col>>>24,
			r:(col>>16)&0xFF,
			g:(col>>8)&0xFF,
			b:col&0xFF
		};
	}

	static setPercentColor( mc, c, col, inc ) {
		if(inc == null) inc = 0;
		const color = Col.colToObj(col);
		const cp = 1 - c;
		const ct = new ColorTransform( cp, cp, cp, 1, int(c*color.r + inc ), int(c*color.g + inc ), int(c*color.b + inc ), 0 );
		mc.transform.colorTransform = ct;
	}

	static setColor( mc, col, dec = -255 ) {
		const o = Col.colToObj32(col);
		const ct = new ColorTransform( 1, 1, 1, 1, int(o.r+dec ), int(o.g+dec ), int(o.b+dec ), 0 );
		mc.transform.colorTransform = ct;
	}

	static overlay( mc, col, dec = -128 ) {
		const o = Col.colToObj32(col);
		const a = 1;
		const b = 2;
		const ct = new ColorTransform( a, a, a, 1, int( (o.r + dec)* b ) , int( (o.g + dec)* b ) , int( (o.b + dec)*b ), 0 );
		mc.transform.colorTransform = ct;
	}

	static getRainbow(c) {
		if(c == null) c = Math.random();
		const max = 3;
		const a = [0.0,0.0,0.0];
		const part = (1/max*2);
		for (let i = 0, iMax = max; i < iMax; i++){
			const med = part+i*2*part;
			const dif = Num.hMod( med-c, 0.5 );
			a[i] = Math.min( 1.5-Math.abs(dif)*3 ,1);
		}
		return Col.objToCol({
			r:int(a[0]*255),
			g:int(a[1]*255),
			b:int(a[2]*255)
		});
	}

	static getRainbow2(c) {
		if(c == null) c = Math.random();
		const lim = 1 / 3;
		const a = [];
		for (let i = 0; i < 3; i++) {
			const coef = Math.abs(Num.hMod(c - lim*i, 0.5))*2;
			a.push( int(coef*255));
		}
		return Col.objToCol({ r:a[0], g:a[1], b:a[2] });
	}

	static mergeCol(col,col2,c) {
		if(c == null) c = 0.5;
		const o = Col.colToObj(col);
		const o2 = Col.colToObj(col2);
		const o3 = {
			r:int(o.r*c+o2.r*(1-c)),
			g:int(o.g*c+o2.g*(1-c)),
			b:int(o.b*c+o2.b*(1-c))
		};
		return Col.objToCol(o3);
	}

	static desaturate(col, c = 0.5) {
		const o = Col.colToObj(col);
		const average = (o.r + o.g + o.b) / 3;
		o.r = int(o.r * (1 - c) + average * c);
		o.g = int(o.g * (1 - c) + average * c);
		o.b = int(o.b * (1 - c) + average * c);
		return Col.objToCol(o);
	}

	static brighten(col,inc) {
		const o = Col.colToObj(col);
		o.r = int( Num.mm(0, o.r + inc, 255) );
		o.g = int( Num.mm(0, o.g + inc, 255) );
		o.b = int( Num.mm(0, o.b + inc, 255) );
		return Col.objToCol(o);
	}

	static shuffle(col,inc) {
		const o = Col.colToObj(col);
		o.r = int( Num.mm( 0, o.r+(Math.random()*2-1)*inc ,255 ) );
		o.g = int( Num.mm( 0, o.g+(Math.random()*2-1)*inc ,255 ) );
		o.b = int( Num.mm( 0, o.b+(Math.random()*2-1)*inc ,255 ) );
		return Col.objToCol(o);
	}
}

export class Num extends Obj {
	static mm(a,b,c) {
		return Math.min(Math.max(a,b),c);
	}

	static clamp(a, b, c) {
		if ( b < a ) return a;
		if ( b > c ) return c;
		return b;
	}

	static sMod(n,mod) {
		if( mod == 0 ) {
			return n;
		}
		while(n >= mod) n -= mod;
		while(n < 0) n += mod;
		return n;
	}
	static hMod(n,mod) {
		while(n > mod) n -= mod*2;
		while(n < -mod) n += mod*2;
		return n;
	}
}

export class Filt extends Obj {
	static glow(mc,bl,str,col,inner) {
		if(bl==null) bl=2;
		if(str==null) str=10;
		if(col==null) col=0;
		if(inner==null) inner=false;
		const fl = new GlowFilter();
		fl.blurX = bl;
		fl.blurY = bl;
		fl.strength = str;
		fl.color = col;
		fl.inner = inner;

		const a = mc.filters;
		a.push(fl);
		mc.filters = a;
	}

	static blur(mc,blx,bly) {
		if(blx==null)blx = 0;
		if(bly==null)bly = 0;

		const fl = new BlurFilter();
		fl.blurX = blx;
		fl.blurY = bly;

		const a = mc.filters;
		a.push(fl);
		mc.filters = a;
	}

	static grey( mc, c, inc, o, m1 ) {
		if(c==null) c = 1;
		if(inc==null) inc = 0;
		if(o==null) o = {r:0,g:0,b:0};

		const m0 = [
			1, 0, 0, 0, 0,
			0, 1, 0, 0, 0,
			0, 0, 1, 0, 0,
			0, 0, 0, 1, 0
		];

		if(m1==null){
			const r = 0.35;
			const g = 0.45;
			const b = 0.2;

			m1 = [
				r, g, b, 0, o.r+inc,
				r, g, b, 0, o.g+inc,
				r, g, b, 0, o.b+inc,
				0, 0, 0, 1, 0,
			];
		}

		const m = [];
		for (let i = 0, iMax = m0.length; i < iMax; i++){
			m[i] = m0[i]*(1-c) + m1[i]*c;
		}

		const fl = new ColorMatrixFilter();
		fl.matrix = m;

		const a = mc.filters;
		a.push(fl);
		mc.filters = a;
	}
}

export class Arr extends Obj {
	static shuffle(a , rnd) {
		let f = random;
		if ( rnd != null ) f = bind(rnd, rnd.random);
		const b = [];
		while (a.length > 0) b.push(a.pop());
		while (b.length > 0) {
			a.splice( f(a.length + 1), 0, b.pop());
		}
	}
}

export class Tween2 extends Obj {
	static {
		fields(this, {
			sx: NaN,
			sy: NaN,
			ex: NaN,
			ey: NaN,
			coef: NaN,
		});
	}

	construct(sx,sy,ex,ey) {
		this.sx = sx;
		this.sy = sy;
		this.ex = ex;
		this.ey = ey;
		this.coef = 0;
	}

	getPos(c) {
		if ( c == null ) c = this.coef;
		return {
			x : this.sx + (this.ex-this.sx)*c,
			y : this.sy + (this.ey-this.sy)*c,
		};
	}

	getDist() {
		const dx = this.ex - this.sx;
		const dy = this.ey - this.sy;
		return Math.sqrt(dx * dx + dy * dy);
	}
}
