import { Gfx } from '../Gfx.js';
import { bind, fields, int } from '../../common/compat.js';
import { GfxCard } from '../../common/GfxCard.js';
import { BlendMode, Mouse, MouseEvent, Sprite } from '../../flash/index.js';
import { Element } from '../../pix/index.js';
import { Data } from '../../common/Data.js';
import { CardType } from '../../common/CardType.js';
import { Col } from '../../mt/Lib.js';
import { Snk } from '../../common/Snk.js';
import { Lang } from '../../common/Lang.js';
import { Tween } from '../../mt/fx/Tween.js';
import { MtFlash } from '../../mt/fx/Flash.js';
import { Module } from '../Module.js';

export class CardDisplay extends Module{
	static {
		fields(this, {
			xmax: 0,
			ymax: 0,
			mx: 0,
			my: 0,
			pid: 0,
			comp: NaN,
			tot: 0,
			timer: 0,
			page: null,
			pageBox: null,
			pageMask: null,
			cards: null,
			arrow: null,
			fieldLeft: null,
			fieldRight: null,
		});
	}

	static SCROLL_SPEED = 0.025;
	static MARGIN_SCROLL = 100;
	static BH = 12;
	static EC = 3;

	construct( a) {
		// Essai est offerte à tous : elle ne fait pas partie de la collection
		this.cards = a.filter(o => o._type != CardType.TRAINING);
		super.construct();
		this.mch -= CardDisplay.BH;
		this.graphics.beginFill(Gfx.col("green_0"));
		this.graphics.drawRect(0, 0, this.mcw, this.mch);
		this.graphics.beginFill(Gfx.col("green_1"));
		this.graphics.drawRect(0, this.mch, this.mcw, CardDisplay.BH);

		this.xmax = int((this.mcw + CardDisplay.EC) / (GfxCard.WIDTH + CardDisplay.EC));
		this.ymax = int((this.mch + CardDisplay.EC) / (GfxCard.HEIGHT + CardDisplay.EC));

		this.mx = this.mcw - ((this.xmax * GfxCard.WIDTH) + ((this.xmax - 1) * CardDisplay.EC));
		this.my = this.mch - ((this.ymax * GfxCard.HEIGHT) + ((this.ymax - 1) * CardDisplay.EC));
		this.mx = int(this.mx * 0.5);
		this.my = int(this.my * 0.5);

		this.tot = 0;
		for (const o of this.cards)if(o._num > 0) this.tot++;
		this.comp = this.tot / (Data.CARDS.length - 1);

		this.pageBox = new Sprite();
		this.pageMask = new Sprite();
		this.pageMask.graphics.beginFill(0xFF0000);
		this.pageMask.graphics.drawRect(0, 0, this.mcw, this.mch);
		this.pageBox.mask = this.pageMask;
		this.addChild(this.pageBox);
		this.addChild(this.pageMask);

		this.arrow = new Element();
		this.arrow.drawFrame(Gfx.collection.get("arrow"));
		this.addChild(this.arrow);

		this.cards.sort(bind(this, this.order));
		this.timer = 0;
		this.pid = 0;
		this.initBar();
		this.displayPage();

		this.addEventListener(MouseEvent.CLICK,bind(this, this.click));
	}

