import { Maths } from '../common/maths.js';
import { CardType } from '../common/CardType.js';
import { BlendMode, Event, GlowFilter, Lib, Mouse, MouseEvent, SharedObject, Sprite, host } from '../flash/index.js';
import { DepthManager } from '../mt/DepthManager.js';
import { Manager } from '../mt/fx/Manager.js';
import { MtFx } from '../mt/fx/Fx.js';
import { Rand } from '../mt/Rand.js';
import { Cs } from './Cs.js';
import { Stage } from './Stage.js';
import { Bonus } from './Bonus.js';
import { Keyb } from '../common/Keyb.js';
import { Obj, Timer, bind, fields, int, remove } from '../common/compat.js';
import { Lang } from '../common/Lang.js';
import { Info } from './panel/Info.js';
import { Control } from './panel/Control.js';
import { PixSprite, Screen } from '../pix/index.js';
import { Main } from './Main.js';
import { Live } from './Live.js';
import { Recording } from '../common/recording.js';
import { Gfx } from './Gfx.js';
import { Snk } from '../common/Snk.js';
import { ControlType, FTag } from '../common/Protocol.js';
import { Training } from './fx/Training.js';
import { Card } from './Card.js';
import { Inter } from './Inter.js';
import { Score } from './fx/Score.js';
import { Col, Filt, Num } from '../mt/Lib.js';
import { Snake } from './Snake.js';
import { Promo } from './Promo.js';
import { FxFlash } from './fx/Flash.js';
import { DFruit } from '../common/DFruit.js';
import { Fruit } from './Fruit.js';
import { Virus } from './fx/Virus.js';
import { Brandy } from './fx/Brandy.js';
import { Ankh } from './fx/Ankh.js';
import { TrainingDeath } from './fx/TrainingDeath.js';
import { Data } from '../common/Data.js';
import { Codec } from '../common/Codec.js';
import { Unsent } from '../common/Unsent.js';
import { FruitFaller } from './FruitFaller.js';
import { Debriefing } from './Debriefing.js';
import { Pause } from './panel/Pause.js';
import { Debug } from './panel/Debug.js';
import { Avatar } from '../common/Avatar.js';

export const GameMode = {
	GM_CONTROL: 0,
	GM_REPLAY: 1,
};

export class Game extends Obj {
	static {
		fields(this, {
			id: 0,
			score: 0,
			frutipower: NaN,
			frutipowerMax: 0,
			frutiRangePenalty: 0,
			freqFruit: 0,
			shield: 0,
			shieldMax: 0,
			shieldCoef: NaN,
			speed: NaN,
			bloodColor: 0,
			goreSpots: false,
			frutiLock: false,
			demo: false,
			training: false,
			mode: null,
			mtimer: 0,
			gtimer: 0,
			rgtimer: 0,
			recordIndex: 0,
			recordPos: 0,
			live: null,
			accTimer: 0,
			timer: 0,
			dynamiteCount: 0,
			replaySpeed: null,
			results: false,
			stage: null,
			freeKeys: null,
			hand: null,
			action: null,
			cards: null,
			fruits: null,
			bonus: null,
			obstacles: null,
			parts: null,
			effects: null,
			nextPos: null,
			gameLog: null,
			inter: null,
			controlType: null,
			seed: null,
			seedNum: 0,
			snake: null,
			shaker: null,
			fxm: null,
			dm: null,
			root: null,
			screen: null,
			bg: null,
			willDraw: false,
			stepIntro: 0,
			promo: null,
			playTime: NaN,
			record: null,
			cardEvent: null,
			click: false,
			step: 0,
			box: null,
			checkTimer: null,
			pause: null,
			deb: null,
			debrief: null,
		});
	}

	static DP_BG = 0;
	static DP_CARDS = 1;
	static DP_INTER = 2;
	static DP_STAGE = 3;
	static DP_FX = 4;

	static FRUTIPOWER_PREVIEW = false;

	static MARGIN = 56;
	static TOP = 12;
	static BOTTOM = 4;
	static me = null;

