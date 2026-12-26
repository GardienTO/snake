import { Game } from './Game.js';
import { Cs } from './Cs.js';
import { BonusType, FTag } from '../common/Protocol.js';
import { CardType } from '../common/CardType.js';
import { Gfx } from './Gfx.js';
import { Stage } from './Stage.js';
import { fields, int, remove } from '../common/compat.js';
import { Fruit } from './Fruit.js';
import { FruitPath } from './fx/FruitPath.js';
import { Snk } from '../common/Snk.js';
import { Pillule } from './fx/Pillule.js';
import { Sparkling } from './fx/Sparkling.js';
import { Matches } from './fx/Matches.js';
import { Grain } from './fx/Grain.js';
import { Bell } from './fx/Bell.js';
import { ShieldBoost } from './fx/ShieldBoost.js';
import { DrainFrutipower } from './fx/DrainFrutipower.js';
import { ExploSpawnFruit } from './fx/ExploSpawnFruit.js';
import { Brake } from './fx/Brake.js';
import { MagicPowder } from './fx/MagicPowder.js';
import { BitmapData } from '../flash/index.js';
import { Num } from '../mt/Lib.js';
import { Part } from './Part.js';

export class Bonus extends Part
{
	static {
		fields(this, {
			type: null,
			box: null,
		});
	}
	static POOL = [];

	static boxes = [];

	construct(t) {
		super.construct();
		this.backPool = Bonus.POOL;
		this.initBonus(t);
	}
	initBonus(t) {
		this.type = t;
		this.timer = 500;
		Game.me.bonus.push(this);

		this.timer = Cs.BONUS_TIMER;
		this.weight = 0.6;
		this.frictBounceZ = 0.5;

		if( (this.type == BonusType.BONUS_DYNAMITE || this.type == BonusType.BONUS_MATCHES) && Game.me.have(CardType.BUCKET, true) ) this.timer = 50 ;

		const gid = t;
		this.sprite.drawFrame( Gfx.bonus.get(gid) );
		Stage.me.dm.add(this.sprite, Stage.DP_FRUITS);
		this.dropShade(true);
		this.setBox();
	}
	static get(t) {
		if( Bonus.POOL.length == 0 ) return new Bonus(t);
		const p = Bonus.POOL.pop();
		p.init();
		p.initBonus(t);
		return p;
	}

	update() {
		if ( this.timer < 80 ) this.blink(2);
		super.update();
	}

	updatePos() {
		super.updatePos();
		this.sprite.pxx();
	}

	vanish() {
		this.kill();
	}
	timeUp() {
		if( Game.me.have(CardType.KLEENEX, true) ) Game.me.incScore(3500, this.x, this.y);
		super.timeUp();
	}
	kill() {
		super.kill();
		remove(Game.me.bonus, this);
	}

