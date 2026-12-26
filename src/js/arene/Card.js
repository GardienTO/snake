import { Data } from '../common/Data.js';
import { Element } from '../pix/index.js';
import { Game } from './Game.js';
import { GfxCard } from '../common/GfxCard.js';
import { Gfx } from './Gfx.js';
import { Col, Filt, Num } from '../mt/Lib.js';
import { Snk } from '../common/Snk.js';
import { Obj, bind, fields, int } from '../common/compat.js';
import { Event } from '../flash/index.js';
import { CardType } from '../common/CardType.js';
import { AutoIncFrutipower } from './fx/AutoIncFrutipower.js';
import { IncWidth } from './fx/IncWidth.js';
import { Bonus } from './Bonus.js';
import { BonusType, FTag, QueueType } from '../common/Protocol.js';
import { Fluid } from './fx/Fluid.js';
import { BlackSnake } from './fx/BlackSnake.js';
import { Smiley } from './fx/Smiley.js';
import { Pin } from './fx/Pin.js';
import { Roller } from './fx/Roller.js';
import { PinkRibbon } from './fx/PinkRibbon.js';
import { Scanner } from './fx/Scanner.js';
import { Broom } from './fx/Broom.js';
import { Seer } from './fx/Seer.js';
import { FruitJump } from './fx/FruitJump.js';
import { Battery } from './fx/Battery.js';
import { Magnet } from './fx/Magnet.js';
import { Steroid } from './fx/Steroid.js';
import { Globe } from './fx/Globe.js';
import { Fertilizer } from './fx/Fertilizer.js';
import { Rune } from './fx/Rune.js';
import { Funnel } from './fx/Funnel.js';
import { Closer } from './fx/Closer.js';
import { Ghost } from './fx/Ghost.js';
import { Chrono } from './fx/Chrono.js';
import { Blender } from './fx/Blender.js';
import { Virus } from './fx/Virus.js';
import { AutoIncQueue } from './fx/AutoIncQueue.js';
import { Fog } from './fx/Fog.js';
import { Flag } from './fx/Flag.js';
import { Bounty } from './fx/Bounty.js';
import { Training } from './fx/Training.js';
import { Keyb } from '../common/Keyb.js';
import { Cs } from './Cs.js';
import { Fruit } from './Fruit.js';
import { Watch } from './fx/Watch.js';
import { FxFlash } from './fx/Flash.js';
import { TennisBall } from './fx/TennisBall.js';
import { ExploSpawnFruit } from './fx/ExploSpawnFruit.js';
import { Soup } from './fx/Soup.js';
import { Horn } from './fx/Horn.js';
import { BlackHole } from './fx/BlackHole.js';
import { Wotp } from './fx/Wotp.js';
import { FruitPath } from './fx/FruitPath.js';
import { Tongue } from './fx/Tongue.js';
import { Retro } from './fx/Retro.js';
import { Exit } from './fx/Exit.js';
import { Bomb } from './fx/Bomb.js';
import { Poison } from './fx/Poison.js';
import { MagicHat } from './fx/MagicHat.js';
import { Sponge } from './fx/Sponge.js';
import { Dijonctours } from './fx/Dijonctours.js';
import { Chausson } from './fx/Chausson.js';
import { Soap } from './fx/Soap.js';
import { Stage } from './Stage.js';

export class Card extends Obj
{
	static {
		fields(this, {
			type: null,
			sprite: null,
			data: null,
			id: 0,
			mojo: 0,
			active: false,
			gfx: null,
			shade: null,
			coef: NaN,
			z: NaN,
			dz: NaN,
			cooldown: 0,
			cooldownMax: 0,
			mcKey: null,
			mcDark: null,
			key: 0,
			keyFlash: null,
		});
	}
	static WIDTH = 43;
	static HEIGHT = 62;
	static FLIP_SPEED = 0.08;

	construct(t) {
		this.data = Data.CARDS[t];
		this.type = t;
		this.sprite = new Element();
		this.mojo = this.data.mojo;

		if( Game.me!= null && this.data.time != null ) this.key = Game.me.getFreeKey();

		this.genSprite();
		this.coef = 0;
		this.active = false;
		this.z = 0;
		this.dz = 0;
		this.cooldown = 0;
	}