	construct( id, a , s, rec, demo = false, version = 1 ) {
		this.mixed = version >= 2;
		this.demo = demo;
		this.training = a.includes(CardType.TRAINING);
		Game.me = this;
		this.root = new Sprite();
		this.dm = new DepthManager(this.root);
		this.fxm = new Manager();
		MtFx.DEFAULT_MANAGER = this.fxm;
		this.id = id ;
		this.hand = a;

		this.seedNum = s;
		this.seed = new Rand(s);
		this.mode = GameMode.GM_CONTROL;
		this.recordIndex = 0;
		this.record = [];
		this.recordPos = 0;
		if( id && rec == null && !demo && !this.training ) this.live = new Live(this);

		this.nextPos = [];
		if ( Game.FRUTIPOWER_PREVIEW ) Game.BOTTOM += 10;
		this.initBg();

		let width = Cs.mcw - Game.MARGIN * 2;
		if( demo ) width = 198;
		this.stage = new Stage( width, Cs.mch - (Game.TOP + Game.BOTTOM) );
		this.stage.setPos(Game.MARGIN, Game.TOP);
		this.stage.root.y = 1000;
		if ( rec != null ) this.initReplay(rec);
		this.gtimer = 0;
		this.rgtimer = 0;
		this.mtimer = 0;
		this.dynamiteCount = 0;

		this.gameLog = {
			fruits:[],
			bonus:[],
			rec:null,
			score:0,
			frutipowerMax:0.0,
			lengthMax:0.0,
			chrono:0.0,
		};

		this.parts = [];
		this.fruits = [];
		this.bonus = [];
		this.obstacles = [];
		this.effects = [];
		this.freeKeys = Cs.option("keys", Cs.DEFAULT_KEYS).slice();
		this.score = 0;
		this.frutipower = 0;
		this.frutipowerMax = Cs.FRUTIPOWER_MAX;
		this.frutiRangePenalty = Cs.FRUTIPOWER_PENALTY;
		this.freqFruit = Cs.FREQ_FRUIT;

		this.speed = 0;
		this.accTimer = 0;
		this.shield = 0;
		this.shieldCoef = 0;
		this.shieldMax = 3;
		this.frutiLock = false;

		Bonus.cloneData();

		this.initCards(a);
		this.initInter();
		Keyb.init();
		Keyb.actions[80] = bind(this, this.togglePause);
		Keyb.pressCancel = bind(this, this.togglePause);
		Keyb.actions[13] = bind(this, this.togglePause);
		Keyb.actions[68] = bind(this, this.toggleDebug);
		if( this.replaySpeed != null ) {
			Keyb.actions[109] = this.incReplaySpeed.bind(this, -1);
			Keyb.actions[107] = this.incReplaySpeed.bind(this, 1);
		}

		const so = SharedObject.getLocal("snake");

		if( this.training ) {
			new Info( Lang.TRAINING_GAME, Lang.TRAINING_INSTRUCTION, 8);
		}else if( (so.data.controlRepeat == null || so.data.controlRepeat < 8 ) && !demo && this.mode == GameMode.GM_CONTROL ) {
			new Control(bind(this, this.initIntro));
		}else {
			this.initIntro();
		}

		Lib.current.stage.addEventListener(Event.DEACTIVATE, bind(this, this.onDeactivate));

		const sc = 2;
		this.screen = new Screen(this.root, Cs.mcw*sc, Cs.mch*sc, sc);
		Main.dm.add(this.screen, 1);
		this.screen.update();
		this.showPad(true, Cs.control());
	}

	initReplay(rec) {
		this.record = Recording.read(rec);
		this.mode = GameMode.GM_REPLAY;

		if( !this.demo ){
			const p = new PixSprite();
			p.setAlign(0, 0);
			this.stage.dm.add(p, Stage.DP_FX);
			p.setAnim(Gfx.fx.getAnim("record"));
			this.replaySpeed = 0;
		}
	}
	incReplaySpeed(inc) {
		this.replaySpeed += inc;
		if( this.replaySpeed < 0 ) this.replaySpeed = 0;
		if( this.replaySpeed > 5 ) this.replaySpeed = 5;
	}
	initBg() {
		this.bg = new Sprite();
		this.dm.add(this.bg,Game.DP_BG);

		this.setBgColor(Gfx.col("green_1"));
	}
	setBgColor(col) {
		this.bg.graphics.clear();
		this.bg.graphics.beginFill(col);
		this.bg.graphics.drawRect(0, 0, Cs.mcw, Cs.mch);
		this.bg.graphics.endFill();
	}

