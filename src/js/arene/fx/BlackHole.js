import { BlackLight } from '../../common/lights.js';
import { Stage } from '../Stage.js';
import { Game } from '../Game.js';
import { FruitToTarget } from './FruitToTarget.js';
import { fields, random, remove } from '../../common/compat.js';
import { Sprite } from '../../flash/index.js';
import { Fx } from '../Fx.js';

export class BlackHole extends Fx {
	static {
		fields(this, {
			coef: NaN,
			spc: NaN,
			dec: NaN,
			hole: null,
			parts: null,
		});
	}

	static ACTIVE = false;

	construct() {
		if( BlackHole.ACTIVE ) return;
		super.construct();
		BlackHole.ACTIVE = true;
		this.sn.trq = [];
		this.coef = 0;
		this.spc = 0.001;
		this.dec = 0;

		this.hole = new BlackLight();
		this.hole.x = this.sn.x;
		this.hole.y = this.sn.y;
		this.hole.scaleX = this.hole.scaleY = 0.25;
		Stage.me.dm.add(this.hole, Stage.DP_BG);

		this.parts = [];
	}

	update() {
		super.update();
		this.coef = Math.min(this.coef + this.spc, 1);

		if( this.sn.rlength/this.sn.length < 1 ){
			this.pop();

			this.hole.scaleX *= 1.001;
			this.hole.scaleY = this.hole.scaleX;

			for (const fr of Game.me.fruits) {
				if( fr.dummy ) continue;
				new FruitToTarget(fr, 1, {x:this.hole.x,y:this.hole.y} );
			}
		}else {
			this.hole.scaleX *= 0.9;
			this.hole.scaleY = this.hole.scaleX;
			for (const p of this.parts) p.c *= 0.97;
			if( this.hole.scaleX < 0.02 ) this.kill();
		}

		const a = this.parts.slice();
		for (const p of a) {
			p.sp.scaleX *= p.c;
			p.sp.scaleY = p.sp.scaleX;
			p.sp.rotation += p.vr;
			p.bl.scaleX *= 1.08;
			p.bl.scaleY = p.bl.scaleX;
			if( p.sp.scaleX < 0.1 ) {
				remove(this.parts, p);
				p.sp.parent.removeChild(p.sp);
			}
		}
	}

	pop() {
		const sp = new Sprite();
		const bl = new BlackLight();
		sp.addChild(bl);
		bl.x = 20 + random(40);
		sp.rotation = Math.random() * 360;
		sp.x = this.hole.x;
		sp.y = this.hole.y;
		bl.scaleX = bl.scaleY = 0.03;
		this.parts.push( { sp:sp, bl:bl, c:0.85 + Math.random() * 0.1, vr:2+Math.random()*4 } );

		Stage.me.dm.add(sp, Stage.DP_BG);
	}

	kill() {
		BlackHole.ACTIVE = false;
		this.hole.parent.removeChild(this.hole);
		while(this.parts.length > 0) {
			const sp = this.parts.pop().sp;
			sp.parent.removeChild(sp);
		}
		super.kill();
	}
}
