import { Stage } from '../Stage.js';
import { FluidCanvas } from '../../mt/fx/FluidCanvas.js';
import { Bitmap, BitmapData, BlendMode, ColorTransform } from '../../flash/index.js';
import { Col, Filt, Num } from '../../mt/Lib.js';
import { Snk } from '../../common/Snk.js';
import { Game } from '../Game.js';
import { fields, int, remove } from '../../common/compat.js';
import { CardFx } from './CardFx.js';

export class Fluid extends CardFx {
	static {
		fields(this, {
			ww: 0,
			hh: 0,
			dec: NaN,
			res: NaN,
			canvas: null,
			bmp: null,
			screen: null,
			mcScreen: null,
			parts: null,
		});
	}

	construct(ca) {
		super.construct(ca);
		this.ww = Stage.me.width;
		this.hh = Stage.me.height;

		this.res = 12;
		this.dec = 0;
		this.parts = [];

		this.canvas = new FluidCanvas( this.ww, this.hh, this.res );

		this.canvas.fadeSpeed = 0.01;
		this.canvas.visc = 0.0001;

		this.screen = new BitmapData(this.ww, this.hh, true, 0);
		this.mcScreen = new Bitmap(this.screen);
		Stage.me.dm.add(this.mcScreen, Stage.DP_UNDER_FX);
		this.mcScreen.blendMode = BlendMode.ADD;

		Filt.glow(this.mcScreen, 8, 1, 0xFFFFFF);
	}

	update() {
		super.update();

		if( this.sn == null ) return;
		if( this.sn.dead ) {
			this.vanish();
			return;
		}

		let pow = 0.1;
		const vx = -Snk.cos(this.sn.angle) * this.sn.realSpeed * pow;
		const vy = -Snk.sin(this.sn.angle) * this.sn.realSpeed * pow;

		this.canvas.addForce(this.sn.x, this.sn.y, vx, vy);
		this.dec = (this.dec + 0.05) % 1;

		const ec = 6;
		const p = this.addPart();
		p.x = this.sn.x + (Math.random()*2-1)*ec;
		p.y = this.sn.y + (Math.random()*2-1)*ec;

		pow = 30.0;
		for (const p of Game.me.parts) {
			const o = this.canvas.getForce(p.x, p.y);
			p.x += o.x*pow;
			p.y += o.y*pow;
		}

		const power = 100;
		const momentum = 0.5;
		for (const p of this.parts) {
			const pow = this.canvas.getForce(p.x, p.y);

			p.vx = (pow.x * power * p.dp) + p.vx * momentum;
			p.vy = (pow.y * power * p.dp) + p.vy * momentum;

			p.x += p.vx ;
			p.y += p.vy ;

			if( p.x > 0 || p.x < this.ww ) {
				p.x = Num.mm(0, p.x, this.ww);
				p.vx *= -1;
			}
			if( p.y > 0 || p.y < this.hh ) {
				p.y = Num.mm(0, p.y, this.hh);
				p.vy *= -1;
			}

			this.screen.setPixel32(int(p.x), int(p.y), p.col );
			if(p.t-- <= 0 ) remove(this.parts, p);
		}

		const ct = new ColorTransform(1, 1, 1, 1, 0, 0, 0, -100);
		this.screen.colorTransform(this.screen.rect,ct);
	}

	vanish() {
		this.sn = null;
		this.mcScreen.parent.removeChild(this.mcScreen);
		this.screen.dispose();
		super.vanish();
	}

	addPart() {
		const color = Col.getRainbow2(this.dec) + 0xFF000000;
		const p = { x:0.0, y:0.0, vx:0.0, vy:0.0, dp:0.5+Math.random()*0.5, t:300, col:color };
		this.parts.push(p);
		return p;
	}
}
