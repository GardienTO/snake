import { Game } from '../Game.js';
import { Snk } from '../../common/Snk.js';
import { Snake } from '../Snake.js';
import { Part } from '../Part.js';
import { fields } from '../../common/compat.js';

export class Globule extends Part
{
	static {
		fields(this, {
			qdx: NaN,
			qdy: NaN,
			sn: null,
			pos: NaN,
			speed: NaN,
			cr: NaN,
		});
	}
	static POOL = [];

	construct() {
		super.construct();
		this.backPool = Globule.POOL;
		this.init();
	}
	init() {
		super.init();
		this.sn = Game.me.snake;
		this.pos = Math.random() * this.sn.length;
		this.speed = 0.5 + Math.random() * 4;
		this.timer = 30;
		this.cr = 3;

		const qa = Math.random() * 6.28;
		const qray = Math.random();
		this.qdx = Snk.cos(qa)*qray;
		this.qdy = Snk.sin(qa)*qray;

		this.updatePos();
	}
	static get() {
		if( Globule.POOL.length == 0 ) return new Globule();
		const p = Globule.POOL.pop();
		p.init();
		return p;
	}

	update() {
		this.pos += this.speed;
		if( this.pos < 0 || this.pos > this.sn.length ) {
			this.kill();
			return;
		}
		super.update();
	}

	updatePos() {
		const p = this.sn.getRingData(this.pos);
		this.x = p.ring.x + this.qdx * p.ring.size * Snake.QUEUE_RAY * this.cr ;
		this.y = p.ring.y + this.qdy * p.ring.size * Snake.QUEUE_RAY * this.cr;

		super.updatePos();
	}
}
