import { Gfx } from '../Gfx.js';
import { BlendMode, ExternalInterface, Sprite } from '../../flash/index.js';
import { Lang } from '../../common/Lang.js';
import { Main } from '../Main.js';
import { Data } from '../../common/Data.js';
import { Element } from '../../pix/index.js';
import { Snk } from '../../common/Snk.js';
import { Timer, bind, fields, int, random } from '../../common/compat.js';
import { GfxCard } from '../../common/GfxCard.js';
import { Tween } from '../../mt/fx/Tween.js';
import { But } from '../But.js';
import { Spawn } from '../../mt/fx/Spawn.js';
import { Vanish } from '../../mt/fx/Vanish.js';
import { Codec } from '../../common/Codec.js';
import { BazarRequest } from '../../common/Protocol.js';
import { Module } from '../Module.js';

export class Bazar extends Module{
	static {
		fields(this, {
			step: 0,
			card: null,
			buts: null,
			bub: null,
			bubField: null,
			bubBox: null,
			mephis: null,
			current: null,
			cid: 0,
			box: null,
		});
	}

	static DIALOG_Y = 98;
	static DIALOG_H = 88;
	static WAIT_STANDARD = 2500;

	construct() {
		super.construct();
		this.buts = [];

		const green = Gfx.col("green_0");
		const light = Gfx.col("green_0", -10);
		const g = this.graphics;
		g.beginFill(green);
		g.drawRect(0, 0, this.mcw, this.mch);

		g.beginFill(light);
		g.drawRect(0, 0, this.mcw, 24);

		g.beginFill(light);
		g.drawRect(0, Bazar.DIALOG_Y, this.mcw, Bazar.DIALOG_H);

		this.bubBox = new Sprite();
		this.addChild(this.bubBox);

		const t = this.getTitle(Lang.COLLECTION_TITLE_BAZAR);
		this.addChild(t);

		let totalCards = 0;
		for (const c of Main.data._cards) totalCards += c._num;

		if( totalCards < 20 ) this.displayEmptyText(Lang.rep(Lang.BAZAR_NO_ENTER,String(Data.BAZAR_MIN_CARD)));
		else if( Main.data._deal == null ) this.displayEmptyText(Lang.BAZAR_END);
		else this.displayMephis();
	}
	init() {
		if( this.mephis != null ) this.initDeal();
	}

	displayMephis() {
		this.mephis = new Element();
		this.mephis.drawFrame( Gfx.collection.get(2, "perso"), 1, 1);
		this.mephis.x = this.mcw;
		this.mephis.y = this.mch;
		this.addChild(this.mephis);
	}

	displayEmptyText(txt) {
		const ma = 36;
		const ww = this.mcw - 2 * ma;
		const f = Snk.getField(Gfx.col("green_0", 50), 8, -1, "nokia");
		f.multiline = true;
		f.wordWrap = true;
		f.width = ww;
		f.htmlText = txt;
		f.width = f.textWidth + 3;
		f.x = int((this.mcw - f.width) * 0.5);
		this.addChild( f);
		f.y = Bazar.DIALOG_Y - 50;
	}

	noMoreDeal() {
		this.displayText(Lang.BAZAR_FINISH);
		Timer.delay( bind(this, this.leave), Bazar.WAIT_STANDARD );
	}
	initDeal() {
		this.step = 10;
		this.current = Main.data._deal;

		this.removeBub();

		if( this.card != null ) this.cardLeave();

		this.card = new GfxCard(2);
		this.card.setType(this.current._card);
		this.card.x = -42;
		this.card.y = 35;
		this.card.coef = 0.25;
		this.card.majSprite();
		this.addChild(this.card);

		const e = new Tween(this.card, int(this.mcw * 0.5), Bazar.DIALOG_Y-37, 0.05);
		e.curveInOut();
		e.onFinish = bind(this, this.makeOffer);
	}

	makeOffer() {
		this.displayText(Lang.BAZAR_OFFER);
		this.displayButs();
	}
	getText(str) {
		const colCard = "#55BB00";
		const colCard2 = "#AA8800";

		const id = this.current._card;
		const data = Data.CARDS[id];
		const name = Lang.col(Data.TEXT[id].name,colCard);
		const name2 = Lang.col(Data.TEXT[random(100)].name,colCard2);
		const name3 = Lang.col(Data.TEXT[random(100)].name,colCard2);
		const price = Lang.col(String(this.current._price),"#FF4444");
		const freqId = data.freq == "C" ? 0 : data.freq == "U" ? 1 : data.freq == "R" ? 2 : null;
		const freq = Lang.FREQ[freqId];
		if( Array.isArray(str) ) str = str[random(str.length)];
		str = Lang.rep(str, name, price, freq, name2, name3);

		return str;
	}