	update() {
		if ( this.cooldown > 0 ) {
			this.cooldown--;
			this.majDark();
		}
		this.updateKeyFlash();
	}

	genSprite() {
		this.gfx = new GfxCard();
		this.gfx.setType(this.type);

		this.shade = new Element();
		this.shade.y += 1;
		this.shade.drawFrame(Gfx.main.get(0, "cards"));
		Col.setPercentColor(this.shade, 1, 0x308015);

		this.sprite.addChild(this.shade);
		this.sprite.addChild(this.gfx);
	}
	majSprite() {
		this.gfx.coef = 0.75 - this.coef * 0.5;
		this.gfx.majSprite();

		const face = this.gfx.face;
		const back = this.gfx.back;

		this.dz = -Snk.sin(this.coef * 3.14)*8;

		this.shade.x = -this.dz * 1.7;
		this.shade.y = -this.dz * 0.4 + 1;
		this.shade.scaleX = 1 - Snk.sin(this.coef * 3.14 ) * 0.5;
		this.shade.alpha = 1 - Snk.sin(this.coef * 3.14 ) * 0.75;

		const ec = -6;
		face.x = Snk.sin(this.coef * 3.14) * ec;
		back.x = Snk.sin(this.coef * 3.14) * ec;

		face.y = this.z + this.dz;
		back.y = this.z + this.dz;

		const bright = 120;
		Col.setColor( face, 0, int(bright*(1-face.scaleX)) );
		Col.setColor( back, 0, -int(bright * (1 - back.scaleX)) );
	}

	flipIn() {
		if ( this.active ) return;
		this.flip();
	}
	flipOut() {
		if ( !this.active ) return;
		this.flip();
	}

	flip() {
		this.active = !this.active;
		if( Game.me != null ){
			if( this.active) this.onActive();
			if(!this.active) this.onDeactive();
		}
		this.sprite.addEventListener(Event.ENTER_FRAME, bind(this, this.updateFlip));
	}
	settle() {
		this.sprite.removeEventListener(Event.ENTER_FRAME, bind(this, this.updateFlip));
		this.coef = this.active ? 1 : 0;
		this.majSprite();
	}
	updateFlip(e) {
		const sens = this.active?1: -1;
		this.coef = Num.mm( 0, this.coef + sens * Card.FLIP_SPEED, 1 );
		this.majSprite();
		if(this.coef == 0 || this.coef == 1) this.sprite.removeEventListener(Event.ENTER_FRAME, bind(this, this.updateFlip));
	}

	displayChrono() {
		Col.setPercentColor(this.gfx, 0.75, 0x004400);
	}
	removeChrono() {
		Col.setPercentColor(this.gfx, 0, 0);
	}

	displayCopies(n) {
		this.gfx.displayCopies(n);
	}

