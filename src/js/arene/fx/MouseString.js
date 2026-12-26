import { Sprite } from '../../flash/index.js';
import { Stage } from '../Stage.js';
import { Snk } from '../../common/Snk.js';
import { Game } from '../Game.js';
import { Cs } from '../Cs.js';
import { Fx } from '../Fx.js';

export class MouseString extends Fx{
	static box = null;
	static me = null;

	construct( ) {
		super.construct();
		MouseString.me = this;
		MouseString.box = new Sprite();
		Stage.me.dm.add(MouseString.box, Stage.DP_BG);
	}

	update() {
		const a = [];
		let x = this.sn.x;
		let y = this.sn.y;
		let an = this.sn.angle;
		const turnSpeed = this.sn.getTurnSpeed();

		let dist = 9999.9;
		for (let i = 0; i < 100; i++) {
			a.push( { x:x, y:y } );

			x += Snk.cos(an) * this.sn.realSpeed;
			y += Snk.sin(an) * this.sn.realSpeed;
			const coef = Game.me.getMouseTurn(x, y, an);
			an += turnSpeed * coef;

			const mp = Cs.getMousePos(Stage.me.root);
			const d = Math.abs(mp.x - x) + Math.abs(mp.y - y);
			if( d < dist ) dist = d;
			else break;
		}

		const gfx = MouseString.box.graphics;
		gfx.clear();
		gfx.lineStyle(1, 0xFFFFFF, 0.5);
		gfx.moveTo(a[0].x, a[0].y);
		for (const p of a) {
			gfx.lineTo(p.x, p.y);
		}
	}

	kill() {
		MouseString.me = null;
		super.kill();
	}
}
