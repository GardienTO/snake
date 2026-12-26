import { Maths } from '../common/maths.js';
import { Cs } from './Cs.js';
import { BlendMode, DropShadowFilter, Graphics, Matrix, Rectangle, Sprite } from '../flash/index.js';
import { Stage } from './Stage.js';
import { FTag, QueueType } from '../common/Protocol.js';
import { Game } from './Game.js';
import { Col, Filt, Num } from '../mt/Lib.js';
import { CardType } from '../common/CardType.js';
import { Obj, fields, int, random, remove } from '../common/compat.js';
import { Soap } from './fx/Soap.js';
import { Chausson } from './fx/Chausson.js';
import { Battery } from './fx/Battery.js';
import { Brake } from './fx/Brake.js';
import { Snk } from '../common/Snk.js';
import { BounceSnake } from './fx/BounceSnake.js';
import { PotionYellow } from './fx/PotionYellow.js';
import { Invisibility } from './fx/Invisibility.js';
import { BlackHole } from './fx/BlackHole.js';
import { Gfx } from './Gfx.js';
import { Fruit } from './Fruit.js';
import { BloodDrop } from './part/BloodDrop.js';
import { Reduce } from './fx/Reduce.js';
import { ShieldBoost } from './fx/ShieldBoost.js';
import { MagicPowder } from './fx/MagicPowder.js';
import { Brandy } from './fx/Brandy.js';
import { Bounty } from './fx/Bounty.js';
import { ShootingStar } from './fx/ShootingStar.js';
import { Eaten } from './fx/Eaten.js';
import { QueueDeath } from './fx/QueueDeath.js';
import { Part } from './Part.js';
import { AssBlood } from './fx/AssBlood.js';
import { Element } from '../pix/index.js';
import { Line } from './part/Line.js';

export class Snake extends Obj {
	static {
		fields(this, {
			rainbow: false,
			invicible: false,
			freeze: false,
			thrusting: false,
			dead: false,
			realSpeed: NaN,
			speed: NaN,
			thrust: NaN,
			boost: NaN,
			currentThrust: NaN,
			angle: NaN,
			turnEase: NaN,
			length: NaN,
			rlength: NaN,
			lance: NaN,
			trq: null,
			queue: null,
			stomach: null,
			pal: null,
			tongue: null,
			x: NaN,
			y: NaN,
			mcq: null,
			root: null,
			queueType: null,
			lastTurn: null,
			test: null,
			glowCoef: null,
			moves: 0,
			late: 0,
			drawn: null,
			from: null,
			to: null,
		});
	}

	static DRAW_QUEUE_EC = 3;
	static STOMACH_RAY = 32;
	static QUEUE_RAY = 5;
	static HEAD_RAY = 3;
	static MINIMUM_LENGTH = 10;

	construct() {
		this.x = Cs.mcw * 0.5;
		this.y = Cs.mch * 0.5;

		this.root = new Sprite();
		Stage.me.dm.add(this.root, Stage.DP_SNAKE);

		this.mcq = new Sprite();
		this.root.addChild(this.mcq);
		this.mcq.glide = this;

		this.invicible = false;
		this.thrusting = false;
		this.rainbow = false;
		this.currentThrust = 0;

		this.speed = Cs.SNAKE_SPEED;
		this.thrust = Cs.SNAKE_THRUST;
		this.realSpeed = 0;
		this.rlength = 0;
		this.lance = 0;
		this.turnEase = 0;
		this.boost = 0;
		this.queueType = QueueType.Q_STANDARD;

		this.x = 10;
		this.init();
		this.setPalette(0);
		this.freeze = false;
		this.dead = false;
		this.glowCoef = 1;
	}

	init() {
		this.length = Cs.SNAKE_DEFAULT_LENGTH;
		if( Game.me.training ) this.length = 50;
		this.trq = [];
		this.stomach = [];

		this.angle = Maths.atan2(Stage.me.height * 0.5 - this.y, Stage.me.width * 0.5 - this.x);
		const ray = Snake.HEAD_RAY + 1;
		this.x = Num.mm( ray, this.x, Stage.me.width - ray);
		this.y = Num.mm( ray, this.y, Stage.me.height - ray);
	}