	getFreq(str ) {
		if( str == "C" ) return 0;
		if( str == "U" ) return 1;
		if( str == "R" ) return 2;
		return 0;
	}
	order(a,b) {
		const id_a = a._type;
		const id_b = b._type;
		const score_a = this.getFreq(Data.CARDS[id_a].freq)*400 + id_a;
		const score_b = this.getFreq(Data.CARDS[id_b].freq)*400 + id_b;
		if( score_a < score_b ) return -1;
		return 1;
	}
	initBar() {
		let textColor = Gfx.col("green_0");
		textColor = Col.brighten(textColor, 50);

		this.fieldLeft = Snk.getField(textColor, 8, -1, "nokia");
		this.fieldLeft.x = 1;
		this.fieldLeft.y = this.mch - 1;
		this.addChild(this.fieldLeft);

		this.fieldRight = Snk.getField(textColor, 8, 1, "nokia");
		this.fieldRight.width = 180;
		this.fieldRight.x = this.mcw-this.fieldRight.width;
		this.fieldRight.y = this.mch - 1;
		this.addChild(this.fieldRight);

		this.fieldRight.htmlText = Lang.CARDS+" : "+this.white(String(this.tot))+" "+Lang.COMPLETION+" : "+this.white(int(this.comp * 100)+"%");

		this.majBar();
	}
	majBar() {
		this.fieldLeft.text = Lang.PAGE+" : " + (this.pid + 1) + "/" + Math.ceil(this.cards.length / (this.xmax * this.ymax));
	}
	white(str) {
		return "<font color='#FFFFFF'>" + str + "</font>";
	}

	displayPage() {
		if( this.page != null ) this.removeChild(this.page);
		this.page = this.getPage(this.pid);
	}
	getPage(pid) {
		const index = pid * this.xmax * this.ymax;
		const page = new Sprite();
		this.pageBox.addChild(page);
		for (let y = 0, yMax = this.ymax; y < yMax; y++) {
			for (let x = 0, xMax = this.xmax; x < xMax; x++) {
				const o = this.cards[index + y*this.xmax + x ];
				if( o == null ) break;
				const card = new GfxCard(2);
				card.setType(o._type);
				card.x = this.mx + (x + 0.5) * GfxCard.WIDTH + x * CardDisplay.EC;
				card.y = this.my + (y + 0.5) * GfxCard.HEIGHT + y * CardDisplay.EC;
				card.x = int(card.x);
				card.y = int(card.y);

				if( o._num > 1 )card.displayCopies(o._num);
				card.coef = 0.25;
				card.majSprite();
				card.alpha = o._num == 0?0.25:1;
				card.blendMode = BlendMode.LAYER;
				page.addChild(card);
			}
		}
		return page;
	}

	click(e) {
		if( !this.mouseEnabled ) return;
		if( this.mouseX < CardDisplay.MARGIN_SCROLL ) this.scroll( -1);
		if( this.mouseX > this.mcw-CardDisplay.MARGIN_SCROLL ) this.scroll( 1);
	}
	scroll(inc) {
		if( this.pid + inc < 0 ) return;
		if( (this.pid + inc ) * this.xmax * this.ymax > this.cards.length ) return;

		this.pid += inc;
		const p = this.getPage(this.pid);
		p.x = inc * this.mcw;

		let fx = new Tween(p, 0, 0, CardDisplay.SCROLL_SPEED);
		fx.curveInOut();
		fx = new Tween(this.page, -this.mcw*inc, 0, CardDisplay.SCROLL_SPEED);
		fx.curveInOut();
		fx.onFinish = this.swapPages.bind(this, p);

		this.majBar();
		this.mouseEnabled = false;
	}
	swapPages(p ) {
		this.pageBox.removeChild(this.page);
		this.page = p;
		this.mouseEnabled = true;
		this.page.x = int(this.page.x);
	}

	update() {
		this.timer++;

		this.arrow.x = int(this.mouseX);
		this.arrow.y = int(this.mouseY);
		this.arrow.visible = false;
		Mouse.show();

		if(this.timer % 32 == 0 ) new MtFlash(this.arrow);

		if( this.arrow.x > 0 && this.arrow.x < CardDisplay.MARGIN_SCROLL ) {
			this.arrow.visible = true;
			this.arrow.scaleX = -1;
			Mouse.hide();
		}
		if( this.arrow.x > this.mcw-CardDisplay.MARGIN_SCROLL ) {
			this.arrow.visible = true;
			this.arrow.scaleX = 1;
			Mouse.hide();
		}
	}
}