	initParams() {
		this.setControl( Snk.getEnum( ControlType, Cs.control()) );
		this.setBlood(Cs.blood());
	}
	setControl(ct) {
		if( this.controlType != null ){
			switch(this.controlType) {
				case ControlType.CT_MOUSE:
					Lib.current.stage.removeEventListener(MouseEvent.MOUSE_DOWN, bind(this, this.onMouseDown));
					Lib.current.stage.removeEventListener(MouseEvent.MOUSE_UP, bind(this, this.onMouseUp));
					break;
				default: break;
			}
		}

		this.controlType = ct;
		if( this.controlType == null) this.controlType = ControlType.CT_STANDARD;
		switch(this.controlType) {
			case ControlType.CT_MOUSE:
				Lib.current.stage.addEventListener(MouseEvent.MOUSE_DOWN, bind(this, this.onMouseDown));
				Lib.current.stage.addEventListener(MouseEvent.MOUSE_UP, bind(this, this.onMouseUp));
				break;
			default: break;
		}

		this.showPad(true, this.controlType);
		if( Training.me != null ) Training.me.update();
	}
	showPad(shown, control) {
		if( this.demo || this.mode != GameMode.GM_CONTROL ) return;
		// La marge de droite sert à la 4e carte et aux suivantes, aux fruits à trouver, ou à une arène qui s'élargit
		const has = t => this.cards.some( c => c.type == t );
		const free = this.cards.length <= 3 && !this.training && !has(CardType.TRAINING) && !has(CardType.BOUNTY) && !has(CardType.PICK_AXE) && !(has(CardType.SAW) && has(CardType.BRAKE));
		host.call('_play', [{ shown, control, free, canPause: Main.bdata?._draft == null }]);
	}
	// 0 : rouge, 1 : taches claires, 2 : aucun (les éclats prennent le vert du serpent)
	setBlood(n) {
		Gfx.paintBlood([0xFFC50202, 0xFFCCFF88, 0xFF01600D][n]);
		this.bloodColor = n == 0 ? 0xFF0000 : 0xCCFF88;
		this.goreSpots = n != 2;
		if( this.goreSpots ) return;
		const bmp = this.stage.gore.bitmapData;
		bmp.fillRect(bmp.rect, 0);
		this.stage.renderBg();
	}

	initCards(a) {
		this.cards = [];
		for (const type of a) {
			const card = new Card(type);
			card.id = this.cards.length;
			const sp = card.sprite;
			const pos = Game.getCardPos(card.id);
			sp.x = pos.x;
			sp.y = pos.y;
			this.dm.add(sp,Game.DP_CARDS);
			this.cards.push(card);
		}
	}
	static getCardPos(id) {
		const ecy = 6;
		const my = int((Cs.mch - (3 * Card.HEIGHT + 2 * ecy)) * 0.5);

		const sens = int(id / 3) * 2 - 1;
		const ww = Cs.mcw * 0.5;

		const x = ww + (ww - (6 + Card.WIDTH * 0.5) ) * sens;
		const y = my + Card.HEIGHT * 0.5 + (id % 3) * (Card.HEIGHT + ecy);

		return {x:int(x), y:int(y) };
	}

	initInter() {
		this.inter = new Inter();
	}
	incScore(inc,x,y) {
		this.score += inc;
		if (this.score < 0) this.score = 0;

		this.inter.majScore();

		if( x != null && !Game.me.have(CardType.EGG_SHELL) ) new Score(x, y, inc );
	}
	incFrutipower(inc) {
		if ( this.frutiLock ) return;
		const min = this.getFrutipowerMinimum();
		this.frutipower = Num.mm(min, this.frutipower + inc, this.frutipowerMax);
		this.inter.majFrutipower( this.frutipower / this.frutipowerMax );
		this.gameLog.frutipowerMax = Math.max(this.frutipower, this.gameLog.frutipowerMax);
	}
	incSpeed(inc) {
		this.speed = Num.mm(0, this.speed + inc, 10000);
	}
	incShield(inc) {
		if( this.shield == this.shieldMax ) return;
		this.shieldCoef += inc;
		if( this.shieldCoef >= 1 ) {
			this.shieldCoef = 0;
			this.shield++;
		}
		this.inter.majShields();
	}
	protect() {
		if( this.shield <= 0 ) return false;
		this.shield--;
		this.inter.majShields();
		if ( this.have(CardType.WRENCH, true) ) this.incFrutipower(1 * this.numCard(CardType.WRENCH));
		if ( Game.me.have(CardType.MUSTARD) && this.have(CardType.EGG_SHELL,true)) Game.me.specialSpawn(FTag.Nut);

		return true;
	}
	getFrutipowerMinimum() {
		let min = 0;
		if ( Game.me.have(CardType.CROISSANT) ) min = 30+10*this.numCard(CardType.SHOOTING_STAR);
		return min;
	}
	updateAll(e) {
		if( Main.replay != null ) return Main.replay.image();
		let loop = 1;
		if( this.replaySpeed != null ) loop = int( Maths.pow(2,this.replaySpeed));
		for (let i = 0, iMax = loop; i < iMax; i++) {
			this.willDraw = i == (loop - 1);
			this.update();
		}
	}

