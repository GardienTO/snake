import { Gfx } from '../Gfx.js';
import { Snk } from '../../common/Snk.js';
import { Lang } from '../../common/Lang.js';
import { Timer, bind, fields, int, random } from '../../common/compat.js';
import { Main } from '../Main.js';
import { Element } from '../../pix/index.js';
import { But } from '../But.js';
import { ShopRequestType } from '../../common/Protocol.js';
import { Codec } from '../../common/Codec.js';
import { CardType } from '../../common/CardType.js';
import { ExternalInterface, Lib, Sprite, URLRequest } from '../../flash/index.js';
import { Collection } from '../Collection.js';
import { GfxCard } from '../../common/GfxCard.js';
import { Data } from '../../common/Data.js';
import { Num } from '../../mt/Lib.js';
import { Tween } from '../../mt/fx/Tween.js';
import { MtFlash } from '../../mt/fx/Flash.js';
import { Module } from '../Module.js';

export class Market extends Module{
	static {
		fields(this, {
			step: 0,
			cards: null,
			page: null,
			fieldDesc: null,
			timer: 0,
		});
	}

	static WAIT = 240;
	static DESC_Y = 90;
	static DESC_H = 80;

	construct() {
		super.construct();

		this.step = 0;
		this.displayShop();
	}

	displayShop() {
		this.newPage();

		const green = Gfx.col("green_0");
		const light = Gfx.col("green_0", -10);
		const g = this.page.graphics;
		g.beginFill(green);
		g.drawRect(0, 0, this.mcw, this.mch);

		g.beginFill(light);
		g.drawRect(0, 0, this.mcw, 24);

		g.beginFill(light);
		g.drawRect(0, Market.DESC_Y, this.mcw, Market.DESC_H);

		const field = Snk.getField(Gfx.col("green_0", 50), 20, -1, "upheaval");
		field.text = Lang.COLLECTION_TITLE_SHOP;
		field.width = field.textWidth+4;
		field.x = int((this.mcw - field.width) * 0.5);
		this.page.addChild(field);

		const b = [Main.data._priceCard, Main.data._pricePack, Main.data._priceTicket ];

		for (let id = 0; id < 3; id++) {
			const f = Snk.getField(0xFFFFFF, 8, -1, "nokia");
			f.text = Lang.SHOP_ITEMS[id];
			f.width = 240;

			f.x = 40;
			f.y = 30 + id * 20;

			const price = Snk.getField(0xFFFFFF, 8, -1, "nokia");
			price.text = String(b[id]);
			price.width = price.textWidth+3;
			price.x = f.x+130;
			price.y = f.y;

			const icon = new Element();
			icon.drawFrame(Gfx.main.get("token"));
			icon.x = price.x + price.width + 4;
			icon.y = price.y + 6;
			icon.alpha = 0.8;

			const but = new But( Lang.BUY, this.buy.bind(this, id), "icon_play");
			but.x = price.x + 70;
			but.y = price.y;
			but.actionOver = this.displayHint.bind(this, Lang.SHOP_DESC[id]);
			if( Main.data._tokens != null && Main.data._tokens() < b[id] ) {
				but.disable();
				but.actionOver = this.displayHint.bind(this, Lang.NOT_ENOUGH_TOKEN);
			}

			this.page.addChild(f);
			this.page.addChild(price);
			this.page.addChild(icon);
			this.page.addChild(but);
		}

		this.fieldDesc = Snk.getField(Gfx.col("green_0",50), 8, -1, "nokia");
		this.fieldDesc.x = 50;
		this.fieldDesc.y = Market.DESC_Y;
		this.fieldDesc.width = 400;
		this.fieldDesc.height = 100;
		this.page.addChild(this.fieldDesc);

		const el = new Element();
		el.drawFrame( Gfx.collection.get(0, "perso"), 1, 1);
		el.x = this.mcw;
		el.y = this.mch;
		this.page.addChild(el);
	}
	displayHint(str) {
		this.fieldDesc.width = 180;
		this.fieldDesc.text = str;
		this.fieldDesc.width = this.fieldDesc.textWidth + 3;
		this.fieldDesc.height = this.fieldDesc.textHeight + 5;
		this.fieldDesc.x = int((this.mcw - this.fieldDesc.width) * 0.5) - 50;
		this.fieldDesc.y = Market.DESC_Y + int((Market.DESC_H - this.fieldDesc.height) * 0.5);
	}