	update() {
		if( !this.freeze )this.move();
		this.drawAll();
		if( Game.me.have(CardType.POTION_ORANGE) ){
			for (const p of this.trq) {
				const fr = 0.98;
				p.vx *= fr;
				p.vy *= fr;
				p.x += p.vx;
				p.y += p.vy;
				const pos = Stage.me.clamp(p.x, p.y, 4);
				p.x = pos.x;
				p.y = pos.y;
			}
		}

		this.checkCols();
		this.digest();

		if( this.glowCoef != null ) this.majGlow();

		Game.me.gameLog.lengthMax = int( Math.max( Game.me.gameLog.lengthMax, this.length ) );
	}
	turn(sens) {
		this.angle += this.getTurnSpeed() * sens;
		this.lastTurn = sens;
	}
	getTurnSpeed() {
		let turnSpeed = Cs.SNAKE_TURN_SPEED;
		if( Game.me.have( CardType.RING ) ) turnSpeed *= 1.5;
		turnSpeed *= 1 - this.turnEase;

		if( Soap.ACTIVE ) turnSpeed *= 0.1;

		return turnSpeed;
	}

	move() {
		let sp = this.speed;

		let targetThrust = 0.0;
		if ( this.thrusting ) {
			targetThrust += this.thrust;
			if( Game.me.have(CardType.ROLLER) ) targetThrust *= 2;
			this.thrusting = false;
			if ( Game.me.gtimer % 4 == 0 && Game.me.have(CardType.CLOUD, true ) ) {
				Game.me.incScore(20);
				Game.me.incShield(0.02);
			}
		}
		const dif = targetThrust - this.currentThrust;
		this.currentThrust += dif * 0.25;
		sp += (Game.me.speed / 100) * Cs.SNAKE_SPEED_PENALTY;
		sp += this.boost;
		if ( Game.me.have(CardType.FEATHER) ) sp *= 0.7;
		if ( Game.me.have(CardType.SOCKS) ) sp *= 0.85;
		sp += this.currentThrust;
		if ( Chausson.ACTIVE ) sp *= Chausson.coef;
		if ( Battery.ACTIVE ) sp *= Battery.coef;
		if ( Brake.ACTIVE ) sp *= Brake.coef;
		if ( Soap.ACTIVE ) sp *= Soap.speedCoef;

		this.boost *= 0.8;
		this.realSpeed = sp;

		this.x += Snk.cos(this.angle) * sp;
		this.y += Snk.sin(this.angle) * sp;

		let vx = 0.0;
		let vy = 0.0;

		const da = Num.hMod(this.angle-this.lance * 0.01, 3.14);
		this.lance += da*100 * 0.1;
		const acc = 0.4 ;
		const an = this.lance * 0.01;
		vx = Snk.cos(an) * acc;
		vy = Snk.sin(an) * acc;

		if ( this.test == null ) this.test = 0;
		this.test = (this.test + 2) % 628;
		const c = 0.75+Maths.cos(this.test*0.01)*0.75;
		this.trq.unshift( { x:this.x, y:this.y, vx:vx*c, vy:vy*c } );
		this.moves++;
	}