	update() {
		this.mtimer++;

		if( this.pause != null ) {
			this.pause.update();
			if ( this.screen != null ) this.screen.update();
			return;
		}

		if ( this.action != null ) this.action();

		Lib.current.stage.focus = Lib.current.stage;

		let a = this.effects.slice();
		for (const e of a) e.update();

		this.fxm.update();

		for (const card of this.cards) card.update();

		a = PixSprite.all.slice();
		for (const sp of a) sp.update();

		a = this.parts.slice();
		for (const p of a) p.update();

		if ( this.screen != null && this.willDraw ) this.screen.update();

		if ( this.shaker != null ) this.updateShake();

		if( this.demo ) this.updateDemo();
	}
	initIntro() {
		this.action = bind(this, this.updateIntro);
		this.timer = 0;
		this.stepIntro = 0;

		this.inter.root.y -= 15;
		this.snake = new Snake( );

		this.initParams();
		if( this.demo ) this.initDemo();
	}
	updateIntro() {
		switch(this.stepIntro) {
			case 0: {
				this.timer++;
				const lim = 20;
				const cc = this.timer / lim;
				const c = 0.5-Snk.cos(cc * 3.14)*0.5;
				this.stage.root.y = Game.TOP + 400 * (1 - cc);
				this.inter.root.y = -int( 14 * (1-c) );

				if( this.timer == lim ) {
					this.timer = 0;
					this.stepIntro++;
				}
				break;
			}

			case 1:
				this.timer++;
				if ( this.timer > 5 ) {
					let next = true;
					for (const c of this.cards){
						if ( !c.active ) {
							next = false;
							c.flipIn();
							break;
						}
					}
					this.timer = 0;
					if ( next ) this.initPlay();
				}
				break;
		}
	}
	initDemo() {
		this.stepIntro = 1;
		this.stage.root.y = Game.TOP;
		this.inter.root.y = 0;

		this.promo = new Promo();
		this.promo.x = Game.MARGIN + 203;
		this.promo.y = 5;
		this.dm.add(this.promo, Game.DP_BG);

		const fx = new FxFlash( this.stage.root, 0.1);
		fx.update();
	}
	updateDemo() {
		this.promo.update();
	}
	initPlay() {
		this.playTime = Date.now();
		this.action = bind(this, this.updatePlay);
		this.cardEvent = [];
		this.snake.dead = false;
	}
	updatePlay() {
		this.gtimer++;
		this.rgtimer++;
		const from = this.mode == GameMode.GM_REPLAY ? this.recordPos : this.recordIndex;
		if( this.mode == GameMode.GM_CONTROL ) this.control();
		this.live?.update();
		if( this.mode == GameMode.GM_REPLAY ) this.replay();
		if( this.mixed ) this.mixSeed(from);
		this.snake.update();

		this.inter.updateChrono( Game.me.getTime() );
		this.inter.frutibar.update();
		this.inter.updateMouseIcon();

		if( this.accTimer++ == 100 ) {
			this.accTimer = 0;
			this.incSpeed(Cs.SNAKE_AUTO_ACC);
		}

		while( this.nextPos.length < 5 ) {
			const p = this.stage.getRandomPos(20, 40);
			this.nextPos.push(p);
		}

		let max = 0;
		for (const fr of this.fruits) if( !fr.has(FTag.Shit) ) max++;

		if ( this.have(CardType.ACE_SPADES) ) max -= this.numBackCards();
		if ( this.have(CardType.SMALL_BELLS) && max <= 1 + this.numCard(CardType.SQUIRREL) ) max=0;
		if ( max < 0 ) max = 0;
		const rnd = max * this.freqFruit;

		if ( this.seed.random(rnd) == 0 ) this.spawnFruit();
		Bonus.trySpawn();

		if( this.gtimer % 10 == 0 ) {
			this.incShield(0.015);
		}
	}

	getTime() {
		return this.gtimer * 25;
	}

