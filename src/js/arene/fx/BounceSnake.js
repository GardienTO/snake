import { Maths } from '../../common/maths.js';
import { Snake } from '../Snake.js';
import { Stage } from '../Stage.js';
import { Num } from '../../mt/Lib.js';
import { Snk } from '../../common/Snk.js';
import { Fx } from '../Fx.js';

export class BounceSnake extends Fx {
	construct() {
		super.construct();

		const a = this.sn.angle;
		const ray = Snake.HEAD_RAY;
		if ( this.sn.x <= ray || this.sn.x > Stage.me.width - ray ) {
			this.sn.x = Num.mm( ray, this.sn.x, Stage.me.width - ray );
			this.sn.angle = Maths.atan2( Snk.sin(a), -Snk.cos(a));
		}
		if ( this.sn.y <= ray || this.sn.y > Stage.me.height - ray ) {
			this.sn.y = Num.mm( ray, this.sn.y, Stage.me.height - ray );
			this.sn.angle = Maths.atan2( -Snk.sin(a), Snk.cos(a));
		}

		const p = Stage.me.getPart("onde");
		p.x = this.sn.x;
		p.y = this.sn.y;

		this.kill();
	}
}
