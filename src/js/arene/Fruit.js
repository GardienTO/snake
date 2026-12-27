import { Game } from './Game.js';
import { Cs } from './Cs.js';
import { CardType } from '../common/CardType.js';
import { FTag } from '../common/Protocol.js';
import { bind, fields, int, remove } from '../common/compat.js';
import { Gfx } from './Gfx.js';
import { Stage } from './Stage.js';
import { DragFruit } from './fx/DragFruit.js';
import { Score } from './fx/Score.js';
import { Virus } from './fx/Virus.js';
import { Wotp } from './fx/Wotp.js';
import { Col, Filt, Num } from '../mt/Lib.js';
import { MagicPowder } from './fx/MagicPowder.js';
import { Soap } from './fx/Soap.js';
import { FxFlash } from './fx/Flash.js';
import { Sparkling } from './fx/Sparkling.js';
import { MtFlash } from '../mt/fx/Flash.js';
import { ShockWave } from '../mt/fx/ShockWave.js';
import { Part } from './Part.js';
import { BitmapData, BlendMode } from '../flash/index.js';
import { DFruit } from '../common/DFruit.js';

export class Fruit extends Part
{
	static {
		fields(this, {
			edible: false,
			light: false,
			rotten: false,
			dummy: false,
			etheral: false,
			star: false,
			death: false,
			active: false,
			gid: 0,
			baseScore: 0,
			scale: NaN,
			rx: NaN,
			ry: NaN,
			scoreCoef: NaN,
			calCoef: NaN,
			vitCoef: NaN,
			data: null,
			box: null,
		});
	}
	static POOL = [];

	static boxes = [];

	construct(rank) {
		super.construct();
		this.backPool = Fruit.POOL;
		this.initFruit(rank);
	}
	initFruit(rank) {
		this.edible = true;
		this.light = false;
		this.death = false;
		this.rotten = false;
		this.etheral = false;
		this.dummy = false;
		this.star = false;
		if( rank == null ) rank = Game.me.getRandomFruitRank();
		this.data = Fruit.getData(rank);
		this.gid = Fruit.getId(rank);
		this.baseScore = Fruit.getAverageScore(rank);
		Game.me.fruits.push(this);

		this.rx = 14;
		this.ry = 14;
		this.x = 0;
		this.y = 0;
		this.z = 0;
		this.scale = 1;
		this.ray = 0;
		this.weight = 0.2;
		this.frictBounceZ = 0.75;
		this.frict = 0.95;

		this.scoreCoef = 1;
		this.calCoef = 1;
		this.vitCoef = 1;

		this.active = true;
		this.weightSleep = true;

		let t = Cs.FRUIT_TIMER * this.data.sta * 0.075;
		if ( (this.data.score < 0 || Game.me.have(CardType.OGM) ) && !this.has(FTag.Shit) && Game.me.have(CardType.DESHERBANT,true)) t *= 0.4;
		if( Game.me.have(CardType.HOURGLASS) ) t *= 2;
		if( this.has(FTag.Shit) && Game.me.have(CardType.KLEENEX) ) t *= 0.6;
		if ( this.has(FTag.Shit) && Game.me.have(CardType.BROOM) ) t *= 0.6;
		this.timer = int(t);

		if( this.data.score < 0 ) Game.me.have(CardType.IDOL, true);

		const fr = Gfx.fruits.get(this.gid, "main");
		this.sprite.drawFrame(fr);
		Stage.me.dm.add(this.sprite, Stage.DP_FRUITS);
		this.dropShade(true);
		this.setBox();

		const plunger = Game.me.numCard(CardType.PLUNGER);
		if( plunger > 0 ) new DragFruit(this, plunger);
	}

	static get(rank) {
		if( Fruit.POOL.length == 0 ) return new Fruit(rank);
		const p = Fruit.POOL.pop();
		p.init();
		p.initFruit(rank);
		return p;
	}