	getRandomFruitRank(c,k = 0) {
		if ( c == null ) c = this.seed.rand();
		if ( this.have(CardType.TRAINING) ) return 5;

		let frutiRangeMin = 0;
		if( this.have(CardType.PAILLASON) ) frutiRangeMin = int( (this.frutipower/this.frutipowerMax) * 60);

		const exp = 300 / (100 + this.frutipower*2);
		c = Maths.pow( c, exp );
		const max = (DFruit.LIST.length-1) - (1 - this.frutipower / this.frutipowerMax) * this.frutiRangePenalty;
		const range = max - frutiRangeMin;

		let rank = frutiRangeMin + Math.round(c * range);

		const data = Fruit.getData(rank);
		if ( Game.me.seed.random(data.freq) > 0 && k < 20 ) return this.getRandomFruitRank(c, k + 1);

		if ( Virus.me != null && !Virus.me.isOk(data) ) return this.getRandomFruitRank(null, k + 1);

		if( Game.me.have(CardType.IDOL) && this.seed.random(8) == 0 ) rank = Fruit.getNearest(rank,null);

		if( Game.me.have(CardType.BOYCOTT) && rank == 0 && k<20 ) return this.getRandomFruitRank(null, k + 1);

		if( Game.me.have(CardType.GREEN_HOUSE) && Game.me.have(CardType.VINE_LEAF) ) rank = Fruit.getNearest(rank,FTag.Green);

		return rank;
	}
	spawnFruit() {
		let rank = this.getRandomFruitRank();
		let special = false;

		if( Game.me.have( CardType.SURPRISE ) && this.seed.random(5) == 0 && this.gtimer > 100 ) {
			const n = int(DFruit.LIST.length * 0.4);
			rank = DFruit.LIST.length - (12 + Game.me.seed.random(n));
			if ( Game.me.have(CardType.DOLPHIN) ) rank = 50 + Game.me.seed.random(100);

			Game.me.getCard( CardType.SURPRISE ).flip();
			special = true;
		}

		const fr = Fruit.get(rank);
		const p = this.nextPos.shift();
		fr.x = p.x;
		fr.y = p.y;
		fr.updatePos();
		if( special ) fr.specialSpawn();
	}
	specialSpawn(type) {
		let rank = this.getRandomFruitRank();
		if( type != null ) rank = Fruit.getNearest(rank,type);
		const fr = Fruit.get(rank);
		const p = this.stage.getRandomPos(20, 40);
		fr.x = p.x;
		fr.y = p.y;
		fr.updatePos();
		fr.specialSpawn();
	}
	control() {
		let left = false;
		let right = false;
		let thrust = false;

		switch(this.controlType) {
			case ControlType.CT_STANDARD:
				left = Keyb.isLeft() || host.touch.turn == -1;
				right = Keyb.isRight() || host.touch.turn == 1;
				thrust = Keyb.isUp() || host.touch.thrust;
				break;
			case ControlType.CT_ORTHO: {
				let ta = host.touch.angle;
				if( Keyb.isLeft() ) ta = -3.14;
				if( Keyb.isRight() ) ta = 0;
				if( Keyb.isUp() ) ta = -1.57;
				if( Keyb.isDown() ) ta = 1.57;
				if( ta != null ) {
					const da = Num.hMod(ta - this.snake.angle, 3.14);
					const lim = 0.05;
					if( da < -lim ) left = true;
					if( da > lim ) right = true;
				}
				if( Keyb.isAction() || host.touch.thrust ) thrust = true;
				break;
			}

			case ControlType.CT_MOUSE: {
				// Doigt levé : tout droit
				const { on, guide } = host.touch;
				const turn = on && !guide ? 0 : this.getMouseTurn(this.snake.x,this.snake.y,this.snake.angle);
				left = turn == -1;
				right = turn == 1;
				if( on ? host.touch.thrust : this.click ) thrust = true;
				break;
				}

			case ControlType.CT_BRAIN: break;
		}

		if ( left ) {
			this.snake.turn( -1);
			this.recInput(1);
		}else if ( right ) {
			this.snake.turn( 1);
			this.recInput(2);
		}else {
			this.recInput(0);
		}

		if ( thrust ) {
			this.snake.thrusting = true;
			this.recInput(3);
		}
		Inter.me.setThrust(thrust);

		for (const card of this.cardEvent) {
			card.action();
			this.recInput(4 + card.id);
		}
		this.cardEvent = [];
	}
	// Les commandes de l'image changent la suite du hasard : la graine seule ne dit plus quels fruits vont venir
	mixSeed(from) {
		const to = this.mode == GameMode.GM_REPLAY ? Math.min(this.recordPos, this.record.length) : this.recordIndex;
		for (let i = from; i < to; i++) this.seed.mix(this.record[i]);
	}
	recInput(n) {
		this.record[this.recordIndex] = n;
		this.recordIndex++;
	}