	checkCols() {
		let ray = Snake.HEAD_RAY;
		const rect = new Rectangle( this.x-ray, this.y-ray, ray*2, ray*2 );

		for (const fr of Game.me.fruits) if( fr.hitTest2(rect) && fr.edible ) this.eat(fr);

		for (const b of Game.me.bonus) if( b.hitTest2(rect) ) b.trig();

		for (let id = 10, idMax = this.queue.length; id < idMax; id++) {
			const p = this.queue[id];
			const dx = p.x - this.x;
			const dy = p.y - this.y;
			const bray = 5;
			const ray = bray + bray * p.size - 4;
			if ( Math.sqrt(dx * dx +dy * dy ) < ray ) {
				this.queueCollide();
				break;
			}
		}

		for (const obs of Game.me.obstacles) {
			const dx = this.x - obs.x;
			const dy = this.y - obs.y;
			if( Math.sqrt(dx * dx + dy * dy) < Snake.HEAD_RAY + obs.ray ) {
				if(obs.collide != null) obs.collide();
				this.headCollide();
				return;
			}
		}

		ray = Snake.HEAD_RAY;
		if ( this.x <= ray || this.x > Stage.me.width - ray || this.y <= ray || this.y > Stage.me.height - ray ) {
			this.wallCollide();
		}
	}
	wallCollide() {
		if( Game.me.have(CardType.RESSORT, true, true) ) {
			const card = Game.me.getCard(CardType.RESSORT);
			card.setCooldoown(card.data.time);
			new BounceSnake();
			if ( Game.me.have(CardType.POTION_PINK) )
				for (let i = 0; i < 3; i++) Game.me.specialSpawn(FTag.Pink);
			return;
		}

		if( Game.me.have(CardType.POTION_YELLOW)) {
			const card = Game.me.getCard(CardType.POTION_YELLOW);
			card.flip();
			new BounceSnake();
			new PotionYellow();
			return;
		}

		this.headCollide();
	}
	queueCollide() {
		if( this.invicible ) return;
		if( Game.me.have(CardType.POTION_BLUE) ) {
			const card = Game.me.getCard(CardType.POTION_BLUE);
			card.flip();
			new Invisibility();
			return;
		}
		this.headCollide();
	}
	headCollide() {
		Game.me.shake(0, this.realSpeed*3, 0.75);
		this.dead = true;
		Game.me.gameover();
	}

	majQueue() {
		this.queue = Snake.getRings(this.trq, this.length);
		if ( this.queue.length > 0 ) this.rlength = this.queue[this.queue.length - 1].pos;
		if ( this.rlength < this.length && !BlackHole.ACTIVE ) this.fxQueueSpark();
	}
	static getRings(trq, length, late = 0, drift = 0) {
		const queue = [];
		let parc = 0.0;
		let cur = null;
		for (let id = 0; id < trq.length; id += Snake.DRAW_QUEUE_EC) {
			const p = late > 0 || drift > 0 ? Snake.getPast(trq, id + late, drift) : trq[id];
			if ( cur == null ) cur = p;
			let nx = p.x;
			let ny = p.y;
			const dx = cur.x - p.x;
			const dy = cur.y - p.y;
			const dist = Math.sqrt(dx * dx + dy * dy);
			if ( parc + dist > length ) {
				const rdist = length - parc;
				const coef = rdist / dist;
				nx = cur.x - coef * dx;
				ny = cur.y - coef * dy;
			}

			parc += dist;
			queue.push({x:nx,y:ny,size:1.0, pos:parc});
			cur = p;
			if ( parc >= length ) break;
		}
		return queue;
	}
	// Le corps passe par où la tête est passée : une fraction de pas plus tôt, il était un peu plus loin sur le tracé
	static getPast(trq, n, drift) {
		const last = trq.length - 1;
		const id = Math.min(int(n), last);
		const p = trq[id];
		const p2 = trq[Math.min(id + 1, last)];
		const c = n - int(n);
		return {
			x: p.x + (p2.x - p.x) * c - (drift > 0 ? p.vx * drift : 0),
			y: p.y + (p2.y - p.y) * c - (drift > 0 ? p.vy * drift : 0),
		};
	}

