import { Maths } from '../../common/maths.js';
import { Stage } from '../Stage.js';
import { Light } from '../../common/lights.js';
import { BlendMode, GlowFilter } from '../../flash/index.js';
import { fields, random } from '../../common/compat.js';
import { Snk } from '../../common/Snk.js';
import { Fx } from '../Fx.js';

export class PotionYellow extends Fx{
	static {
		fields(this, {
			coef: NaN,
			light: null,
		});
	}

	construct() {
		super.construct();
		this.sn.angle = Maths.atan2(Stage.me.height * 0.5 - this.sn.y, Stage.me.width * 0.5 - this.sn.x);
		this.sn.trq = [];

		this.coef = 0;
		const max = 200;
		for (let i = 0, iMax = max; i < iMax; i++) this.pop(i*6.28/max,Math.random()*6);

		this.light = new Light();
		Stage.me.dm.add(this.light, Stage.DP_FX);
		this.light.x = this.sn.x;
		this.light.y = this.sn.y;
		this.light.blendMode = BlendMode.ADD;
	}

	update() {
		super.update();
		this.coef = Math.min(this.coef + 0.01, 1);
		for (let i = 0; i < 2; i++) if( Math.random() > this.coef ) this.pop(Math.random() * 6.28, Math.random() * 2);
		this.light.scaleX = this.light.scaleY = Maths.pow(1 - this.coef, 4)*2;
		this.light.alpha = 1-this.coef;
		if( this.coef == 1 ) this.kill();
	}

	pop(a,speed) {
		const p = Stage.me.getPart("spark_dust");
		p.sprite.anim.loop = true;
		p.sprite.anim.gotoRandom();
		p.x = this.sn.x + random(7)-3;
		p.y = this.sn.y + random(7) - 3;
		p.vx = Snk.cos(a) * speed;
		p.vy = Snk.sin(a) * speed;
		p.timer = 10 + random(80);
		p.frict = 0.95;
		p.sprite.filters = [ new GlowFilter(0xFFFF00, 0.5, 4, 4, 2) ];
		p.sprite.blendMode = BlendMode.ADD;
	}
}