	onActive() {
		if ( this.data.time != null ) this.setupAction();

		switch(this.type) {
			case CardType.ARROSOIR: Game.me.incFrutipower(10); break;
			case CardType.BARROW: Game.me.incFrutipower(25); break;
			case CardType.CONCRETE_MIXER:
				Game.me.incFrutipower(50);
				new AutoIncFrutipower(this,-0.1);
				break;

			case CardType.PICK_AXE: new IncWidth(50); break;
			case CardType.DETONATOR: Bonus.incWeight( BonusType.BONUS_DYNAMITE, 60 ); break;
			case CardType.ECSTASY: Bonus.incWeight( BonusType.BONUS_PILLULE, 100 ); break;
			case CardType.HAMBURGER: Game.me.snake.incLength(100); break;

			case CardType.AMPLI:
				Bonus.incWeight( BonusType.BONUS_FLUTE, 16 );
				Bonus.incWeight( BonusType.BONUS_GUITAR, 8 );
				Bonus.incWeight( BonusType.BONUS_TRUMPET, 4 );
				break;

			case CardType.GALAXY: new Fluid(this); break;

			case CardType.REGLISSE: new BlackSnake(this); break;
			case CardType.SMILEY: new Smiley(this); break;
			case CardType.PIN: new Pin(this); break;
			case CardType.ROLLER: new Roller(this); break;
			case CardType.PINK_RIBBON: new PinkRibbon(this); break;
			case CardType.SCANNER: new Scanner(this); break;
			case CardType.BROOM: new Broom(this); break;
			case CardType.CRYSTAL_BALL: new Seer(this); break;
			case CardType.POTION_PINK: new FruitJump(this); break;
			case CardType.BATTERY: new Battery(this); break;
			case CardType.MAGNET: new Magnet(this); break;
			case CardType.STEROID: new Steroid(this); break;
			case CardType.GLOBE: new Globe(this); break;
			case CardType.FERTILIZER: new Fertilizer(this); break;
			case CardType.RUNE_VITAMIN: new Rune(this, 0); break;
			case CardType.RUNE_SLIM: new Rune(this, 1); break;
			case CardType.RUNE_STRENGTH: new Rune(this, 2); break;
			case CardType.RUNE_BOOST: new Rune(this, 3); break;
			case CardType.FUNNEL: new Funnel(this); break;
			case CardType.PARANOIA: new Closer(this); break;
			case CardType.GHOST: new Chrono(this, 120, () => { new Ghost(); } ); break;
			case CardType.BLENDER: new Blender(this); break;
			case CardType.VIRUS: new Virus(this); break;
			case CardType.HORMONES: new AutoIncQueue(this); break;
			case CardType.FOG: new Fog(this); break;
			case CardType.FLAG: new Flag(this); break;

			case CardType.BOUNTY:
				if ( !Game.me.have(CardType.PICK_AXE) ) new Bounty(this);
				break;

			case CardType.TRAINING: new Training(); break;

			default: break;
		}
		Game.me.incFrutipower(0);
		this.checkHand();
	}
	onDeactive() {
		switch(this.type) {
			case CardType.ARROSOIR: Game.me.incFrutipower(-10); break;
			case CardType.BARROW: Game.me.incFrutipower(-25); break;
			case CardType.CONCRETE_MIXER: Game.me.incFrutipower(50); break;
			case CardType.PICK_AXE: new IncWidth(-50); break;
			case CardType.DETONATOR: Bonus.incWeight( BonusType.BONUS_DYNAMITE, -60 ); break;
			case CardType.ECSTASY: Bonus.incWeight( BonusType.BONUS_PILLULE, -100 ); break;
			case CardType.HAMBURGER: Game.me.snake.incLength( -100); break;

			case CardType.AMPLI:
				Bonus.incWeight( BonusType.BONUS_FLUTE, -16 );
				Bonus.incWeight( BonusType.BONUS_GUITAR, -8 );
				Bonus.incWeight( BonusType.BONUS_TRUMPET, -4 );
				break;

			case CardType.REGLISSE: case CardType.SMILEY: case CardType.PIN: case CardType.ROLLER: case CardType.PINK_RIBBON: case CardType.SCANNER: case CardType.BROOM: break;
			default: break;
		}

		this.checkHand();
	}

	checkHand() {
		const sn = Game.me.snake;
		if( sn == null ) return;
		sn.queueType = QueueType.Q_STANDARD;

		sn.rainbow = false;
		if( Game.me.haveMany([CardType.POTION_RED, CardType.POTION_ORANGE, CardType.POTION_YELLOW, CardType.POTION_GREEN, CardType.POTION_BLUE, CardType.POTION_PINK]) ) {
			sn.rainbow = true;
			sn.queueType = QueueType.Q_RAINBOW(0.05, 0.6);
		}
	}

	setupAction() {
		switch(this.type) {
			case CardType.RESSORT: case CardType.GLOTTIS: case CardType.BELT: return;
			default: break;
		}

		Keyb.actions[this.key] = bind(this, this.registerAction);

		this.mcKey = new Element();
		this.mcKey.drawFrame(Gfx.main.get(0, "round_key"));
		this.gfx.face.addChild(this.mcKey);
		this.mcKey.x = Card.WIDTH * 0.5 - 5;
		this.mcKey.y = Card.HEIGHT * 0.5 - 6;
		this.mcKey.pxx();

		const field = Cs.getField(0x550000, 8, -1, "nokia");
		field.text = String( Keyb.getKeyName(this.key).toUpperCase() );
		field.x = -2-int(field.textWidth*0.5);
		field.y = -8;
		this.mcKey.addChild(field);
	}
	registerAction() {
		if( Game.me.cardEvent == null || Game.me.gtimer < 10 ) return;
		if( !Game.me.cardEvent.includes(this) ) Game.me.cardEvent.push(this);
	}

