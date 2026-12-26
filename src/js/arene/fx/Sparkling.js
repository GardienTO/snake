import { Stage } from '../Stage.js';
import { BlendMode } from '../../flash/index.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class Sparkling extends Fx{
	static {
		fields(this, {
			timer: 0,
			freq: 0,
			ray: NaN,
			anim: null,
			root: null,
		});
	}

	construct(mc, time = 10, frequence = 1) {
		super.construct();
		this.root = mc;
		this.timer = time;
		this.freq = frequence;
		this.ray = 10;
		this.anim = "spark_onde";
	}

	update() {
		if( !this.root.visible ) return;
		if( this.timer % this.freq == 0 ) this.spark();
		if( this.timer-- == 0 ) this.kill();
	}

	spark() {
		const p = Stage.me.getPart(this.anim);
		p.x = this.root.x + (Math.random() * 2 - 1) * this.ray;
		p.y = this.root.y + (Math.random() * 2 - 1) * this.ray;
		p.weight = -(0.1 + Math.random() * 0.2);
		p.sprite.blendMode = BlendMode.ADD;
	}
}