	track(follows) {
		const moves = this.moves;
		this.moves = 0;
		this.from = this.to;
		this.to = this.drawn;
		this.late = follows && this.from != null && this.to != null ? moves : 0;
		return this.late > 0;
	}
	drawAt(k) {
		const late = this.late * (1 - k);
		const { from, to } = this;
		const sn = Object.create(this);
		sn.angle = to.angle - Num.hMod(to.angle - from.angle, 3.14) * (1 - k);
		sn.length = Math.abs(to.length - from.length) > 4 * this.late ? to.length : to.length - (to.length - from.length) * (1 - k);
		sn.queue = Snake.getRings(this.trq, sn.length, late, Game.me.have(CardType.POTION_ORANGE) ? 1 + late : 0);
		const gfx = new Graphics();
		if ( sn.queue.length < 2 ) return gfx;
		sn.x = sn.queue[0].x;
		sn.y = sn.queue[0].y;
		sn.rlength = sn.queue[sn.queue.length - 1].pos;
		const dspeed = Game.me.have(CardType.PRUNE) ? 12 : 6;
		sn.stomach = this.stomach.map(o => ({ ...o, pos: o.pos - dspeed * o.sens * o.speed * (1 + late) }));
		sn.swell();
		sn.draw(gfx);
		return gfx;
	}
	drawAll() {
		this.majQueue();

		if (this.queue.length <2) return;

		this.swell();
		this.drawn = { angle:this.angle, length:this.length };
		const gfx = this.mcq.graphics;
		gfx.clear();
		this.draw(gfx);

		while ( this.trq.length > 1600 ) this.trq.pop();
	}
	swell() {
		for (const fr of this.stomach) {
			for (const p of this.queue) {
				const dif = p.pos -fr.pos;
				const calCoef = 0.3;
				let ray = Snake.STOMACH_RAY * (1 + (fr.cal - 10) * 0.1 * calCoef);
				ray = Math.min(ray, 80);
				const sizeMax = Math.min( 2.5 + p.pos * 0.05, 7 );
				if ( p.pos > fr.pos + ray ) break;
				if ( p.pos > fr.pos - ray ) {
					const c = dif / ray;
					p.size += (1 - Math.abs(c)) * (fr.cal / 10) * 0.65;
					if ( p.size > sizeMax ) p.size = sizeMax;
				}
			}
		}
	}
	draw(gfx) {
		const size = this.queue[0].size;
		const eyes = [];
		const edist = 4 + 3 * (size-1);
		const eca = 1.57;
		const hdist = -2;
		const hdx = Snk.cos(this.angle) * hdist;
		const hdy = Snk.sin(this.angle) * hdist;
		const h = - 3;

		for (let i = 0; i < 3; i++) {
			let an = this.angle + eca * (i* 2 - 1);
			an = Num.hMod(an, 3.14);
			let dx = hdx;
			let dy = hdy + h;
			let eray = 1.7 + (size-1) * 0.5;
			let color = 0x000000;
			let line = 0x222222;

			if ( i == 2 ) {
				an = Num.hMod(this.angle,3.14);
				dx = 0;
				dy = 0;
				eray = (size-1) * 6;
				color = 0xAA0000;
				line = 0x206600;
			}
			const o = {
				x: this.x + Snk.cos(an) * edist + dx,
				y: this.y + Snk.sin(an) * edist + dy,
				size:size,
				front:an >= 0,
				ray:eray,
				color:color,
				line:line,
			};
			eyes.push(o);
		}

		if ( this.tongue != null ) {
			gfx.lineStyle(2, 0xFF8888);
			gfx.moveTo(this.x,this.y);
			gfx.lineTo(this.tongue.x,this.tongue.y);
		}

		for (const o of eyes) if (!o.front) Snake.drawEye(o, gfx);

		Snake.drawQueue(this.queue, gfx, 1.0, this);

		for (const o of eyes) if (o.front) Snake.drawEye(o, gfx);
	}
	static drawEye(fe, gfx) {
		gfx.beginFill(fe.color);
		gfx.lineStyle(1, fe.line,1);
		let h = (1 - fe.size) * 5;
		if ( fe.color != 0xFFFFFF ) h += 2;
		gfx.drawCircle(fe.x, fe.y+h, fe.ray);
		gfx.endFill();
	}
	static drawQueue( a , gfx, size = 1.0, sn = Game.me.snake ) {
		if( !Game.me.willDraw ) return;
		const pal = sn.pal;
		if (a.length == 0 ) return;
		const q = a.slice();
		const cur = q.shift();
		for (let i = 0; i < 3; i++) {
			let th = (10 - 4 * i)*size;
			let color = (i == 0)?pal[2]:pal[1];
			let dy = -i * 1.0;

			if ( i == 2 ) {
				th = 1*size;
				dy = -4;
				color = pal[0];
			}
			dy *= size;

			let h = (1 - cur.size) * 5;
			h = 0;
			gfx.moveTo(cur.x, cur.y+dy+h);
			gfx.lineStyle(th, color);

			switch(sn.queueType.i) {
				case QueueType.Q_STANDARD.i: {
					for (const p of q) {
						gfx.lineStyle(th * p.size, color,1);
						gfx.lineTo(p.x, p.y + dy);
					}
					break;
				}
				case QueueType.Q_RAINBOW.i: { const { spc, alpha } = sn.queueType;
					let k = 0.0;
					for (const p of q) {
						const color2 = Col.mergeCol( Col.getRainbow2(k), color, alpha);
						k = k + spc % 1;
						gfx.lineStyle(th * p.size, color2,1);
						gfx.lineTo(p.x, p.y + dy);
					}
					break;
				}
				case QueueType.Q_BONES.i: {
					const index = 0;
					const last = a[index];
					const sub = [24,8];
					let parc = 0;
					let k = 0;
					gfx.moveTo(last.x, last.y + dy);

					while( true ) {
						parc += sub[k];
						if( parc >= sn.rlength ) break;
						const p = sn.getRingData(parc).ring;
						if( k == 0 ) gfx.lineTo(p.x, p.y + dy);
						if( k == 1 ) gfx.moveTo(p.x, p.y + dy);
						k = (k + 1) % 2;
					}
				break;
				}
			}
		}
	}
	setPalette(n) {
		switch(n) {
			case 0: {
				this.pal = [Gfx.col("snake_0"), Gfx.col("snake_1"), Gfx.col("snake_2")];
				this.root.blendMode = BlendMode.NORMAL;
				const fl = new DropShadowFilter(2, 90, 0x005533, 0.5, 4, 4, 1);
				this.mcq.filters = [fl];
				break;
			}

			case 1:
				this.pal = [Gfx.col("blue_0"), Gfx.col("blue_1"), Gfx.col("blue_2")];
				this.root.blendMode = BlendMode.HARDLIGHT;
				this.mcq.alpha = 2;
				this.mcq.filters = [];
				break;
		}
	}