	action() {
		if ( !this.active ) return;
		if ( this.cooldown > 0 ) return;
		this.keyFlash = 1;
		const snake = Game.me.snake;

		let cdown = this.data.time;
		switch(this.type) {
			case CardType.FRUCTWINER: {
				const a = Game.me.fruits.slice();
				if( a.length < 100 ){
					for (const fr of a) {
						const nfr = Fruit.get(fr.data.rank);
						nfr.x = fr.x;
						nfr.y = fr.y;
						nfr.timer = fr.timer;
						const an = Game.me.seed.rand() * 6.28;
						for (let i = 0; i < 2; i++) {
							const cfr = [fr, nfr][i];
							cfr.launch( an+ i * 3.14 , 3, -3);
						}
						nfr.etheral = true;
					}
				}
				break;
}

			case CardType.TRONCONNEUSE: {
				const n = 60 + Game.me.seed.random(60);
				snake.cut(n,true,true);
				break;
			}

			case CardType.SAW:
				snake.cut(70, true, true);
				if ( Game.me.have(CardType.BRAKE) && Game.me.cards.length<=3 ) new IncWidth(5);
				Game.me.incSpeed(3);
				break;

			case CardType.BIG_SCISSOR: {
				const n = int(snake.length * 0.3);
				snake.cut(n,true,true);
				break;
				}

			case CardType.BOOTS:
				Game.me.incSpeed( -int(Game.me.speed));
				break;

			case CardType.SCISSOR: {
				const n = int(snake.length * 0.1);
				snake.cut(n, true, true);
				break;
				}

			case CardType.BLENDER:
				snake.cut(50, true, true);
				break;

			case CardType.SWORD: {
				const n = int(snake.length * 0.5);
				snake.cut(n, true, true);
				Game.me.incFrutipower( - int(Game.me.frutipower * 0.5));
				break;
				}

			case CardType.WATCH:
				if( Game.me.gtimer < 100 ) return;
				new Watch();
				break;

			case CardType.PIPE:
				snake.reverse();
				if ( Game.me.have(CardType.POTION_YELLOW) ) for (let i = 0; i < 3; i++) Game.me.specialSpawn(FTag.Yellow);
				break;

			case CardType.PIRATE: {
				const b = Bonus.spawn(BonusType.BONUS_CHEST);
				b.launch(0, 0, -4);
				new FxFlash(b.sprite);
				if ( Game.me.have(CardType.PIRATE) ) cdown -= 200;
				break;
				}

			case CardType.DOLPHIN: {
				const b = Bonus.spawn(BonusType.BONUS_RING);
				b.launch(0, 0, -4);
				new FxFlash(b.sprite);
				break;
				}

			case CardType.SMALL_CHEST: {
				const max = 3 + Game.me.numCard(CardType.PIRATE);
				for (let i = 0, iMax = max; i < iMax; i++){
					const b = Bonus.spawn([BonusType.BONUS_AMULET_BLUE,BonusType.BONUS_AMULET_GREEN,BonusType.BONUS_AMULET_RED][i%3]);
					b.launch(0, 0, -4);
					new FxFlash(b.sprite);
				}
				break;
				}

			case CardType.THORNS:
				Game.me.specialSpawn(FTag.Flower);
				break;

			case CardType.HAMMER: {
				const n = int(snake.length * 0.75);
				snake.cut(n, true, true);
				new IncWidth( -50);
				break;
			}

			case CardType.TENNIS_BALL: {
				const max = 1 + Game.me.numCard(CardType.LADLE);
				for (let i = 0, iMax = max; i < iMax; i++) new TennisBall(i);
				break;
				}

			case CardType.POTION_GREEN: {
				for (const o of snake.stomach) o.sens = -1;
				break;
			}

			case CardType.HONEYPOT:
				new ExploSpawnFruit(snake.x, snake.y, FTag.Sugar, 10 );
				break;

			case CardType.SQUIRREL:
				Bonus.spawnRandom();
				break;

			case CardType.LOCK:
				Game.me.toggleFrutiLock();
				break;

			case CardType.SOUP:
				new Soup();
				if ( Game.me.have(CardType.BUCKET) ) cdown >>= 1;
				break;

			case CardType.HORN:
				new Horn(snake.x, snake.y);
				if ( Game.me.have(CardType.POTION_ORANGE) ) cdown -= 200;
				break;

			case CardType.BLACK_HOLE:
				new BlackHole();
				if ( Game.me.have(CardType.GALAXY) ) cdown >>= 1;
				break;

			case CardType.WOT_WISP: new Wotp(); break;
			case CardType.KAZOO: new FruitPath(snake.x, snake.y, snake.angle, Game.me.getRandomFruitRank(), 7-Game.me.numCard(CardType.AMPLI)*2 ); break;
			case CardType.TONGUE: new Tongue(); break;
			case CardType.GALAXY: new Retro(); break;
			case CardType.EXIT: new Exit(0.3); break;
			case CardType.BOMB: new Bomb(); break;
			case CardType.POISON: new Poison(); break;
			case CardType.MAGIC_HAT: new MagicHat(); break;
			case CardType.SPONGE: new Sponge(); break;
			case CardType.DIJONCTOURS: new Dijonctours(); break;
			case CardType.CHAUSSON: new Chausson(); break;
			case CardType.SOAP: new Soap(); break;
			case CardType.FLAG: Flag.me.bet(); break;

			default: break;
		}

		switch( cdown ) {
			case -2: break;
			case -1: this.flip(); break;
			default: this.setCooldoown(cdown); break;
		}
	}