	getMouseTurn(x,y,an) {
		const m = Cs.getMousePos(Stage.me.root);
		m.x += Brandy.DECAL.x;
		m.y += Brandy.DECAL.y;

		const dx = m.x - x;
		const dy = m.y - y;
		const ta = Maths.atan2(dy, dx);
		const da = Num.hMod(ta - an, 3.14);
		const lim = 0.05;
		let turn = 0;
		if( da < -lim ) turn = -1;
		if( da > lim ) turn = 1;
		return turn;
	}
	replay() {
		const turn = this.record[this.recordPos++];
		switch(turn) {
			case 0: break;
			case 1: this.snake.turn( -1); break;
			case 2: this.snake.turn( 1); break;
			default: break;
		}

		while( this.recordPos < this.record.length ){
			const next = this.record[this.recordPos];
			if ( next <= 2 ) break;
			this.recordPos++;
			switch(next) {
				case 3: this.snake.thrusting = true; break;
				case 4: case 5: case 6: case 7: case 8: case 9: this.cards[next - 4].action(); break;
				default: break;
			}
		}
	}
	// Un doigt posé sur une carte à touche la joue
	tap(x, y) {
		if( this.action != bind(this, this.updatePlay) || this.pause != null ) return false;
		const card = this.cards.find( ({ mcKey, active, sprite }) => mcKey != null && active && Math.abs(sprite.x - x * 0.5) < Card.WIDTH * 0.5 && Math.abs(sprite.y - y * 0.5) < Card.HEIGHT * 0.5 );
		card?.registerAction();
		return card != null;
	}
	onMouseDown(e) {
		this.click = true;
	}
	onMouseUp(e) {
		this.click = false;
	}

	stopPlay() {
		this.playTime = Date.now() - this.playTime;
		for (const c of this.cards) c.onDeath();
		this.action = null;
	}
	gameover() {
		Inter.me.setThrust(false);
		this.stopPlay();
		this.timer = 0;
		this.action = bind(this, this.updateGameover);

		this.snake.fxBloodSpot(0);

		// Deux morts dans la même image (bombe) : un seul retour à la vie, sinon la partie ne finit jamais
		if( Game.me.have(CardType.ANKH, true) && !this.effects.some(e => e instanceof Ankh) ) new Ankh();
		if( Game.me.have(CardType.TRAINING) ) new TrainingDeath();
	}
	updateGameover() {
		this.timer++;
		this.snake.death();
		if ( this.timer >= 100 && this.snake.queue.length == 0) this.endGame();
	}
	kill() {
		const st = Lib.current.stage;
		st.removeEventListener(Event.DEACTIVATE, bind(this, this.onDeactivate));
		st.removeEventListener(MouseEvent.MOUSE_DOWN, bind(this, this.onMouseDown));
		st.removeEventListener(MouseEvent.MOUSE_UP, bind(this, this.onMouseUp));
		PixSprite.all = [];
		this.screen.kill();
		this.screen = null;
		Main.game = null;
	}
	exit() {
		for (const c of this.cards) c.onDeath();
		this.timer = 0;
		this.step = 0;
		this.action = bind(this, this.updateExit);
	}
	updateExit() {
		this.timer++;
		switch(this.step) {
			case 0: {
				const coef = this.timer / 20;
				this.snake.fxGlow(coef);
				if( this.timer == 20 ) {
					const dif = int(this.score * 0.2);
					this.incScore(dif, this.snake.x, this.snake.y);
					this.snake.fxAllSparkDust();
					this.snake.kill();
					this.timer = 0;
					this.step++;
				}
				break;
			}
			case 1:
				if( this.timer > 20 ) this.endGame();
				break;
		}
	}
	endGame() {
		this.showPad(false);
		while( this.effects.length > 0 ) this.effects.pop().kill();
		this.cleanStage();

		this.gameLog.score = this.score;

		this.record = this.record.slice(0, this.recordIndex);
		this.gameLog.rec = Recording.write(this.record);

		this.action = bind(this, this.updateEndGame);
		this.step = 0;
		this.timer = 0;

		Mouse.show();

		if( this.demo ) {
			this.step = 10;
		}
	}
	updateEndGame() {
		this.timer++;
		switch(this.step) {
			case 0: {
				const lim = 50;
				const c = this.timer / lim;

				Col.setPercentColor(Stage.me.root, c, Gfx.col("green_1"));
				this.inter.root.y -= int(c * 16);

				for (const card of this.cards) {
					const mal = card.id * 0.1;
					const cc = Num.mm(0, (c-mal)/(1-mal) , 1);

					const sens = int(card.id / 3) * 2 - 1;
					const sp = card.sprite;
					sp.x += int(cc * 16)*sens;
				}

				if( this.timer == lim ) {
					this.step++;
					this.timer = 0;
					this.box = Cs.getLoadingBox();
					this.dm.add(this.box.base, 3);
					this.sendInfos(this.box.n);
					this.stage.kill();

					this.checkTimer = new Timer(Data.CNX_RETRY_TIME);
					this.checkTimer.run = bind(this, this.checkSend);
				}
				break;
			}
			case 1: break;

			case 10: {
				const lim = 30;
				const cid = int(this.timer / 5);
				if( cid < this.cards.length ) {
					const card = this.cards[cid];
					if( card.active ) card.flipOut();
				}
				if( this.timer == lim ) {
					this.timer = 0;
					this.step++;
				}
			break;
			}
			case 11:
				Col.setColor( this.stage.root, 0, this.timer * 30 );
				if( this.timer > 10 ) {
					Main.emptyPools();
					Main.launchDemo();
				}
				break;
		}
	}
	sendInfos(tr) {
		const data = {
			_id: this.id,
			_score:this.score,
			_fruits:this.gameLog.fruits,
			_record:this.gameLog.rec,
			_tr:tr,
			_pt:this.playTime,
			_control:Object.values(ControlType).indexOf(this.controlType),
			_tra:(this.rgtimer*Data.MS_PER_FRAME )/this.playTime,
		};

		switch(this.mode) {
			case GameMode.GM_CONTROL:

					// Gardée jusqu'à la réponse : une page fermée ou une coupure ne perd plus la partie
					if( !tr && !this.training ) this.kept = Unsent.keep(Main.bdata._me._id, data);
					Codec.post(Main.domain + "/end", data).then(rep => {
						Unsent.drop(Main.bdata._me._id, data._id);
						if( !this.results ) this.debriefing(rep);
					}, () => {}) ;
				break;

			case GameMode.GM_REPLAY:
				this.debriefing( { _progression:[], _err :0 } );
				break;
		}
	}

