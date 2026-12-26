import { Game } from './Game.js';
import { DepthManager } from '../mt/DepthManager.js';
import { Cs } from './Cs.js';
import { Gfx } from './Gfx.js';
import { Col, Filt } from '../mt/Lib.js';
import { BlendMode, DropShadowFilter, GlowFilter, Lib, Sprite, System, URLRequest } from '../flash/index.js';
import { bind, fields, int, random } from '../common/compat.js';
import { Lang } from '../common/Lang.js';
import { PixSprite } from '../pix/index.js';
import { FxFlash } from './fx/Flash.js';
import { Part } from './Part.js';
import { But } from './But.js';
import { Main } from './Main.js';

export class Debriefing extends Sprite {
	static {
		fields(this, {
			cy: 0,
			log: null,
			data: null,
			statId: 0,
			dataReplay: null,
			butReplay: null,
			dm: null,
			work: null,
			maxElement: 0,
			step: 0,
			timer: 0,
		});
	}

	static WIDTH = 160;
	static HEIGHT = 200;

	static TEMPO = 3;

	static WHITE = 0xFFFFFF;
	static GREEN_LIGHT = 0xFFFFFF;

	construct(data, log, str) {
		this.dataReplay = str;
		this.data = data;
		this.log = log;
		super.construct();

		Game.me.dm.add(this, 3);
		this.dm = new DepthManager(this);

		if( data._err < 0 ) {
			const f = Cs.getField(0xFFFFFF,8,-1,"nokia");
			this.dm.add(f, 0);
			f.multiline = true;
			f.wordWrap = true;
			f.width = Debriefing.HEIGHT;
			switch(data._err) {
				case -1: f.text = "Le tournoi s'est terminé avant la fin de votre partie.\nCe score ne peut être enregistré."; break;
				case -2: f.text = "Cette partie n'a pas pu être vérifiée par le serveur.\nCe score ne peut être enregistré."; break;
			}
			f.x = (Cs.mcw - f.width) * 0.5;
			f.y = (Cs.mch - f.textHeight ) * 0.5;
			return;
		}

		Debriefing.GREEN_LIGHT = Col.brighten(Gfx.col("green_0"), 50);

		this.x = (Cs.mcw - Debriefing.WIDTH) * 0.5;
		this.y = (Cs.mch - Debriefing.HEIGHT) * 0.5;
		this.cy = 7;

		this.graphics.beginFill(Gfx.col("green_0"));
		this.graphics.drawRect(0, 0, Debriefing.WIDTH, Debriefing.HEIGHT);

		this.statId = 0;
		this.step = 1;
		this.timer = 0;
	}
	band(y, h) {
		const gr0 = Gfx.col("green_0");
		let gr0b = Col.brighten(gr0, 20);
		gr0b = Col.desaturate(gr0b, 0.1);
		this.graphics.beginFill(gr0b);
		this.graphics.drawRect(0, y, Debriefing.WIDTH, h);
	}

	displayScore() {
		this.step++;
		this.timer = 5;

		const f = Cs.getField(Debriefing.WHITE, 20, -1, "upheavel");
		this.dm.add(f,0);
		f.y = this.cy;
		f.text = String(this.log.score);
		f.filters = [new DropShadowFilter(1, 90, Gfx.col("green_1"), 1, 0, 0, 1)];
		this.center(f);
		this.band(f.y + 4, 16);
		this.cy += 25;

		this.flashRect(0, f.y+4, Debriefing.WIDTH, 16);
	}
	displayNextStat() {
		const id = this.statId++;

		const time = Cs.formatTime(this.log.chrono);
		const fruits = String(this.log.fruits.length);
		const fbar = String( int(this.log.frutipowerMax) ) + "%";
		const length = String(int(this.log.lengthMax)) + Lang.LENGTH_UNIT;
		const value = [time,fruits,fbar,length];

		const title = Cs.getField(Debriefing.GREEN_LIGHT, 8, -1);
		title.x = 0;
		title.y = this.cy;
		title.width = Debriefing.WIDTH;
		title.text = Lang.STATS[id];

		const val = Cs.getField(Debriefing.WHITE, 8, 1);
		val.x = 0;
		val.y = this.cy;
		val.width = Debriefing.WIDTH;
		val.text = value[id];

		this.dm.add(title,0);
		this.dm.add(val,0);

		this.flashRect(0, this.cy + 2, Debriefing.WIDTH, 8);

		this.cy += 8;
	}
	displaySection(name,max) {
		this.cy += 18;
		this.setTitle(name);
		this.cy += 27;

		this.band(this.cy - 8,16);

		this.step++;
		this.timer = 0;
		this.work = [];

		this.flashRect(0, this.cy - 8, Debriefing.WIDTH, 16);

		this.maxElement = max;
	}