	trig() {
		Game.me.gameLog.bonus.push(this.type);
		const sn = Game.me.snake;
		const seed = Game.me.seed;

		switch(this.type) {
			case BonusType.BONUS_DYNAMITE: {
				Game.me.dynamiteCount++;
				let n = 6 * Game.me.dynamiteCount;
				if ( Game.me.have(CardType.ZIPPO, true) ) n *= 2;
				sn.explode(n);
				break;
			}

			case BonusType.BONUS_SCISSOR:
				sn.cut( int(sn.length * 0.1), true, true);
				break;

			case BonusType.BONUS_CHEST: {
				const max = 8;
				let speed = 5;
				if( Game.me.have(CardType.LASSO, true) ) speed = 1;
				for (let i = 0, iMax = max; i < iMax; i++) {
					const a = i / max * 6.28;
					const fr = Fruit.get( Game.me.getRandomFruitRank() );
					fr.x = this.x;
					fr.y = this.y;
					fr.z = -(fr.box.height*0.5+1);
					fr.timer *= 2;
					fr.launch( a, seed.rand() * speed, -(0.5 + seed.rand() * 3) );
				}
				break;
				}

			case BonusType.BONUS_FLUTE:
				new FruitPath(this.x,this.y,sn.angle, Game.me.getRandomFruitRank() );
				break;

			case BonusType.BONUS_GUITAR: {
				const rank = Game.me.getRandomFruitRank();
				for (let i = 0; i < 4; i++) new FruitPath(this.x,this.y, (i/4)*6.28 + 0.77, rank );
				break;
				}

			case BonusType.BONUS_TRUMPET: {
				const rank = Game.me.getRandomFruitRank();
				for (let i = 0; i < 4; i++) new FruitPath(this.x,this.y, (i/3)*1.57+ sn.angle - 0.77, rank );
				break;
			}

			case BonusType.BONUS_RING: {
				const max = 8;
				const ray = 30;

				let rank = 0;
				const fr = sn.getNearestFruit();
				if( fr != null ) rank = fr.data.rank;
				for (let i = 0, iMax = max; i < iMax; i++) {
					const a = i / max * 6.28;
					const nx = this.x + Snk.cos(a) * ray;
					const ny = this.y + Snk.sin(a) * ray;
					if( !Stage.me.isIn(nx, ny, 10) ) continue;
					const fr = Fruit.get( rank );
					fr.x = nx;
					fr.y = ny;
					fr.specialSpawn();
					fr.setSleep(i);
					fr.updatePos();
				}
				break;
			}

			case BonusType.BONUS_PILLULE:
				Game.me.incScore(3000, this.x, this.y - 14);
				if ( Game.me.have(CardType.ECSTASY, true) ) Game.me.incFrutipower(8);
				new Pillule();
				break;

			case BonusType.BONUS_MOLECULE:
				Game.me.incFrutipower(6);
				break;

			case BonusType.BONUS_BIG_MOLECULE:
				Game.me.incFrutipower(18);
				break;

			case BonusType.BONUS_ROD: {
				const fr = Fruit.get();
				const p = Stage.me.getRandomPos(30, 60);
				fr.setScale(3);
				fr.x = p.x;
				fr.y = p.y;
				fr.launch(0, 0, 0);
				fr.z = -70;
				fr.scoreCoef *= 10;
				fr.calCoef *= 10;

				const fx = new Sparkling(fr.sprite, 60, 2 );
				fx.ray = fr.getRay();
				break;
				}

			case BonusType.BONUS_CARD:
				if( Game.me.cards.length > 0 ){
					const card = Game.me.cards[seed.random(Game.me.cards.length)];
					card.flip();
				}
				break;
			case BonusType.BONUS_SHIELD_BLUE:
				Game.me.incScore( Game.me.shield * 4000, this.x , this.y );
				break;

			case BonusType.BONUS_MATCHES: new Matches(); break;
			case BonusType.BONUS_GRAIN: new Grain(this.x, this.y); break;
			case BonusType.BONUS_BELL: new Bell(); break;
			case BonusType.BONUS_SHIELD: new ShieldBoost(1); break;
			case BonusType.BONUS_VIET: new DrainFrutipower(2); break;

			case BonusType.BONUS_AMULET_RED: new ExploSpawnFruit(this.x, this.y, FTag.Red, 10 ); break;
			case BonusType.BONUS_AMULET_GREEN: new ExploSpawnFruit(this.x, this.y, FTag.Green, 10 ); break;
			case BonusType.BONUS_AMULET_BLUE: new ExploSpawnFruit(this.x, this.y, FTag.Blue, 10 ); break;

			case BonusType.BONUS_GETA: break;
		}

		if ( Game.me.have(CardType.BRAKE, true) ) new Brake();
		if ( Game.me.have(CardType.MAGIC_POWDER) && Game.me.have(CardType.DETONATOR) ) new MagicPowder(6);

		this.kill();
	}