	checkSend() {
		if( this.box == null ) return;

		this.box.n++;
		let text = Lang.CNX_TRY+" " + this.box.n + " / " + Data.CNX_RETRY_MAX;
		if( this.box.n > Data.CNX_RETRY_MAX ) {
			text = this.kept ? Lang.CNX_KEPT : Lang.CNX_IMPOSSIBLE;
		}else {
			this.sendInfos(this.box.n);
		}
		const f = this.box.field;
		f.text = text;
		f.width = f.textWidth + 3;
		f.x = -int(f.width * 0.5);
	}

	toggleFrutiLock() {
		this.frutiLock = !this.frutiLock;
		this.inter.frutibar.filters = [];
		Filt.grey(this.inter.frutibar,this.frutiLock?1:0);
		this.inter.frutibar.blendMode = this.frutiLock?BlendMode.OVERLAY:BlendMode.NORMAL;
	}

	debriefing(data) {
		this.results = true;
		if(this.box != null ) {
			this.box.base.parent.removeChild(this.box.base);
			this.box = null;
		}
		if( this.checkTimer != null ) this.checkTimer.stop();

		const a = [];
		const max = 3;

		let color = Gfx.col("green_1");

		const seed = new Rand(0);
		seed.initSeed(this.getHandId());
		let menu = null;
		if( seed.random(128) == 0 ) {
			menu = [];
			const max = 1 + seed.random(6);
			for (let i = 0, iMax = max; i < iMax; i++) menu.push( seed.random(DFruit.MAX) );
		}
		if( seed.random(128) == 0 ) {
			color = Col.getRainbow2(seed.rand());
			color = Col.brighten(color, 160-seed.random(320));
		}

		this.setBgColor(color);
		for (let i = 0, iMax = max; i < iMax; i++){
			const ff = new FruitFaller(Cs.mcw, Cs.mch);
			ff.menu = menu;
			this.dm.add(ff, 1);
			a.push(ff);
			const c = i / (max);
			Col.setPercentColor( ff, (1 - c) * 0.75, color );
		}

		let str = null;
		if( this.demo ) {
			const dataReplay = { _rec:this.gameLog.rec, _id:this.id, _sid:this.seedNum, _hand:this.hand, _player:{_name:"bumdum",_avatar:"hale.gif",_id:0,_rank:11},_score:this.score, _dateString:"23/03/78" };
			str = dataReplay;
		}
		this.debrief = new Debriefing(data, this.gameLog, str);

		this.action = () => {
			this.debrief.update();
			for (const ff of a) ff.update();
		};
	}

	cleanStage() {
		let a = this.fruits.slice();
		for (const f of a) f.vanish();
		a = this.bonus.slice();
		for (const b of a)b.vanish();
	}