	digest() {
		let dspeed = 6;
		const a = this.stomach.slice();

		let inc = 1;
		if ( Game.me.have(CardType.PRUNE) ) {
			inc = 4;
			dspeed *= 2;
		}

		for (const o of a) {
			o.pos += dspeed*o.sens*o.speed;
			if ( o.pos > this.length + Snake.STOMACH_RAY * 0.5 ) {
				o.cal -= inc;
				this.length += inc;
				if( o.cal <= 0 ) remove(this.stomach, o);
				switch(o.type) {
					case 0: {
						const fr = Fruit.get(180);
						const pos = this.getRingData(this.rlength).ring;
						fr.x = pos.x;
						fr.y = pos.y;
						o.type = null;
						break;
					}
					default: break;
				}
			}
			if( o.pos < -Snake.STOMACH_RAY ) {
				o.cal -= inc;
				if( o.cal <= 0 ) remove(this.stomach, o);

				const sp = 2 + Math.random()*2;
				const a = this.angle + ((Math.random() * 2 - 1) * 0.3);
				const p = BloodDrop.get();
				p.setColor(Col.shuffle(0x887700,30));
				p.x = this.x;
				p.y = this.y;
				p.vx = Snk.cos(a) * sp;
				p.vy = Snk.sin(a) * sp;
				p.vz = -3;
			}
		}
	}
	eat(fr ) {
		fr.kill();

		Game.me.incFrutipower(fr.getVit());

		let stomachObj = null;

		let digesting = true;
		if ( this.stomach.length >= 2 && Game.me.have(CardType.BELT, false, true) ){
			const card = Game.me.getCard(CardType.BELT,true);
			card.setCooldoown(card.data.time);
			digesting = false;
		}

		if ( digesting ) {
			let type = null;
			let cal = fr.getCal();
			if( Game.me.have(CardType.POO) && !fr.has(FTag.Shit) ) {
				type = 0;
				cal *= 0.4;
			}
			stomachObj = { pos: -Snake.STOMACH_RAY * 0.25, cal:cal, type:type, sens:1, speed:1.0 };
			this.stomach.push( stomachObj );
		}

		const score = fr.getScore();
		if ( score < 0 && Game.me.have(CardType.GLOTTIS,true,true) ) {
			const card = Game.me.getCard(CardType.GLOTTIS);
			card.setCooldoown(card.data.time);
			if( stomachObj != null ) stomachObj.sens *= -1;
		}else {
			Game.me.incScore(score,fr.x, fr.y-14);
		}

		if( !fr.has(FTag.Sugar) && Game.me.have(CardType.WOOL, true) ) new Reduce(8,2);
		if( fr.has(FTag.Flower) && Game.me.have(CardType.THORNS, true) ) new Reduce(50*Game.me.numCard(CardType.THORNS),2);

		if( fr.has(FTag.Courge) && Game.me.have(CardType.CAULDRON,true) ) new ShieldBoost();
		if( Game.me.have(CardType.MAGIC_POWDER) ) new MagicPowder( Game.me.numCard(CardType.MAGIC_POWDER) );
		if( (fr.has(FTag.Poire) || fr.has(FTag.Apple)) && Game.me.have(CardType.BRANDY, true) ) new Brandy();
		if( Game.me.have(CardType.BOUNTY) ) Bounty.me.onEat(fr);
		if ( Game.me.have(CardType.SHOOTING_STAR) && Game.me.fruits.length > 0 && !fr.star ) new ShootingStar(fr);

		let max = 1 +Game.me.numCard(CardType.MAGNIFIER);
		if( fr.etheral ) max = 0;
		for (let i = 0, iMax = max; i < iMax; i++) Game.me.gameLog.fruits.push(fr.gid);

		new Eaten(fr);
	}