	update() {
		if ( this.timer < Cs.TIME_BLINK ) this.blink(2);
		super.update();
	}
	updatePos() {
		super.updatePos();
		this.sprite.pxx();
	}

	timeUp() {
		if ( Game.me.have(CardType.GREEN_HOUSE) ) {
			let next = null;
			if ( this.has(FTag.Green) ) next = FTag.Red;
			if ( this.has(FTag.Red) && Game.me.have(CardType.OGM) ) next = FTag.Blue;
			if ( next != null ){
				const fr = Fruit.get(Fruit.getNearest(this.data.rank, next));
				fr.x = this.x;
				fr.y = this.y;
				fr.launch(0, 0, -2);
				fr.updatePos();
				this.kill();
				return;
			}
		}

		let penalty = true;

		if( this.has(FTag.Shit) ) penalty = false;

		if ( this.has(FTag.Leaf) && Game.me.have(CardType.ZIPPO,true) ) {
			penalty = false;
			this.fxBurn();
		}else if( Game.me.have(CardType.MUSHROOM,true) ) {
			const score = -this.getScore();
			Game.me.incScore( score );
			new Score(this.x, this.y, score);
		}

		if ( Virus.me != null ) Virus.me.onFruitVanish(this);

		if ( (this.data.score < 0 || Game.me.have(CardType.OGM) ) && Game.me.have(CardType.DESHERBANT) ) penalty = false;

		Wotp.GRAVEYARD.push(this.data.rank);

		if( penalty ){
			if( Game.me.protect() ) {
				this.fxProtect();
			} else {
				Game.me.incFrutipower( -6);
				this.fxCrane();
			}
		}

		super.timeUp();
	}

	checkBorderBounce() {
		if ( this.x < this.rx|| this.x > Stage.me.width - this.rx ) {
			this.vx *= -this.frictBounceZ;
			this.x = Num.mm( this.rx, this.x, Stage.me.width - this.rx);
		}
		if ( this.y < this.ry || this.y > Stage.me.height - this.ry ) {
			this.vy *= -this.frictBounceZ;
			this.y = Num.mm( this.ry, this.y, Stage.me.height - this.ry);
		}
	}

	getScore() {
		let sc = this.baseScore * this.data.score * 0.1;
		const h = bind(Game.me, Game.me.have);

		const lim = 50 + (h(CardType.WINDMILL_SMALL)?100:0) + (h(CardType.WINDMILL_BIG)?300:0);
		if( sc < lim && h(CardType.KETCHUP, true) ) sc = lim;

		sc += 100*Game.me.numCard(CardType.SALT);
		sc += 200 * Game.me.numCard(CardType.PEPPER);
		sc += 200 * Game.me.numCard(CardType.MUSTARD) * Game.me.shield;
		sc += MagicPowder.MAX;

		sc *= this.scoreCoef;
		if ( Game.me.snake.rainbow ) sc *= 2;
		if( h(CardType.OGM) ) sc *= 2;
		if( h(CardType.BULL, false) ) sc *= 2;
		if( this.has(FTag.Nut) && h(CardType.SQUIRREL, true) ) sc *= 10;
		if( this.has(FTag.Sugar) && h(CardType.CANDY, true) ) sc *= 1.5;
		if( this.has(FTag.Flower) && h(CardType.HONEYPOT, true) ) sc *= 5;
		if( this.has(FTag.Leaf) && h(CardType.VINE_LEAF, true) ) sc *= 0.5;
		if( this.timer < Cs.TIME_BLINK && h(CardType.CANDLE, true) ) sc *= (2*Game.me.numCard(CardType.CANDLE));
		if( this.data.rank < 50 && h(CardType.LADLE, true) ) sc *= (2*Game.me.numCard(CardType.LADLE));
		if( this.has(FTag.Red) && h(CardType.POTION_RED, true) ) sc *= (2*Game.me.numCard(CardType.POTION_RED));
		if( Game.me.getTime() < 90000 && h(CardType.LOUD_SPEAKER, true) ) sc *= (2*Game.me.numCard(CardType.LOUD_SPEAKER));
		if( Soap.ACTIVE && h(CardType.SOAP, true) ) sc *= 2;

		if ( this.has(FTag.Red) && sc > 0 && h(CardType.BULL,true) ) sc *= -1;

		return int(sc);
	}
	getCal() {
		if( this.light ) return 0.0;

		let cal = this.data.cal * 1.0 * this.calCoef;

		if ( this.has(FTag.Leaf) && Game.me.have(CardType.VINE_LEAF ) ) cal *= 0.0;
		if ( this.data.rank < 50+Game.me.numCard(CardType.BAT)*50 && Game.me.have( CardType.SERINGUE, true ) ) cal *= 0.0;
		if ( Game.me.seed.random(3) == 0 && Game.me.have( CardType.WORM, true ) ) cal *= 0.0;
		if ( this.has(FTag.Blue) && Game.me.have( CardType.DOLPHIN, true ) ) cal *= 0.0;
		if ( this.data.score < 0 && Game.me.have( CardType.HAY_STACK, true ) ) cal *= 0.0;
		if ( Game.me.have(CardType.OGM) && Game.me.have(CardType.HAMBURGER,true) ) cal *= 2.0;
		return cal;
	}
	getVit() {
		if( this.rotten ) return 0.0;
		let vit = this.data.vit * 0.1 * this.vitCoef;
		vit *= 0.4;
		if ( Game.me.have(CardType.STEROID) ) vit *= 2;
		if( Game.me.have(CardType.OGM) ) vit *= 0.5;
		if( Game.me.have( CardType.HAY_STACK) && this.data.score < 0 ) vit += 2;
		return vit;
	}