	buy(id) {
		this.removeChild(this.page);
		this.displayLoading();

		if( Main.domain != null ) {
			const type = id == 0 ? ShopRequestType.CRT_SINGLE : id == 1 ? ShopRequestType.CRT_PACK : id == 2 ? ShopRequestType.CRT_TICKET : null;

			Codec.load(Main.domain + "/buyCard", {_type : type}, bind(this, this.receive)) ;
		}else {
			const me = this;
			const f = () => {
				const o = { _a:[] };
				let max = 0;
				if( id == 0 ) max = 1;
				if( id == 1 ) max = 10;
				for (let i = 0, iMax = max; i < iMax; i++) o._a.push( Snk.getEnum(CardType, random(80)) );
				me.receive(o);
			};
			Timer.delay( f, 1000);
		}
	}
	receive(data) {
		if (data._a == null) {
			Lib.getURL( new URLRequest(Main.domain + "/card"), "_self");
			return ;
		}

		const cost = data._a.length == 0 ? Main.data._priceTicket : data._a.length == 1 ? Main.data._priceCard : Main.data._pricePack ;
		ExternalInterface.call("_ut", String(-1 * cost)) ;

		this.removeChild(this.page);
		if( data._a.length == 0 ) {
			Main.data._tickets++;
			Main.data._totalTickets++;
			Collection.me.buts[2].select(null);
			return;
		}
		this.displayCards(data._a);
	}
	displayCards(a) {
		// Rares (rouge), normales (vert), puis communes ; à rareté égale, les plus chères en mojo d'abord
		const freq = t => "CUR".indexOf(Data.CARDS[t].freq);
		a = a.slice().sort((x, y) => freq(y) - freq(x) || Data.CARDS[y].mojo - Data.CARDS[x].mojo || x - y);
		this.newPage();

		const hh = 40;
		this.page.graphics.beginFill(Gfx.col("green_0", -10));
		this.page.graphics.drawRect(0, this.mch - hh, this.mcw, hh);

		this.cards = [];
		if( a.length == 1 ) {
			const card = this.getCard(a[0]);
			card.x = this.mcw * 0.5;
			card.y = this.mch * 0.5;
		}else {
			let id = 0;
			const ec = 3;
			for (let y = 0; y < 2; y++) {
				for (let x = 0; x < 5; x++) {
					const card = this.getCard(a[id]);
					card.x = 74 + x * (GfxCard.WIDTH + ec);
					card.y = 50 + y * (GfxCard.HEIGHT + ec);

					id++;
				}
			}
		}

		this.fieldDesc = Snk.getField(Gfx.col("green_0",50), 8, -1, "nokia");
		this.fieldDesc.x = 50;
		this.fieldDesc.y = 5 + this.mch - hh;
		this.fieldDesc.width = 400;
		this.fieldDesc.height = hh;
		this.fieldDesc.multiline = true;
		this.fieldDesc.wordWrap = true;
		this.fieldDesc.visible = false;
		this.page.addChild(this.fieldDesc);

		this.step = 1;
		this.timer = 0;
	}
	getCard(t) {
		const mc = new GfxCard(2);
		mc.setType(t);
		this.page.addChild(mc);
		this.cards.push(mc);

		mc.onOver(this.displayDesc.bind(this, Data.TEXT[t].desc));
		mc.onOut(this.displayDesc.bind(this, ""));

		return mc;
	}
	update() {
		super.update();
		switch(this.step) {
			case 0: break;
			case 1: {
				this.timer++;
				let id = 0;
				let ok = true;
				for (const ca of this.cards) {
					const c = Num.mm(0, (this.timer - (id + 3) * 16) / 20 , 1);
					if( c < 1 ) ok = false;
					ca.coef = 0.75 - c * 0.5;
					ca.majSprite();
					id++;
				}
				if( ok ) {
					this.step++;
					this.timer = 0;
					this.fieldDesc.visible = true;
					for (const ca of this.cards) {
						const me = this;
						ca.onClick( () => { if( me.step == 2 ) me.step = 3; });
					}
				}
				break;
			}
			case 2:
				if( this.fieldDesc.text == "" && this.timer++ >= Market.WAIT ) this.step = 3;
				break;
			case 3:
				if( this.timer++ > 3 && this.cards.length>0) {
					this.timer = 0;
					const card = this.cards.shift();
					const fx = new Tween(card, -42, 35);
					fx.curveInOut();
					fx.onFinish = this.eatCard.bind(this, card);
				}
				if( this.timer > 20 ) {
					this.removeChild(this.page);
					this.displayShop();
					this.step = 0;
				}
				break;
		}
	}
	eatCard(card) {
		this.page.removeChild(card);
		Main.addCard(card.type);
		new MtFlash(Collection.me.buts[0].icon,0.2);
	}

	displayDesc(str) {
		this.fieldDesc.width = 260;
		this.fieldDesc.text = str;
		this.fieldDesc.width = this.fieldDesc.textWidth + 5;
		this.fieldDesc.height = this.fieldDesc.textHeight + 5;
		this.fieldDesc.x = int((this.mcw - this.fieldDesc.width) * 0.5);
		this.fieldDesc.y = (this.mch-20) - int(this.fieldDesc.height*0.5);
	}

	newPage() {
		this.page = new Sprite();
		this.addChild(this.page);
	}

	displayLoading() {
		this.newPage();
		const g = this.page.graphics;
		g.beginFill(Gfx.col("green_1"));
		g.drawRect(0, 0, this.mcw, this.mch);

		const box = Main.getLoadingBox();
		box.x = this.mcw * 0.5;
		box.y = this.mch * 0.5;
		this.page.addChild(box);
	}
}