	cut(n,fxFlash = false,fxBlood = false) {
		const q = new QueueDeath( this.length - n, this.length);

		if( fxFlash ){
			const o = this.getRingData(this.length - n);
			const p = Part.get();
			p.sprite.drawFrame( Gfx.fx.get(0, "slash") );

			const an = o.a + 1.57;
			p.sprite.rotation = an / 0.0174 ;
			p.vx = Snk.cos(an) * 5;
			p.vy = Snk.sin(an) * 5;
			p.frict = 0.95;
			p.x = o.ring.x - p.vx*3;
			p.y = o.ring.y - p.vy * 3;
			p.sprite.blendMode = BlendMode.ADD;

			p.timer = 10;
			p.fadeType = 1;
			p.sprite.scaleX = 2;
			Stage.me.dm.add(p.sprite, Stage.DP_FX);
		}

		this.length -= n;
		if ( this.length < 10 ) this.length = 10;
		this.majQueue();

		if ( fxBlood ) {
			new AssBlood(12/ n);
			const sc = 0.5 + Math.min(n / 50, 1) * 1.5;
			this.fxBloodSpot(this.length,sc);
		}

		return q;
	}
	death() {
		if ( this.queue.length == 0 ) return;
		this.mcq.graphics.clear();
		const ring = this.queue.shift();
		Snake.drawQueue(this.queue, this.mcq.graphics);
		this.fxSplorch(ring.x,ring.y,4,2);
	}
	explode(n) {
		this.length -= n;

		if( this.length - n < 5 ) this.length = 0;

		while (true) {
			const p = this.queue.pop();
			if ( this.queue.length == 0 || p.pos < this.length ) break;
			else this.fxSplorch(p.x, p.y);
		}
		this.drawAll();
		if( this.length == 0 ) Game.me.gameover();
	}
	back() {
		this.trq.shift();
		this.rehead();
		this.majQueue();
	}
	reverse() {
		let sum = 0.0;
		let px = this.x;
		let py = this.y;
		let id = 0;
		for (const p of this.trq) {
			const dx = px - p.x;
			const dy = py - p.y;
			sum += Math.sqrt(dx * dx + dy * dy);
			if( sum > this.length ) break;
			px = p.x;
			py = p.y;
			id++;
		}

		this.trq = this.trq.slice(0,id);

		this.trq.reverse();
		this.rehead();
		this.majQueue();
	}
	incLength(inc) {
		this.length += inc;
		if( this.length < 20 ) this.length = 20;
	}