	unregister() {
		this.active = false;
		remove(Game.me.fruits, this);
	}
	vanish() {
		this.kill();
	}
	kill() {
		this.death = true;
		this.unregister();
		super.kill();
	}

	specialSpawn() {
		this.timer *= 2;
		this.launch(0, 0, -1.5);
		new FxFlash(this.sprite);
		new Sparkling(this.sprite,15);
	}
	setScale(sc) {
		this.scale = sc;
		this.sprite.scaleX = sc;
		this.sprite.scaleY = sc;
		this.shade.scaleX = sc;
		this.shade.scaleY = sc;
		this.setBox();
	}
	evolve(inc = 3) {
		let newRank = this.data.rank + inc;
		const fruitMax = 280;
		while ( newRank < fruitMax && Fruit.getData(newRank).freq > 1 ) newRank++;
		if ( newRank > fruitMax ) newRank = fruitMax;
		const fr = Fruit.get(newRank);
		fr.x = this.x;
		fr.y = this.y;
		fr.updatePos();
		fr.timer = this.timer+50;
		this.kill();

		let e =new Sparkling(fr.sprite, 20,3);
		e.anim = "line_fade";

		e = new MtFlash(fr.sprite,0.05);
		e.curveIn(2);

		const onde = new ShockWave(20, 40,0.1);
		onde.setPos( fr.x, fr.y);
		Stage.me.dm.add(onde.root, Stage.DP_UNDER_FX);
	}

	has(tag) {
		for (const t of this.data.tags) if ( t == tag ) return true;
		return false;
	}
	hitTest(tx,ty,ray) {
		const dx = tx - this.x;
		const dy = ty - this.y;
		return Math.sqrt(dx * dx + dy * dy) < ray + 12 ;
	}
	hitTest2(rect,rz = 0.0) {
		if( Math.abs(rz - this.z) > this.box.height*0.5 ) return false;
		const r = this.box.clone();
		r.offset(this.x, this.y);
		return r.intersects(rect);
	}