	have(cardType, show = false, readyOnly = false ) {
		let ok = false;
		for (const c of this.cards) if ( c.type == cardType ) {
			if( c.active ){
				if( !readyOnly || c.cooldown == 0 ) {
					ok = true;
					if( show ) c.fxUse();
				}
			}
		}
		return ok;
	}
	haveMany(a) {
		for (const ct of a) if( !this.have(ct) ) return false;
		return true;
	}
	numCard(cardType) {
		let n = 0;
		for (const c of this.cards) if ( c.type == cardType && c.active ) n++;
		return n;
	}
	getCard(cardType, checkCooldown = false ) {
		for (const c of this.cards) if ( c.type == cardType && c.active && (c.cooldown == 0 || !checkCooldown ) ) return c;
		return null;
	}
	getHandId() {
		let n = 0;
		for (const c of this.cards) n += c.type;
		return n;
	}
	numBackCards() {
		let n = 0;
		for (const c of this.cards) if ( !c.active ) n++;
		return n;
	}

	getFreeKey() {
		return this.freeKeys.shift();
	}

	addObstacle(x,y,ray,f) {
		const obs = { x:x, y:y, ray:ray, collide:f };
		this.obstacles.push(obs);
		return obs;
	}
	removeObstacle(obs) {
		remove(this.obstacles, obs);
	}
	togglePause() {
		if( Main.replay != null ) return Main.replay.toggle();
		if( Main.bdata == null || Main.bdata._draft != null ) return;

		if( (this.action != bind(this, this.updatePlay) || this.demo ) && this.pause == null ) return;
		if( this.pause == null ) {
			this.pause = new Pause();
			return;
		}
		this.pause.fadeOut();
	}
	onDeactivate(e) {
		if(this.pause==null && !this.demo && this.replaySpeed == null)this.togglePause();
	}

	shake(dx, dy, fr = 0.5) {
		if( !Cs.option("shakes", true) ) return;
		this.shaker = { dx:dx,dy:dy, fr:fr };
	}
	updateShake() {
		if ( this.mtimer % 2 == 0 ) return;
		this.screen.x = this.shaker.dx;
		this.screen.y = this.shaker.dy;
		this.shaker.dx *= -this.shaker.fr;
		this.shaker.dy *= -this.shaker.fr;
		if ( Math.abs(this.shaker.dx) + Math.abs(this.shaker.dy) < 1 ) {
			this.shaker = null;
			this.screen.x = this.screen.y = 0;
		}
	}
	toggleDebug() {
		if( !Keyb.isShift() ) return;
		if( this.deb == null ) {
			this.deb = new Debug();
			return;
		}
		this.deb.kill();
		this.deb = null;
	}

	showPlayer(data,score,date) {
		if( date == null) date = "???";
		const sp = new Sprite();
		const hh = 31;

		const av = new Avatar(hh,data._avatar);
		sp.addChild(av);

		const fn = Cs.getField(0xFFFFFF,8,-1,"nokia");
		fn.alpha = 0.8;
		fn.text = data._name;
		fn.width = fn.textWidth + 3;
		fn.y = -1;
		sp.addChild(fn);

		const f = Cs.getField(0xFFFFFF, 8, -1, "nokia");
		f.text = String(score);
		f.width = f.textWidth + 3;
		f.y = 10;
		sp.addChild(f);
		f.filters = [new GlowFilter(0, 0.4, 2, 2, 1)];

		const fd = Cs.getField(0xFFFFFF, 8, -1);
		fd.text = date;
		fd.width = fd.textWidth + 3;
		fd.y = 21;
		sp.addChild(fd);
		fd.filters = [new GlowFilter(0, 0.4, 2, 2, 1)];

		const ma = 2;
		const line = 11;
		const ww = hh + Math.max(Math.max(fn.width, f.width), fd.width );
		sp.graphics.beginFill(Gfx.col("green_0"));
		sp.graphics.drawRect(0, 0, ww, hh);
		sp.graphics.beginFill(Gfx.col("red_0"));
		sp.graphics.drawRect(0, 0, ww, line);
		sp.graphics.beginFill(Col.brighten(Gfx.col("green_0"),-20));
		sp.graphics.drawRect(0, 22, ww, 9);

		sp.x = Cs.mcw - ww - ma;
		sp.y = Cs.mch - hh - ma;
		this.dm.add(sp, Game.DP_STAGE );
		Filt.glow(sp, 2, 40, 0xFFFFFF);

		fn.x = hh + int( ((ww - hh) - fn.width) * 0.5 );
		fd.x = hh + int( ((ww - hh) - fd.width) * 0.5 );
		f.x = hh + int( ((ww - hh) - f.width) * 0.5 );
	}
}
