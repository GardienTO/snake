import { GradientType, Matrix, MovieClip } from '../flash/index.js';

// Symboles vectoriels de gfx.swf

export class BlackLight extends MovieClip {
	construct() {
		super.construct();
		const g = this.graphics;
		g.beginFill(0x25015C, 0.2);
		g.drawCircle(0, 0, 50);
		g.beginFill(0x25015C, 0.5);
		g.drawCircle(0, 0, 40);
		g.beginFill(0x1B0143, 0.9);
		g.drawCircle(1, 0, 30);
		g.endFill();
	}
}

export class Light extends MovieClip {
	construct() {
		super.construct();
		const m = new Matrix(0.0617, 0, 0, 0.0617, 0, 0);
		this.graphics.beginGradientFill(GradientType.RADIAL, [0xFFFFFF, 0xFFFFFF], [1, 0], [0, 255], m);
		this.graphics.drawCircle(0, 0, 50);
		this.graphics.endFill();
	}
}
