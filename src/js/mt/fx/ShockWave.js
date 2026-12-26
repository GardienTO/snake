import { GradientType, Matrix, Sprite } from '../../flash/index.js';
import { fields, int } from '../../common/compat.js';
import { MtPart } from './Part.js';

export class ShockWave extends MtPart {
	static {
		fields(this, {
			spc: NaN,
			fadeStart: NaN,
			min: NaN,
			max: NaN,
			scy: NaN,
			colors: null,
			alphaRatio: NaN,
			hole: null,
		});
	}

	construct(min,max,spc = 0.1, fadeStart = 0.0, scy = 1.0 ) {
		super.construct(new Sprite());
		this.min = min;
		this.max = max;
		this.spc = spc;
		this.fadeStart = fadeStart;
		this.scy = scy;

		this.colors = [0xFFFFFF, 0xFFFFFF];
		this.alphaRatio = 0.5;
		this.curveIn(0.5);
		this.draw();
		this.maj(0);
	}

	draw() {
		const gfx = this.root.graphics;
		gfx.clear();

		if( this.colors.length > 1 ){
			const m = new Matrix();
			m.createGradientBox( 100, 100, 0, -50, -50);
			gfx.beginGradientFill(GradientType.RADIAL, this.colors, [0, 1], [int(this.alphaRatio* 0xFF), 0xFF], m);
		}else {
			gfx.beginFill(this.colors[0]);
		}

		const ray = 50;
		gfx.drawCircle(0, 0, ray);

		if( this.hole != null ) {
			const co = this.curve(this.coef);
			const hray = ray * co;
			const dist = (ray - hray) * (1 - this.hole.centerCoef);
			gfx.drawCircle(dist, 0, hray);
		}
	}

	update() {
		super.update();

		this.coef = Math.min(this.coef + this.spc, 1);

		if( this.hole != null ) this.draw();

		this.maj( this.coef );
		if( this.coef == 1 ) this.kill();
	}

	maj(c) {
		const co = this.curve(this.coef);
		this.root.scaleX = (this.min + (this.max - this.min) * co) * 0.01;
		this.root.scaleY = this.root.scaleX * this.scy;
		if( co > this.fadeStart) {
			const c2 = (c - this.fadeStart) / (1 - this.fadeStart);
			this.root.alpha = (1 - c2)*this.alpha;
		}
	}
}