	addFruit() {
		const o = this.data._progression.shift();
		const sp = new PixSprite();
		sp.drawFrame(Gfx.fruits.get(o._id));
		const f = Cs.getField(0xFFFFFF, 8, -1, "nokia");
		f.text = Lang.UP_LEVEL +(o._lvl);
		sp.addChild(f);
		f.x = -12;
		f.y = 11;

		const col = [Gfx.col("green_2"),0xFFAA00,Gfx.col("red_0"),0xBB0088,0x0066CC][o._lvl-1];
		f.filters = [new GlowFilter(col, 1, 2, 2, 100)];
		if( this.maxElement > 6 ) f.y += (this.work.length % 2) * 8;
		this.majElement(sp);
	}
	addBonus() {
		const id = this.log.bonus.shift();
		const sp = new PixSprite();
		sp.drawFrame(Gfx.bonus.get(id));
		this.majElement(sp);
	}
	majElement(sp) {
		sp.y = this.cy;
		this.dm.add(sp,0);
		this.work.push(sp);
		this.centerFruits(this.work);

		const fx = new FxFlash(sp,0.05,1);
		fx.glow(3, 8);

		const dec = 50;
		const max = 8;
		const cr = 4;
		for (let i = 0, iMax = max; i < iMax; i++) {
			const c = i / max;
			const p = Part.get();
			p.sprite.setAnim(Gfx.fx.getAnim("spark_dust"));
			this.dm.add(p.sprite, 2);
			p.launch( c * 6.28, Math.random()*1, 0);
			p.timer = 15 + random(20);
			p.frict = 0.95;
			p.x = p.vx*cr + sp.x;
			p.y = p.vy*cr + sp.y+dec;
			p.z = -dec;
			p.weight = 0.03+Math.random()*0.05;
			p.sprite.anim.gotoRandom();

			p.sprite.blendMode = BlendMode.ADD;
			Filt.glow(p.sprite, 4, 1, 0xFFFFFF);
		}
	}
	update() {
		switch(this.step) {
			case 1:
				if( this.timer-- <= 0 ) this.displayScore();
				break;
			case 2:
				this.timer--;
				if( this.timer <= 0 ) {
					this.timer = Debriefing.TEMPO;
					this.displayNextStat();
					if(this.statId == 4) {
						this.cy -= 10;
						this.displaySection(Lang.BONUS,this.log.bonus.length);
					}
				}
				break;
			case 3:
				this.timer--;
				if( this.timer <= 0 ) {
					this.timer = Debriefing.TEMPO;
					if( this.log.bonus.length == 0 ) this.displaySection(Lang.ENCYLOPEFRUIT_PROGRESSION,this.data._progression.length);
					else this.addBonus();
				}
				break;
			case 4:
				this.timer--;
				if( this.timer <= 0 ) {
					this.timer = Debriefing.TEMPO;
					if( this.data._progression.length == 0 ) this.endDisplay();
					else this.addFruit();
				}
				break;
			case 5:
				this.butReplay.update();
				break;
		}
	}

	endDisplay() {
		this.step++;
		this.butReplay = this.getBut(Lang.PLAY_AGAIN,bind(this, this.replay));
	}
	getBut(str,f) {
		const but = new But(str, f );
		this.dm.add(but,0);
		but.y = Debriefing.HEIGHT-20;
		but.x = int(Debriefing.WIDTH * 0.5);
		this.flashRect(but.x - but.width * 0.5, but.y, but.ww, but.hh);
		return but;
	}

	replay() {
		if( this.dataReplay != null ) {
			System.setClipboard(this.dataReplay);
			return;
		}
		const url = new URLRequest(Main.domain);
		Lib.getURL(url,"_self");
	}

	flashRect(x,y,w,h) {
		const p = Part.get();
		const gfx = p.sprite.graphics;
		gfx.beginFill(0xFFFFFF);
		gfx.drawRect(0, 0, w, h);
		p.x = x;
		p.y = y;
		p.timer = 10;
		p.fadeType = 1;
		p.sprite.blendMode = BlendMode.ADD;
		this.addChild(p.sprite);
	}

	center(f, cx) {
		if( cx == null ) cx = Debriefing.WIDTH * 0.5;
		f.width = f.textWidth + 3;
		f.x = int(cx - f.width * 0.5);
	}
	centerFruits(a) {
		const max = this.maxElement;

		const ma = 18;
		let ec = 0.0;
		if(max > 1) ec = (Debriefing.WIDTH - 2 * ma) / (max - 1);
		ec = Math.min( ec, 32);
		let id = 0;
		for (const f of a) {
			f.x = Debriefing.WIDTH * 0.5 + (id + 0.5 - max * 0.5) * ec;
			f.pxx();
			id++;
		}
	}
	setTitle(name) {
		const f = Cs.getField(Debriefing.WHITE, 8, -1, "nokia");
		this.addChild(f);
		f.y = this.cy;
		f.text = name;
		this.center(f);

		const shade = new DropShadowFilter(1, 90, Gfx.col("green_1"), 1, 0, 0, 1);
		f.filters = [shade];
	}
}