	removeAction() {
		this.mcKey.visible = false;
		Keyb.actions[this.key] = null;
	}

	setCooldoown(n) {
		this.cooldownMax = n;
		this.cooldown = n;
		if(this.mcKey != null) this.mcKey.visible = false;
	}
	majDark() {
		if(this.mcDark == null){
			this.mcDark = new Element();
			this.mcDark.y = -Card.HEIGHT * 0.5;
			this.mcDark.alpha = 0.75;
			this.gfx.face.addChild(this.mcDark);
		}
		if ( this.cooldown > 0 ) {
			this.mcDark.visible = true;
			const fr = Gfx.main.get(0, "card_dark");
			fr.height = Math.round((this.cooldown / this.cooldownMax) * Card.HEIGHT);
			this.mcDark.drawFrame(fr,0.5,0);
		}
		else {
			this.mcDark.visible = false;
			if(this.mcKey != null) this.mcKey.visible = true;
		}
	}

	onDeath() {
		if( !this.active ) return;
		switch(this.type) {
			case CardType.CHRONO: {
				let min = 3;
				if ( Game.me.have(CardType.FOG) ) min++;
				if( Game.me.getTime() < min*60 * 1000 ) this.cash(Game.me.score);
				else this.flipOut();
				break;
			}

			case CardType.CHEESE: this.cash(5000); break;
			case CardType.SOCKS: this.cash(Math.ceil(Game.me.score*0.15)); break;

			default: break;
		}
	}
	cash(score,out = true) {
		this.fxUse();
		if( out ) this.flipOut();

		const spos = this.getStagePos();
		Game.me.incScore(score, spos.x,spos.y);
	}

	getStagePos() {
		return {
			x:this.sprite.x - Stage.me.root.x,
			y:this.sprite.y - Stage.me.root.y
		};
	}
	getDesc() {
		return Data.TEXT[this.type].desc;
	}

	updateKeyFlash() {
		if ( this.keyFlash == null ) return;
		const inc = int(this.keyFlash * 255);
		this.keyFlash *= 0.5;
		if ( inc == 0 ) this.keyFlash = null;
		Col.setColor(this.mcKey, 0, inc);
		Col.setColor(this.mcKey, 0, inc);
	}
	fxUse() {
		new FxFlash( this.sprite, 0.1 );
	}
	fxOver() {
		Filt.glow(this.gfx, 2, 10, 0xAAFF00, true);
	}
	fxOut() {
		this.gfx.filters = [];
	}
}