	displayButs() {
		this.removeButs();
		let ww = this.mcw - 98;
		for (let i = 0; i < 3; i++){
			const but = new But( Lang.BAZAR_CHOICES[i], this.choose.bind(this, i), "icon_play");
			but.y = Bazar.DIALOG_Y + Bazar.DIALOG_H + 5;
			this.addChild(but);
			ww -= but.width;
			this.buts.push(but);
		}

		const ec = ww / (this.buts.length + 1);
		let x = ec;
		for (const b of this.buts) {
			b.x = int(x+b.width*0.5);
			x += b.width + ec;
		}
	}
	removeButs() {
		while(this.buts.length > 0) this.buts.pop().kill();
	}

	displayText(str) {
		str = this.getText(str);

		const ma = 12;
		const ma2 = 116;
		const fma = 4;
		const ww = this.mcw - (ma + ma2);
		const scroll = 20;

		if( this.bub != null ) this.removeBub();

		this.bub = new Sprite();
		this.bub.x = ma;
		this.bub.y = Bazar.DIALOG_Y + ma + scroll;
		this.bub.blendMode = BlendMode.LAYER;
		this.bubBox.addChild(this.bub);

		const f = Snk.getField(0x004400, 8, -1, "nokia");
		f.x = fma;
		f.multiline = true;
		f.wordWrap = true;
		f.width = ww-2*fma;
		f.htmlText = str;
		f.height = f.textHeight + 5;
		this.bub.addChild(f);

		const hh = f.height;
		const gfx = this.bub.graphics;
		gfx.clear();
		gfx.lineStyle(1, 0x004400);

		for (let i = 0; i < 2; i++){
			gfx.beginFill([0xEECCFF, 0xFFFFFF][i]);
			const mm = 3;
			gfx.drawRoundRect(i*mm*0.5, i*mm*0.5, ww-i*mm, hh-i*mm, 8-i*mm, 8-i*mm);
			gfx.endFill();
			gfx.lineStyle();
		}

		new Tween(this.bub,this.bub.x,this.bub.y-scroll).curveIn(0.5);
		new Spawn(this.bub,0.1,true).curveIn(0.5);
	}
	removeBub() {
		if( this.bub == null ) return;
		new Vanish(this.bub, 5, 5, true);
		this.bub = null;
	}
	choose(id) {
		this.cid = id;
		this.step = -1;
		this.removeButs();
		this.displayLoading();

		if( Main.domain != null ) {
			Codec.load(Main.domain + "/sellCard", Snk.getEnum( BazarRequest, id ), bind(this, this.receive)) ;
		}else {
			const me = this;
			const f = () => {
				const o = { _price:me.current._price, _next:null };
				me.receive(o);
			};
			Timer.delay( f, 1000);
		}
	}
	receive(data) {
		this.removeChild(this.box);
		if( data._price == -1 ) {
			if( data._next == null ) {
				this.displayText(Lang.BAZAR_QUIT);
				Timer.delay( bind(this, this.leave), Bazar.WAIT_STANDARD);
				Main.data._deal = null;
				this.cardLeave();
			}else {
				this.displayText(Lang.BAZAR_NEXT);
				this.nextDeal(data._next);
			}
		}else if( data._price == this.current._price ) {
			switch(this.cid ) {
				case 0:
					this.displayText(Lang.BAZAR_GIVE_UP);
					this.nextDeal(data._next);
					this.cardLeave();
					break;

				case 1:

					this.displayText(Lang.BAZAR_STAY);
					this.displayButs();
				break;

				case 2:
					this.displayText(Lang.BAZAR_DEAL);
					ExternalInterface.call("_ut", String(data._price)) ;
					this.cardToMephis();
					this.nextDeal(data._next);
					break;
			}
		}else if( data._price > this.current._price ) {
			this.current._price = data._price;
			this.displayText(Lang.BAZAR_RAISE);
			this.displayButs();
		}
	}
	nextDeal(d) {
		Main.data._deal = d;

		if( d != null ) {
			Timer.delay( bind(this, this.initDeal), Bazar.WAIT_STANDARD);
		}else {
			Timer.delay( bind(this, this.noMoreDeal), Bazar.WAIT_STANDARD);
		}
	}

	leave() {
		const e = new Tween(this.mephis, this.mephis.x + 120, this.mephis.y);
		e.curveIn(2);
		const me = this;
		e.onFinish = () => { me.displayEmptyText(Lang.BAZAR_END); me.removeBub(); };
	}

	cardLeave() {
		const e = new Tween(this.card, -38, 35, 0.05);
		e.curveInOut();
		e.onFinish = bind(this.card, this.card.kill);
		this.card = null;
	}
	cardToMephis() {
		const e = new Tween(this.card, this.mephis.x-this.mephis.width*0.5, this.mephis.y-this.mephis.height*0.5, 0.05);
		e.curveInOut();
		e.onFinish = bind(this.card, this.card.kill);
		this.card = null;
	}
	displayLoading() {
		this.box = Main.getLoadingBox();
		this.box.x = int((this.mcw-70) * 0.5);
		this.box.y = Bazar.DIALOG_Y + Bazar.DIALOG_H + 16;
		this.box.alpha = 0.5;
		this.addChild(this.box);
	}
}
