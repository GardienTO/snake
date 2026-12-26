import { Maths } from '../../common/maths.js';
import { Sprite } from '../../flash/index.js';
import { Stage } from '../Stage.js';
import { Num } from '../../mt/Lib.js';
import { Snk } from '../../common/Snk.js';
import { fields, int, random } from '../../common/compat.js';
import { Game } from '../Game.js';
import { Eaten } from './Eaten.js';
import { Part } from '../Part.js';
import { Fx } from '../Fx.js';

export class BlackSnake extends Fx {
	static {
		fields(this, {
			trgRank: 0,
			an: NaN,
			x: NaN,
			y: NaN,
			speed: NaN,
			length: NaN,
			mcq: null,
			trq: null,
			queue: null,
			card: null,
		});
	}
	static RAY = 4;
	static TURN_SPEED = 0.08;

	construct(ca) {
		this.card = ca;
		super.construct();

		this.x = this.stg.width -20;
		this.y = this.stg.height*0.5;

		this.trq = [];
		this.queue = [];
		this.speed = 1.5;
		this.an = -3.14;
		this.length = 50;
		this.mcq = new Sprite();
		this.stg.dm.add(this.mcq, Stage.DP_SNAKE);
	}

	update() {
		let trg = this.getTarget();
		if ( trg == null ) trg = this.seekTarget();
		if ( trg != null) {
			const dx = trg.x - this.x;
			const dy = trg.y - this.y;
			const ta = Maths.atan2(dy, dx);
			const da = Num.hMod( ta - this.an, 3.14);
			if ( da > BlackSnake.TURN_SPEED ) this.an += BlackSnake.TURN_SPEED;
			if ( da < -BlackSnake.TURN_SPEED ) this.an -= BlackSnake.TURN_SPEED;
		}

		this.x += Snk.cos(this.an) * this.speed;
		this.y += Snk.sin(this.an) * this.speed;
		this.trq.unshift( { x:this.x, y:this.y, h:0.0 } );
		if( this.trq.length > 50 ) this.trq.pop();

		this.testCols();

		this.draw();
		if ( !this.card.active ) this.vanish();
	}

	draw() {
		this.buildQueue();
		if (this.queue.length == 0) return;

		const gfx = this.mcq.graphics;
		gfx.clear();

		for (let i = 0; i < 2; i++){
			const cur = this.queue[0];

			gfx.lineStyle(5, 0);
			let dy = 0.0;
			if ( i == 1 ) {
				gfx.lineStyle(1, 0x555555);
				dy = -1.5;
			}
			gfx.moveTo(cur.x, cur.y+dy);

			for (let i = 1, iMax = this.queue.length; i < iMax; i++) {
				const ring = this.queue[i];
				gfx.lineTo(ring.x, ring.y+dy);
			}
		}
	}

	buildQueue() {
		this.queue = [];
		let parc = 0.0;
		let id = 0;
		let cur = this.trq[0];
		while (true) {
			const p = this.trq[id];
			let nx = p.x;
			let ny = p.y;
			const dx = cur.x - p.x;
			const dy = cur.y - p.y;
			const dist = Math.sqrt(dx * dx + dy * dy);
			if ( parc + dist > this.length ) {
				const rdist = this.length - parc;
				const coef = rdist / dist;
				nx = cur.x - coef * dx;
				ny = cur.y - coef * dy;
			}
			parc += dist;
			this.queue.push({x:nx,y:ny,size:1.0, pos:parc});
			cur = p;
			id += 3;
			if ( id >= this.trq.length ) break;
			if ( parc >= this.length ) break;
		}

		const lim = 10.0;
		const a = [];
		const ref = this.queue[int(this.queue.length * 0.5)];
		if( this.sn.queue != null ){
			for (const q of this.sn.queue) {
				const dx = q.x - ref.x;
				const dy = q.y - ref.y;
				if ( Math.sqrt(dx * dx + dy * dy) < this.length * 0.5 ) a.push(q);
			}
		}

		for (const q of this.queue) {
			let dist = lim;
			for (const q2 of a) {
				const dx = q2.x - q.x;
				const dy = q2.y - q.y;
				let n = Math.abs(dx) + Math.abs(dy);
				n = Math.sqrt(dx * dx + dy * dy);
				if ( n < dist ) {
					dist = n;
				}
			}

			let c = 1 - dist / lim;
			c = Snk.sin(c * 1.57);
			q.y -= c * 8;
		}
	}

	testCols() {
		for (const fr of Game.me.fruits) {
			if ( fr.hitTest(this.x, this.y, 4) ) {
				fr.scoreCoef *= 0.5;
				fr.calCoef *= 0.5;
				fr.vitCoef *= 0.5;
				new Eaten(fr,this);
				fr.kill();
			}
		}

		if ( !this.stg.isIn(this.x, this.y, BlackSnake.RAY) ) this.death();
	}

	getTarget() {
		for (const fr of Game.me.fruits) if ( fr.data.rank == this.trgRank ) return fr;
		return null;
	}
	seekTarget() {
		let min = 999.9;
		let fruit = null;
		for (const fr of Game.me.fruits) {
			const dx = this.x - fr.x;
			const dy = this.y - fr.y;
			const dist = Math.sqrt(dx * dx + dy * dy);
			if ( dist < min ) {
				fruit = fr;
				min = dist;
				this.trgRank = fruit.data.rank;
			}
		}
		return fruit;
	}

	death() {
		if ( this.card.active ) this.card.flip();
	}
	vanish() {
		const ec = 4;
		for (const q of this.queue) {
			for (let i = 0; i < 4; i++){
				const p = Part.get();
				p.sprite.graphics.beginFill(0);
				p.sprite.graphics.drawCircle(0, 0, 2 + Math.random() * 2);
				p.weight = - Math.random() * 0.3;
				p.frict = 0.95;
				p.setPos( q.x + (Math.random() * 2.1) * ec, q.y + (Math.random() * 2.1) * ec );
				p.fadeType = 1;
				p.timer = 10 + random(10);
				p.fadeLimit = 7;
				p.sleep = i;
				p.sprite.visible = false;
				this.stg.dm.add(p.sprite, Stage.DP_FX);
			}
		}
		this.kill();
	}

	kill() {
		if(this.mcq.parent!=null)this.mcq.parent.removeChild(this.mcq);
		super.kill();
	}
}