	fxBurn() {
		const p = Stage.me.getPart("burn");
		p.setPos(this.x, this.y);
	}
	fxProtect() {
		const p = Part.get();
		p.sprite.drawFrame( Gfx.fx.get("big_shield"));
		p.x = this.x;
		p.y = this.y;

		p.fadeType = 1;
		p.timer = 15;
		p.fadeLimit = p.timer;
		p.updatePos();
		Stage.me.dm.add(p.sprite, Stage.DP_FX);

		p.sprite.blendMode = BlendMode.ADD;
		Filt.glow(p.sprite, 8, 0.5, 0xFFFFFF);
	}
	fxCrane() {
		const p = Stage.me.getPart("crane");
		p.x = this.x;
		p.y = this.y;
		p.fadeType = 1;
		p.timer = 16;
		p.vy = - 0.5;
		p.updatePos();

		p.sprite.blendMode = BlendMode.ADD;
		Filt.glow(p.sprite, 8, 0.4, 0xFFFFFF);
	}
	fxShade(color, blendMode) {
		if( blendMode == null ) blendMode = BlendMode.NORMAL;
		const shade = Part.get();
		shade.sprite.drawFrame( Gfx.fruits.get(this.gid) );
		Stage.me.dm.add(shade.sprite, Stage.DP_SHADE);
		shade.x = this.sprite.x;
		shade.y = this.sprite.y;
		shade.timer = 10;
		shade.fadeType = 1;
		Col.setPercentColor(shade.sprite, 1, color );
		shade.sprite.blendMode = blendMode;
		shade.updatePos();
		return shade;
	}

	setBox() {
		if( Fruit.boxes[this.gid] != null ) {
			this.box = Fruit.boxes[this.gid];
		}else {
			const bmp = new BitmapData(32,32, true, 0);
			const fr = Gfx.fruits.get(this.gid);
			fr.drawAt(bmp, 0, 0);
			this.box = bmp.getColorBoundsRect(0xFFFFFFFF, 0, false);
			this.box.offset( -16, -16);
			Fruit.boxes[this.gid] = this.box;
		}
		this.box = this.box.clone();

		this.box.x *= this.scale;
		this.box.y *= this.scale;
		this.box.width *= this.scale;
		this.box.height *= this.scale;
	}
	getRay() {
		let n = Math.max( -this.box.x, -this.box.y );
		n = Math.max( n, this.box.width - this.box.x );
		n = Math.max( n, this.box.height - this.box.y );
		return n;
	}

	static tagStats = null;
	static negatives = null;
	static init() {
		const en = Object.values(FTag);
		Fruit.tagStats = en.map(() => []);
		Fruit.negatives = [];
		for (const data of DFruit.LIST) {
			for (let id = 0, idMax = en.length; id < idMax; id++) {
				if( data.score < 0 ) Fruit.negatives.push(data.rank);
				if( data.tags.includes(en[id]) ) Fruit.tagStats[id].push(data.rank);
			}
		}
	}
	static getNearest(rank, tag) {
		if( tag == null ) return Fruit.getNearInList(rank, Fruit.negatives );
		return Fruit.getNearInList(rank, Fruit.tagStats[tag] );
	}

	static getNearInList(rank, a) {
		Fruit.rankLimit = rank;
		a.sort( Fruit.rankLimitSort );
		while( Game.me.seed.random( Fruit.getData(a[0]).freq ) > 0 ) a.shift();
		return a[0];
	}
	static rankLimit = 0;
	// 0 à égalité : sans quoi chaque navigateur choisit son ordre, et l'arbitre tire un autre fruit
	static rankLimitSort(a,b) {
		return Math.abs(Fruit.rankLimit - a) - Math.abs(Fruit.rankLimit - b);
	}

	static getClassic(rank) {
		while( rank < DFruit.LIST.length && Game.me.seed.random(Fruit.getData(rank).freq) > 0 ) rank++;
		return rank;
	}

	static getAverageScore(rank ) {
		return DFruit.getFruitAverageScore(rank);
	}
	static getData(rank) {
		for (const data of DFruit.LIST) if ( data.rank == rank ) return data;
		return null;
	}
	static getId(rank) {
		for (let id = 0, idMax = DFruit.LIST.length; id < idMax; id++) if ( DFruit.LIST[id].rank == rank ) return id;
		return -1;
	}
}
