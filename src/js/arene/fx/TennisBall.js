import { Maths } from '../../common/maths.js';
import { Part } from '../Part.js';
import { Gfx } from '../Gfx.js';
import { Stage } from '../Stage.js';
import { Game } from '../Game.js';
import { Rectangle } from '../../flash/index.js';
import { Smiley } from './Smiley.js';
import { Snk } from '../../common/Snk.js';
import { FruitToTarget } from './FruitToTarget.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class TennisBall extends Fx{
	static {
		fields(this, {
			ball: null,
			timer: 0,
		});
	}

	static SPEED = 6;

	construct(n) {
		super.construct();

		this.ball = Part.get();
		this.ball.sprite.setAnim(Gfx.fx.getAnim("tennis_ball"));
		Stage.me.dm.add(this.ball.sprite, Stage.DP_FX);

		const cr = 2;
		this.ball.x = this.sn.x + this.ball.vx*cr;
		this.ball.y = this.sn.y + this.ball.vy*cr;
		this.ball.z = -(3+n*3);
		this.ball.launch(this.sn.angle+(Game.me.seed.rand()*2-1)*(0.1+n*0.2), TennisBall.SPEED, -2);

		this.ball.weight = 0.2;
		this.ball.frictBounceZ = 0.82;
		this.ball.frictBounceXY = 0.95;
		this.ball.dropShade();
	}

	update() {
		super.update();

		const ray = 2;
		const rect = new Rectangle(this.ball.x - ray, this.ball.y - ray, ray, ray);
		for (const fr of Game.me.fruits) {
			if( fr.hitTest2(rect,this.ball.z) ) {
				this.bounceFruit(fr);
				break;
			}
		}

		for (const sm of Smiley.list){
			const dx = this.ball.x - sm.sprite.x;
			const dy = this.ball.y - sm.sprite.y;
			const dif = Smiley.RAY - Math.sqrt(dx * dx + dy * dy);
			if( dif > 0 ) {
				let a = Maths.atan2(dy, dx);
				a += (Game.me.seed.rand() * 2 - 1)*0.1;
				this.ball.x += Snk.cos(a) * dif;
				this.ball.y += Snk.sin(a) * dif;
				this.ball.launch(a, TennisBall.SPEED, -2);
				sm.collide();
			}
		}

		const speed = Math.sqrt(this.ball.vx * this.ball.vx + this.ball.vy * this.ball.vy);
		if( speed < 2 ) {
			if( this.timer-- == 0 ) this.kill();
			this.ball.sprite.visible = this.timer % 8 < 4;
		}else {
			this.timer = 30;
			this.ball.sprite.visible = true;
		}
		this.ball.shade.visible = this.ball.sprite.visible;
	}

	bounceFruit(fr) {
		const a = Maths.atan2(this.ball.x - fr.x, this.ball.y - fr.y);
		this.ball.launch(a, TennisBall.SPEED, -2);
		if( this.ball.vz < -2 ) this.ball.vz = -2;
		const p = Stage.me.getPart("onde");
		p.x = fr.x;
		p.y = fr.y;

		fr.light = true;
		new FruitToTarget(fr, 10,this.sn);
	}

	kill() {
		super.kill();
		this.ball.kill();
	}
}