	hitTest2(rect,rz = 0.0) {
		const r = this.box.clone();
		r.offset(this.x, this.y);
		return r.intersects(rect);
	}
	setBox() {
		const gid = this.type;
		if( Bonus.boxes[gid] != null ) {
			this.box = Bonus.boxes[gid];
		}else {
			const bmp = new BitmapData(32,32, true, 0);
			const fr = Gfx.bonus.get(gid);
			fr.drawAt(bmp, 0, 0);
			this.box = bmp.getColorBoundsRect(0xFFFFFFFF, 0, false);
			this.box.offset( -16, -16);
			Bonus.boxes[gid] = this.box;
		}
		this.box = this.box.clone();
	}

	checkBorderBounce() {
		const ray = 12;
		if ( this.x < ray|| this.x > Stage.me.width - ray ) {
			this.vx *= -this.frictBounceZ;
			this.x = Num.mm( ray, this.x, Stage.me.width - ray);
		}
		if ( this.y < ray || this.y > Stage.me.height - ray ) {
			this.vy *= -this.frictBounceZ;
			this.y = Num.mm( ray, this.y, Stage.me.height - ray);
		}
	}

	static cloneData() {
		Bonus.data = [];
		for (const o of Bonus.DATA) Bonus.data.push( { id:o.id, weight:o.weight } );
	}
	static trySpawn() {
		const n = 10;
		if( Game.me.gtimer % n > 0 || Game.me.have(CardType.TRAINING) ) return;

		let nothing = Cs.FREQ_BONUS * 1.0;

		if( Game.me.have( CardType.WINDMILL_SMALL ) ) nothing *= 0.9;
		if( Game.me.have( CardType.WINDMILL_BIG ) ) nothing *= 0.6;

		Bonus.spawnRandom(int(nothing));
	}
	static spawnRandom(nothing = 0) {
		let sum = nothing;
		for (const o of Bonus.data) sum += o.weight;

		const rnd = Game.me.seed.random(sum);
		sum = 0;
		for (const o of Bonus.data) {
			sum += o.weight;
			if( sum > rnd ) {
				Bonus.spawn(o.id);
				break;
			}
		}
	}

	static spawn(t) {
		if( t == BonusType.BONUS_SCISSOR || t == BonusType.BONUS_FLUTE || t == BonusType.BONUS_GUITAR || t == BonusType.BONUS_TRUMPET ) {
			if( Game.me.have(CardType.BAT,true) ) return null;
		}
		const b = new Bonus(t);
		const p = Stage.me.getRandomPos(20, 40);
		b.x = p.x;
		b.y = p.y;
		return b;
	}

	static incWeight(type, inc) {
		for (const o of Bonus.data) {
			if( o.id == type ) {
				o.weight += inc;
				return;
			}
		}
	}

	static data = null;
	static DATA = [
		{ id:BonusType.BONUS_DYNAMITE, weight:24 },
		{ id:BonusType.BONUS_SCISSOR, weight:24 },
		{ id:BonusType.BONUS_CHEST, weight:12 },
		{ id:BonusType.BONUS_FLUTE, weight:6 },
		{ id:BonusType.BONUS_GUITAR, weight:4 },
		{ id:BonusType.BONUS_TRUMPET, weight:2 },
		{ id:BonusType.BONUS_RING, weight:6 },
		{ id:BonusType.BONUS_PILLULE, weight:10 },
		{ id:BonusType.BONUS_MOLECULE, weight:8 },
		{ id:BonusType.BONUS_BIG_MOLECULE, weight:1 },
		{ id:BonusType.BONUS_ROD, weight:1 },
		{ id:BonusType.BONUS_MATCHES, weight:6 },
		{ id:BonusType.BONUS_GRAIN, weight:4 },
		{ id:BonusType.BONUS_BELL, weight:1 },
		{ id:BonusType.BONUS_SHIELD, weight:6 },
		{ id:BonusType.BONUS_VIET, weight:1 },
		{ id:BonusType.BONUS_AMULET_RED, weight:2 },
		{ id:BonusType.BONUS_AMULET_GREEN, weight:2 },
		{ id:BonusType.BONUS_AMULET_BLUE, weight:2 },
		{ id:BonusType.BONUS_CARD, weight:3 },
		{ id:BonusType.BONUS_SHIELD_BLUE, weight:0 },
	];
}