	rehead() {
		if( this.trq.length < 2 ) return;

		const p = this.trq[0];
		const p2 = this.trq[1];
		this.x = p.x;
		this.y = p.y;
		const dx = p.x - p2.x;
		const dy = p.y - p2.y;
		this.angle = Maths.atan2(dy, dx);
	}

	getRingData(n) {
		let ring = { x:this.x, y:this.y, pos:0.0, size:1.0 };
		if( this.queue == null ) return { ring:ring, a:0.0 };

		let prev = null;
		for (const r of this.queue) {
			if ( r.pos >= n || r == this.queue[this.queue.length - 1] ) {
				ring = r;
				if( prev != null ) {
					const c = (n - prev.pos) / (r.pos - prev.pos);
					ring = {
						pos: prev.pos + (r.pos-prev.pos)*c,
						size: prev.size + (r.size-prev.size)*c,
						x: prev.x + (r.x-prev.x)*c,
						y: prev.y + (r.y-prev.y)*c,
					};
				}
				break;
			}
			prev = r;
		}

		let a = 0.0;
		if ( prev != null) {
			const dx = ring.x - prev.x;
			const dy = ring.y - prev.y;
			a = Maths.atan2(dy, dx);
		}

		return { ring:ring, a:a };
	}
	getNearestFruit() {
		let near = null;
		let min = 99999.9;
		for (const fr of Game.me.fruits) {
			const dx = fr.x - this.x;
			const dy = fr.y - this.y;
			const dist = Math.sqrt(dx * dx + dy * dy);
			if( dist < min ) {
				min = dist;
				near = fr;
			}
		}

		return near;
	}
	isRingIn(r) {
		return ( r.x != this.x || r.y != this.y ) && r.pos < this.rlength;
	}
	fxSplorch(px, py, spotMax = 10, partMax = 2) {
		const p = Stage.me.getPart("body_explode");
		p.setPos(int(px), int(py));
		p.sprite.scaleX = random(2) * 2 - 1;
		p.sprite.scaleY = random(2) * 2 - 1;
		Stage.me.sendToDepth(p.sprite, Stage.DP_SNAKE);

		for (let i = 0, iMax = partMax; i < iMax; i++) {
			const pa = Part.get();
			Stage.me.dm.add(pa.sprite, Stage.DP_FX);
			pa.ray = 2;
			pa.sprite.drawFrame( Gfx.fx.get(random(6), "snake_parts"));
			pa.dropShade(true);
			pa.x = px;
			pa.y = py;
			const spe = Math.random() * 6;
			pa.vz = - Math.random() * 8;
			pa.vx = (Math.random() * 2-1)*spe;
			pa.vy = (Math.random() * 2-1)*spe;
			pa.weight = 0.4;
			pa.frict = 0.92;
			pa.timer = 30 +random(15);
			pa.updatePos();
		}
		if( !Game.me.goreSpots ) return;

		spotMax = 1;
		const brush = new Element();
		for (let i = 0, iMax = spotMax; i < iMax; i++) {
			brush.drawFrame(Gfx.fx.get(random(5), "blood_mini_spot"));
			const bmp = Stage.me.gore.bitmapData;
			const m = new Matrix();
			const x = px + (Math.random() * 2 - 1) * 8;
			const y = py + (Math.random() * 2 - 1) * 8;
			m.translate(int(x), int(y));
			bmp.draw(brush, m);
		}
		brush.kill();
		const n = 16;
		Stage.me.renderBg(new Rectangle(px-n,py-n,n*2,n*2));

		this.fxBloodDrop(px,py,10,4);
	}
	fxBloodSpot(n,sc = 2.0) {
		if(!Game.me.goreSpots ) return;
		let px = 0.0;
		let py = 0.0;
		for (const r of this.queue) {
			px = r.x;
			py = r.y;
			if ( r.pos >= n ) break;
		}
		if (n == 0) {
			px = this.x;
			py = this.y;
		}

		const p = new Element();
		p.drawFrame(Gfx.fx.get(0, "blood"));
		p.x = px;
		p.y = py;
		Stage.me.ground.addChild(p);
		const bmp = Stage.me.gore.bitmapData;
		const m = new Matrix();
		const mx = random(2)*2-1;
		const my = random(2)*2-1;
		m.scale(sc*mx, sc*my);
		m.translate(px, py);
		bmp.draw(p, m);
		Stage.me.renderBg(p.getBounds(Stage.me.bg));
		p.kill();
	}
	fxBloodDrop(px,py,max = 6,proj = 5) {
		if(!Game.me.goreSpots ) return;
		for (let i = 0, iMax = max; i < iMax; i++) {
			const p = BloodDrop.get();
			const a = Math.random() * 6.28;
			const sp = Math.random() * proj;
			p.vx = Snk.cos(a) * sp;
			p.vy = Snk.sin(a) * sp;
			p.x = px + p.vx*2;
			p.y = py + p.vy*2;
			p.z = -4;
			p.vz = sp - proj * 0.5;
			if ( Math.random() < 0.2 ) p.vz -= Math.random() *4;
		}
	}
	fxQueueSpark() {
		const ring = this.queue[this.queue.length - 1];
		const p = Line.get();
		p.launch(Math.random() * 6.28, 1 +Math.random() * 2, -Math.random());
		p.x = ring.x + p.vx;
		p.y = ring.y + p.vy;
		p.color = 0xFFFFFF;
		p.timer = 10 + int(20);
		p.multi = 2;
		p.glowCoef = 1;
		p.updatePos();
		Stage.me.dm.add(p.sprite, Stage.DP_FX);
		p.sprite.blendMode = BlendMode.ADD;
		p.updatePos();

		if( Game.me.gtimer%3 == 0 ){
			const p = Stage.me.getPart("pulse");
			p.x = ring.x;
			p.y = ring.y;
			p.updatePos();
			p.sprite.blendMode = BlendMode.ADD;
			p.sprite.alpha = 0.5;
		}
	}
	majGlow() {
		this.glowCoef = Math.max(this.glowCoef - 0.025, 0);
		const c = Maths.pow(this.glowCoef,0.5);
		this.root.filters = [];
		Filt.glow(this.root, 10 * c, c, 0xFFFFFF);
		Filt.glow(this.root, 2, c, 0xFFFF00);
		Col.setColor(this.root, 0, int(c*255));
		if( this.glowCoef == 0 ) this.glowCoef = null;
	}
	fxGlow(n) {
		this.glowCoef = n;
		this.majGlow();
	}
	fxAllSparkDust() {
		const ec = 3;
		for (const ring of this.queue) {
			for (let i = 0; i < 3; i++) {
				const p = Part.get();
				p.sprite.setAnim( Gfx.fx.getAnim("spark_dust"), true );
				p.x = ring.x + random(9)-4;
				p.y = ring.y + random(9)-4;
				p.timer = 10 + random(20);
				p.weight = -(0.05 + Math.random() * 0.3);
				p.frict = 0.9;
				p.sprite.anim.gotoRandom();
				Stage.me.dm.add(p.sprite, Stage.DP_FX);
				p.setSleep( i*ec + random(ec));

				const p2 = Stage.me.getPart("spark_dust_blow");
				p2.x = p.x;
				p2.y = p.y;
				p2.setSleep(i*ec + random(ec));
				p2.sprite.anim.stop();
				p2.sprite.blendMode = BlendMode.ADD;
				p2.sprite.alpha = 0.5;
				Filt.glow(p2.sprite, 9, 1, 0xFFFFFF);

				p.updatePos();
				p2.updatePos();
			}
		}
	}

	burn() {
		Game.me.gameover();
	}
	kill() {
		this.mcq.parent.removeChild(this.mcq);
		Game.me.snake = null;
	}
}
