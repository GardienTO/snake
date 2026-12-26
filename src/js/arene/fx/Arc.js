import { Stage } from '../Stage.js';
import { Num } from '../../mt/Lib.js';
import { Fx } from '../Fx.js';
import { fields } from '../../common/compat.js';

export class Arc extends Fx {
	static {
		fields(this, {
			pos: NaN,
			wallCoef: NaN,
			spc: NaN,
			gfx: null,
			timer: 0,
			colors: null,
		});
	}

	static LIFE = 10;
	static MARGIN = 2;
	construct(pos, gfx) {
		this.pos = pos;
		this.gfx = gfx;
		super.construct();

		this.colors = [0xFFFFFF, 0xFFFFFF ];

		this.timer = Arc.LIFE;
		this.spc = (Math.random() * 2 - 1) * 0.005;

		const ring = this.sn.getRingData(pos).ring;
		const max = 200;
		let min = 99999.9;
		this.wallCoef = 0.0;
		for (let i = 0, iMax = max; i < iMax; i++) {
			const co = i / max;
			const p = Stage.me.getWallPos(co);
			const dx = p.x - ring.x;
			const dy = p.y - ring.y;
			const dist = Math.sqrt(dx * dx + dy * dy);
			if( dist < min ) {
				min = dist;
				this.wallCoef = co;
			}
		}
	}

	update() {
		super.update();

		this.wallCoef = Num.sMod(this.wallCoef+this.spc,1);
		this.pos += this.spc * 200;

		const o = Stage.me.getWallPos(this.wallCoef,Arc.MARGIN);
		const ring = this.sn.getRingData(this.pos).ring;
		if(!this.sn.isRingIn(ring)) {
			this.kill();
			return;
		}
		const dx = o.x - ring.x;
		const dy = o.y - ring.y;
		const a = [];
		const max = 4;
		for (let i = 0, iMax = max; i < iMax; i++) {
			const c = i / (max - 1);
			let ec = 4;
			if( i == max - 1 || i ==0) ec = 0;
			a.push( { x:ring.x+dx*c + (Math.random()*2-1)*ec ,y:ring.y+dy*c+(Math.random()*2-1)*ec } );
		}

		for (let i = 0; i < 2; i++){
			let size = 2 - Math.abs((this.timer / Arc.LIFE) * 2 - 1) * 1.5;
			size += i * 8;

			this.gfx.lineStyle(size, this.colors[i],1-i*0.94);
			const first = a.shift();
			this.gfx.moveTo(first.x, first.y);
			for (const p of a) this.gfx.lineTo(p.x, p.y);

			if( this.timer-- == 0 ) this.kill();
		}
	}
}
