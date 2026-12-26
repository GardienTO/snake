import { Maths } from './maths.js';
import { MovieClip } from '../flash/index.js';

// Cache noir de 100 x 100 qui se referme dans le sens des aiguilles d'une montre, en 161 images
const IMAGES = 161;

export class McSquare extends MovieClip {
	construct() {
		super.construct();
		this.gotoAndStop(1);
	}
	stop() { }
	gotoAndStop(n) {
		if (n === this.currentFrame) return;
		this.currentFrame = n;
		const g = this.graphics;
		g.clear();
		const end = Math.max(0, Math.min(1, (n - 1) / (IMAGES - 1))) * Math.PI * 2;
		if (end <= 0) return;
		const dashboard = a => {
			const s = Maths.sin(a), c = -Maths.cos(a);
			const k = 50 / Math.max(Math.abs(s), Math.abs(c));
			return [50 + s * k, 50 + c * k];
		};
		g.beginFill(0);
		g.moveTo(50, 50);
		g.lineTo(50, 0);
		for (let a = Math.PI / 4; a < end; a += Math.PI / 2) g.lineTo(...dashboard(a));
		g.lineTo(...dashboard(end));
		g.lineTo(50, 50);
		g.endFill();
	}
}
